"""Met en ligne le manuel complet de Terminale (chapitres chapNN.tex, sujets de bac) avec tools/manuel2course.py.

Usage :
    python -I tools/manuel-tle2course.py <dossier_du_livre> "Tle S1"

Le livre de Terminale nomme ses chapitres chap01.tex… et ajoute des parties (Probabilités, Courbes planes,
Approfondissements) et des annales (annales.tex, bacAAAA.tex). On en fait une copie temporaire au format attendu
par manuel2course.py (n1.tex…, \\input{memento}), puis les sujets de bac deviennent une partie « bac » du cours :
chaque sujet et chaque corrigé est une page.
"""
import importlib.util, json, os, re, shutil, subprocess, sys, tempfile

sys.stdout.reconfigure(encoding="utf-8")
ICI = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ICI)
spec = importlib.util.spec_from_file_location("manuel2course", os.path.join(ICI, "manuel2course.py"))
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)

CLES = (("probab", "prob"), ("algèbre", "alg"), ("analyse", "ana"), ("géom", "geo"), ("courbes", "courbes"),
        ("approf", "appro"), ("statist", "stat"), ("dénombr", "stat"))


def cle(titre):
    t = titre.lower()
    for mot, k in CLES:
        if t.startswith(mot):
            return k
    raise ValueError("partie inconnue : " + titre)


def annales(livre):
    """annales.tex avec les sujets insérés et ses macros (\\pts, \\entetebac, \\corrigebac) développées."""
    t = M.lire(os.path.join(livre, "annales.tex"))
    t = t[t.index("\\partie{"):]
    t = t[t.index("\\annexe{"):]  # après les définitions de macros (\corrigebac contient un \annexe)
    t = re.sub(r"\\input\{(bac\w+)\}", lambda m: M.lire(os.path.join(livre, m.group(1) + ".tex")), t)
    t = re.sub(r"\\corrigebac\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}", r"\\annexe{\1}{Corrigé}", t)
    t = re.sub(r"\\entetebac\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}\{([^}]*)\}\{([^}]*)\}",
               r"\\par\\noindent\\textbf{\1 -- Durée : \2 -- Coef. \3}\\par\\noindent\\textit{Énoncé de l'Office du Baccalauréat (UCAD).}\\par ", t)
    t = re.sub(r"\\pts\{([^}]*)\}", r" \\textit{(\1)}", t)
    t = re.sub(r"\\(begin|end)\{quote\}", "", t)
    # cellule sur deux lignes (tableau dans un tableau) : une seule ligne sur le site
    t = re.sub(r"\\begin\{tabular\}\{@\{\}c@\{\}\}(.*?)\\\\\s*(.*?)\\end\{tabular\}", r"\1 \2", t)
    t = t.replace("\\begin{align*}", "\\[\\begin{aligned}").replace("\\end{align*}", "\\end{aligned}\\]")
    t = re.sub(r"\s*\\textendash\{\}\s*", " – ", t)  # « Bac 2020 – 1er groupe »
    # titres des pages en texte simple (liens, adresses) : « 1er groupe », « 2e groupe »
    t = re.sub(r"\\annexe\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}",
               lambda m: "\\annexe{%s}" % re.sub(r"\\textsuperscript\{(\w+)\}", r"\1", m.group(1)), t)
    return t.replace("\\pgcd", "\\operatorname{PGCD}").replace("\\ppcm", "\\operatorname{PPCM}")


# Ordre des parties sur le site : celui du livre (à changer ici pour ranger autrement ; chapitres,
# exercices et corrigés sont alors renumérotés).
ORDRE = ("prob", "alg", "ana", "geo", "courbes", "appro")
TITRES = {"alg": "Algèbre"}  # titre court sur le site, comme en 1re


def ranger(livre, tmp):
    """Copie le livre dans tmp en rangeant les parties dans ORDRE et en renumérotant les chapitres (n1.tex…),
    exercices {k.n} et corrigés \\corr{k.n} compris. Renvoie le main.tex réécrit."""
    mt = M.lire(os.path.join(livre, "main.tex"))
    debut = mt.index("\\partie{")
    fin = mt.index("\\InputIfFileExists{annales}")
    blocs = {}
    for b in re.split(r"(?=\\partie\{)", mt[debut:fin]):
        if b.strip():
            titre = re.match(r"\\partie\{([^}]*)\}", b).group(1)
            blocs[cle(titre)] = (titre, re.findall(r"\\input\{chap(\d+)\}", b))
    assert set(blocs) == set(ORDRE), sorted(blocs)
    corps, num = "", 0
    for k in ORDRE:
        titre, chaps = blocs[k]
        corps += "\\partie{%s}\n" % TITRES.get(k, titre)
        for c in chaps:
            num += 1
            t = M.lire(os.path.join(livre, "chap%s.tex" % c))
            t = re.sub(r"(\\begin\{exercice\}\{|\\corr\{)%d\." % int(c), r"\g<1>%d." % num, t)
            M.ecrire(os.path.join(tmp, "n%d.tex" % num), t)
            corps += "\\input{n%d}\n" % num
    for f in os.listdir(livre):
        if f.endswith((".tex", ".sty")) and not re.fullmatch(r"chap\d+\.tex", f):
            shutil.copy(os.path.join(livre, f), os.path.join(tmp, f))
    return mt[:debut] + corps + mt[fin:]


def main():
    livre, classe = sys.argv[1:3]
    tmp = tempfile.mkdtemp(prefix="manuel-tle-")
    tmp2 = tempfile.mkdtemp(prefix="annales-tle-")
    try:
        mt = ranger(livre, tmp)
        mt = mt.replace("\\InputIfFileExists{memento}{}{}", "\\input{memento}")
        M.ecrire(os.path.join(tmp, "main.tex"), mt)
        M.cle = cle
        sys.argv = [sys.argv[0], tmp, classe]
        M.main()
        # sujets de bac : une partie « bac » faite uniquement de pages (annexes au sens de tex2course)
        M.ecrire(os.path.join(tmp2, "main.tex"), M.preambule(tmp, classe) + "\\begin{document}\n\\end{document}\n")
        M.ecrire(os.path.join(tmp2, "annexes.tex"), M.macros_texte(tmp)(annales(livre)))
        print("== Sujets de bac (bac)", flush=True)
        r = subprocess.run([sys.executable, "-I", os.path.join(ICI, "tex2course.py"), tmp2, classe, "bac",
                            "--titre-partie", "Sujets de bac", "--sans", "objectifs,activite", "--detailles"], cwd=ROOT)
        if r.returncode:
            sys.exit("échec de la conversion : sujets de bac")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(tmp2, ignore_errors=True)


if __name__ == "__main__":
    main()
