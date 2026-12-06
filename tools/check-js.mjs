// Vérifie la syntaxe de tous les scripts du site (node --check), l'absence de secrets évidents
// et la cohérence de la liste des PDF (pdfs/pdfs.js) avec les fichiers présents.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import vm from "node:vm";

const files = ["js/site.js", "pdfs/pdfs.js", ...readdirSync(".").filter(f => /^corr-.*\.js$/.test(f)), ...readdirSync("courses").map(f => "courses/" + f)];
let bad = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { bad++; console.error(`✘ ${f}\n${e.stderr}`); }
  const src = readFileSync(f, "utf8");
  if (/(api[_-]?key|secret|password)\s*[:=]\s*["'][^"']{8,}/i.test(src)) { bad++; console.error(`✘ ${f} : secret potentiel`); }
}
console.log(`${files.length - bad}/${files.length} scripts valides`);

/* ---- PDF ---- */
const CLASSES = ["6e", "5e", "4e", "3e", "2nde S", "1ère S", "Tle S", "L1", "L2", "L3", "M1", "M2"];
const ctx = { window: {} };
vm.runInNewContext(readFileSync("pdfs/pdfs.js", "utf8"), ctx);
const list = ctx.window.PDFS;
let pdfBad = 0;
const err = m => { pdfBad++; console.error("✘ pdfs/pdfs.js : " + m); };
if (!Array.isArray(list)) err("window.PDFS doit être une liste [ … ]");
else list.forEach((d, i) => {
  const at = `entrée ${i + 1}${d && d.titre ? ` (« ${d.titre} »)` : ""}`;
  if (!d || !d.fichier || !d.titre || !d.classe) return err(`${at} : « fichier », « titre » et « classe » sont obligatoires`);
  if (!CLASSES.includes(d.classe)) err(`${at} : classe « ${d.classe} » inconnue (attendu : ${CLASSES.join(", ")})`);
  if (d.partie && !["num", "geo"].includes(d.partie)) err(`${at} : partie « ${d.partie} » inconnue (« num » ou « geo »)`);
  if (/[\\/]|\.\./.test(d.fichier)) err(`${at} : « fichier » doit être un simple nom de fichier, sans dossier`);
  const p = "pdfs/" + d.fichier;
  if (!existsSync(p)) return err(`${at} : fichier ${p} introuvable`);
  const head = readFileSync(p).subarray(0, 5).toString("latin1");
  if (head !== "%PDF-") err(`${at} : ${p} n'est pas un PDF valide`);
  const mo = statSync(p).size / 1048576;
  if (mo > 20) console.warn(`⚠ ${p} pèse ${mo.toFixed(1)} Mo : lourd à télécharger sur mobile`);
});
const listed = new Set((list || []).map(d => d && d.fichier));
for (const f of readdirSync("pdfs").filter(f => /\.pdf$/i.test(f) && !listed.has(f))) console.warn(`⚠ pdfs/${f} n'est pas déclaré dans pdfs/pdfs.js (il ne s'affichera pas)`);
console.log(`${(list || []).length - pdfBad}/${(list || []).length} PDF déclarés valides`);
process.exit(bad || pdfBad ? 1 : 0);
