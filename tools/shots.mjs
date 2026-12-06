// Captures d'écran + contrôle du débordement horizontal et des erreurs console.
// Usage : node tools/shots.mjs <dossier-sortie>
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { start } from "./serve.mjs";

const out = process.argv[2] || "captures/apres";
const PORT = 4180;
const SHOT_WIDTHS = [360, 768, 1024, 1440];
const CHECK_WIDTHS = [320, 360, 414, 768, 1024, 1280, 1440, 1920, 2560];
await mkdir(out, { recursive: true });
const server = await start(PORT);
const browser = await chromium.launch({ channel: "chrome" });
const report = [];

for (const w of [...new Set([...CHECK_WIDTHS, ...SHOT_WIDTHS])].sort((a, b) => a - b)) {
  for (const scheme of SHOT_WIDTHS.includes(w) ? ["dark", "light"] : ["dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", e => errors.push(String(e)));
    page.on("requestfailed", r => errors.push("requête échouée : " + r.url()));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: "load" });
    await page.waitForTimeout(600);
    // Ouvre un parcours complet : niveau Collège > 3e > premier chapitre
    const opened = await page.evaluate(async () => {
      const b = [...document.querySelectorAll("#filters button")].find(x => x.textContent.trim() === "Collège");
      if (!b) return false; b.click();
      await new Promise(r => setTimeout(r, 50));
      const c = [...document.querySelectorAll("#filters button")].find(x => x.textContent.trim() === "3e");
      if (!c) return false; c.click();
      for (let i = 0; i < 60 && !document.querySelector("#courseNum details"); i++) await new Promise(r => setTimeout(r, 100));
      const d = document.querySelector("#courseNum details"); if (d) d.open = true;
      return !!d;
    });
    await page.waitForTimeout(1500);
    const overflow = await page.evaluate(() => {
      const W = document.documentElement.clientWidth, bad = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.position === "fixed" || el.closest(".bg,.band,.chbody,mjx-container,.tw")) continue;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${[...el.classList].join(".")} [${Math.round(r.left)}→${Math.round(r.right)}]`);
      }
      return { scrollW: document.documentElement.scrollWidth, W, bad: bad.slice(0, 8) };
    });
    report.push({ w, scheme, opened, hscroll: overflow.scrollW > overflow.W, overflow: overflow.bad, errors });
    if (SHOT_WIDTHS.includes(w)) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: `${out}/${w}-${scheme}.png`, fullPage: false });
      await page.screenshot({ path: `${out}/${w}-${scheme}-full.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close();
server.close();
for (const r of report) console.log(JSON.stringify(r));
