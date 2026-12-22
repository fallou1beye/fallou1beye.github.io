"""Convertit un cours LaTeX (format des manuels de Fallou BÉYE) en données de cours du site.

Usage :
    python -I tools/tex2course.py <dossier_sources_tex> <classe> <partie> [--alts alts.json] [--sans env1,env2] [--detailles]

  <dossier_sources_tex>  dossier contenant main.tex, n1.tex…, annexes.tex, k1.tex… (corrigés)
  <classe>               ex. 3e        <partie>  num | geo

Effet : ajoute (ou remplace) la partie dans courses/<classe>.js, sans toucher aux autres parties.
Les figures TikZ sont compilées en SVG (latex + dvisvgm, MiKTeX ou TeX Live requis) et intégrées
en data URI. Les textes alternatifs des figures se donnent dans un fichier JSON {"1": "…", "2": "…"}
(numérotation des figures dans l'ordre du cours) ; sans lui, un texte générique est utilisé.
"""
import base64, html, json, os, re, shutil, subprocess, sys, tempfile

sys.stdout.reconfigure(encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOXES = {  # environnement LaTeX -> (classe CSS, titre par défaut)
    "objectifs": ("cb-obj", "Ce que tu dois savoir faire"),
    "activite": ("cb-act", "Activité de découverte"),
    "definition": ("cb-def", "Définition"),
    "propriete": ("cb-prop", "Propriété"),
    "methode": ("cb-meth", "Méthode"),
    "attention": ("cb-att", "Attention !"),
    "astuce": ("cb-ast", "Astuce"),
    "exemple": ("cb-ex", "Exemple"),
    "savais": ("cb-sav", "Le savais-tu ?"),
    "retenir": ("cb-ret", "À retenir"),
    "theoreme": ("cb-prop cb-thm", "Théorème"),
    "demo": ("cb-demo", "Démonstration"),
    "resolu": ("cb-meth cb-res", "Exercice résolu"),
    "lien": ("cb-sav cb-lien", "Lien avec les autres sciences"),
}
SKIP = set()  # environnements omis (option --sans objectifs,activite)
USER_MACROS = {}  # macros mathématiques du préambule : nom -> (nb d'arguments, corps)
MATH_MACROS = [  # macros du préambule, développées pour MathJax
    (re.compile(r"\\para(?![a-zA-Z])"), r"\\mathbin{/\\!/}"),
    (re.compile(r"\\ag(?![a-zA-Z])"), r"\\widehat"),
    (re.compile(r"\\arc(?![a-zA-Z])"), r"\\overset{\\frown}"),
]
NBSP, NNBSP = "\u00a0", "\u202f"


# ---------------------------------------------------------------- lecture
def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def strip_comments(t):
    return re.sub(r"(?<!\\)%.*", "", t)


def group(t, i, open_="{", close="}"):
    """t[i] == open_ ; renvoie (contenu, index après la fermante), avec imbrication."""
    assert t[i] == open_, (t[i:i + 40])
    depth, j = 0, i
    while j < len(t):
        c = t[j]
        if c == "\\":
            j += 2
            continue
        if c == open_:
            depth += 1
        elif c == close:
            depth -= 1
            if depth == 0:
                return t[i + 1:j], j + 1
        j += 1
    raise ValueError("accolade non fermée : " + t[i:i + 60])


def skip_ws(t, i):
    while i < len(t) and t[i] in " \t\n":
        i += 1
    return i


def opt_arg(t, i):
    """Argument optionnel [..] (accolades permises à l'intérieur)."""
    j = skip_ws(t, i)
    if j < len(t) and t[j] == "[":
        depth, k = 0, j
        while k < len(t):
            if t[k] == "{":
                depth += 1
            elif t[k] == "}":
                depth -= 1
            elif t[k] == "]" and depth == 0:
                a = t[j + 1:k]
                if a.startswith("{") and a.endswith("}"):
                    a = a[1:-1]
                return a, k + 1
            k += 1
    return None, i


def env_body(t, i, name):
    """t[i:] juste après \\begin{name}; renvoie (corps, index après \\end{name})."""
    depth, j = 1, i
    pat = re.compile(r"\\(begin|end)\{" + re.escape(name) + r"\}")
    while True:
        m = pat.search(t, j)
        if not m:
            raise ValueError("\\end{%s} manquant" % name)
        depth += 1 if m.group(1) == "begin" else -1
        if depth == 0:
            return t[i:m.start()], m.end()
        j = m.end()


# ---------------------------------------------------------------- texte en ligne
def expand_macros(m):
    """Développe les macros \\newcommand du préambule (ex. \\R, \\V{AB}, \\ff{a}{b}) pour MathJax."""
    for _ in range(4):
        out, i, changed = [], 0, False
        pat = re.compile(r"\\(" + "|".join(sorted(USER_MACROS, key=len, reverse=True)) + r")(?![a-zA-Z])") if USER_MACROS else None
        if not pat:
            return m
        while True:
            x = pat.search(m, i)
            if not x:
                out.append(m[i:])
                break
            n, body = USER_MACROS[x.group(1)]
            out.append(m[i:x.start()])
            j, args = x.end(), []
            for _a in range(n):
                k = skip_ws(m, j)
                if k < len(m) and m[k] == "{":
                    a, j = group(m, k)
                else:  # argument d'un seul caractère ou commande
                    y = re.match(r"\\[a-zA-Z]+|.", m[k:], re.S)
                    a, j = y.group(0), k + y.end()
                args.append(a)
            for q, a in enumerate(args, 1):
                # \\pvn#2 avec #2 = b : « \\pvn b », pas « \\pvnb » (une autre commande)
                body = re.sub(r"(\\[a-zA-Z]+)?#%d" % q, lambda y: (y.group(1) + (" " if re.match(r"[a-zA-Z]", a) else "") if y.group(1) else "") + a, body)
            # (sauf \\operatorname : entre accolades, Arcsin x perdrait son espace d'opérateur)
            if not n and re.fullmatch(r"\\[a-zA-Z]+\{[^{}]*\}", body) and not body.startswith("\\operatorname"):
                body = "{" + body + "}"  # symbole seul (\e = \mathrm{e}) : reste un argument entier, ex. \dfrac n\e
            out.append("{" + body + "}" if n else body + ("" if not re.match(r"[a-zA-Z]", m[j:j + 1]) else " "))
            i, changed = j, True
        m = "".join(out)
        if not changed:
            break
    return m


def math_html(m):
    m = expand_macros(m)
    for p, r in MATH_MACROS:
        m = p.sub(r, m)
    return html.escape(m, quote=False)


def inline(t):
    """LaTeX en ligne -> HTML (les maths restent en \\( \\) / \\[ \\] pour MathJax)."""
    maths = []

    def keep(m):
        maths.append(math_html(m.group(0)))
        return "\x00%d\x00" % (len(maths) - 1)

    t = re.sub(r"\\\((.*?)\\\)|\\\[(.*?)\\\]", keep, t, flags=re.S)
    t = html.escape(t, quote=False)
    t = re.sub(r"\\\\(\[[^\]]*\])?", "<br>", t)
    t = re.sub(r"\\par(?![a-zA-Z])\s*", "<br>", t)  # paragraphe dans une case de tableau
    t = re.sub(r"\\(noindent|bigskip|medskip|smallskip|clearpage|newpage|centering|small|footnotesize|scriptsize|normalsize|large|Large|hfill|strut|hline|normalfont|itshape|upshape|bfseries|sffamily)(?![a-zA-Z])\s*", "", t)
    t = re.sub(r"\\cline\{[^}]*\}", "", t)
    t = re.sub(r"\\setlength\{\\\w+\}\{[^}]*\}|\\needspace\{[^}]*\}|\\vspace\*?\{[^}]*\}|\\renewcommand\{\\arraystretch\}\{[^}]*\}|\\rowcolor\{[^}]*\}", "", t)
    simple = {"textbf": "b", "emph": "i", "textit": "i", "textsuperscript": "sup", "textsubscript": "sub",
              "textsf": "span", "textrm": "span", "textsc": "span", "mbox": "span", "texttt": "code", "underline": "u"}
    for _ in range(6):  # commandes imbriquées : de l'intérieur vers l'extérieur
        t = re.sub(r"\\(textbf|emph|textit|textsuperscript|textsubscript|textsf|textrm|textsc|mbox|texttt|underline)\{([^{}]*)\}",
                   lambda m: "<%s>%s</%s>" % (simple[m.group(1)], m.group(2), simple[m.group(1)]), t)
        t = re.sub(r"\\colorbox\{[^{}]*\}\{([^{}]*)\}", r"\1", t)
        t = re.sub(r"\\textcolor\{[^{}]*\}\{([^{}]*)\}", r"\1", t)
        t = re.sub(r"(?<![\\a-zA-Z])\{([^{}]*)\}", r"\1", t)  # accolades de groupe restantes (pas l'argument d'une commande)
    t = re.sub(r"\\color\{[^}]*\}", "", t)
    t = re.sub(r"\\(oe|OE|ae|AE)(?![a-zA-Z])(\{\}|\s)?", lambda m: {"oe": "œ", "OE": "Œ", "ae": "æ", "AE": "Æ"}[m.group(1)], t)
    t = re.sub(r"\\textendash(?![a-zA-Z])(\{\})?\s?", "–", t)
    t = re.sub(r"\\textemdash(?![a-zA-Z])(\{\})?\s?", "—", t)
    t = re.sub(r"\\textperiodcentered(?![a-zA-Z])(\{\})?\s?", "·", t)
    t = t.replace("\\dots", "…").replace("\\ldots", "…").replace("\\qquad", "\u2003\u2003").replace("\\quad", "\u2003")
    t = t.replace("---", "—").replace("--", "–").replace("\\,", NNBSP).replace("\\ ", " ").replace("~", NBSP)
    t = t.replace("\\&", "&amp;").replace("\\%", "%").replace("\\_", "_").replace("\\#", "#")
    t = re.sub(r"(?<=\w)'|'(?=\w)", "’", t)
    t = re.sub(r"\s+", " ", t).strip()
    if re.search(r"\\[a-zA-Z]+", t):
        raise ValueError("commande LaTeX non gérée : " + re.search(r"\\[a-zA-Z]+.{0,40}", t).group(0))
    return re.sub("\x00(\\d+)\x00", lambda m: maths[int(m.group(1))], t)


# ---------------------------------------------------------------- figures
class Figures:
    def __init__(self, preamble, alts, scale=1.6):
        self.preamble, self.alts, self.scale, self.n = preamble, alts, scale, 0
        self.tmp = tempfile.mkdtemp(prefix="tex2course-")
        self.missing = []

    def render(self, body):
        self.n += 1
        doc = "\\documentclass[border=3pt]{standalone}\n" + self.preamble + "\n\\begin{document}\n" + body.strip() + "\n\\end{document}\n"
        name = "fig%02d" % self.n
        with open(os.path.join(self.tmp, name + ".tex"), "w", encoding="utf-8") as f:
            f.write(doc)
        r = subprocess.run(["latex", "-interaction=nonstopmode", "-halt-on-error", name + ".tex"], cwd=self.tmp, capture_output=True, text=True, errors="replace")
        if r.returncode:
            raise RuntimeError("figure %d : échec LaTeX\n%s" % (self.n, r.stdout[-1500:]))
        r = subprocess.run(["dvisvgm", "--no-fonts", "--exact", "-o", name + ".svg", name + ".dvi"], cwd=self.tmp, capture_output=True, text=True, errors="replace")
        if r.returncode:
            raise RuntimeError("figure %d : échec dvisvgm\n%s" % (self.n, r.stderr[-800:]))
        svg = read(os.path.join(self.tmp, name + ".svg"))
        w = float(re.search(r"width=['\"]([\d.]+)", svg).group(1))
        alt = self.alts.get(str(self.n))
        if not alt:
            self.missing.append(self.n)
            alt = "Figure %d du cours" % self.n
        data = base64.b64encode(svg.encode("utf-8")).decode("ascii")
        return '<div class="center"><p><img alt="%s" class="fig" src="data:image/svg+xml;base64,%s" width="%d"/></p></div>' % (
            html.escape(alt), data, round(w * self.scale))

    def close(self):
        shutil.rmtree(self.tmp, ignore_errors=True)


# ---------------------------------------------------------------- blocs
class Converter:
    lisible = False  # --detailles : énoncés coupés une question par ligne

    def __init__(self, figs, corr):
        self.figs, self.corr = figs, corr
        self.sec = 0

    def lst(self, body, tag, cls=""):
        # \item du premier niveau seulement : ceux des listes imbriquées restent dans leur élément
        items, depth, last = [], 0, 0
        for m in re.finditer(r"\\(begin|end)\{(itemize|enumerate|questions|etapes)\}|\\item(?![a-zA-Z])", body):
            if m.group(1):
                depth += 1 if m.group(1) == "begin" else -1
            elif depth == 0:
                items.append(body[last:m.start()])
                last = m.end()
        items.append(body[last:])
        lis = []
        for it in items[1:]:
            lis.append("<li>%s</li>" % self.blocks(it, para=False))
        return "<%s%s>%s</%s>" % (tag, ' class="%s"' % cls if cls else "", "".join(lis), tag)

    def grille(self, body):
        """qgrille des manuels : questions courtes « \\ql{a} … & \\ql{b} … \\\\ », lues ligne par ligne."""
        cells = [c.strip() for r in re.split(r"\\\\", body) for c in re.split(r"(?<!\\)&", r)]
        lis = []
        for c in cells:
            if not c:
                continue
            m = re.match(r"\\textbf\{([^{}]*)\)\}~?", c)  # \ql{a} -> \textbf{a)}~ (voir prep)
            lab = '<span class="lb">%s)</span>' % inline(m.group(1)) if m else ""
            lis.append("<li>%s%s</li>" % (lab, self.blocks(c[m.end():] if m else c, para=False)))
        return '<ul class="qg">%s</ul>' % "".join(lis)

    def table(self, body):
        body = re.sub(r"\\renewcommand\{\\arraystretch\}\{[^}]*\}", "", body)
        body = re.sub(r"\\(toprule|midrule|bottomrule)(\[[^\]]*\])?|\\cmidrule(\([^)]*\))?\{[^}]*\}", "", body)  # booktabs
        _, i = group(body, skip_ws(body, 0))  # spécification de colonnes
        rows = [r for r in re.split(r"\\\\", body[i:]) if r.replace("\\hline", "").strip()]
        out = []
        for k, r in enumerate(rows):
            head = "\\rowcolor" in r or k == 0
            tag, tds = "th" if head else "td", []
            for c in re.split(r"(?<!\\)&", r.replace("\\hline", "")):
                mc = re.match(r"\s*\\multicolumn\{(\d+)\}\{[^}]*\}\{(.*)\}\s*$", c, re.S)
                span = ' colspan="%s"' % mc.group(1) if mc and mc.group(1) != "1" else ""
                tds.append("<%s%s>%s</%s>" % (tag, span, inline(mc.group(2) if mc else c), tag))
            out.append("<tr>%s</tr>" % "".join(tds))
        return '<div class="center"><div class="tw"><table>%s</table></div></div>' % "".join(out)

    def blocks(self, t, para=True):
        """Convertit une suite de blocs ; para=False : contenu d'item (pas de <p> si un seul paragraphe)."""
        out, buf = [], []

        def flush():
            s = "".join(buf).strip()
            buf.clear()
            if s:
                h = inline(s)
                if h:
                    out.append(("p", h))

        i = 0
        tok = re.compile(r"\\begin\{(\w+)\}|\\subsection\*?\{|\\section\*?\{|\\serie\{|\\par(?![a-zA-Z])|\n[ \t]*\n|\\begin\{tikzpicture\}")
        maths = [(m.start(), m.end()) for m in re.finditer(r"\\\(.*?\\\)|\\\[.*?\\\]", t, flags=re.S)]
        while True:
            m = tok.search(t, i)
            if not m:
                buf.append(t[i:])
                break
            inside = next((e for s, e in maths if s < m.start() < e), None)
            if inside:  # environnement à l'intérieur d'une formule (gathered…) : laissé à MathJax
                buf.append(t[i:inside])
                i = inside
                continue
            buf.append(t[i:m.start()])
            g = m.group(0)
            if g.startswith("\\par") or g.strip() == "":
                flush()
                i = m.end()
                continue
            flush()
            if g.startswith("\\subsection"):
                title, i = group(t, m.end() - 1)
                out.append(("b", '<h5 class="sub">%s</h5>' % inline(title)))
            elif g.startswith("\\section"):
                title, i = group(t, m.end() - 1)
                self.sec += 1
                out.append(("b", '<h4 class="sec"><span class="sn">%d</span> %s</h4>' % (self.sec, inline(title))))
            elif g.startswith("\\serie"):
                title, j = group(t, m.end() - 1)
                _, j = group(t, j)
                _, i = group(t, j)
                out.append(("b", '<h4 class="serie">%s</h4>' % inline(title)))
            else:
                name = m.group(1)
                if name in SKIP:
                    _, j = opt_arg(t, m.end())
                    _, i = env_body(t, j, name)
                elif name in BOXES:
                    opt, j = opt_arg(t, m.end())
                    body, i = env_body(t, j, name)
                    cls, default = BOXES[name]
                    out.append(("b", '<div class="cb %s"><div class="cb-t">%s</div>%s</div>' % (cls, inline(opt or default), self.blocks(body))))
                elif name == "exercice":
                    num, j = group(t, skip_ws(t, m.end()))
                    body, i = env_body(t, j, name)
                    if self.lisible:
                        body = eclater(body)
                    titre = inline(num) if re.match(r"[A-Za-zÉé]", num.strip()) else "Exercice " + inline(num)
                    out.append(("b", '<div class="cb cb-exo"><div class="cb-t">%s</div>%s</div>' % (titre, self.blocks(body))))
                    c = self.corr.pop(num.strip(), None)
                    if c is None:
                        print("⚠ pas de corrigé pour l'exercice", num)
                    else:
                        out.append(("b", '<details class="corr-one"><summary><span class="ck">✓</span> Voir la correction</summary><div class="cxb1">%s</div></details>' % self.blocks(c, para=False)))
                elif name in ("itemize", "enumerate"):
                    _, j = opt_arg(t, m.end())
                    body, i = env_body(t, j, name)
                    out.append(("b", self.lst(body, "ul" if name == "itemize" else "ol")))
                elif name in ("questions", "etapes"):  # listes des manuels : a), b)… et 1), 2)…
                    _, j = opt_arg(t, m.end())
                    body, i = env_body(t, j, name)
                    out.append(("b", self.lst(body, "ol", "qa" if name == "questions" else "qn")))
                elif name == "minipage":  # mise en colonnes du livre : contenu à la suite en ligne
                    _, j = opt_arg(t, m.end())
                    _, j = group(t, skip_ws(t, j))  # largeur
                    body, i = env_body(t, j, name)
                    out.append(("b", self.blocks(body)))
                elif name == "qgrille":
                    _, j = opt_arg(t, m.end())
                    _, j = group(t, skip_ws(t, j))  # nombre de colonnes
                    body, i = env_body(t, j, name)
                    out.append(("b", self.grille(body)))
                elif name == "corriges":  # corrigé d'un devoir (annexes) : replié sous le devoir
                    titre, j = group(t, skip_ws(t, m.end()))
                    body, i = env_body(t, j, name)
                    body = re.sub(r"\\begin\{corrige\}\{([^}]*)\}", r"\\par\\textbf{Exercice~\1}\\par ", body).replace("\\end{corrige}", "\\par ")
                    body = re.sub(r"\\corr\{([^}]*)\}", r"\\par\\textbf{\1}~", body)
                    out.append(("b", '<details class="corr-one"><summary><span class="ck">✓</span> Voir le corrigé%s</summary><div class="cxb1">%s</div></details>' % (
                        "" if titre.strip() in ("", "Devoir") else " : " + inline(titre), self.blocks(body))))
                elif name == "center":
                    body, i = env_body(t, m.end(), name)
                    if "tikzpicture" in body:
                        out.append(("b", self.figs.render(body)))
                    else:
                        out.append(("b", self.blocks(body)))
                elif name == "tikzpicture":
                    body, i = env_body(t, m.end(), name)
                    out.append(("b", self.figs.render("\\begin{tikzpicture}" + body + "\\end{tikzpicture}")))
                elif name in ("tabular", "tabularx", "tabular*"):
                    body, i = env_body(t, m.end(), name)
                    if name != "tabular":  # largeur, puis spécification de colonnes
                        _, k = group(body, skip_ws(body, 0))
                        body = body[k:]
                    out.append(("b", self.table(body)))
                else:
                    raise ValueError("environnement non géré : " + name)
        flush()
        if not para and len(out) == 1 and out[0][0] == "p":
            return out[0][1]
        return "".join(("<p>%s</p>" % h) if k == "p" else h for k, h in out)


def prep(t):
    """Constructions propres aux manuels du lycée, ramenées à ce que le convertisseur connaît."""
    t = re.sub(r"\\begin\{align\*\}(.*?)\\end\{align\*\}", lambda m: "\\[\\begin{aligned}" + m.group(1) + "\\end{aligned}\\]", t, flags=re.S)
    t = re.sub(r"\\enonce(?![a-zA-Z])\s*", r"\\par\\textbf{Énoncé.}~", t)
    t = re.sub(r"\\solution(?![a-zA-Z])\s*", r"\\par\\textbf{Solution rédigée.}~", t)
    t = re.sub(r"\\(qc|ql)\{([^{}]*)\}\s*", r"\\textbf{\2)}~", t)  # repères de question des manuels complets
    t = re.sub(r"\\begin\{adjustbox\}\{[^}]*\}|\\end\{adjustbox\}", "", t)  # largeur de page : sans objet en ligne (SVG)
    t = re.sub(r"\\begin\{multicols\}\{[^}]*\}|\\end\{multicols\}", "", t)  # colonnes : sans objet en ligne
    for _ in range(3):
        t = re.sub(r"\\texorpdfstring\{((?:[^{}]|\{[^{}]*\})*)\}\{(?:[^{}]|\{[^{}]*\})*\}", r"\1", t)
    return t


MARQUE = re.compile(r"(?:(?<=[\s~:])|^)(\(?)([a-k]|[1-9])\)(?=[\s~])")


def libres(t):
    """Pour chaque caractère : True s'il est hors maths et hors accolades."""
    ok, i, maths, prof = [False] * len(t), 0, 0, 0
    while i < len(t):
        if t.startswith("\\(", i) or t.startswith("\\[", i):
            maths += 1; i += 2; continue
        if t.startswith("\\)", i) or t.startswith("\\]", i):
            maths = max(0, maths - 1); i += 2; continue
        if t[i] == "\\":
            i += 2; continue
        if t[i] == "{":
            prof += 1
        elif t[i] == "}":
            prof = max(0, prof - 1)
        ok[i] = maths == 0 and prof == 0
        i += 1
    return ok


def eclater(t):
    """Une question par ligne : « … a) … ; b) … » ou « 1) … 2) … » coupé en paragraphes (comme dans les manuels PDF)."""
    out = []
    for chunk in re.split(r"(\\par(?![a-zA-Z])|\n[ \t]*\n)", t):
        if "\\begin" in chunk or "\\item" in chunk or not chunk.strip():
            out.append(chunk)
            continue
        ok = libres(chunk)
        cands = [(m.start(), m.group(2), m.group(1)) for m in MARQUE.finditer(chunk) if ok[m.start()] and ok[m.end() - 1]]
        suite = []
        for depart, suivant in (("a", lambda c: chr(ord(c) + 1)), ("1", lambda c: str(int(c) + 1))):
            suite, attendu = [], depart
            for a, lab, par in cands:
                if lab == attendu and (not suite or par == suite[0][2]):
                    suite.append((a, lab, par))
                    attendu = suivant(lab) if lab != "9" else "#"
            if len(suite) >= 2:
                break
            suite = []
        cuts = [a for a, _, _ in suite if chunk[:a].strip()]
        for a in reversed(cuts):
            chunk = chunk[:a].rstrip() + "\n\n" + chunk[a:]
        out.append(chunk)
    return "".join(out)


def load_corr(src, detailed=False):
    corr = {}
    for f in sorted(x for x in os.listdir(src) if re.fullmatch(r"k\d+\.tex", x)):
        t = prep(strip_comments(read(os.path.join(src, f))))
        t = re.sub(r"\\serie\{.*", "", t, count=1)  # titre de la série de corrigés (ligne 1)
        parts = re.split(r"\\corr\{([^}]*)\}", t)
        for k in range(1, len(parts), 2):
            c = parts[k + 1].strip()
            if detailed:  # corrigés détaillés : une ligne = une étape, affichée comme un paragraphe
                spans = [(m.start(), m.end()) for m in re.finditer(r"\\\(.*?\\\)|\\\[.*?\\\]|\\begin\{tabular\}.*?\\end\{tabular\}", c, flags=re.S)]
                c = eclater("".join("\n\n" if ch == "\n" and not any(s < q < e for s, e in spans) else ch for q, ch in enumerate(c)))
            corr[parts[k].strip()] = c
    return corr


def preamble_for_figures(main):
    keep = ["\\usepackage[utf8]{inputenc}", "\\usepackage[T1]{fontenc}", "\\usepackage{lmodern}", "\\usepackage{amsmath,amssymb}",
            "\\usepackage{xcolor}", "\\usepackage{tikz}"]
    lib = re.search(r"\\usetikzlibrary\{([^}]*)\}", main)
    if lib:
        keep.append("\\usetikzlibrary{%s}" % ",".join(x for x in lib.group(1).split(",") if x.strip() != "babel"))
    for pkg, extra in (("pgfplots", "\\pgfplotsset{compat=1.15}"), ("tkz-tab", "")):
        if re.search(r"\\usepackage(\[[^\]]*\])?\{%s\}" % pkg, main):
            keep.append("\\usepackage{%s}%s" % (pkg, extra))
    # \providecommand puis \renewcommand : le livre redéfinit aussi des commandes existantes (\leq, \C…)
    keep += ["\\providecommand{\\%s}{}\\renewcommand{\\%s}%s{%s}" % (k, k, "[%d]" % n if n else "", b) for k, (n, b) in USER_MACROS.items()]
    # couleurs du livre, une commande à la fois (même au milieu d'une ligne, ex. dans \\AtBeginDocument{…})
    keep += re.findall(r"\\definecolor\{[^{}]*\}\{[^{}]*\}\{[^{}]*\}|\\colorlet\{[^{}]*\}\{[^{}]*\}", main)
    for x in re.finditer(r"\\pgfplotsset\{|\\tkzTabSetup(?=\[)", main):  # styles des graphiques du livre (repère…)
        if x.group(0).startswith("\\pgfplotsset"):
            keep.append("\\pgfplotsset{%s}" % group(main, x.end() - 1)[0])
        else:
            o, _ = group(main, x.end(), "[", "]")
            keep.append("\\tkzTabSetup[%s]" % o)
    keep += [l for l in main.splitlines() if re.match(r"\\newcommand\{\\(para|ag|arc|pt|droit)\}", l)]
    return "\n".join(keep)


EXPOSANTS = dict(zip("0123456789aehilmnorst", "⁰¹²³⁴⁵⁶⁷⁸⁹ᵃᵉʰⁱˡᵐⁿᵒʳˢᵗ"))


def nettoyer(html):
    """Dernières corrections pour MathJax : commandes de mise en page LaTeX qu'il ne connaît pas."""
    html = re.sub(r"\\penalty-?\d+\s*", "", html)                     # coupures de ligne de LaTeX
    html = re.sub(r"\\nobreak(?![a-zA-Z])\s*", "", html)                # idem (\\pv des livres : « ;\\nobreak »)
    html = re.sub(r"\\pv(?![a-zA-Z]{3})", r"\\,;\\, ", html)           # \pv = point-virgule des intervalles
    html = re.sub(r"\\adjustbox\{[^{}]*\}\{\$(.*?)\$\}", r"\1", html, flags=re.S)
    # \text{: \textbf{forme}.} : MathJax n'interprète pas \textbf dans \text -> \text{: }\textbf{forme}\text{.}
    html = re.sub(r"\\text\{([^{}]*)\\textbf\{([^{}]*)\}([^{}]*)\}",
                  lambda m: (r"\text{%s}" % m.group(1) if m.group(1) else "") + r"\textbf{%s}" % m.group(2) + (r"\text{%s}" % m.group(3) if m.group(3) else ""), html)
    html = re.sub(r"\\textsuperscript\{([^{}]*)\}",
                  lambda m: "".join(EXPOSANTS.get(c, c) for c in m.group(1)), html)
    html = re.sub(r"(\S) –(?=[^\s\d])", r"\1 – ", html)            # « Série A –Je » → « Série A – Je »
    return html


def main():
    args = sys.argv[1:]
    alts = {}
    detailed = "--detailles" in args  # corrigés détaillés : une étape par ligne
    if detailed:
        args.remove("--detailles")
        Converter.lisible = True
    if "--alts" in args:
        k = args.index("--alts")
        alts = json.loads(read(args[k + 1]))
        del args[k:k + 2]
    if "--sans" in args:
        k = args.index("--sans")
        SKIP.update(x.strip() for x in args[k + 1].split(","))
        del args[k:k + 2]
    titre_partie = None  # --titre-partie "Géométrie" : intitulé de la partie (manuels complets)
    if "--titre-partie" in args:
        k = args.index("--titre-partie")
        titre_partie = args[k + 1]
        del args[k:k + 2]
    num_fichier = "--num-fichier" in args  # chapitre n<k>.tex numéroté k (numérotation du manuel)
    if num_fichier:
        args.remove("--num-fichier")
    src, cls, part = args
    main_tex = strip_comments(read(os.path.join(src, "main.tex")))
    # opérateurs du livre (\Arcsin, \ch, \pgcd…) : développés comme des macros, car MathJax ne les connaît pas
    for x in re.finditer(r"\\DeclareMathOperator\*?\{\\([a-zA-Z]+)\}\{([^{}]*)\}", main_tex):
        USER_MACROS[x.group(1)] = (0, "\\operatorname{%s}" % x.group(2))
    for x in re.finditer(r"\\(?:re)?newcommand\{\\([a-zA-Z]+)\}(?:\[(\d)\])?\{", main_tex):
        if x.group(1) in ("para", "ag", "arc", "pt", "droit", "serie", "corr", "annexe", "bandeauchapitre", "enonce", "solution"):
            continue
        body, _ = group(main_tex, x.end() - 1)
        if not re.search(r"\\(par|textbf|color|draw|fill|tikz|markboth|clearpage|node)(?![a-zA-Z])", body):
            USER_MACROS[x.group(1)] = (int(x.group(2) or 0), body)
    figs = Figures(preamble_for_figures(main_tex), alts)
    corr = load_corr(src, detailed)
    chapters = []
    try:
        for name in re.findall(r"\\input\{(n\d+)\}", main_tex):
            t = prep(strip_comments(read(os.path.join(src, name + ".tex"))))
            m = re.search(r"\\chapter\{", t)
            title, i = group(t, m.end() - 1)
            conv = Converter(figs, corr)
            title = re.sub(r"\\\(\\mathbb\{(\w)\}\\\)|\\\(\\(R|N|Z|Q|D)\\\)", lambda x: {"R": "ℝ", "N": "ℕ", "Z": "ℤ", "Q": "ℚ", "D": "𝔻"}[x.group(1) or x.group(2)], title)  # titre affiché en texte brut
            n = int(name[1:]) if num_fichier else len(chapters) + 1
            chapters.append({"n": n, "title": inline(title),"html": conv.blocks(t[i:])})
            print("chapitre %d : %s (%d Ko)" % (n, chapters[-1]["title"], len(chapters[-1]["html"]) // 1024))
        if os.path.exists(os.path.join(src, "annexes.tex")):
            t = prep(strip_comments(read(os.path.join(src, "annexes.tex"))))
            if detailed:
                t = eclater(t)
            pieces = re.split(r"\\annexe\{", t)[1:]
            for p in pieces:
                title, i = group("{" + p, 0)
                label, j = group("{" + p, i)
                chapters.append({"label": "%s · %s" % (inline(label), inline(title)), "html": Converter(figs, corr).blocks(("{" + p)[j:])})
                print(chapters[-1]["label"])
    finally:
        figs.close()
    if corr:
        print("⚠ corrigés sans exercice :", ", ".join(sorted(corr)))
    if figs.missing:
        print("⚠ figures sans texte alternatif :", figs.missing)
    path = os.path.join(ROOT, "courses", cls + ".js")
    data = {}
    if os.path.exists(path):
        s = read(path)
        data = json.loads(s[s.index("]=") + 2:len(s.rstrip().rstrip(";"))])
    for ch in chapters:
        ch["html"] = nettoyer(ch["html"])
        if ch.get("label"):
            ch["label"] = nettoyer(ch["label"])
    data[part] = {"chapters": chapters, "corr": ""}
    if titre_partie:
        data[part]["titre"] = titre_partie
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("window.COURSES=window.COURSES||{};window.COURSES[" + json.dumps(cls, ensure_ascii=False) + "]=" + body + ";\n")
    print("écrit :", path, "(%d figures)" % figs.n)


if __name__ == "__main__":
    main()
