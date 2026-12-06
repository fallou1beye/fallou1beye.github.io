// Vérifie la syntaxe de tous les scripts du site (node --check) et l'absence de secrets évidents.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const files = ["js/site.js", ...readdirSync(".").filter(f => /^corr-.*\.js$/.test(f)), ...readdirSync("courses").map(f => "courses/" + f)];
let bad = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { bad++; console.error(`✘ ${f}\n${e.stderr}`); }
  const src = readFileSync(f, "utf8");
  if (/(api[_-]?key|secret|password)\s*[:=]\s*["'][^"']{8,}/i.test(src)) { bad++; console.error(`✘ ${f} : secret potentiel`); }
}
console.log(`${files.length - bad}/${files.length} scripts valides`);
process.exit(bad ? 1 : 0);
