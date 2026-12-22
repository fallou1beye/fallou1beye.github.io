/* Génère une page HTML statique par chapitre (cours/<classe>/<chapitre>.html), une page par classe
   (cours/<classe>/index.html), puis sitemap.xml. Les moteurs de recherche lisent ainsi chaque cours
   à sa propre adresse, sans JavaScript.

   À relancer après toute modification des cours (courses/*.js, corr-*.js) ou de la boutique :
     npm run pages
   Le domaine vient du fichier CNAME. Chrome est utilisé (via Playwright) pour appliquer
   les corrigés détaillés exactement comme le fait la page des cours. */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url);
const P = f => new URL(f, ROOT);
const lire = f => readFileSync(P(f), "utf8");
const SITE = "https://" + lire("CNAME").trim().replace(/\/+$/, "");
const AUJ = new Date().toISOString().slice(0, 10);
const CLASSES = ["6e", "5e", "4e", "3e", "2nde S", "1re S1", "1re S2", "Tle S1", "Tle S2", "L1"];
/* Université : pas de « programme du Sénégal » ; le cours suit le programme de la classe (L1 : Analyse, Algèbre) */
const UNIV = c => /^[LM]\d$/.test(c);
const programme = c => UNIV(c) ? "programme de première année d’université" : "programme du Sénégal";
const PARTIE = { num: "activités numériques", geo: "activités géométriques" };
const PARTIE_COURT = { num: "Numérique", geo: "Géométrie" };
/* Parties d'une classe : num et geo pour le collège ; celles du manuel complet ailleurs (alg, ana, geo, stat, ann),
   avec leur intitulé (champ « titre » de courses/<classe>.js) */
const parties = c => Object.keys(COURSES[c] || {}).filter(p => COURSES[c][p] && Array.isArray(COURSES[c][p].chapters));
/* parties annoncées mais pas encore en ligne (champ « bientot » de courses/<classe>.js, ex. l'algèbre de L1) */
const bientot = c => parties(c).filter(p => COURSES[c][p].bientot);
const intitule = (c, p) => (COURSES[c][p] && COURSES[c][p].titre) || PARTIE[p] || p;
const court = (c, p) => (COURSES[c][p] && COURSES[c][p].titre) || PARTIE_COURT[p] || p;
const minus = s => s.charAt(0).toLowerCase() + s.slice(1);

