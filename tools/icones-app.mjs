// Génère les icônes de l'application (images/app/) à partir du logo du site (favicon.svg).
// Usage : node tools/icones-app.mjs
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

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
const svg = "data:image/svg+xml;base64," + readFileSync("favicon.svg").toString("base64");
for (const { f, t, arrondi } of ICONES) {
  /* arrondi : le logo tel quel ; masquable : fond plein et logo réduit (Android découpe un cercle ou une goutte) */
  const k = arrondi ? 1 : 0.78;
  await page.setViewportSize({ width: t, height: t });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">
    <div style="width:${t}px;height:${t}px;display:grid;place-items:center;background:${arrondi ? "transparent" : "#0b302a"}">
      <img src="${svg}" style="width:${t * k}px;height:${t * k}px"></div></body></html>`);
  await page.waitForFunction(() => document.images[0].complete);
  await page.screenshot({ path: "images/app/" + f, omitBackground: true });
  console.log("images/app/" + f);
}
await nav.close();
