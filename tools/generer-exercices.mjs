// Générateur d'exercices : l'IA lit un chapitre du site (cours/<classe>/<chapitre>.html), rédige une série
// d'exercices corrigés dans le même style, puis un second appel refait les calculs et signale les erreurs.
// Usage : node tools/generer-exercices.mjs --classe 3e --chapitre "thalès" [--nombre 5] [--difficulte moyen]
//                                          [--consigne "contexte : marché"] [--sortie exercices-ia]
//         sans --chapitre : affiche les chapitres de la classe.
// La clé API est lue dans l'environnement (ANTHROPIC_API_KEY) : ne jamais l'écrire dans un fichier du dépôt.
// Mode d'emploi depuis GitHub : ADMIN.md, « Créer des exercices avec l'IA ».
import Anthropic from "@anthropic-ai/sdk";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { parseArgs } from "node:util";

const MODELE = "claude-opus-5-6";
const PRIX = { entree: 4, sortie: 20 }; // dollars par million de jetons
const RACINE = fileURLToPath(new URL("..", import.meta.url));
const NIVEAUX = {
  facile: "application directe du cours, une seule notion par question",
  moyen: "difficulté progressive, de l'application directe au petit problème",
  difficile: "problèmes à plusieurs étapes et questions de recherche",
  examen: "exercices longs à questions enchaînées, dans l'esprit des sujets d'examen sénégalais (BFEM, baccalauréat)",
};

/* ---- Chapitres du site ---- */
const simple = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const decode = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const HORS_CHAPITRE = /^(index|formulaire|devoirs?-type|memento|corrige-|baccalaureat-|les-sujets-|sujet-d-|comment-utiliser)/;

export function chapitres(classe) {
  const dossier = join(RACINE, "cours", simple(classe).replace(/ /g, "-"));
  return readdirSync(dossier).filter(f => f.endsWith(".html") && !HORS_CHAPITRE.test(f)).map(f => {
    const html = readFileSync(join(dossier, f), "utf8");
    const titre = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, f])[1].replace(/<[^>]+>/g, ""));
    return { titre, slug: f.slice(0, -5), html };
  });
}

export function trouver(liste, demande) {
  const q = simple(demande);
  const exact = liste.filter(c => simple(c.titre) === q || simple(c.slug) === q);
  if (exact.length) return exact;
  return liste.filter(c => q.split(" ").every(m => (simple(c.titre) + " " + simple(c.slug)).includes(m)));
}

