"""Met en ligne les manuels de L1 (Analyse, Algèbre) avec tools/tex2course.py.

Usage :
    python -I tools/manuel-l1-2course.py <dossier_livre_analyse> [<dossier_livre_algebre>]

Chaque livre (main.tex, univ.sty, ch01-….tex, ch02-….tex …, formulaire.tex et les .aux d'une compilation)
n'a pas le format des manuels du lycée : environnements exo / corr avec étiquettes, $…$, théorèmes numérotés…
On en fait une copie temporaire au format attendu par tex2course.py (n1.tex…, k1.tex…, annexes.tex), puis :
  - partie « ana » (Analyse) : les 8 chapitres et le formulaire ;
  - partie « alg » (Algèbre) : les 13 chapitres et le formulaire, ou « bientôt disponible » sans second dossier.
Les numéros (exercices, théorèmes, renvois \\ref) sont ceux du manuel PDF, lus dans les fichiers .aux.
"""
import glob, json, os, re, shutil, subprocess, sys, tempfile

sys.stdout.reconfigure(encoding="utf-8")
ICI = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ICI)
CLASSE = "L1"


def lire(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def ecrire(p, t):
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(t)


def groupe(t, i):
    """t[i] == '{' : renvoie (contenu, index après l'accolade fermante)."""
    assert t[i] == "{", t[i:i + 40]
    prof, j = 0, i
    while j < len(t):
        if t[j] == "\\":
            j += 2
            continue
        if t[j] == "{":
            prof += 1
        elif t[j] == "}":
            prof -= 1
            if prof == 0:
                return t[i + 1:j], j + 1
        j += 1
    raise ValueError("accolade non fermée : " + t[i:i + 60])


def etiquettes(livre):
    """\\label -> numéro imprimé, d'après les .aux du livre."""
    num = {}
    for f in glob.glob(os.path.join(livre, "ch*.aux")):
        for m in re.finditer(r"\\newlabel\{([^}]*)\}\{\{([^}]*)\}", lire(f)):
            num[m.group(1)] = m.group(2)
    return num


def dollars(t):
    """$…$ -> \\(…\\) et $$…$$ -> \\[…\\] (les \\$ restent)."""
    out, i, ouvert = [], 0, None
    while i < len(t):
        c = t[i]
        if c == "\\" and i + 1 < len(t):
            out.append(t[i:i + 2])
            i += 2
            continue
        if c == "$":
            double = t.startswith("$$", i)
            if ouvert is None:
                ouvert = "$$" if double else "$"
                out.append("\\[" if double else "\\(")
            else:
                out.append("\\]" if ouvert == "$$" else "\\)")
                ouvert = None
            i += 2 if double else 1
            continue
        out.append(c)
        i += 1
    if ouvert:
        raise ValueError("$ non fermé")
    return "".join(out)


ENONCES = {"definition": "Définition", "theoreme": "Théorème", "proposition": "Proposition",
           "corollaire": "Corollaire", "lemme": "Lemme", "axiome": "Axiome"}


def opt(t, i):
    """Argument optionnel [..] à partir de t[i] ; renvoie (texte ou None, index)."""
    if i < len(t) and t[i] == "[":
        prof, k = 0, i
        while k < len(t):
            if t[k] == "{":
                prof += 1
            elif t[k] == "}":
                prof -= 1
            elif t[k] == "]" and prof == 0:
                return t[i + 1:k], k + 1
            k += 1
    return None, i


def chapitre(src, n, num):
    """Renvoie (cours avec exercices, corrigés « \\corr{N.M} … ») au format de tex2course.py."""
    t = re.sub(r"(?<!\\)%.*", "", src)
    t = t.replace("\\debutTD", "\\section{Exercices corrigés}")
    cours, _, corr = t.partition("\\debutCorriges")

    # énoncés numérotés : un compteur par chapitre, comme dans le livre
    k = [0]

    def enonce(m):
        nom = m.group(1)
        o, j = opt(m.string, m.end())
        k[0] += 1
        titre = "%s %d.%d" % (ENONCES[nom], n, k[0]) + (" (%s)" % o if o else "")
        boite = "definition" if nom == "definition" else "theoreme"
        return "\\begin{%s}[{%s}]" % (boite, titre), j

    out, i = [], 0
    pat = re.compile(r"\\begin\{(definition|theoreme|proposition|corollaire|lemme|axiome)\}")
    while True:
        m = pat.search(cours, i)
        if not m:
            out.append(cours[i:])
            break
        out.append(cours[i:m.start()])
        s, i = enonce(m)
        out.append(s)
    cours = "".join(out)
    cours = re.sub(r"\\end\{(proposition|corollaire|lemme|axiome)\}", r"\\end{theoreme}", cours)

    # exercices : \begin{exo}[niveau]{titre}{étiquette} -> \begin{exercice}{N.M} (le titre n'est pas affiché)
    out, i = [], 0
    while True:
        m = re.compile(r"\\begin\{exo\}").search(cours, i)
        if not m:
            out.append(cours[i:])
            break
        out.append(cours[i:m.start()])
        _, j = opt(cours, m.end())
        _, j = groupe(cours, j)
        lab, j = groupe(cours, j)
        out.append("\\begin{exercice}{%s}" % num[lab])
        i = j
    cours = "".join(out).replace("\\end{exo}", "\\end{exercice}")

    corr = re.sub(r"\\begin\{corr\}\{([^}]*)\}", lambda m: "\\corr{%s}\n" % num[m.group(1)], corr)
    corr = corr.replace("\\end{corr}", "\n")
    return cours, corr


# macros du livre à argument facultatif, \newcommand{\Zn}[1][n]{\Z/#1\Z} : tex2course.py ne les connaît pas,
# on les développe ici (\Zn -> \Z/n\Z, \Zn[p] -> \Z/p\Z)
OPTIONNELLES = {}


def optionnelles(sty):
    OPTIONNELLES.clear()
    for m in re.finditer(r"\\newcommand\{\\([a-zA-Z]+)\}\[1\]\[([^\]]*)\]\{", sty):
        corps, _ = groupe(sty, m.end() - 1)
        OPTIONNELLES[m.group(1)] = (m.group(2), corps)


def commun(t, num):
    """Constructions du livre ramenées à celles que connaît tex2course.py."""
    # saut de ligne suivi d'une parenthèse, \\(b-a) : se lirait comme \( (début de formule) sur le site
    t = re.sub(r"(?<!\\)\\\\\(", r"\\\\ (", t)
    t = dollars(t)
    for nom, (defaut, corps) in OPTIONNELLES.items():
        t = re.sub(r"\\%s(?![a-zA-Z])(?:\[([^\]]*)\])?" % nom, lambda m: "{" + corps.replace("#1", m.group(1) or defaut) + "}", t)
    # réglages d'espacement d'une formule (formulaire) : sans objet en ligne
    t = re.sub(r"\{\\setlength\{\\arraycolsep\}\{[^}]*\}(?:\\(?:thick|med)muskip=\d+mu)*(\\begin\{align\*\}.*?\\end\{align\*\})\}", r"\1", t, flags=re.S)
    t = re.sub(r"\\begin\{figure\}(\[[^\]]*\])?", r"\\begin{center}", t).replace("\\end{figure}", "\\end{center}")
    # listes en ligne \begin{enumerate*}[label=(\alph*)] : (a) … (b) … sur une même ligne
    def en_ligne(m):
        style = m.group(1) or "alph"
        items = [x.strip() for x in re.split(r"\\item(?![a-zA-Z])", m.group(2))[1:]]
        lab = (lambda k: "abcdefghij"[k]) if style == "alph" else (lambda k: ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"][k])
        return "\\quad ".join("\\textbf{(%s)}~%s" % (lab(k), x) for k, x in enumerate(items))
    t = re.sub(r"\\begin\{enumerate\*\}(?:\[label=\(\\(alph|roman)\*\)\])?(.*?)\\end\{enumerate\*\}", en_ligne, t, flags=re.S)
    t = re.sub(r"\\begin\{multline\*\}(.*?)\\end\{multline\*\}", lambda m: "\\[\\begin{gathered}" + m.group(1) + "\\end{gathered}\\]", t, flags=re.S)
    t = re.sub(r"\\textsc\{([^{}]*)\}", lambda m: m.group(1).upper(), t)
    t = re.sub(r"\\textsf\{([^{}]*)\}", r"\1", t)
    t = re.sub(r"\\(newpage|clearpage)(?![a-zA-Z])", "", t)
    t = re.sub(r"\\begin\{gather\*\}(.*?)\\end\{gather\*\}", lambda m: "\\[\\begin{gathered}" + m.group(1) + "\\end{gathered}\\]", t, flags=re.S)
    # numérotation du livre : 1) 2)… au premier niveau, a) b)… au second (listes etapes et questions du site)
    t = re.sub(r"\\begin\{enumerate\}\[label=\\alph\*\)\]", r"\\begin{questions}", t)
    out, pile, i = [], [], 0
    for m in re.finditer(r"\\(begin|end)\{(enumerate|questions)\}", t):
        out.append(t[i:m.start()])
        if m.group(1) == "begin":
            nom = m.group(2) if m.group(2) == "questions" else ("etapes" if "etapes" not in pile else "questions")
            pile.append(nom)
            out.append("\\begin{%s}" % nom)
        else:
            out.append("\\end{%s}" % pile.pop())
        i = m.end()
    out.append(t[i:])
    t = "".join(out)
    t = re.sub(r"\\begin\{proof\}(\[([^\]]*)\])?", lambda m: "\\begin{demo}[%s]" % (m.group(2) or "Démonstration"), t).replace("\\end{proof}", "\\end{demo}")
    t = re.sub(r"\\begin\{remarque\}(\[([^\]]*)\])?\s*", lambda m: "\\par\\textbf{Remarque%s.}~" % (" (%s)" % m.group(2) if m.group(2) else ""), t)
    t = t.replace("\\end{remarque}", "\\par ")
    t = re.sub(r"\\begin\{exemple\}(\[([^\]]*)\])?", lambda m: "\\begin{exemple}[{Exemple corrigé%s}]" % (" – " + m.group(2) if m.group(2) else ""), t)
    t = re.sub(r"\\begin\{methode\}(\[([^\]]*)\])?", lambda m: "\\begin{methode}[{Méthode%s}]" % (" – " + m.group(2) if m.group(2) else ""), t)
    t = re.sub(r"\\begin\{attention\}(\[([^\]]*)\])?", lambda m: "\\begin{attention}[{Erreur fréquente%s}]" % (" – " + m.group(2) if m.group(2) else ""), t)
    t = t.replace("\\begin{objectifs}", "\\begin{objectifs}[Objectifs du chapitre]")
    t = t.replace("\\begin{resume}", "\\begin{retenir}[L’essentiel du chapitre]").replace("\\end{resume}", "\\end{retenir}")
    t = t.replace("\\begin{histoire}", "\\begin{savais}[Un peu d’histoire]").replace("\\end{histoire}", "\\end{savais}")
    t = re.sub(r"\\solution(?![a-zA-Z])\s*", r"\\par\\textbf{Solution.}~", t)
    t = re.sub(r"\\qu\{((?:[^{}]|\{[^{}]*\})*)\}\s*", r"\\par\\textbf{\1}~", t)
    # puces à étiquette du livre, \item[(A1)] : étiquette en gras en tête de l'élément
    t = re.sub(r"\\item\[(.+?)\]\s", lambda m: "\\item \\textbf{%s}~" % m.group(1), t)
    t = re.sub(r"\\serie\{[^}]*\}", "", t)
    t = re.sub(r"\\label\{[^}]*\}", "", t)
    t = re.sub(r"\\markboth\{[^}]*\}\{[^}]*\}", "", t)
    t = re.sub(r"\\(eq)?ref\{([^}]*)\}", lambda m: ("(%s)" if m.group(1) else "%s") % num[m.group(2)], t)
    t = re.sub(r"\\setlength\{\\\w+\}\{[^}]*\}", "", t)
    return t


PREAMBULE = r"""\usepackage{amsmath,amssymb}
\usepackage{tikz}
\usetikzlibrary{arrows.meta,calc,patterns,decorations.pathreplacing,positioning}
"""


def convertir(livre, part, titre):
    """Convertit un livre dans la partie `part` de courses/L1.js (les autres parties sont gardées)."""
    num = etiquettes(livre)
    sty = lire(os.path.join(livre, "univ.sty"))
    optionnelles(sty)
    pre = PREAMBULE + "\n".join(re.findall(r"\\definecolor\{\w+\}\{HTML\}\{\w+\}", sty)) + "\n"
    notations = sty[sty.index("% Notations") if "% Notations" in sty else sty.index("\\newcommand{\\R}"):]
    notations = "\n".join(l for l in notations.splitlines()
                          if re.match(r"\\(newcommand|renewcommand\{\\(leq|geq|le|ge)\}|DeclareMathOperator)", l))
    pre += notations.replace("\\let\\th\\relax", "") + "\n"
    main_tex = lire(os.path.join(livre, "main.tex"))
    chaps = re.findall(r"\\include\{(ch\d\d-[\w-]+)\}", main_tex)
    tmp = tempfile.mkdtemp(prefix="manuel-l1-")
    try:
        for n, f in enumerate(chaps, 1):
            cours, corr = chapitre(lire(os.path.join(livre, f + ".tex")), n, num)
            ecrire(os.path.join(tmp, "n%d.tex" % n), commun(cours, num))
            ecrire(os.path.join(tmp, "k%d.tex" % n), commun(corr, num))
        form = re.sub(r"(?<!\\)%.*", "", lire(os.path.join(livre, "formulaire.tex")))
        form = form[form.index("\n", form.index("\\chapter{")):]
        form = re.sub(r"\\markboth\{[^}]*\}\{[^}]*\}", "", form)
        form = re.sub(r"^\s*\{\\small\s*", "", form.strip())
        form = re.sub(r"\}\s*$", "", form)
        ecrire(os.path.join(tmp, "annexes.tex"), "\\annexe{Formulaire}{Annexe}\n" + commun(form, num))
        ecrire(os.path.join(tmp, "main.tex"), pre + "\\begin{document}\n" + "".join("\\input{n%d}\n" % n for n in range(1, len(chaps) + 1)) + "\\end{document}\n")
        extra = []
        fa = os.path.join(ICI, "alts", CLASSE + ".json")
        if os.path.exists(fa):
            ecrire(os.path.join(tmp, "alts.json"), json.dumps(json.loads(lire(fa)).get(part, {}), ensure_ascii=False))
            extra = ["--alts", os.path.join(tmp, "alts.json")]
        r = subprocess.run([sys.executable, "-I", os.path.join(ICI, "tex2course.py"), tmp, CLASSE, part,
                            "--num-fichier", "--titre-partie", titre, "--detailles"] + extra, cwd=ROOT)
        if r.returncode:
            sys.exit("échec de la conversion : " + titre)
    finally:
        if "--garder" in sys.argv:
            print("copie gardée :", tmp)
        else:
            shutil.rmtree(tmp, ignore_errors=True)


def main():
    livres = [a for a in sys.argv[1:] if not a.startswith("--")]
    js = os.path.join(ROOT, "courses", CLASSE + ".js")
    if os.path.exists(js):
        os.remove(js)
    convertir(livres[0], "ana", "Analyse")
    if len(livres) > 1:
        convertir(livres[1], "alg", "Algèbre")
        return
    # sans le livre d'algèbre : partie annoncée, pas encore en ligne
    s = lire(js)
    data = json.loads(s[s.index("]=") + 2:len(s.rstrip().rstrip(";"))])
    data["alg"] = {"chapters": [], "titre": "Algèbre", "bientot": True}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    ecrire(js, "window.COURSES=window.COURSES||{};window.COURSES[" + json.dumps(CLASSE) + "]=" + body + ";\n")
    print("Algèbre : annoncée (bientôt disponible)")


if __name__ == "__main__":
    main()
