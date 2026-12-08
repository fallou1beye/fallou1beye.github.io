"""Met en ligne un manuel complet (un livre par classe, découpé en parties) avec tools/tex2course.py.

Usage :
    python -I tools/manuel2course.py <dossier_du_livre> <classe>

  <dossier_du_livre>  sources LaTeX du manuel complet : main.tex (\\partie{…}, \\input{n1}…),
                      macros.tex, manuel.sty, n1.tex…, annexes.tex (et front.tex ou memento.tex)
  <classe>            ex. "2nde S", "1re S1"

Textes alternatifs des figures : tools/alts/<classe>.json, {"alg": {"1": "…", …}, "geo": {…}} (figures
numérotées dans l'ordre de chaque partie) ; sans ce fichier, un texte générique est utilisé.

Chaque partie du livre devient une partie du cours (clé alg, ana, geo, stat ; annexes : ann), avec la
numérotation des chapitres et des exercices du manuel. Les corrigés de chaque série (environnement
corriges du livre) sont rangés sous leurs exercices (« Voir la correction »). Le fichier
courses/<classe>.js est entièrement réécrit.
"""
import json, os, re, shutil, subprocess, sys, tempfile

sys.stdout.reconfigure(encoding="utf-8")
ICI = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ICI)


def lire(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def ecrire(p, t):
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(t)


def cle(titre):
    t = titre.lower()
    for mot, k in (("alg", "alg"), ("analyse", "ana"), ("géom", "geo"), ("statist", "stat"), ("dénombr", "stat")):
        if t.startswith(mot):
            return k
    raise ValueError("partie inconnue : " + titre)


def corriges_a_part(t):
    """Retire les blocs corriges du chapitre ; renvoie (chapitre, corrigés « \\corr{N.M} … »)."""
    k = []

    def sortir(m):
        k.append(m.group(1))
        return ""

    t = re.sub(r"\\begin\{corriges\}\{[^}]*\}(.*?)\\end\{corriges\}", sortir, t, flags=re.S)
    return t, "\n".join(k)


def macros_texte(livre):
    """Macros de texte du livre (\\re, \\ee, \\ie…) et en-têtes de devoir (\\exdev), développées avant conversion."""
    defs = []
    for m in re.finditer(r"\\newcommand\{\\(\w+)\}\{((?:[^{}\\$]|\\textsuperscript\{\w+\})+)\}", lire(os.path.join(livre, "macros.tex"))):
        defs.append((re.compile(r"\\%s(?![a-zA-Z])(\{\})?" % m.group(1)), m.group(2)))

    def appliquer(t):
        for p, corps in defs:
            t = p.sub(lambda _: corps, t)
        return re.sub(r"\\exdev\{([^}]*)\}\{([^}]*)\}", r"\\par\\noindent\\textbf{Exercice~\1} (\2~points)\\par ", t)
    return appliquer


def preambule(livre, classe):
    sty = lire(os.path.join(livre, "manuel.sty"))
    out = ["\\usepackage{tikz}"]
    out += re.findall(r"\\usetikzlibrary\{[^}]*\}", sty)
    out += ["\\usepackage{pgfplots}", "\\usepackage{tkz-tab}"]
    out += [l.split("%")[0].strip() for l in sty.splitlines() if re.match(r"\\definecolor\{(encre|papier|gris|alerte|rouge|vert|orange|violet|nuit)\}", l)]
    out += [l for l in sty.splitlines() if re.match(r"\\newcommand\{\\(para|ag|arc|pt|droit)\}", l)]  # macros des figures
    out += [c for c in re.findall(r"\\colorlet\{\w+clair\}\{\w+!\d+\}", sty) if "{accent" not in c]
    acc = re.search(r"\\@namedef\{accent@%s\}\{(\w+)\}" % re.escape(classe), sty)
    rel = re.search(r"\\@namedef\{relief@%s\}\{(\w+)\}" % re.escape(classe), sty)
    out += ["\\definecolor{accent}{HTML}{%s}" % acc.group(1), "\\definecolor{relief}{HTML}{%s}" % rel.group(1),
            "\\colorlet{bleu}{accent}", "\\colorlet{bleuclair}{accent!8}", "\\colorlet{navy}{accent}"]
    # macros mathématiques du livre (tex2course ne garde que celles sans dessin ni mise en page)
    out.append(re.sub(r"(?m)^\\input\{.*$", "", lire(os.path.join(livre, "macros.tex"))))
    return "\n".join(out) + "\n"


def main():
    livre, classe = sys.argv[1:3]
    main_tex = lire(os.path.join(livre, "main.tex"))
    corps = main_tex[main_tex.index("\\begin{document}"):]
    parties, avant = [], []
    for m in re.finditer(r"\\partie\{((?:[^{}]|\{[^{}]*\})*)\}|\\input\{(\w+)\}", corps):
        if m.group(1):
            parties.append((m.group(1).replace("\\&", "&"), []))
        elif re.fullmatch(r"n\d+", m.group(2)):
            parties[-1][1].append(m.group(2))
        elif m.group(2) in ("front", "memento"):
            avant.append(m.group(2))
    pre = preambule(livre, classe)
    texte = macros_texte(livre)
    js = os.path.join(ROOT, "courses", classe + ".js")
    if os.path.exists(js):
        os.remove(js)
    base = [sys.executable, "-I", os.path.join(ICI, "tex2course.py")]
    opts = ["--sans", "objectifs,activite", "--detailles"]
    fa = os.path.join(ICI, "alts", classe + ".json")  # {"alg": {"1": "…"}, "geo": {…}}
    alts = json.loads(lire(fa)) if os.path.exists(fa) else {}
    for titre, chaps in parties + [("Annexes", None)]:
        tmp = tempfile.mkdtemp(prefix="manuel2course-")
        try:
            if chaps is None:  # annexes : mémento d'abord, puis formulaires et devoirs corrigés
                ann = "".join(lire(os.path.join(livre, f + ".tex")) + "\n" for f in avant) + lire(os.path.join(livre, "annexes.tex"))
                ecrire(os.path.join(tmp, "annexes.tex"), texte(ann))
                k = "ann"
            else:
                for n in chaps:
                    t, c = corriges_a_part(lire(os.path.join(livre, n + ".tex")))
                    ecrire(os.path.join(tmp, n + ".tex"), texte(t))
                    ecrire(os.path.join(tmp, "k" + n[1:] + ".tex"), texte(c))
                k = cle(titre)
            ecrire(os.path.join(tmp, "main.tex"), pre + "\\begin{document}\n" + "".join("\\input{%s}\n" % n for n in (chaps or [])) + "\\end{document}\n")
            print("== %s (%s)" % (titre, k), flush=True)
            extra = []
            if k in alts:  # textes alternatifs des figures de la partie, dans l'ordre du cours
                ecrire(os.path.join(tmp, "alts.json"), json.dumps(alts[k], ensure_ascii=False))
                extra = ["--alts", os.path.join(tmp, "alts.json")]
            r = subprocess.run(base + [tmp, classe, k, "--num-fichier", "--titre-partie", titre] + opts + extra, cwd=ROOT)
            if r.returncode:
                sys.exit("échec de la conversion : " + titre)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