export function texteDuCours(html) {
  const debut = html.indexOf('<div class="chbody">');
  if (debut < 0) throw new Error("contenu du chapitre introuvable");
  const fin = html.search(/<aside|<nav class="chap-suite"/);
  return decode(html.slice(debut, fin > debut ? fin : undefined)
    .replace(/<(svg|script|style)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<\/(p|div|li|h\d|tr|summary)>|<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

/* ---- Appels à l'IA ---- */
const objet = properties => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const texte = description => ({ type: "string", description });
const SCHEMA_SERIE = objet({
  exercices: { type: "array", items: objet({
    titre: texte("Titre court, sans numéro"),
    enonce: texte("Énoncé complet, paragraphes et questions séparés par une ligne vide"),
    correction: texte("Correction détaillée, étape par étape, paragraphes séparés par une ligne vide"),
  }) },
});
const SCHEMA_CONTROLE = objet({
  controles: { type: "array", items: objet({
    numero: { type: "integer", description: "Numéro de l'exercice, à partir de 1" },
    correct: { type: "boolean" },
    probleme: texte("L'erreur et la bonne réponse, ou une chaîne vide si tout est correct"),
  }) },
});
const FORMAT = `Format des textes : texte simple en français. Toute formule est en LaTeX entre \\( et \\) (ou \\[ et \\] si elle est seule sur sa ligne), avec des commandes lisibles par MathJax. Hors des formules : aucune commande LaTeX, aucun HTML, aucun Markdown. La virgule décimale s'écrit {,} dans une formule.`;

const SYSTEME_SERIE = `Tu rédiges des exercices de mathématiques pour JolofMaths, un site sénégalais de cours conformes au programme du Sénégal. Un enseignant relit et distribue ce que tu écris.

On te donne un chapitre du site. Il fixe le programme, le vocabulaire, les notations, les méthodes et la façon de s'adresser à l'élève.
- N'utilise que des notions de ce chapitre ou des classes précédentes.
- Écris des exercices nouveaux, pas ceux du chapitre avec d'autres nombres.
- Choisis des données qui donnent des résultats cohérents et raisonnables. Quand un problème a un contexte, prends-le dans la vie au Sénégal, sans forcer.
- L'élève n'a pas de figure sous les yeux : l'énoncé donne tout ce qu'il faut pour la tracer ou s'en passer.
- La correction traite chaque question, justifie chaque étape avec les propriétés du cours et donne clairement le résultat.

${FORMAT}`;

const SYSTEME_CONTROLE = `Tu contrôles des exercices de mathématiques avant leur distribution à des élèves. Pour chaque exercice, résous d'abord l'énoncé toi-même, puis compare avec la correction fournie. Déclare l'exercice incorrect si un résultat est faux, si une justification ne tient pas, si une question n'est pas traitée, ou si l'énoncé est ambigu, contradictoire ou incomplet. Ne signale pas les simples questions de style. Rends un contrôle par exercice, dans l'ordre.

${FORMAT}`;

async function demander(client, compteur, { system, contenu, schema }) {
  for (let essai = 1; ; essai++) {
    const reponse = await client.beta.messages.stream({
      model: MODELE,
      max_tokens: 64000,
      // si le modèle refuse à tort une demande, l'API la confie d'elle-même à un autre modèle
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: contenu }],
    }).finalMessage();
    const u = reponse.usage;
    compteur.entree += u.input_tokens + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    compteur.sortie += u.output_tokens;
    if (reponse.stop_reason === "end_turn") {
      const bloc = reponse.content.filter(b => b.type === "text").at(-1);
      if (bloc) return JSON.parse(bloc.text);
    }
    if (reponse.stop_reason !== "schema_enforcement_failed" || essai === 2) throw new Error(`réponse inutilisable de l'IA (${reponse.stop_reason})`);
  }
}

export async function generer({ classe, chapitre, nombre, difficulte, consigne }, client = new Anthropic()) {
  const compteur = { entree: 0, sortie: 0 };
  const { exercices } = await demander(client, compteur, {
    system: SYSTEME_SERIE,
    schema: SCHEMA_SERIE,
    contenu: `<chapitre classe="${classe}" titre="${chapitre.titre}">\n${texteDuCours(chapitre.html)}\n</chapitre>\n\n`
      + `Rédige exactement ${nombre} exercice(s) corrigé(s) sur ce chapitre.\nDifficulté : ${difficulte} (${NIVEAUX[difficulte]}).`
      + (consigne ? `\nDemande de l'enseignant : ${consigne}` : ""),
  });
  if (!exercices.length) throw new Error("l'IA n'a rendu aucun exercice");
  // un contrôle en échec ne fait pas perdre la série : elle est rendue avec la mention « non contrôlé »
  let controles = [];
  try {
    ({ controles } = await demander(client, compteur, {
      system: SYSTEME_CONTROLE,
      schema: SCHEMA_CONTROLE,
      contenu: `Classe : ${classe}. Chapitre : ${chapitre.titre}.\n\n` + exercices.map((e, i) =>
        `<exercice numero="${i + 1}">\n<enonce>\n${e.enonce}\n</enonce>\n<correction>\n${e.correction}\n</correction>\n</exercice>`).join("\n\n"),
    }));
  } catch (e) { console.error(`⚠ Contrôle des corrigés impossible : ${e.message}`); }
  return {
    classe, difficulte, chapitre: chapitre.titre,
    exercices: exercices.map((e, i) => {
      const c = controles.find(x => x.numero === i + 1);
      return { ...e, alerte: !c ? "Corrigé non contrôlé." : c.correct ? "" : c.probleme || "Erreur signalée sans précision." };
    }),
    cout: (compteur.entree * PRIX.entree + compteur.sortie * PRIX.sortie) / 1e6,
  };
}

/* ---- Mise en forme ---- */
// découpe un texte en morceaux { t: "texte" | "ligne" | "bloc", v }
const morceaux = s => s.split(/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/).filter(Boolean).map(v =>
  v.startsWith("\\(") ? { t: "ligne", v: v.slice(2, -2).trim() } : v.startsWith("\\[") ? { t: "bloc", v: v.slice(2, -2).trim() } : { t: "texte", v });
const mettre = (s, regles) => morceaux(s).map(m => regles[m.t](m.v)).join("");
const paragraphes = v => v.replace(/\s*\n\s*/g, "\n\n"); // un simple retour à la ligne se perdrait en Markdown et en LaTeX
const echHtml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ENSEMBLES = { "ℕ": "N", "ℤ": "Z", "𝔻": "D", "ℚ": "Q", "ℝ": "R", "ℂ": "C" }; // absents de LaTeX hors formule
const TEX = { "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };

const enMd = s => mettre(s, {
  texte: v => paragraphes(v).replace(/([\\`*_[\]#$])/g, "\\$1").replace(/</g, "&lt;"),
  ligne: v => "$`" + v.replace(/\s+/g, " ") + "`$",
  bloc: v => "\n\n```math\n" + v + "\n```\n\n",
});
const enHtml = s => s.split(/\n\s*\n/).map(p => "<p>" + mettre(p, {
  texte: v => echHtml(v).replace(/\n/g, "<br>"), ligne: v => `\\(${echHtml(v)}\\)`, bloc: v => `\\[${echHtml(v)}\\]`,
}) + "</p>").join("\n");
const enTex = s => mettre(s, {
  texte: v => paragraphes(v).replace(/[\\~^&%$#_{}]/g, c => TEX[c] || "\\" + c).replace(/€/g, "\\texteuro{}").replace(/[ℕℤ𝔻ℚℝℂ]/gu, c => `\\(\\mathbb{${ENSEMBLES[c]}}\\)`), ligne: v => `\\(${v}\\)`, bloc: v => `\\[${v}\\]`,
});

export function markdown(s) {
  const alertes = s.exercices.filter(e => e.alerte).length;
  return `# ${enMd(s.chapitre)} – ${s.classe}\n\n`
    + (alertes ? `> [!WARNING]\n> ${alertes} exercice(s) à vérifier : voir les remarques ci-dessous.\n\n` : "")
    + s.exercices.map((e, i) => `## Exercice ${i + 1} – ${enMd(e.titre)}\n\n${enMd(e.enonce)}\n\n`
      + (e.alerte ? `**⚠ À vérifier :** ${enMd(e.alerte)}\n\n` : "")
      + `<details><summary>Voir la correction</summary>\n\n${enMd(e.correction)}\n\n</details>\n`).join("\n")
    + `\n---\nCoût estimé : ${s.cout.toFixed(2).replace(".", ",")} $. Relis chaque exercice avant de le distribuer.\n`;
}

export function pageHtml(s, corrige) {
  const titre = `${s.chapitre} – ${s.classe}`;
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echHtml(titre)}${corrige ? " (corrigé)" : ""}</title>
<script>MathJax = { tex: { inlineMath: [["\\\\(", "\\\\)"]] } };</script>
<script async src="https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"></script>
<style>body{font:12pt/1.55 Georgia,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#111;background:#fff}
h1{font-size:1.5em;border-bottom:2px solid #0a2a24;padding-bottom:.3em}h2{font-size:1.1em;margin-top:1.6em;break-after:avoid}
.corr{border-left:3px solid #0a7a5a;padding-left:1em}.alerte{border:2px solid #b00;padding:.2em .8em;color:#900}
mjx-container[display]{overflow-x:auto;overflow-y:hidden}@page{margin:2cm}@media print{body{margin:0;max-width:none;padding:0}}</style></head>
<body><h1>${echHtml(titre)}</h1><p>JolofMaths – ${corrige ? "Corrigé" : "Série d’exercices"}</p>
${s.exercices.map((e, i) => `<h2>Exercice ${i + 1} – ${enHtml(e.titre).replace(/<\/?p>/g, "")}</h2>
${enHtml(e.enonce)}${corrige ? `\n${e.alerte ? `<div class="alerte"><strong>À vérifier :</strong> ${enHtml(e.alerte)}</div>\n` : ""}<div class="corr"><strong>Correction</strong>\n${enHtml(e.correction)}</div>` : ""}`).join("\n")}
</body></html>
`;
}

export function latex(s) {
  return `\\documentclass[12pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[french]{babel}
\\usepackage{amsmath,amssymb,textcomp,geometry}
\\geometry{margin=2cm}
\\title{${enTex(s.chapitre)} -- ${enTex(s.classe)}}
\\author{JolofMaths}\\date{}
\\begin{document}
\\maketitle
${s.exercices.map((e, i) => `\\section*{Exercice ${i + 1} -- ${enTex(e.titre)}}\n${enTex(e.enonce)}`).join("\n\n")}

\\newpage
\\begin{center}\\Large\\bfseries Corrigés\\end{center}
${s.exercices.map((e, i) => `\\section*{Exercice ${i + 1}}\n${e.alerte ? `\\textbf{À VÉRIFIER :} ${enTex(e.alerte)}\n\n` : ""}${enTex(e.correction)}`).join("\n\n")}
\\end{document}
`;
}

/* ---- Ligne de commande ---- */
const resume = t => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t); };

async function principal() {
  const { values: o } = parseArgs({ options: {
    classe: { type: "string", default: "" }, chapitre: { type: "string", default: "" }, nombre: { type: "string", default: "5" },
    difficulte: { type: "string", default: "moyen" }, consigne: { type: "string", default: "" }, sortie: { type: "string", default: "exercices-ia" },
  } });
  const classes = readdirSync(join(RACINE, "cours"));
  if (!classes.includes(simple(o.classe).replace(/ /g, "-"))) throw new Error(`classe « ${o.classe} » inconnue. Classes : ${classes.join(", ")}`);
  const nombre = Number(o.nombre);
  if (!Number.isInteger(nombre) || nombre < 1 || nombre > 10) throw new Error("le nombre d'exercices va de 1 à 10");
  if (!Object.hasOwn(NIVEAUX, o.difficulte)) throw new Error(`difficulté inconnue. Choix : ${Object.keys(NIVEAUX).join(", ")}`);

  const liste = chapitres(o.classe);
  if (!o.chapitre.trim()) {
    const t = `Chapitres de ${o.classe} :\n\n${liste.map(c => "- " + c.titre).join("\n")}\n`;
    console.log(t); resume(t); return;
  }
  const trouves = trouver(liste, o.chapitre);
  if (trouves.length !== 1) throw new Error(`${trouves.length ? "plusieurs chapitres correspondent" : "aucun chapitre ne correspond"} à « ${o.chapitre} ». Choisis parmi :\n\n${(trouves.length ? trouves : liste).map(c => "- " + c.titre).join("\n")}`);
  if (process.env.GITHUB_ACTIONS && !process.env.ANTHROPIC_API_KEY) throw new Error("la clé ANTHROPIC_API_KEY manque : ajoute-la dans Settings → Secrets and variables → Actions");

  console.log(`Rédaction de ${nombre} exercice(s) : ${trouves[0].titre} (${o.classe}, ${o.difficulte})…`);
  const serie = await generer({ classe: o.classe, chapitre: trouves[0], nombre, difficulte: o.difficulte, consigne: o.consigne.trim() });
  mkdirSync(o.sortie, { recursive: true });
  const md = markdown(serie);
  for (const [f, t] of [["exercices.html", pageHtml(serie, false)], ["corrige.html", pageHtml(serie, true)], ["serie.tex", latex(serie)], ["serie.md", md]]) writeFileSync(join(o.sortie, f), t);
  resume(md);
  console.log(`${serie.exercices.length} exercice(s), dont ${serie.exercices.filter(e => e.alerte).length} à vérifier. Coût estimé : ${serie.cout.toFixed(2)} $. Fichiers dans ${o.sortie}/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch(e => {
  const m = e instanceof Anthropic.AuthenticationError ? "clé API refusée : vérifie ANTHROPIC_API_KEY"
    : e instanceof Anthropic.RateLimitError ? "trop de demandes pour l'instant : réessaie dans quelques minutes"
    : e instanceof Anthropic.APIConnectionError ? "impossible de joindre l'API de Claude"
    : e instanceof Anthropic.APIError ? `erreur de l'API (${e.status ?? "?"}) : ${e.message}` : e.message;
  console.error("✘ " + m); resume(`**Échec :** ${m}\n`); process.exitCode = 1;
});
