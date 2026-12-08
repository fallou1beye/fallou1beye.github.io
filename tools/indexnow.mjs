/* Prévient Bing (et Yandex, Seznam…) des pages du site via IndexNow, sans attendre leur passage.
   Lancé tout seul après chaque publication (.github/workflows/indexnow.yml), ou à la main :
     npm run indexnow
   La clé est le nom du fichier <clé>.txt à la racine du site (il contient la clé elle-même). */
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("..", import.meta.url);
const lire = f => readFileSync(new URL(f, ROOT), "utf8");
const host = lire("CNAME").trim();
const cle = readdirSync(ROOT).map(f => f.match(/^([0-9a-f]{32})\.txt$/)).find(Boolean)?.[1];
if (!cle) throw new Error("Fichier de clé IndexNow (<32 caractères hexadécimaux>.txt) introuvable à la racine");
if (lire(cle + ".txt").trim() !== cle) throw new Error("Le fichier de clé ne contient pas la clé");
const urlList = [...lire("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).filter(u => new URL(u).host === host);

const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: cle, keyLocation: `https://${host}/${cle}.txt`, urlList }),
});
console.log(`IndexNow : ${urlList.length} adresses envoyées pour ${host} → HTTP ${r.status}`);
/* 200 / 202 : reçu. 403 : clé non trouvée en ligne (attendre la publication). 422 : adresses hors du domaine. */
if (![200, 202].includes(r.status)) { console.error(await r.text()); process.exit(1); }
