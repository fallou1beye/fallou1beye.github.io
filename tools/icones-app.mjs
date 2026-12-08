// Génère les icônes de l'application (images/app/) à partir du logo ∂ du site.
// Usage : node tools/icones-app.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

mkdirSync("images/app", { recursive: true });
/* « arrondi » : icône normale (coins arrondis, comme favicon.svg) ;
   « masquable » : fond plein et ∂ plus petit, pour les formes imposées par Android (cercle, goutte…) */
const ICONES = [
  { f: "icone-192.png", t: 192, arrondi: true },
  { f: "icone-512.png", t: 512, arrondi: true },
  { f: "icone-masquable-512.png", t: 512, arrondi: false },
  { f: "icone-apple-180.png", t: 180, arrondi: false },
];
const nav = await chromium.launch({ channel: "chrome" });
const page = await nav.newPage();
for (const { f, t, arrondi } of ICONES) {
  const taille = arrondi ? 0.66 : 0.5;
  await page.setViewportSize({ width: t, height: t });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">
    <div style="width:${t}px;height:${t}px;display:grid;place-items:center;background:#0b302a;border-radius:${arrondi ? t * 0.22 : 0}px">
      <span style="font:700 ${t * taille}px/1 'Cambria Math',Georgia,serif;color:#ffc247;transform:translateY(-${t * 0.02}px)">∂</span>
    </div></body></html>`);
  await page.screenshot({ path: "images/app/" + f, omitBackground: true });
  console.log("images/app/" + f);
}
await nav.close();