const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const SPEC = { "𝔻": "d", "ℚ": "q", "ℝ": "r", "ℕ": "n", "ℤ": "z", "ℂ": "c", "’": "-", "'": "-" };
const slug = t => String(t).replace(/[𝔻ℚℝℕℤℂ’']/gu, c => SPEC[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
const dossier = c => slug(c); /* « 2nde S » -> « 2nde-s » */

/* ---------- Données ---------- */
global.window = { COURSES: {}, CORR: {} };
for (const c of CLASSES) require(fileURLToPath(P("courses/" + c + ".js")));
for (const c of CLASSES) { const f = "corr-" + c + ".js"; if (existsSync(P(f))) require(fileURLToPath(P(f))); }
const { COURSES, CORR } = global.window;
const SHOP = JSON.parse(lire("donnees/boutique.json"));
/* un manuel complet par classe (champ « prix » propre, sinon prix commun) */
const manuel = c => (SHOP.manuels || []).find(m => m.classe === c);
/* manuel d’un chapitre : celui de sa partie quand la classe en a plusieurs (L1 : Algèbre, Analyse), sinon celui de la classe */
const manuelDe = (c, p) => (SHOP.manuels || []).find(m => m.classe === c && m.sujet && minus(m.sujet) === minus(intitule(c, p))) || manuel(c);
/* tous les manuels en vente d’une classe (L1 : Analyse, Algèbre) */
const manuelsEnVente = c => (SHOP.manuels || []).filter(m => m.classe === c && String(m.lien || "").startsWith("https://"));
const prixManuel = m => Number(m.prix) > 0 ? Number(m.prix) : SHOP.prix_manuel;
const prix = n => Number(n).toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + " F";

/* ---------- Gabarit : en-tête et pied de cours.html ---------- */
const base = lire("cours.html");
const [, avantMain] = base.match(/^([\s\S]*?)<main /);
const [, apresMain] = base.match(/<\/main>([\s\S]*)$/);
/* liens relatifs -> remontent de deux dossiers (cours/<classe>/) */
const remonte = html => html.replace(/\b(href|src)="(?!https?:|#|mailto:|data:|\/)([^"]+)"/g, (_, a, u) => `${a}="../../${u}"`);
const tete = remonte(avantMain).replace(/<script id="redirClasse">.*?<\/script>\n?/s, "");
const pied = remonte(apresMain).replace(/<script type="application\/json" id="courseIndex">.*?<\/script>\n?/s, "");

function page({ titre, description, chemin, contenu, jsonld }) {
  const url = SITE + "/" + chemin;
  let h = tete
    .replace(/<title>.*?<\/title>/, `<title>${esc(titre)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(titre)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(description)}">`)
    .replace("</head>", `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>\n</head>`);
  return h + `<main id="contenu" tabindex="-1">\n${contenu}\n</main>` + pied;
}

/* ---------- Chapitres ---------- */
/* titre en texte simple : les formules des titres (\(\mathbb{C}\), \(n\)) servent aussi dans <title>, les liens et
   les adresses, où MathJax ne passe pas */
const BB = { N: "ℕ", Z: "ℤ", D: "𝔻", Q: "ℚ", R: "ℝ", C: "ℂ" };
const texte = t => t.replace(/\\\((.*?)\\\)/g, (_, m) => m
  .replace(/\\mathbb\{?([A-Z])\}?/g, (_, l) => BB[l] || l)
  .replace(/\\[a-zA-Z]+\s*/g, "").replace(/[{}]/g, ""));
const pages = []; /* { classe, partie, n, titre, fichier, html } */
for (const c of CLASSES) for (const p of parties(c)) {
  const d = COURSES[c] && COURSES[c][p]; if (!d) continue;
  d.chapters.forEach(ch => {
    const titre = texte((ch.title || ch.label.replace(/^[^·]+ · /, "")).trim());
    pages.push({ classe: c, partie: p, n: ch.n, annexe: !ch.n, titre, label: ch.label ? texte(ch.label) : `Chapitre ${ch.n} · ${titre}`, html: ch.html });
  });
}
/* noms de fichiers uniques dans chaque classe */
for (const c of CLASSES) {
  const vus = new Set();
  pages.filter(x => x.classe === c).forEach(x => {
    let f = slug(x.titre); if (x.annexe && PARTIE_COURT[x.partie]) f += "-" + slug(PARTIE_COURT[x.partie]);
    while (vus.has(f)) f += "-" + slug(court(c, x.partie)); /* L1 : formulaire.html (Analyse), formulaire-algebre.html */
    vus.add(f); x.fichier = f + ".html";
  });
}

/* Corrigés détaillés et tableaux : même traitement que la page des cours (js/site.js, mk et applyOv) */
const nav = await chromium.launch({ channel: "chrome" });
const onglet = await nav.newPage();
await onglet.setContent("<!DOCTYPE html><div id=b></div>");
for (const x of pages) {
  x.html = await onglet.evaluate(({ html, ov }) => {
    const b = document.getElementById("b"); b.innerHTML = html;
    if (ov) b.querySelectorAll(".cb-exo").forEach(e => {
      const t = e.querySelector(".cb-t"), m = t && t.textContent.match(/(\d+\.\d+)/); if (!m || !ov[m[1]]) return;
      const nx = e.nextElementSibling;
      if (nx && nx.classList.contains("corr-one")) { const z = nx.querySelector(".cxb1"); if (z) z.innerHTML = ov[m[1]]; }
    });
    b.querySelectorAll("img").forEach(i => { i.setAttribute("decoding", "async"); i.setAttribute("loading", "lazy"); });
    /* en-têtes de tableau : portée explicite pour les lecteurs d'écran (ligne d'en-têtes -> col, sinon row) */
    b.querySelectorAll("th:not([scope])").forEach(th => {
      const tr = th.parentElement;
      th.setAttribute("scope", th.closest("thead") || [...tr.children].every(c => c.tagName === "TH") ? "col" : "row");
    });
    b.querySelectorAll("table").forEach(t => { if (!t.parentElement.classList.contains("tw")) { const w = document.createElement("div"); w.className = "tw"; t.replaceWith(w); w.appendChild(t); } });
    return b.innerHTML;
  }, { html: x.html, ov: CORR[x.classe + "|" + x.partie] || null });
  /* phrase de description : premier objectif du chapitre, sinon phrase générique */
  x.objectif = await onglet.evaluate(html => {
    const d = document.createElement("div"); d.innerHTML = html;
    const li = d.querySelector(".cb-obj li"); return li ? li.textContent.replace(/\s+/g, " ").trim() : "";
  }, x.html);
}
await nav.close();

/* ---------- Écriture ---------- */
const sortie = P("cours/");
rmSync(sortie, { recursive: true, force: true });
const lien = (c, f) => `../${dossier(c)}/${f}`;
const sitemap = [["", "1.0"], ["cours.html", "0.9"], ["manuels.html", "0.9"]];

for (const c of CLASSES) {
  const liste = pages.filter(x => x.classe === c);
  if (!liste.length) continue;
  mkdirSync(new URL(dossier(c) + "/", sortie), { recursive: true });
  let octets = 0; /* poids des pages de la classe, annoncé à côté du bouton « Lire hors connexion » */

  liste.forEach((x, i) => {
    const prec = liste[i - 1], suiv = liste[i + 1], m = manuelDe(c, x.partie);
    const libelle = x.annexe ? x.titre : `Chapitre ${x.n} : ${x.titre}`;
    /* titre le plus complet qui tient en 70 caractères (au-delà, Google le coupe) */
    const titre = (x.annexe
      ? [`${x.titre}, maths ${c} (${minus(court(c, x.partie))}) – JolofMaths`, `${x.titre}, maths ${c} – JolofMaths`, `${x.titre}, maths ${c}`]
      : [`${x.titre} : cours et exercices corrigés, maths ${c} – JolofMaths`, `${x.titre} : cours et exercices, maths ${c} – JolofMaths`, `${x.titre} : cours de maths ${c} – JolofMaths`, `${x.titre}, maths ${c} – JolofMaths`, `${x.titre}, maths ${c}`])
      .find(t => t.length <= 70) || x.titre.slice(0, 70);
    const objectif = x.objectif ? " Objectif : " + x.objectif.replace(/\.$/, "") + "." : "";
    let description = `Cours de maths ${c} (${minus(intitule(c, x.partie))}), ${programme(c)} : ${x.titre.charAt(0).toLowerCase() + x.titre.slice(1)}, avec exemples et exercices corrigés pas à pas.${objectif}`;
    if (description.length > 300) description = description.slice(0, 297).replace(/\s+\S*$/, "") + "…";
    const chemin = `cours/${dossier(c)}/${x.fichier}`;
    const achat = m && String(m.lien || "").startsWith("https://")
      ? `<aside class="card chap-manuel" aria-label="Manuel PDF">
  <div><strong>${m.sujet ? `Le cours d’${esc(m.sujet)} de ${esc(c)} en PDF` : `Tout le programme de ${esc(c)} en PDF`}</strong><p class="meta">${m.sujet ? `Le manuel complet d’${esc(m.sujet)}, ${esc(c)}` : `Le manuel complet de maths ${esc(c)}`}${m.pages ? ` : ${m.pages} pages` : ""}, avec les corrigés détaillés de tous les exercices.</p></div>
  <span class="price">${prix(prixManuel(m))}</span>
  <a class="btn btn-primary" href="${esc(m.lien)}" target="_blank" rel="noopener">Acheter le manuel<span class="sr"> (nouvel onglet)</span></a>
</aside>` : "";
    const contenu = `<article class="sec chapitre" aria-labelledby="t-chap">
  <nav class="fil" aria-label="Fil d’Ariane"><a href="../../index.html">Accueil</a> · <a href="index.html">Cours de ${esc(c)}</a> · ${esc(court(c, x.partie))}</nav>
  <h1 id="t-chap">${esc(x.titre)}</h1>
  <p class="intro">Maths ${esc(c)}, ${esc(minus(intitule(c, x.partie)))}${x.annexe ? "" : `, chapitre ${x.n}`}. ${UNIV(c) ? "Première année d’université." : "Programme du Sénégal."}</p>
  <div class="chbody">
${x.html}
  </div>
  ${achat}
  <nav class="chap-suite" aria-label="Chapitres voisins">
    ${prec ? `<a class="btn btn-ghost" href="${prec.fichier}" rel="prev"><span class="sr">Précédent : </span>${esc(prec.titre)}</a>` : "<span></span>"}
    ${suiv ? `<a class="btn btn-ghost" href="${suiv.fichier}" rel="next"><span class="sr">Suivant : </span>${esc(suiv.titre)}</a>` : "<span></span>"}
  </nav>
</article>`;
    const jsonld = { "@context": "https://schema.org", "@graph": [
      { "@type": "LearningResource", name: x.titre, headline: libelle, description, url: SITE + "/" + chemin, inLanguage: "fr",
        learningResourceType: x.annexe ? "Formulaire" : "Cours", educationalLevel: c, isAccessibleForFree: true,
        teaches: x.objectif || x.titre, about: { "@type": "Thing", name: "Mathématiques" },
        educationalAlignment: { "@type": "AlignmentObject", alignmentType: "educationalLevel", educationalFramework: UNIV(c) ? "Programme de mathématiques de première année d’université" : "Programme officiel de mathématiques du Sénégal", targetName: c },
        publisher: { "@type": "Organization", name: "JolofMaths", url: SITE + "/" } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Cours de " + c, item: `${SITE}/cours/${dossier(c)}/` },
        { "@type": "ListItem", position: 3, name: x.titre, item: SITE + "/" + chemin }] }] };
    const html = page({ titre, description, chemin, contenu, jsonld, maths: true }).replace(/[ 	]+$/gm, "");
    octets += Buffer.byteLength(html);
    writeFileSync(new URL(dossier(c) + "/" + x.fichier, sortie), html);
    sitemap.push([chemin, x.annexe ? "0.5" : "0.8"]);
  });

  /* page de la classe */
  const bloc = p => {
    const l = liste.filter(x => x.partie === p); if (!l.length) return "";
    const tous = l.every(x => x.annexe);
    return `<section class="card classe-partie" aria-labelledby="t-${p}">
    <h2 id="t-${p}">${esc(intitule(c, p).charAt(0).toUpperCase() + intitule(c, p).slice(1))}</h2>
    <ol class="classe-chap"${!tous && l[0].n > 1 ? ` start="${l[0].n}"` : ""}>${l.map(x => `<li${x.annexe ? ' class="annexe"' : ""}><a href="${x.fichier}">${esc(x.titre)}</a></li>`).join("")}</ol>
  </section>`;
  };
  const achatClasse = manuelsEnVente(c).map(mc => `<p class="meta classe-manuel">${mc.sujet ? `Le manuel d’${esc(mc.sujet)} de ${esc(c)}` : `Le manuel complet de ${esc(c)}`} en PDF${mc.pages ? ` (${mc.pages} pages)` : ""} : <a href="${esc(mc.lien)}" target="_blank" rel="noopener">acheter pour ${prix(prixManuel(mc))}<span class="sr"> (nouvel onglet)</span></a></p>`).join("");
  const n = liste.filter(x => !x.annexe).length;
  const pleines = parties(c).filter(p => liste.some(x => x.partie === p));
  const aVenir = bientot(c);
  const Maj = p => intitule(c, p).charAt(0).toUpperCase() + intitule(c, p).slice(1);
  const blocAVenir = p => `<section class="card classe-partie soon" aria-labelledby="t-${p}">
    <h2 id="t-${p}">${esc(Maj(p))}</h2>
    <p>Bientôt disponible : le cours d’${esc(minus(intitule(c, p)))} de ${esc(c)} n’est pas encore en ligne.</p>${(mp => mp ? `
    <p class="meta classe-manuel">Le manuel PDF d’${esc(mp.sujet)} est déjà disponible${mp.pages ? ` (${mp.pages} pages)` : ""} : <a href="${esc(mp.lien)}" target="_blank" rel="noopener">acheter pour ${prix(prixManuel(mp))}<span class="sr"> (nouvel onglet)</span></a></p>` : "")(manuelsEnVente(c).find(m => m.sujet && minus(m.sujet) === minus(intitule(c, p))))}
  </section>`;
  const chemin = `cours/${dossier(c)}/`;
  const noms = parties(c).filter(p => liste.some(x => x.partie === p && !x.annexe)).map(p => minus(intitule(c, p)));
  const description = `Cours de maths ${c} en accès libre, ${programme(c)} : ${n} chapitres (${noms.slice(0, -1).join(", ")}${noms.length > 1 ? " et " : ""}${noms[noms.length - 1]}), avec exemples, exercices corrigés et formulaires.`;
  const contenu = `<section class="sec chapitre" aria-labelledby="t-classe">
  <nav class="fil" aria-label="Fil d’Ariane"><a href="../../index.html">Accueil</a> · <a href="../../cours.html">Cours</a> · ${esc(c)}</nav>
  <h1 id="t-classe">Cours de maths ${esc(c)}</h1>
  <p class="intro">${n} chapitres en accès libre, dans l’ordre du ${programme(c)}. Chaque chapitre contient le cours, des exemples et des exercices corrigés pas à pas.</p>
  ${pleines.length + aVenir.length > 1 ? `<nav class="classe-sommaire" aria-label="Parties du programme"><ul>${pleines.concat(aVenir).map(p => { const k = liste.filter(x => x.partie === p && !x.annexe).length; return `<li><a class="chip" href="#t-${p}">${esc(intitule(c, p).charAt(0).toUpperCase() + intitule(c, p).slice(1))}${k ? ` <span class="nb">${k}</span>` : ""}</a></li>`; }).join("")}</ul></nav>` : ""}
  <div class="classe-horsligne" data-horsligne hidden><button type="button" class="btn btn-ghost" data-enregistrer>Lire hors connexion</button><span class="meta" data-hl-etat aria-live="polite">Enregistre les ${liste.length} pages de ${esc(c)} sur ton appareil (environ ${Math.max(1, Math.round(octets / 1e5) / 10).toLocaleString("fr-FR")} Mo).</span></div>
  <div class="grid classe-parties" data-n="${pleines.length + aVenir.length}">${pleines.map(bloc).join("")}${aVenir.map(blocAVenir).join("")}</div>
  ${achatClasse}
  <div id="pdfsClasse" class="classe-pdfs" data-classe="${esc(c)}" hidden></div>
</section>`;
  const jsonld = { "@context": "https://schema.org", "@type": "ItemList", name: "Cours de maths " + c, url: SITE + "/" + chemin,
    itemListElement: liste.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.titre, url: `${SITE}/cours/${dossier(c)}/${x.fichier}` })) };
  writeFileSync(new URL(dossier(c) + "/index.html", sortie), page({ titre: UNIV(c) ? `Cours de maths ${c} en ligne, exercices corrigés – JolofMaths` : `Cours de maths ${c} en ligne, programme du Sénégal – JolofMaths`, description, chemin, contenu, jsonld, maths: false }).replace(/[ 	]+$/gm, ""));
  sitemap.splice(3, 0, [chemin, "0.9"]);
}

