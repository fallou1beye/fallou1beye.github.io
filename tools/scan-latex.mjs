// Cherche, sur toutes les pages de chapitre rendues, du LaTeX resté visible ou des formules en erreur.
// Usage : node tools/scan-latex.mjs [http://localhost:4173]  (serveur du site lancé)
import { chromium } from "@playwright/test";
import { readdirSync, writeFileSync } from "node:fs";
const base = process.argv[2] || "http://localhost:4173";
const pages = ["index.html", "cours.html", "manuels.html", "404.html"].concat(readdirSync("cours").flatMap(c => readdirSync("cours/" + c).filter(f => f.endsWith(".html")).map(f => `cours/${c}/${f}`)));
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext();
const out = [];
let i = 0;
async function un(p) {
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/${p}`, { waitUntil: "load" });
    await page.evaluate(() => document.querySelectorAll("details").forEach(d => d.open = true));
    await page.waitForFunction(() => window.MathJax && MathJax.startup && MathJax.startup.promise, null, { timeout: 20000 }).catch(() => {});
    const r = await page.evaluate(async () => {
      if (window.MathJax && MathJax.startup) await MathJax.startup.promise; await new Promise(r => setTimeout(r, 1500));
      const main = document.querySelector("main") || document.body;
      const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("mjx-container,script,style,code") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const bad = []; let n;
      while ((n = w.nextNode())) { const m = n.data.match(/\\[()[\]]|\\[a-zA-Z]{2,}|\$[^$\s]/); if (m) bad.push((n.parentElement.textContent || "").replace(/\s+/g, " ").slice(Math.max(0, (n.parentElement.textContent || "").indexOf(m[0]) - 60), (n.parentElement.textContent || "").indexOf(m[0]) + 80)); }
      const err = [...document.querySelectorAll("mjx-merror,[data-mjx-error]")].map(e => e.getAttribute("data-mjx-error") || e.textContent);
      return { bad: [...new Set(bad)], err: [...new Set(err)] };
    });
    if (r.bad.length || r.err.length) out.push({ p, ...r });
  } catch (e) { out.push({ p, bad: ["ERREUR " + e.message.slice(0, 100)], err: [] }); }
  await page.close();
  if (++i % 20 === 0) console.log(i + "/" + pages.length);
}
const file = [...pages];
await Promise.all(Array.from({ length: 6 }, async () => { while (file.length) await un(file.shift()); }));
await browser.close();
writeFileSync(process.argv[3] || "scan-latex.json", JSON.stringify(out, null, 1));
console.log(`${pages.length} pages, ${out.length} avec problème, ${out.reduce((s, o) => s + o.bad.length + o.err.length, 0)} occurrences`);
