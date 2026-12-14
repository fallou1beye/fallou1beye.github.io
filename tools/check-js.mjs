// Vérifie la syntaxe de tous les scripts du site (node --check), l'absence de secrets évidents
// et la cohérence des données modifiables (donnees/*.json, éditées par Pages CMS) avec les fichiers présents.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";

const files = ["js/site.js", ...readdirSync(".").filter(f => /^corr-.*\.js$/.test(f)), ...readdirSync("courses").map(f => "courses/" + f)];
let bad = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { bad++; console.error(`✘ ${f}\n${e.stderr}`); }
  const src = readFileSync(f, "utf8");
  if (/(api[_-]?key|secret|password)\s*[:=]\s*["'][^"']{8,}/i.test(src)) { bad++; console.error(`✘ ${f} : secret potentiel`); }
  // formule MathJax qui contient une balise HTML (ex. \(<b>mot</b>\)) : MathJax ne la lit pas, le lecteur voit « \( … \) »
  const m = src.replace(/data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+/g, "").match(/\\\\\((?:(?!\\\\\)).){0,300}?<\/?[a-z][^>]*>(?:(?!\\\\\)).){0,300}?\\\\\)/);
  if (m) { bad++; console.error(`✘ ${f} : balise HTML dans une formule : ${m[0].slice(0, 80)}`); }
}
console.log(`${files.length - bad}/${files.length} scripts valides`);

/* ---- Données (donnees/*.json) ---- */
const CLASSES = ["6e", "5e", "4e", "3e", "2nde S", "1re S1", "1re S2", "Tle S1", "Tle S2", "L1", "L2", "L3", "M1", "M2"];
let dataBad = 0;
const fail = (f, m) => { dataBad++; console.error(`✘ ${f} : ${m}`); };
const load = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { fail(f, "JSON invalide (" + e.message + ")"); return undefined; } };
/* Pages CMS enregistre « /pdfs/x.pdf » ; on accepte aussi « pdfs/x.pdf » et « x.pdf ». */
const pdfName = v => { const s = String(v || "").replace(/^\/+/, "").replace(/^pdfs\//, ""); return /[\\/]|\.\./.test(s) ? null : s; };

const list = load("donnees/pdfs.json");
if (list !== undefined && !Array.isArray(list)) fail("donnees/pdfs.json", "doit être une liste [ … ]");
const listed = new Set();
(Array.isArray(list) ? list : []).forEach((d, i) => {
  const F = "donnees/pdfs.json", at = `entrée ${i + 1}${d && d.titre ? ` (« ${d.titre} »)` : ""}`;
  if (!d || !d.fichier || !d.titre || !d.classe) return fail(F, `${at} : « fichier », « titre » et « classe » sont obligatoires`);
  if (!CLASSES.includes(d.classe)) fail(F, `${at} : classe « ${d.classe} » inconnue (attendu : ${CLASSES.join(", ")})`);
  if (d.partie && !["num", "geo"].includes(d.partie)) fail(F, `${at} : partie « ${d.partie} » inconnue (« num » ou « geo »)`);
  const n = pdfName(d.fichier);
  if (!n) return fail(F, `${at} : « ${d.fichier} » doit être un fichier du dossier pdfs/`);
  listed.add(n);
  const p = "pdfs/" + n;
  if (!existsSync(p)) return fail(F, `${at} : fichier ${p} introuvable`);
  if (readFileSync(p).subarray(0, 5).toString("latin1") !== "%PDF-") fail(F, `${at} : ${p} n'est pas un PDF valide`);
  const mo = statSync(p).size / 1048576;
  if (mo > 20) console.warn(`⚠ ${p} pèse ${mo.toFixed(1)} Mo : lourd à télécharger sur mobile`);
});
for (const f of readdirSync("pdfs").filter(f => /\.pdf$/i.test(f) && !listed.has(f))) console.warn(`⚠ pdfs/${f} n'est pas déclaré dans donnees/pdfs.json (il ne s'affichera pas)`);
console.log(`${listed.size}/${Array.isArray(list) ? list.length : 0} PDF déclarés valides`);

const prof = load("donnees/profil.json");
if (prof !== undefined) {
  if (!prof || typeof prof !== "object" || Array.isArray(prof)) fail("donnees/profil.json", "doit être un objet { … }");
  else {
    for (const k of ["youtube", "instagram", "tiktok", "linkedin"]) if (prof[k] && !String(prof[k]).startsWith("https://")) fail("donnees/profil.json", `le lien « ${k} » doit commencer par https://`);
    if (prof.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(prof.email)) fail("donnees/profil.json", "e-mail invalide");
  }
}
const vids = load("donnees/videos.json");
if (vids !== undefined) {
  if (!Array.isArray(vids)) fail("donnees/videos.json", "doit être une liste [ … ]");
  else vids.forEach((v, i) => {
    if (!v || !v.titre) fail("donnees/videos.json", `vidéo ${i + 1} : titre obligatoire`);
    else if (v.lien && !String(v.lien).startsWith("https://")) fail("donnees/videos.json", `« ${v.titre} » : le lien doit commencer par https://`);
  });
}
const shop = load("donnees/boutique.json");
if (shop !== undefined) {
  const F = "donnees/boutique.json", lien = (u, at) => { if (u && !/^https:\/\/\S+$/.test(String(u).trim())) fail(F, `${at} : le lien de paiement doit commencer par https://`); };
  if (!shop || !Array.isArray(shop.manuels)) fail(F, "doit contenir la liste « manuels »");
  else {
    shop.manuels.forEach((m, i) => lien(m && m.lien, `manuel ${i + 1}${m && m.titre ? ` (« ${m.titre} »)` : ""}`));
    (shop.packs_classe || []).forEach(p => lien(p && p.lien, `pack ${p && p.classe}`));
    lien(shop.lien_pack_complet, "pack complet");
  }
}
if (!dataBad) console.log("Données donnees/*.json valides");
process.exit(bad || dataBad ? 1 : 0);

