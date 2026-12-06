// Audit Lighthouse (mobile et ordinateur) sur le serveur local.
// Usage : node tools/lighthouse.mjs [dossier-sortie]
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { mkdir, writeFile } from "node:fs/promises";
import { start } from "./serve.mjs";

const out = process.argv[2] || ".lighthouse";
await mkdir(out, { recursive: true });
const PORT = 4190;
const server = await start(PORT);
const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-first-run"] });
const results = {};
for (const formFactor of ["mobile", "desktop"]) {
  const config = formFactor === "desktop"
    ? { extends: "lighthouse:default", settings: { formFactor: "desktop", screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 } } }
    : { extends: "lighthouse:default" };
  const r = await lighthouse(`http://localhost:${PORT}/`, { port: chrome.port, output: "html", logLevel: "error" }, config);
  await writeFile(`${out}/${formFactor}.html`, r.report);
  const c = r.lhr.categories;
  results[formFactor] = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v.score * 100)]));
  const fails = Object.values(r.lhr.audits).filter(a => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "manual")
    .map(a => `${a.id}: ${a.displayValue || a.score}` + ((a.details && a.details.items || []).filter(i => i.node).slice(0, 4).map(i => ` | ${i.node.selector}`).join("")));
  results[formFactor + "_echecs"] = fails;
  const m = r.lhr.audits;
  results[formFactor + "_metriques"] = ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"].map(k => `${k}=${m[k].displayValue}`);
}
await chrome.kill();
server.close();
console.log(JSON.stringify(results, null, 1));
