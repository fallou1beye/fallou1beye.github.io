/* Les six vidéos TikTok du chapitre « Second degré » (2nde S), d'après le document
   « Scripts TikTok : équations du second degré ». Chaque temps (beat) est une phrase de
   la voix off ; ses actions (do) s'affichent au début de la phrase, ou au mot w. */

const OUTRO = { s: "Le cours complet est gratuit sur falloubeye.com. Le lien est dans ma bio TikTok !" };

export const VIDEOS = [
  /* ===================== Cours 1/5 ===================== */
  {
    id: "1-forme-canonique", header: "2nde S, partie 1 sur 5", kicker: "Second degré, Maths 2nde S",
    hook: { title: "Résous cette équation sans discriminant.", math: "2x^2-12x+10=0",
      s: "Résous cette équation sans discriminant : 2x² moins 12x plus 10 égale 0." },
    scenes: [
      { title: "On factorise", beats: [
        { s: "D'abord, on met 2 en facteur.", do: [{ m: "2x^2-12x+10=0" }, { m: "\\gold{2}\\left[x^2-6x+5\\right]=0", w: "facteur", id: "f" }] },
        { s: "Il reste x² moins 6x plus 5.", do: [{ pulse: "f" }, { chip: "on factorise par $a = 2$" }] },
      ] },
      { title: "Le geste clé", beats: [
        { s: "Maintenant, regarde x² moins 6x : c'est le début du carré de x moins 3.", do: [{ m: "x^2\\gold{-6x}", cls: "grand" }, { m: "(x-3)^2=x^2\\gold{-6x}\\cor{+9}", w: "carré", id: "c" }] },
        { s: "Mais ce carré donne aussi un plus 9, donc on enlève 9.", do: [{ m: "x^2-6x=(x-3)^2\\cor{-9}", w: "enlève", id: "r" }, { box: "r", w: "enlève" }, { chip: "la moitié de 6, c'est 3, et $3^2 = 9$", w: "plus" }] },
      ] },
      { title: "La forme canonique", beats: [
        { s: "On obtient x moins 3 au carré, moins 9, plus 5, c'est-à-dire moins 4.", do: [{ m: "x^2-6x+5=(x-3)^2-9+5" }, { m: "x^2-6x+5=(x-3)^2\\gold{-4}", w: "c'est-à-dire" }] },
        { s: "Voilà la forme canonique : 2 facteur de x moins 3 au carré, moins 4.", do: [{ m: "2\\left[(x-3)^2-4\\right]=0", cls: "grand", id: "fc", w: "forme" }, { box: "fc", w: "2" }, { chip: "forme canonique", kind: "menthe", w: "forme" }] },
      ] },
      { title: "On résout", beats: [
        { s: "Et l'équation devient facile : x moins 3 au carré égale 4.", do: [{ m: "(x-3)^2=4" }] },
        { s: "Donc x moins 3 vaut 2 ou moins 2.", do: [{ m: "x-3=2\\quad\\text{ou}\\quad x-3=-2" }] },
        { s: "Les solutions sont 5 et 1.", do: [{ m: "x=\\gold{5}\\quad\\text{ou}\\quad x=\\gold{1}", id: "s", cls: "grand" }, { box: "s", w: "5" },
          { fig: { type: "plot", w: 760, h: 330, xr: [-0.6, 6.6], yr: [-8.8, 4], ticks: [1, 3, 5], curves: [{ f: "2*(x-3)**2-8", a: 0.75, b: 5.25, color: "#6cb8ff" }], pts: [{ x: 1, y: 0, label: "1", dx: -34 }, { x: 5, y: 0, label: "5", dx: 34 }] } }] },
      ] },
      { title: "À retenir", beats: [
        { s: "Retiens le geste : la moitié du coefficient de x, puis on enlève son carré.", do: [{ m: "x^2+bx=\\left(x+\\gold{\\tfrac{b}{2}}\\right)^2\\cor{-\\left(\\tfrac{b}{2}\\right)^2}", id: "g", cls: "grand" }, { box: "g", w: "moitié" }, { chip: "la moitié, puis on enlève son carré", w: "enlève" }] },
      ] },
    ],
  },

  /* ===================== Cours 2/5 ===================== */
  {
    id: "2-discriminant", header: "2nde S, partie 2 sur 5", kicker: "Second degré, Maths 2nde S",
    hook: { title: "Cette erreur de signe te coûte tout l'exercice.", math: "\\Delta=b^2-4ac", s: "Cette erreur de signe te coûte tout l'exercice." },
    scenes: [
      { title: "Les coefficients", beats: [
        { s: "On résout 2x² moins 5x moins 3 égale 0.", do: [{ m: "2x^2-5x-3=0", cls: "grand" }] },
        { s: "On note a égale 2, b égale moins 5, c égale moins 3, avec les signes.", do: [{ m: "\\blu{a=2}", w: "a" }, { m: "\\cor{b=-5}", w: "b" }, { m: "\\mnt{c=-3}", w: "c" }, { chip: "on garde les signes !", w: "signes" }] },
      ] },
      { title: "Le discriminant", beats: [
        { s: "Delta, c'est b² moins 4ac.", do: [{ m: "\\Delta=b^2-4ac", cls: "grand" }] },
        { s: "b² donne 25.", do: [{ m: "b^2=(-5)^2=25" }] },
        { s: "Attention ici : moins 4 fois 2 fois moins 3, ça fait plus 24, pas moins 24.", do: [{ m: "-4\\times2\\times(-3)=\\gold{+24}", w: "moins", id: "p" }, { chip: "moins par moins donne plus", kind: "corail", w: "attention" }, { box: "p", w: "plus" }] },
        { s: "Delta vaut 49, sa racine est 7.", do: [{ m: "\\Delta=25+24=49=\\gold{7}^2", id: "d" }, { chip: "$\\sqrt{49} = 7$", kind: "menthe", w: "racine" }] },
      ] },
      { title: "Les solutions", gap: 20, beats: [
        { s: "Les solutions sont moins b, plus ou moins 7, sur 2a.", do: [{ m: "x=\\dfrac{-b\\pm\\sqrt{\\Delta}}{2a}", cls: "grand" }] },
        { s: "Moins b, c'est plus 5.", do: [{ chip: "$-b = -(-5) = +5$" }] },
        { s: "On trouve 5 moins 7 sur 4, soit moins un demi,", do: [{ m: "x_1=\\dfrac{5-7}{4}=\\gold{-\\dfrac12}" }] },
        { s: "et 5 plus 7 sur 4, soit 3.", do: [{ m: "x_2=\\dfrac{5+7}{4}=\\gold{3}" },
          { fig: { type: "plot", w: 720, h: 250, xr: [-1.6, 4.4], yr: [-6.5, 5], ticks: [-0.5, 3], curves: [{ f: "2*x*x-5*x-3", a: -1.15, b: 3.65, color: "#6cb8ff" }], pts: [{ x: -0.5, y: 0, label: "−1/2", dx: -56 }, { x: 3, y: 0, label: "3", dx: 34 }] }, w: "3" }] },
      ] },
      { title: "À retenir", top: 470, beats: [
        { s: "Si delta est positif, il y a deux solutions.", do: [{ fig: { type: "trio" } }, { show: "t1" }] },
        { s: "S'il est nul, une seule.", do: [{ show: "t2" }] },
        { s: "S'il est négatif, aucune solution réelle.", do: [{ show: "t3" }, { chip: "le signe de $\\Delta$ donne le nombre de solutions", w: "réelle" }] },
      ] },
    ],
  },

  /* ===================== Cours 3/5 ===================== */
  {
    id: "3-somme-produit", header: "2nde S, partie 3 sur 5", kicker: "Second degré, Maths 2nde S",
    hook: { title: "Trouve les deux solutions en 5 secondes.", math: "3x^2-7x+4=0", s: "Trouve les deux solutions en 5 secondes." },
    scenes: [
      { title: "Sans delta", beats: [
        { s: "3x² moins 7x plus 4 égale 0. Ne calcule pas delta.", do: [{ m: "\\blu{3}x^2\\cor{-7}x+\\mnt{4}=0", cls: "grand" }, { fig: { type: "timer" } }, { show: "go", w: "ne" }, { chip: "pas de $\\Delta$ !", kind: "corail", w: "ne" }] },
        { s: "Additionne les coefficients : 3 moins 7 plus 4, ça fait 0.", do: [{ m: "\\blu{3}\\cor{-7}+\\mnt{4}=0", w: "3" }] },
        { s: "Quand la somme est nulle, 1 est solution.", do: [{ m: "x_1=\\gold{1}", id: "x1", w: "1" }, { box: "x1", w: "solution" }] },
      ] },
      { title: "Et l'autre ?", beats: [
        { s: "Et l'autre ? Le produit des racines vaut toujours c sur a, ici 4 tiers.", do: [{ m: "x_1\\times x_2=\\dfrac{c}{a}=\\dfrac{4}{3}", w: "produit" }] },
        { s: "Comme la première est 1, la deuxième est 4 tiers.", do: [{ m: "1\\times x_2=\\dfrac43\\ \\Rightarrow\\ x_2=\\gold{\\dfrac43}", id: "x2", w: "deuxième" }, { box: "x2", w: "4" }] },
        { s: "On vérifie avec la somme, qui vaut moins b sur a : 1 plus 4 tiers, ça fait bien 7 tiers.", do: [{ m: "x_1+x_2=-\\dfrac{b}{a}=\\dfrac73", w: "somme" }, { m: "1+\\dfrac43=\\dfrac73\\ \\mnt{\\checkmark}", w: "1" }, { chip: "vérifié !", kind: "menthe", w: "bien" }] },
      ] },
      { title: "Deuxième astuce", top: 470, beats: [
        { s: "Deuxième astuce : si a moins b plus c égale 0, alors moins 1 est solution, et l'autre est moins c sur a.", do: [
          { fig: { type: "duo", items: ["$a+b+c=0$<br>racines<br>$\\gold{1}$ et $\\gold{\\dfrac{c}{a}}$", "$a-b+c=0$<br>racines<br>$\\gold{-1}$ et $\\gold{-\\dfrac{c}{a}}$"] } }, { show: "d1" }, { show: "d2", w: "si" }] },
      ] },
      { title: "À retenir", beats: [
        { s: "Avant de calculer delta, teste toujours 1 et moins 1.", do: [{ m: "\\text{teste } x=\\gold{1} \\text{ et } x=\\gold{-1}", id: "t", cls: "grand" }, { box: "t", w: "teste" }, { chip: "avant de calculer $\\Delta$", w: "1" }] },
      ] },
    ],
  },

  /* ===================== Cours 4/5 ===================== */
  {
    id: "4-equation-bicarree", header: "2nde S, partie 4 sur 5", kicker: "Second degré, Maths 2nde S",
    hook: { title: "Une équation de degré 4 en classe de seconde ? Oui.", math: "x^4-5x^2+4=0", s: "Une équation de degré 4 en classe de seconde ? Oui." },
    scenes: [
      { title: "Le changement de variable", beats: [
        { s: "Et tu sais déjà la résoudre : x puissance 4, moins 5x², plus 4, égale 0.", do: [{ m: "x^4-5x^2+4=0", cls: "grand", w: "x" }] },
        { s: "On pose grand X égale x².", do: [{ m: "\\gold{X=x^2}\\ ,\\ \\text{avec } X\\ge0", w: "pose" }] },
        { s: "Alors x puissance 4 devient grand X au carré.", do: [{ m: "x^4=\\left(x^2\\right)^2=\\gold{X^2}" }] },
        { s: "On obtient grand X² moins 5 grand X plus 4 égale 0.", do: [{ m: "X^2-5X+4=0", id: "e", cls: "grand" }, { box: "e", w: "égale" }, { chip: "une équation du second degré !", kind: "menthe", w: "égale" }] },
      ] },
      { title: "On résout en X", beats: [
        { s: "1 moins 5 plus 4 égale 0, donc 1 est racine, et l'autre est 4.", do: [{ m: "1-5+4=0" }, { m: "X=\\gold{1}\\quad\\text{ou}\\quad X=\\gold{4}", w: "donc", id: "X" }, { chip: "l'autre racine : $\\dfrac{c}{a} = 4$", w: "l'autre" }] },
      ] },
      { title: "Retour à x", gap: 22, beats: [
        { s: "Attention, ce n'est pas fini : on cherche petit x.", do: [{ chip: "on cherche $x$, pas $X$", kind: "corail" }, { m: "x^2=1\\quad\\text{ou}\\quad x^2=4", w: "cherche" }] },
        { s: "x² égale 1 donne 1 et moins 1.", do: [{ m: "x=1\\quad\\text{ou}\\quad x=-1", cls: "petit" }] },
        { s: "x² égale 4 donne 2 et moins 2.", do: [{ m: "x=2\\quad\\text{ou}\\quad x=-2", cls: "petit" }] },
        { s: "Il y a donc quatre solutions.", do: [{ m: "S=\\{\\gold{-2\\,;\\,-1\\,;\\,1\\,;\\,2}\\}", id: "S" }, { box: "S", w: "quatre" },
          { fig: { type: "plot", w: 700, h: 260, xr: [-2.7, 2.7], yr: [-2.6, 5.5], ticks: [-2, -1, 1, 2], curves: [{ f: "x**4-5*x*x+4", a: -2.28, b: 2.28, color: "#6cb8ff", w: 5 }], pts: [-2, -1, 1, 2].map(x => ({ x, y: 0, r: 11 })) } }] },
      ] },
      { title: "À retenir", beats: [
        { s: "Et si tu trouves un grand X négatif, tu l'élimines, car un carré n'est jamais négatif.", do: [{ m: "X<0", id: "n", cls: "grand" }, { strike: "n", w: "élimines" }, { m: "x^2\\ge0", w: "carré", cls: "grand" }, { chip: "un carré n'est jamais négatif", w: "carré" }] },
      ] },
    ],
  },

  /* ===================== Cours 5/5 ===================== */
  {
    id: "5-signe-inequation", header: "2nde S, partie 5 sur 5", kicker: "Second degré, Maths 2nde S",
    hook: { title: "À l'intérieur ou à l'extérieur des racines ?", math: "-2x^2+5x+3\\ge0", s: "À l'intérieur ou à l'extérieur des racines ? Voici comment ne plus jamais hésiter." },
    scenes: [
      { title: "Les racines", beats: [
        { s: "On résout moins 2x² plus 5x plus 3, supérieur ou égal à 0.", do: [{ m: "-2x^2+5x+3\\ge0", cls: "grand" }] },
        { s: "On cherche d'abord les racines. Delta vaut 49, et on trouve moins un demi et 3.", do: [{ m: "\\Delta=25+24=49", w: "delta" }, { m: "x_1=\\gold{-\\tfrac12}\\quad\\text{et}\\quad x_2=\\gold{3}", w: "trouve" }] },
      ] },
      { title: "La règle", beats: [
        { s: "Maintenant, la règle : à l'extérieur des racines, le trinôme a le signe de a.", do: [{ txt: "à l'extérieur des racines : **signe de $a$**", w: "extérieur" }] },
        { s: "Entre les racines, il a le signe contraire.", do: [{ txt: "entre les racines : **signe contraire**" }] },
        { s: "Ici a vaut moins 2, donc négatif à l'extérieur, et positif entre les deux.", do: [{ chip: "$a = -2 < 0$", kind: "corail" },
          { fig: { type: "plot", w: 760, h: 380, mt: 10, xr: [-1.6, 4.1], yr: [-6.5, 7], ticks: [-0.5, 3], curves: [{ f: "-2*x*x+5*x+3", a: -1.25, b: 3.75, color: "#ffffff", w: 5 }],
            segs: [{ x1: -1.5, y1: 0, x2: -0.5, y2: 0, color: "#ff7b6e", step: "neg" }, { x1: 3, y1: 0, x2: 4, y2: 0, color: "#ff7b6e", step: "neg" }, { x1: -0.5, y1: 0, x2: 3, y2: 0, color: "#4fd69c", step: "pos" }],
            fills: [{ f: "-2*x*x+5*x+3", a: -0.5, b: 3, color: "#4fd69c", step: "pos" }],
            texts: [{ x: -1.05, y: 1.1, t: "−", color: "#ff7b6e", size: 70, step: "neg" }, { x: 3.55, y: 1.1, t: "−", color: "#ff7b6e", size: 70, step: "neg" }, { x: 1.25, y: 2.2, t: "+", color: "#4fd69c", size: 70, step: "pos" }],
            pts: [{ x: -0.5, y: 0, label: "−1/2", r: 11, pos: "t", dx: -62 }, { x: 3, y: 0, label: "3", r: 11, pos: "t", dx: 40 }] }, w: "ici" }, { show: "neg", w: "négatif" }, { show: "pos", w: "positif" }] },
      ] },
      { title: "On conclut", top: 450, beats: [
        { s: "On veut positif ou nul : on garde l'intervalle entre moins un demi et 3.", do: [{ fig: { type: "signs" } }, { show: "s1" }, { show: "s0", at: .2 }, { show: "s2", w: "positif" }, { m: "S=\\left[-\\tfrac12\\,;\\,3\\right]", id: "S", cls: "grand", w: "garde" }, { box: "S", w: "entre" }] },
        { s: "Les crochets sont fermés, parce que l'inégalité est large et que le trinôme s'annule en ces deux valeurs.", do: [{ chip: "$\\ge$ : l'inégalité est large, crochets fermés", w: "crochets" }] },
      ] },
    ],
  },

  /* ===================== Exercice corrigé ===================== */
  {
    id: "6-exercice-parametre-m", header: "2nde S, exercice corrigé", kicker: "Exercice corrigé, Maths 2nde S",
    hook: { title: "Il y a une lettre en trop dans cette équation.", math: "x^2+(\\cor{m}-1)x+\\cor{m}+2=0", size: 72, s: "Il y a une lettre en trop dans cette équation." },
    scenes: [
      { title: "L'énoncé", top: 400, beats: [
        { s: "L'inconnue, c'est x.", do: [{ fig: { type: "card", html: "Pour quelles valeurs du réel $\\cor{m}$ l'équation<div style='text-align:center;margin:18px 0'>$x^2+(\\cor{m}-1)x+\\cor{m}+2=0$</div>admet-elle une **racine double** ? Calcule alors cette racine." } }] },
        { s: "La lettre m, c'est un paramètre : un nombre qu'on doit choisir.", do: [{ chip: "$m$ est un paramètre : un nombre à choisir", kind: "corail", w: "paramètre" }] },
        { s: "On veut que l'équation ait une racine double. Mets pause et essaie.", hold: 2.2, do: [{ fig: { type: "pause" }, w: "mets" }] },
      ] },
      { title: "Racine double", beats: [
        { s: "Racine double, ça veut dire une seule chose : delta égale 0.", do: [{ m: "\\Delta=0", id: "d", cls: "grand", w: "delta" }, { box: "d", w: "0" }] },
        { s: "On repère les coefficients : a vaut 1, b vaut m moins 1, c vaut m plus 2.", do: [{ m: "\\blu{a=1}", w: "a" }, { m: "\\cor{b=m-1}", w: "b" }, { m: "\\mnt{c=m+2}", w: "c" }] },
      ] },
      { title: "On calcule delta", gap: 26, beats: [
        { s: "Delta, c'est m moins 1 au carré, moins 4 fois m plus 2.", do: [{ m: "\\Delta=(m-1)^2-4(m+2)" }] },
        { s: "Attention, le moins 4 multiplie toute la parenthèse.", do: [{ chip: "le $-4$ multiplie toute la parenthèse", kind: "corail" }] },
        { s: "On développe : m² moins 2m plus 1, moins 4m, moins 8.", do: [{ m: "\\Delta=m^2-2m+1\\gold{-4m-8}", w: "m²" }] },
        { s: "Ça donne m² moins 6m moins 7.", do: [{ m: "\\Delta=m^2-6m-7", id: "D", cls: "grand" }, { box: "D", w: "m²" }] },
      ] },
      { title: "On trouve m", beats: [
        { s: "On résout m² moins 6m moins 7 égale 0.", do: [{ m: "m^2-6m-7=0" }] },
        { s: "On teste moins 1 : 1 plus 6 moins 7, ça fait 0.", do: [{ m: "(-1)^2-6(-1)-7=1+6-7=0", cls: "petit", w: "1" }] },
        { s: "Donc moins 1 est racine, et l'autre est 7, car leur produit vaut moins 7.", do: [{ m: "m=\\gold{-1}\\quad\\text{ou}\\quad m=\\gold{7}", id: "m", cls: "grand" }, { box: "m", w: "7" }, { chip: "produit des racines : $\\dfrac{c}{a} = -7$", w: "produit" }] },
      ] },
      { title: "La racine double", gap: 22, beats: [
        { s: "Il reste à trouver la racine double : c'est moins b sur 2a.", do: [{ m: "x_0=-\\dfrac{b}{2a}", cls: "grand" }] },
        { s: "Pour m égale 7, b vaut 6, donc la racine est moins 3.", do: [{ m: "m=7:\\ x^2+6x+9=0,\\ x_0=\\gold{-3}", cls: "petit" }] },
        { s: "Pour m égale moins 1, b vaut moins 2, donc la racine est 1.", do: [{ m: "m=-1:\\ x^2-2x+1=0,\\ x_0=\\gold{1}", cls: "petit" },
          { fig: { type: "plot", w: 760, h: 280, xr: [-5.6, 3.6], yr: [-1.2, 5], ticks: [-3, 1], curves: [{ f: "(x+3)**2", a: -5.2, b: -0.8, color: "#6cb8ff", w: 5 }, { f: "(x-1)**2", a: -1.2, b: 3.2, color: "#ff7b6e", w: 5 }], pts: [{ x: -3, y: 0, label: "−3" }, { x: 1, y: 0, label: "1" }] } }] },
        { s: "N'oublie pas cette dernière étape : l'énoncé la demande.", do: [{ chip: "l'énoncé demande aussi la racine" }] },
      ] },
    ],
  },
];

for (const v of VIDEOS) v.outro = OUTRO;