/* ---------- 404.html : adresse inconnue (GitHub Pages la sert pour toute page absente) ----------
   Elle peut s'afficher à n'importe quelle profondeur : liens absolus depuis la racine. */
const absolu = html => html.replace(/\b(href|src)="(?!https?:|#|mailto:|data:|\/)([^"]+)"/g, (_, a, u) => `${a}="/${u}"`);
const tete404 = absolu(avantMain).replace(/<script id="redirClasse">.*?<\/script>\n?/s, "")
  .replace(/<title>.*?<\/title>/, "<title>Page introuvable – JolofMaths</title>")
  .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="Cette page n’existe pas ou a changé d’adresse. Retrouve les cours de maths JolofMaths par classe.">\n<meta name="robots" content="noindex">')
  .replace(/<link rel="canonical" href="[^"]*">\n?/, "").replace(/<meta property="og:url" content="[^"]*">\n?/, "");
const pied404 = absolu(apresMain).replace(/<script type="application\/json" id="courseIndex">.*?<\/script>\n?/s, "");
writeFileSync(P("404.html"), tete404 + `<main id="contenu" tabindex="-1">
<section class="sec chapitre" aria-labelledby="t-404">
  <h1 id="t-404">Page introuvable</h1>
  <p class="intro">Cette page n’existe pas ou a changé d’adresse. Choisis ta classe pour retrouver le cours :</p>
  <ul class="introuvable-classes">${CLASSES.filter(c => pages.some(x => x.classe === c)).map(c => `<li><a class="btn" href="/cours/${dossier(c)}/">${esc(c)}</a></li>`).join("")}</ul>
  <p><a class="btn btn-primary" href="/">Retour à l’accueil</a> <a class="btn btn-ghost" href="/manuels.html">Manuels PDF</a></p>
</section>
</main>` + pied404);

/* ---------- hors-ligne.html : affichée par l'application quand une page n'est pas enregistrée et qu'il n'y a pas de réseau ---------- */
const horsLigne = lire("tools/hors-ligne-contenu.html").replace(/^<!--.*?-->\n/s, "");
const [, mainHL, scriptHL] = horsLigne.match(/^(<main[\s\S]*?<\/main>)\n([\s\S]*)$/);
writeFileSync(P("hors-ligne.html"), tete404
  .replace("<title>Page introuvable – JolofMaths</title>", "<title>Pas de connexion – JolofMaths</title>")
  .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="Pas de connexion internet : les cours déjà ouverts ou enregistrés restent lisibles.">')
  + mainHL + pied404.replace("</body>", scriptHL.trimEnd() + "\n</body>"));

/* ---------- sitemap.xml ---------- */
writeFileSync(P("sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map(([u, pr]) => `  <url><loc>${SITE}/${u}</loc><lastmod>${AUJ}</lastmod><priority>${pr}</priority></url>`).join("\n")}
</urlset>
`);
console.log(`${pages.length} pages de chapitre, ${CLASSES.length} pages de classe, sitemap.xml (${sitemap.length} adresses) pour ${SITE}`);
