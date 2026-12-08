// Vérifie l'application hors connexion dans un vrai Chrome : service actif, enregistrement d'une classe,
// puis lecture d'un chapitre (avec formules) et page « Pas de connexion », réseau coupé.
// Usage : node tools/verifier-hors-ligne.mjs
import { chromium } from "playwright";
import { start } from "./serve.mjs";

const server = await start(4198);
const nav = await chromium.launch({ channel: "chrome", args: ["--disable-blink-features=AutomationControlled"] });
const ctx = await nav.newContext();
const page = await ctx.newPage();
const B = "http://localhost:4198";
let ok = true;
const verif = (cond, msg) => { console.log((cond ? "✓ " : "✘ ") + msg); if (!cond) ok = false; };

await page.goto(B + "/cours/1re-s1/");
verif(!(await page.evaluate(() => navigator.webdriver)), "navigateur vu comme un visiteur normal");
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload(); // la page est maintenant contrôlée par le service
verif(await page.evaluate(() => !!navigator.serviceWorker.controller), "service hors connexion actif");
await page.getByRole("button", { name: "Lire hors connexion" }).click();
await page.getByText("Cette classe est lisible sans connexion").waitFor({ timeout: 60000 });
verif(true, "classe 1re S1 enregistrée");

await ctx.setOffline(true);
await page.goto(B + "/cours/1re-s1/derivation.html");
verif((await page.locator("h1").innerText()).includes("Dérivation"), "hors ligne : le chapitre Dérivation s'ouvre");
await page.waitForFunction(() => document.querySelectorAll("mjx-container").length > 5, null, { timeout: 20000 }).catch(() => {});
verif(await page.locator("mjx-container").count() > 5, "hors ligne : les formules s'affichent");
await page.goto(B + "/cours/1re-s1/");
verif(await page.locator(".classe-sommaire a").count() === 5, "hors ligne : la page de la classe s'ouvre");
await page.goto(B + "/cours/6e/les-angles.html");
verif((await page.locator("h1").innerText()) === "Pas de connexion", "hors ligne : page non enregistrée → « Pas de connexion »");
await page.locator("#horsLigneListe a").first().waitFor({ timeout: 10000 }).catch(() => {});
verif(await page.locator("#horsLigneListe a").count() >= 20, "la page « Pas de connexion » liste les chapitres enregistrés");
await ctx.setOffline(false);
await page.goto(B + "/manifest.webmanifest");

await nav.close(); server.close();
process.exit(ok ? 0 : 1);
