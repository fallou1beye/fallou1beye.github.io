// Ouvre chaque page de chapitre (cours/*/*.html) et signale les formules mal rendues :
// erreur MathJax, commande inconnue (affichée en rouge) ou commande LaTeX restée en texte.
// Usage : node tools/verifier-maths.mjs [classe-slug]
import { chromium } from "playwright";
import { readdirSync } from "node:fs";
import { start } from "./serve.mjs";

const filtre = process.argv[2] || "";
const server = await start(4199);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
let total = 0;
for (const c of readdirSync("cours").filter(d => !filtre || d === filtre)) {
  for (const f of readdirSync("cours/" + c).filter(x => x.endsWith(".html") && x !== "index.html")) {
    await page.goto(`http://localhost:4199/cours/${c}/${f}`);
    /* page sans MathJax chargé au bout de 30 s : on la signale et on passe à la suivante */
    try { await page.waitForFunction(() => window.MathJax && MathJax.startup && MathJax.startup.promise, null, { timeout: 30000 }); }
    catch { total++; console.log(`${c}/${f} : MathJax non chargé`); continue; }
    await page.evaluate(() => MathJax.startup.promise.then(() => MathJax.typesetPromise ? MathJax.typesetPromise() : null));
    const pb = await page.evaluate(() => {
      const out = [];
      for (const m of document.querySelectorAll("mjx-container")) {
        const err = m.querySelector("mjx-merror");
        const rouge = [...m.querySelectorAll("[style*='color: red'], [style*='color:red']")].map(e => e.textContent);
        const mm = m.querySelector("mjx-assistive-mml");
        const brut = (mm ? mm.textContent : "").match(/\\[a-zA-Z]+/g);
        if (err || rouge.length || brut) out.push((err ? "ERREUR " + err.textContent + " " : "") + (rouge.length ? "ROUGE " + rouge.join(",") + " " : "") + (brut ? "TEXTE " + brut.join(",") : ""));
      }
      // commandes LaTeX hors formules
      const txt = document.querySelector(".chbody") ? document.querySelector(".chbody").cloneNode(true) : null;
      if (txt) { txt.querySelectorAll("mjx-container, script").forEach(e => e.remove()); const b = txt.textContent.match(/\\[a-zA-Z]+/g); if (b) out.push("HORS MATHS " + [...new Set(b)].join(",")); }
      return out;
    });
    if (pb.length) { total += pb.length; console.log(`${c}/${f} : ${pb.length}\n  ` + [...new Set(pb)].slice(0, 6).join("\n  ")); }
  }
}
await browser.close(); server.close();
console.log(total ? `${total} problème(s)` : "Aucune formule mal rendue");
process.exit(total ? 1 : 0);
