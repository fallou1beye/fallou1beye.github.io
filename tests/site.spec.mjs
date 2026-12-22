import { test, expect } from "@playwright/test";

/** Collecte les erreurs console / réseau d'une page. */
function watch(page) {
  const errors = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push(String(e)));
  page.on("response", r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  return errors;
}

async function openClass(page, cycle, cls) {
  await page.locator("#filters").getByRole("button", { name: cycle, exact: true }).click();
  await page.locator("#filters").getByRole("button", { name: cls, exact: true }).click();
}

test("la page d'accueil se charge sans erreur et reste légère", async ({ page, request }) => {
  const errors = watch(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/JolofMaths/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
  const html = await (await request.get("/")).text();
  expect(html.length).toBeLessThan(200_000); // C1 : les cours ne sont plus inline
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test("les chiffres clés ont leur valeur réelle sans animation", async ({ page }) => {
  await page.goto("/");
  const values = await page.locator(".stats li:not([hidden]) strong").allTextContents();
  expect(values.map(v => Number(v.replace(/\s/g, ""))).every(n => n > 0)).toBe(true);
});

test("parcours : niveau → classe → chapitre, chacun à sa propre adresse, avec formules et corrigé détaillé", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/cours.html");
  await openClass(page, "Collège", "3e");
  await expect(page).toHaveURL(/\/cours\/3e\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cours de maths 3e");
  await page.locator(".classe-chap a", { hasText: "Racines carrées et valeur absolue" }).click();
  await expect(page).toHaveURL(/\/cours\/3e\/racines-carrees-et-valeur-absolue\.html$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Racines carrées et valeur absolue");
  await expect(page.locator(".chbody mjx-container").first()).toBeAttached({ timeout: 20_000 });
  // chaque exercice a sa correction ; le corrigé détaillé (corr-3e.js) remplace le corrigé court
  expect(await page.locator(".chbody .corr-one").count()).toBeGreaterThan(0);
  await expect(page.locator(".chbody .corr-one .cxb1").first()).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test("les liens de PDF dangereux sont refusés (I9)", async ({ page }) => {
  await page.goto("/");
  const r = await page.evaluate(() => [safeUrl("javascript:alert(1)"), safeUrl("https://ok.test/a.pdf"), safeUrl("docs/a.pdf"), safeUrl("//evil.test/x"), safeUrl(" JavaScript:x")]);
  expect(r).toEqual(["", "https://ok.test/a.pdf", "docs/a.pdf", "", ""]);
});

test("menu mobile : ouverture, fermeture par Échap, liens utilisables", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const btn = page.locator("#menuBtn");
  await expect(page.locator("#mainNav")).toBeHidden();
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#mainNav").getByRole("link", { name: "Avis" })).toBeVisible();
  await expect(page.locator("#mainNav").getByRole("link", { name: /^Boutique/ })).toHaveAttribute("href", "https://svbzomyw.mychariow.market/");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mainNav")).toBeHidden();
  await expect(btn).toBeFocused();
  await btn.click();
  await page.locator("#mainNav").getByRole("link", { name: "Avis" }).click();
  await expect(page.locator("#mainNav")).toBeHidden();
});

test("menu « Cours » : niveau → classe ouvre la bonne classe (bureau, clavier)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/cours.html");
  const btn = page.locator("#coursBtn"), menu = page.locator("#coursMenu");
  await expect(menu).toBeHidden();
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  for (const l of ["Collège", "Lycée", "Université", "6e", "3e", "2nde S", "Tle S1", "L1", "M2"]) await expect(menu.getByRole("link", { name: l, exact: true })).toBeVisible();
  // Échap ferme le menu et rend le focus au bouton
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(btn).toBeFocused();
  // au clavier : Entrée ouvre, Tab parcourt ; une classe sans pages de chapitre s'affiche sur place
  await page.keyboard.press("Enter");
  await menu.getByRole("link", { name: "L2", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(page.locator("#clsTitle")).toHaveText("Classe de L2");
  await expect(page.locator("#clsTitle")).toBeFocused();
  await expect(page).toHaveURL(/cours\.html\?classe=L2$/);
  // une classe en ligne mène à sa page de cours (cours/<classe>/)
  await expect(menu.locator('a[data-cls="3e"]')).toHaveAttribute("href", "cours/3e/");
  await expect(menu.locator('a[data-cls="L1"]')).toHaveAttribute("href", "cours/l1/");
  await expect(menu.locator('a[data-cls="2nde S"]')).toHaveAttribute("href", "cours/2nde-s/");
  // choisir un niveau affiche ses classes
  await btn.click();
  await menu.getByRole("link", { name: "Lycée", exact: true }).click();
  await expect(page.locator("#filters").getByRole("button", { name: "Lycée", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#filters").getByRole("button", { name: "1re S1", exact: true })).toBeVisible();
  await expect(page.locator("#classPanel")).toBeHidden();
  // un clic ailleurs referme le menu
  await btn.click();
  await page.mouse.click(8, 780);
  await expect(menu).toBeHidden();
});

test("menu « Cours » : s'ouvre au survol de la souris sur ordinateur", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/cours.html");
  const btn = page.locator("#coursBtn"), menu = page.locator("#coursMenu");
  await btn.hover();
  await expect(menu).toBeVisible();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  // descendre vers le panneau sans le perdre, puis choisir une classe
  await menu.getByRole("link", { name: "L2", exact: true }).hover();
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "L2", exact: true }).click();
  await expect(page.locator("#clsTitle")).toHaveText("Classe de L2");
  // quitter la zone referme le menu
  await btn.hover();
  await expect(menu).toBeVisible();
  await page.mouse.move(640, 600);
  await expect(menu).toBeHidden();
});

test("liens des réseaux : YouTube, TikTok et LinkedIn", async ({ page }) => {
  await page.goto("/");
  const social = page.locator(".social");
  await expect(social.getByRole("link", { name: /TikTok/ })).toHaveAttribute("href", "https://www.tiktok.com/@jolofmaths");
  await expect(social.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute("href", "https://www.linkedin.com/in/falloubeye");
  await expect(social.getByRole("link", { name: /YouTube/ })).toHaveAttribute("href", "https://www.youtube.com/@jolofmaths");
  await expect(social.getByRole("link", { name: /Instagram/ })).toHaveCount(0);
  // bouton « Email » : l'adresse est dans le lien, pas dans le texte
  await expect(social.getByRole("link", { name: "Email", exact: true })).toHaveAttribute("href", /^mailto:\S+@\S+$/);
});

test("l'adresse e-mail n'est écrite sur aucune page et le pied de page est court", async ({ page }) => {
  for (const u of ["/", "/cours.html", "/manuels.html"]) {
    await page.goto(u);
    await page.waitForLoadState("networkidle");
    expect(await page.locator("body").innerText(), u).not.toMatch(/@|uadb/);
    await expect(page.locator("footer p").last(), u).toHaveText("© 2026 JolofMaths. Cours en ligne en accès libre.");
    await expect(page.locator("footer .footer-cours a"), u).toHaveText(["6e", "5e", "4e", "3e", "2nde S", "1re S1", "1re S2", "Tle S1", "Tle S2", "L1"]);
    await expect(page.locator("#manBtn"), u).toHaveText("Manuels PDF");
  }
});

test("les anciennes adresses cours.html?classe=… mènent à la page de la classe", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/cours.html?classe=4e");
  await expect(page).toHaveURL(/\/cours\/4e\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cours de maths 4e");
  await page.goto("/cours.html?classe=2nde+S");
  await expect(page).toHaveURL(/\/cours\/2nde-s\/$/);
  // les filtres de la page Cours mènent aussi à la page de la classe
  await page.goto("/cours.html");
  await page.locator("#filters").getByRole("button", { name: "Lycée", exact: true }).click();
  await expect(page).toHaveURL(/\?niveau=Lyc/);
  await page.locator("#filters").getByRole("button", { name: "2nde S", exact: true }).click();
  await expect(page).toHaveURL(/\/cours\/2nde-s\/$/);
  // une classe sans cours en ligne reste sur la page Cours, à sa propre adresse
  await page.goto("/cours.html?classe=L2");
  await expect(page.locator("#clsTitle")).toHaveText("Classe de L2");
  await expect(page.locator("#courseNum")).toContainText("Bientôt disponible");
  await page.goto("/cours.html");
  await expect(page.locator("#classPanel")).toBeHidden();
  expect(errors).toEqual([]);
});

test("menu « Cours » dans le menu mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.locator("#menuBtn").click();
  await page.locator("#coursBtn").click();
  const menu = page.locator("#coursMenu");
  await expect(menu.getByRole("link", { name: "M1", exact: true })).toBeVisible();
  // Échap ferme seulement le sous-menu
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.locator("#mainNav")).toBeVisible();
  await page.locator("#coursBtn").click();
  await menu.getByRole("link", { name: "5e", exact: true }).click();
  // depuis l'accueil, le lien ouvre la page des cours de la classe
  await expect(page).toHaveURL(/\/cours\/5e\/$/);
  await expect(page.locator("#mainNav")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cours de maths 5e");
});

test("boutique de l'accueil : prix des manuels et du pack viennent de donnees/boutique.json", async ({ page }) => {
  await page.route("**/donnees/boutique.json", async r => {
    const d = await (await r.fetch()).json();
    d.manuels.find(m => m.classe === "6e").prix = 1600;
    await r.fulfill({ json: Object.assign(d, { prix_pack_complet: 7500, titre_pack_complet: "Pack test", lien_pack_complet: "https://exemple.org/pack" }) });
  });
  await page.goto("/");
  const b = page.locator("#boutique");
  await expect(b.locator('[data-prix-classes="6e,5e,4e"]')).toHaveText("dès 1\u00a0600 F");
  await expect(b.locator('[data-prix-classes="3e,2nde S,1re S1,1re S2"]')).toHaveText("2\u00a0500 F");
  await expect(b.locator("[data-pack-nom]")).toHaveText("Pack test");
  await expect(b.locator("[data-prix-barre]")).toHaveText("8\u00a0100 F"); // 1 600 + 2 000 + 2 000 + 2 500
  await expect(b.locator("[data-eco]")).toHaveText("Économise 600\u00a0F");
  await expect(b.locator('[data-prix="prix_pack_complet"]')).toHaveText("7\u00a0500 F");
  await expect(page.locator("#offrePackComplet")).toHaveAttribute("href", "https://exemple.org/pack");
});

test("les PDF déclarés dans donnees/pdfs.json sont téléchargeables dans la bonne classe", async ({ page }) => {
  // formats de chemin possibles : nom seul, « pdfs/… » ou « /pdfs/… » (Pages CMS)
  await page.route("**/donnees/pdfs.json", r => r.fulfill({ json: [
    { fichier: "td 1.pdf", titre: "Fiche de TD n°1", classe: "6e", partie: "num", type: "Fiche de TD", taille: "350 Ko", badges: ["Gros caractères"] },
    { fichier: "/pdfs/geo.pdf", titre: "Devoir de géométrie", classe: "6e", partie: "geo" },
    { fichier: "pdfs/l1.pdf", titre: "Suites numériques", classe: "L2" },
    { titre: "incomplet" }] }));
  await page.goto("/cours/6e/");
  const cards = page.locator("#pdfsClasse .doc");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Fiche de TD · 350 Ko");
  const dl = cards.first().getByRole("link", { name: /Télécharger/ });
  await expect(dl).toHaveAttribute("download", "");
  await expect(dl).toHaveAttribute("href", "../../pdfs/td%201.pdf");
  await expect(cards.last()).toContainText("Devoir de géométrie");
  await page.goto("/cours.html");
  await openClass(page, "Université", "L2");
  await expect(page.locator("#pdfNum .doc")).toContainText("Suites numériques");
});

test("la taille d'un PDF non renseignée s'affiche toute seule", async ({ page }) => {
  await page.route("**/donnees/pdfs.json", r => r.fulfill({ json: [
    { fichier: "/pdfs/fiche.pdf", titre: "Fiche", classe: "3e", partie: "num", type: "Fiche" }] }));
  await page.route("**/pdfs/fiche.pdf", r => r.fulfill({ status: 200, contentType: "application/pdf", body: Buffer.alloc(5 * 1024) }));
  await page.goto("/cours/3e/");
  await expect(page.locator("#pdfsClasse .doc .meta")).toHaveText(/^Fiche · \d+ Ko$/);
});

test("accroche et liens viennent de donnees/profil.json (Pages CMS)", async ({ page }) => {
  await page.route("**/donnees/profil.json", r => r.fulfill({ json: {
    lead: "Phrase d’accueil de test.", about1: "Paragraphe de test.", about2: "Thèse : sujet de test\nLigne sans libellé",
    email: "test@example.org", youtube: "https://www.youtube.com/@test", instagram: "", tiktok: "", linkedin: "javascript:alert(1)" } }));
  await page.goto("/");
  await expect(page.locator(".hero .lead")).toHaveText("Phrase d’accueil de test.");
  const social = page.locator(".social a");
  await expect(social).toHaveCount(2); // lien vide masqué, lien non https refusé
  await expect(social.last()).toHaveText("Email");
  await expect(social.last()).toHaveAttribute("href", "mailto:test@example.org");
  await expect(social.first()).toHaveAttribute("href", "https://www.youtube.com/@test");
});

test("le manuel PDF de la classe s'achète depuis sa page de cours (sans téléchargement gratuit)", async ({ page, request }) => {
  await page.goto("/cours/3e/");
  await expect(page.locator(".classe-partie")).toHaveCount(2);
  // un seul manuel complet par classe, acheté en bas de la page
  const achat = page.locator(".classe-manuel a");
  await expect(achat).toHaveCount(1);
  await expect(achat).toHaveText(/^acheter pour 2\s?500\s?F/);
  await expect(achat).toHaveAttribute("href", /^https:\/\/\S+mychariow\S+$/);
  // les anciens manuels gratuits ne sont plus servis
  expect((await request.get("/pdfs/maths-3e-activites-numeriques.pdf")).status()).toBe(404);
});

test("page Manuels : prix, packs et commande WhatsApp avec message prérempli", async ({ page }) => {
  const errors = watch(page);
  await page.route("**/donnees/boutique.json", async r => {
    const j = await (await r.fetch()).json(); j.manuels.forEach(m => { m.lien = ""; }); j.lien_pack_complet = ""; 
    r.fulfill({ json: Object.assign(j, { whatsapp: "77 123 45 67", wave: "771234567", orange_money: "" }) });
  });
  await page.goto("/manuels.html");
  await expect(page).toHaveTitle(/Manuels PDF/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Manuels PDF");
  const shop = page.locator("#manuels");
  await expect(shop.locator(".shop")).toHaveCount(11); // 10 classes (6e à Tle S2, L1) + pack Collège
  await expect(shop.locator(".shop.best")).toContainText("7 000 F CFA");
  await expect(shop.locator(".shop").first()).toContainText("2 000 F CFA");
  const first = shop.getByRole("link", { name: /Commander : Maths 6e – le manuel complet/ });
  const href = await first.getAttribute("href");
  expect(href.startsWith("https://wa.me/221771234567?text=")).toBe(true);
  expect(decodeURIComponent(href.split("text=")[1])).toMatch(/Maths 6e – le manuel complet \(2\s000\sF\sCFA\)/);
  await expect(first).toHaveAttribute("target", "_blank");
  await expect(page.locator("#shopHow")).toContainText("Wave au 77 123 45 67");
  await expect(page.locator("#shopHow")).not.toContainText("Orange Money au");
  await expect(page.locator("#m-6e")).toBeVisible();
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("l'accueil ne contient plus la vente : un lien mène à la page Manuels", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#manuels, #shopGrid, #filters")).toHaveCount(0);
  await page.locator("#manBtn").click();
  await page.locator("#manMenu").getByRole("link", { name: "Tous les manuels" }).click();
  await expect(page).toHaveURL(/manuels\.html$/);
  await expect(page.locator("#shopGrid .shop")).toHaveCount(11);
  await expect(page.locator("#manBtn")).toHaveClass(/\bon\b/);
});

test("le numéro WhatsApp réel sert aux commandes sans être écrit sur la page", async ({ page }) => {
  await page.route("**/donnees/boutique.json", async r => {
    const j = await (await r.fetch()).json(); j.manuels.forEach(m => { m.lien = ""; }); j.lien_pack_complet = ""; r.fulfill({ json: j });
  });
  await page.goto("/manuels.html");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(11);
  const href = await page.locator("#manuels").getByRole("link", { name: /Commander/ }).first().getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/221\d{9}\?text=/);
  const text = await page.locator("body").innerText();
  expect(text.replace(/\D/g, "")).not.toContain(href.slice(14, 26));
  await expect(page.locator("#shopHow")).toContainText("je t’indique le numéro en réponse");
});

test("3e géométrie : 7 chapitres, figures décrites, maths rendues et manuel en bas", async ({ page }) => {
  await page.goto("/cours/3e/");
  const geo = page.locator(".classe-partie").filter({ hasText: "Activités géométriques" });
  const chaps = geo.locator(".classe-chap a");
  await expect(chaps).toHaveCount(9); // 7 chapitres + 2 annexes
  await expect(page.locator(".classe-manuel").getByRole("link", { name: /^acheter/ })).toBeVisible();
  let n = 0;
  for (const a of await chaps.evaluateAll(l => l.map(x => x.href))) {
    await page.goto(a);
    const alts = await page.$$eval(".chbody img.fig", is => is.map(i => i.alt));
    for (const t of alts) expect(t).not.toMatch(/^Figure \d+ du cours$/);
    n += alts.length;
  }
  expect(n).toBe(20);
  await page.goto("/cours/3e/theoreme-de-thales.html");
  await expect(page.locator(".chbody mjx-container").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".chap-manuel")).toContainText("Le manuel complet de maths 3e");
});

test("L1 : Analyse et Algèbre en ligne, chacune avec son formulaire", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/cours.html?classe=L1");
  await expect(page).toHaveURL(/\/cours\/l1\/$/);
  await expect(page.locator(".classe-partie h2")).toHaveText(["Analyse", "Algèbre"]);
  await expect(page.locator("#t-ana + .classe-chap li")).toHaveCount(9); // 8 chapitres et le formulaire
  await expect(page.locator("#t-alg + .classe-chap li")).toHaveCount(14); // 13 chapitres et le formulaire
  await expect(page.locator(".classe-partie.soon")).toHaveCount(0);
  await expect(page.locator("#t-alg + .classe-chap li").last().locator("a")).toHaveAttribute("href", "formulaire-algebre.html");
  await page.goto("/cours/l1/derivabilite.html");
  await expect(page.locator(".cb-exo")).toHaveCount(20);
  await expect(page.locator("details.corr-one")).toHaveCount(20);
  await page.goto("/cours/l1/matrices.html");
  await expect(page.locator(".cb-exo")).toHaveCount(14);
  await expect(page.locator("details.corr-one")).toHaveCount(14);
  await expect(page.locator(".chbody mjx-container").first()).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("une classe sans cours affiche « Bientôt disponible »", async ({ page }) => {
  await page.goto("/cours.html");
  await openClass(page, "Université", "L2");
  await expect(page.locator("#courseNum")).toContainText("Bientôt disponible");
});

test("le focus clavier reste sur le filtre choisi (I4)", async ({ page }) => {
  await page.goto("/cours.html");
  const college = page.locator("#filters").getByRole("button", { name: "Collège", exact: true });
  await college.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#filters").getByRole("button", { name: "Collège", exact: true })).toBeFocused();
  await expect(page.locator("#filters").getByRole("button", { name: "Collège", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("onglets accessibles au clavier (I5)", async ({ page }) => {
  await page.goto("/cours.html");
  await openClass(page, "Université", "L2");
  const num = page.getByRole("tab", { name: "Activités numériques" });
  const geo = page.getByRole("tab", { name: "Activités géométriques" });
  await num.focus();
  await page.keyboard.press("ArrowRight");
  await expect(geo).toBeFocused();
  await expect(geo).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#panGeo")).toBeVisible();
  await expect(num).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Home");
  await expect(num).toBeFocused();
  await expect(page.locator("#panNum")).toBeVisible();
});

test("le bouton de thème bascule et mémorise le choix", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const btn = page.locator("#themeBtn");
  await expect(btn).toHaveAccessibleName(/thème clair/);
  await btn.click();
  await expect(page.locator("html")).toHaveClass(/\blt\b/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\blt\b/);
  await expect(page.locator("#themeBtn")).toHaveAccessibleName(/thème sombre/);
});

test("livre du héros : changer de classe met à jour la fiche et le lien d'achat", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-lc="5e"]').click();
  await expect(page.locator("#livreTitre")).toHaveText("Maths 5e, le manuel complet");
  await expect(page.locator("#livrePages")).toHaveText("262 pages");
  await expect(page.locator(".livre-prix")).toHaveText("2\u00a0000 F");
  await page.locator('[data-lc="1re S1"]').click();
  await expect(page.locator(".livre-prix")).toHaveText("2\u00a0500 F");
  await expect(page.locator("#livreAchat")).toHaveAttribute("href", /^https:\/\/svbzomyw\.mychariow\.market\/prd_/);
});

test("commentaires : seuls les commentaires publiés s'affichent, l'envoi confirme la relecture", async ({ page }) => {
  let envoi = null;
  await page.route("**/rest/v1/commentaires**", r => {
    if (r.request().method() === "POST") { envoi = r.request().postDataJSON(); return r.fulfill({ status: 201, body: "" }); }
    return r.fulfill({ json: [{ nom: "<b>Awa</b>", classe: "3e", note: 5, message: "Merci !", cree_le: "2026-12-01T10:00:00Z" }] });
  });
  await page.goto("/");
  await page.locator("#avis").scrollIntoViewIfNeeded();
  await expect(page.locator(".avis-item")).toHaveCount(1);
  await expect(page.locator(".avis-nom")).toHaveText("<b>Awa</b>"); // texte échappé, jamais interprété
  await page.getByRole("button", { name: "Publier le commentaire" }).click();
  await expect(page.locator("#avisEtat")).toHaveText("Écris ton prénom.");
  await page.getByLabel("Prénom").fill("Moussa");
  await page.getByLabel("Message").fill("Très clair, merci.");
  await page.getByRole("button", { name: "Publier le commentaire" }).click();
  await expect(page.locator("#avisEtat")).toContainText("publié après relecture");
  expect(envoi).toMatchObject({ nom: "Moussa", message: "Très clair, merci." });
});

test("les boutons Collège / Lycée / Université du héros ouvrent le bon niveau", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Voir les classes : Lycée" }).click();
  await expect(page).toHaveURL(/cours\.html\?niveau=Lyc/);
  await expect(page.locator("#filters").getByRole("button", { name: "Lycée", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#filters").getByRole("button", { name: "1re S1", exact: true })).toBeVisible();
});

test("liens d'ancrage de la navigation et lien d'évitement", async ({ page }) => {
  await page.goto("/");
  for (const href of await page.locator("header nav a").evaluateAll(as => as.map(a => a.getAttribute("href")))) {
    if (href.startsWith("#")) expect(await page.locator(href).count(), href).toBe(1);
  }
  const skip = page.locator("a.skip");
  expect(await page.locator(await skip.getAttribute("href")).evaluate(e => e.tagName)).toBe("MAIN");
});

for (const width of [320, 360, 768, 1024, 1440, 2560]) {
  test(`aucun débordement horizontal à ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/cours.html");
    await openClass(page, "Université", "L2");
    await expect(page.locator("#courseNum")).toContainText("Bientôt disponible");
    await page.waitForTimeout(300);
    const res = await page.evaluate(() => {
      const W = document.documentElement.clientWidth, bad = [];
      for (const el of document.querySelectorAll("body *")) {
        if (el.closest(".bg,.band,.chbody,.skip,.top,.prog")) continue;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(el.tagName + "." + el.className);
      }
      return { sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, W, bad: bad.slice(0, 5) };
    });
    expect(res.bad).toEqual([]);
    expect(res.sw).toBeLessThanOrEqual(res.W);
  });
}

test("cibles tactiles de 44 px minimum sur mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const small = await page.evaluate(() => [...document.querySelectorAll("header a, header button, .hero a, .hero button, #filters button, .social a")]
    .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
    .map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim() || e.getAttribute("aria-label"), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter(x => x.w < 44 || x.h < 44));
  expect(small).toEqual([]);
});

test("page Manuels : pas de débordement sur petit écran", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/manuels.html");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(11);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sw).toBeLessThanOrEqual(0);
});

test("menu « Manuels PDF » : une classe n'affiche que ses manuels", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.locator("#manBtn").click();
  await page.locator("#manMenu").getByRole("link", { name: "6e", exact: true }).click();
  await expect(page).toHaveURL(/manuels\.html\?classe=6e$/);
  const shops = page.locator("#shopGrid .shop");
  await expect(shops).toHaveCount(1);
  await expect(shops.first()).toContainText("Classe de 6e");
  await expect(page.locator("#shopFilters [aria-pressed=true]")).toHaveText("6e");
  await expect(page).toHaveTitle("Manuels PDF 6e – JolofMaths");
  // sur la page des manuels, le menu filtre sur place
  await page.locator("#manBtn").click();
  await page.locator("#manMenu").getByRole("link", { name: "3e", exact: true }).click();
  await expect(page).toHaveURL(/\?classe=3e$/);
  await expect(shops).toHaveCount(1);
  await expect(shops.first()).toContainText("Classe de 3e");
  // les boutons de la page aussi ; « Toutes les classes » remet le pack complet
  await page.locator("#shopFilters").getByRole("button", { name: "Toutes les classes" }).click();
  await expect(shops).toHaveCount(11);
  await expect(page).toHaveURL(/manuels\.html$/);
  await page.locator("#shopFilters").getByRole("button", { name: "5e", exact: true }).click();
  await expect(shops).toHaveCount(1);
  await expect(page.locator("#shopFilters").getByRole("button", { name: "5e", exact: true })).toBeFocused();
  expect(errors).toEqual([]);
});

test("Chariow : un lien rempli remplace « Commander » par « Acheter » (paiement en ligne)", async ({ page }) => {
  const shopWith = fill => page.route("**/donnees/boutique.json", async r => {
    const j = await (await r.fetch()).json(); fill(j); r.fulfill({ json: j });
  });
  // 1) tous les liens remplis : achat direct partout
  await shopWith(j => {
    j.manuels.forEach((m, i) => { m.lien = "https://exemple.mychariow.shop/prd_" + i; });
    j.lien_pack_complet = "https://exemple.mychariow.shop/pack-complet";
  });
  await page.goto("/manuels.html");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(11);
  await expect(page.locator("#shopGrid").getByRole("link", { name: /^Commander/ })).toHaveCount(0);
  const buy = page.getByRole("link", { name: /Acheter : Maths 6e – le manuel complet/ });
  await expect(buy).toHaveAttribute("href", "https://exemple.mychariow.shop/prd_0");
  await expect(buy).toHaveAttribute("target", "_blank");
  await expect(page.getByRole("link", { name: /Acheter : Pack Collège/ })).toHaveAttribute("href", "https://exemple.mychariow.shop/pack-complet");
  await expect(page.locator("#shopHow")).toContainText("Wave, Orange Money ou carte");
  await expect(page.locator("#shopHow")).not.toContainText("WhatsApp");
  // 2) un seul lien, et un lien dangereux refusé : le reste se commande par WhatsApp
  await page.unrouteAll();
  await shopWith(j => { j.manuels.forEach(m => { m.lien = ""; }); j.lien_pack_complet = ""; j.manuels[0].lien = "https://exemple.mychariow.shop/prd_0"; j.manuels[1].lien = "javascript:alert(1)"; });
  await page.goto("/manuels.html?classe=6e");
  await expect(page.locator("#shopGrid").getByRole("link", { name: /^Acheter/ })).toHaveCount(1);
  await page.goto("/manuels.html?classe=5e");
  await expect(page.getByRole("link", { name: /Commander : Maths 5e – le manuel complet/ })).toHaveAttribute("href", /^https:\/\/wa\.me\//);
  await expect(page.locator("#shopHow")).toContainText("Bouton « Acheter »");
  await expect(page.locator("#shopHow")).toContainText("Bouton « Commander »");
});

test("boutique réelle : tous les manuels et packs s'achètent sur Chariow", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/manuels.html");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(11);
  const j = await (await page.request.get("/donnees/boutique.json")).json();
  const nLiens = j.manuels.filter(m => m.lien).length + (j.lien_pack_complet ? 1 : 0);
  expect(nLiens).toBeGreaterThanOrEqual(6); // 4 manuels du collège + pack Collège + 2nde S
  const buys = page.locator("#shopGrid").getByRole("link", { name: /^Acheter/ });
  await expect(buys).toHaveCount(nLiens);
  for (const h of await buys.evaluateAll(a => a.map(x => x.href))) expect(h).toMatch(/^https:\/\/svbzomyw\.mychariow\.market\/prd_[a-z0-9]+$/);
  // tout le collège et la 2nde S s’achètent en ligne
  for (const c of ["6e", "5e", "4e", "3e", "2nde-S"]) await expect(page.locator(`#m-${c}`).getByRole("link", { name: /^Commander/ })).toHaveCount(0);
  await expect(page.locator(".shop.best")).toContainText("7 000 F CFA");
  expect(errors).toEqual([]);
});

test("page Manuels : chaque manuel est présenté par sa page de garde", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/manuels.html");
  const covers = page.locator("#shopGrid img.cover");
  await expect(covers).toHaveCount(11);
  await expect(page.locator("#m-6e img.cover").first()).toHaveAttribute("alt", "Page de garde : Maths 6e – le manuel complet");
  for (const i of await covers.all()) {
    await i.scrollIntoViewIfNeeded();
    await expect.poll(() => i.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator(".shop.best .cover-strip img")).toHaveCount(4);
  // une image manquante disparaît sans casser la carte
  await page.route("**/images/couvertures/maths-5e-*.webp", r => r.fulfill({ status: 404 }));
  await page.goto("/manuels.html?classe=5e");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(1);
  await expect(page.locator("#shopGrid img.cover")).toHaveCount(0);
  await expect(page.locator("#shopGrid").getByRole("link", { name: /^Acheter/ })).toHaveCount(1);
  expect(errors.filter(e => !/404|Failed to load/.test(e))).toEqual([]);
});

test("manuel de 2nde S : menu Lycée, page de garde lycée, hors du pack Collège", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/manuels.html");
  // le pack complet reste celui du collège
  const best = page.locator(".shop.best");
  await expect(best.locator(".cover-strip img")).toHaveCount(4);
  await expect(best).toContainText("Les 4 manuels, de la 6e à la 3e.");
  // menu : rubrique Lycée
  await page.locator("#manBtn").click();
  await expect(page.locator("#manMenu")).toContainText("Lycée");
  await page.locator("#manMenu").getByRole("link", { name: "2nde S", exact: true }).click();
  await expect(page).toHaveURL(/\?classe=2nde\+S$/);
  const card = page.locator("#m-2nde-S");
  await expect(page.locator("#shopGrid .shop")).toHaveCount(1);
  await expect(card.locator("h3")).toHaveText("Classe de 2nde S");
  const covers = card.locator("img.cover");
  await expect(covers).toHaveCount(1);
  await expect(covers).toHaveAttribute("src", "images/couvertures/maths-2nde-s-complet.webp");
  await expect(covers).toHaveAttribute("alt", "Page de garde : Maths 2nde S – le manuel complet");
  for (const i of await covers.all()) await expect.poll(() => i.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  await expect(card).toContainText("2 500 F CFA");
  await expect(page.locator("#shopGrid .shop.best")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#shopFilters [aria-pressed=true]")).toHaveText("2nde S");
  expect(errors).toEqual([]);
});

test("cours de 2nde S : parties du manuel, chapitres sans activités, corrigés détaillés et devoirs corrigés", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/cours.html");
  await openClass(page, "Lycée", "2nde S");
  await expect(page).toHaveURL(/\/cours\/2nde-s\/$/);
  await expect(page.locator(".classe-partie h2")).toHaveText(["Algèbre & Analyse", "Géométrie", "Statistique", "Annexes"]);
  const num = page.locator(".classe-partie").first().locator(".classe-chap a");
  await expect(num).toHaveCount(6);
  await expect(num.first()).toHaveText("Calcul dans ℝ");
  await num.first().click();
  await expect(page).toHaveURL(/\/cours\/2nde-s\/calcul-dans-r\.html$/);
  await expect(page.locator(".chbody mjx-container").first()).toBeAttached({ timeout: 20_000 });
  await expect(page.locator(".chbody .cb-obj, .chbody .cb-act")).toHaveCount(0);
  // corrigé détaillé : plusieurs étapes, une par paragraphe
  expect(await page.locator(".chbody .corr-one").first().locator(".cxb1 > p").count()).toBeGreaterThan(3);
  await page.goto("/cours/2nde-s/devoirs-types-avec-corriges-algebre-analyse-et-statistique.html");
  await expect(page.locator(".chbody")).toContainText("Corrigé du devoir 1");
  await page.goto("/cours/2nde-s/barycentre.html");
  await expect(page.locator(".chbody .cb-thm, .chbody .cb-res").first()).toBeAttached();
  for (const img of await page.locator(".chbody img.fig").all()) expect(await img.getAttribute("alt")).not.toMatch(/^Figure \d+ du cours$/);
  expect(errors).toEqual([]);
});

test("référencement : robots.txt, sitemap.xml, aperçu et données structurées", async ({ page, request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/^Sitemap: https:\/\/\S+\/sitemap\.xml$/m);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const urls = [...sitemap.matchAll(/<loc>https:\/\/[^/]+\/([^<]*)<\/loc>/g)].map(m => m[1]);
  expect(urls.length).toBeGreaterThan(90);
  for (const u of urls) expect((await request.get("/" + u)).status(), u).toBe(200);
  expect((await request.get("/images/apercu.png")).headers()["content-type"]).toMatch(/png/);
  for (const u of ["/", "/cours.html", "/manuels.html"]) {
    await page.goto(u);
    await expect(page.locator('meta[property="og:image"]'), u).toHaveAttribute("content", /\/images\/apercu\.png$/);
    await expect(page.locator('link[rel="canonical"]'), u).toHaveCount(1);
  }
  await page.goto("/");
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(ld["@graph"].map(x => x["@type"])).toEqual(["WebSite", "EducationalOrganization"]);
  await page.goto("/manuels.html");
  await expect(page.locator("#ldShop")).toBeAttached({ timeout: 10_000 });
  const shop = JSON.parse(await page.locator("#ldShop").textContent());
  expect(shop.itemListElement[0].item.offers.priceCurrency).toBe("XOF");
});

test("chaque chapitre a sa page, lisible sans JavaScript", async ({ page, request, browser }) => {
  /* sans JavaScript : le texte du cours est déjà dans le HTML */
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const nojs = await ctx.newPage();
  await nojs.goto("/cours/3e/theoreme-de-thales.html");
  await expect(nojs.getByRole("heading", { level: 1 })).toHaveText("Théorème de Thalès");
  await expect(nojs.locator(".chbody .cb-obj")).toBeVisible();
  await ctx.close();

  const errors = watch(page);
  await page.goto("/cours/3e/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cours de maths 3e");
  const liens = page.locator(".classe-chap a");
  expect(await liens.count()).toBeGreaterThan(10);
  await liens.filter({ hasText: "Théorème de Thalès" }).click();
  await expect(page).toHaveURL(/\/cours\/3e\/theoreme-de-thales\.html$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/cours\/3e\/theoreme-de-thales\.html$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Thalès/);
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(ld["@graph"][0]["@type"]).toBe("LearningResource");
  /* formules rendues, achat du manuel, chapitre suivant */
  await expect(page.locator(".chbody mjx-container").first()).toBeAttached({ timeout: 20_000 });
  await expect(page.locator(".chbody mjx-merror")).toHaveCount(0);
  await expect(page.locator(".chap-manuel a")).toHaveAttribute("href", /^https:\/\//);
  await page.locator('.chap-suite a[rel="next"]').click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Théorème de Thalès");
  /* aucune largeur qui déborde sur petit écran */
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("page introuvable : 404.html renvoie vers les classes, hors des moteurs de recherche", async ({ page, request }) => {
  const errors = watch(page);
  await page.goto("/404.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page introuvable");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator(".introuvable-classes a")).toHaveText(["6e", "5e", "4e", "3e", "2nde S", "1re S1", "1re S2", "Tle S1", "Tle S2", "L1"]);
  await page.locator(".introuvable-classes a", { hasText: "3e" }).click();
  await expect(page).toHaveURL(/\/cours\/3e\/$/);
  expect(errors).toEqual([]);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("404");
});

test("IndexNow : le fichier de clé est servi et contient la clé", async ({ request }) => {
  const { readdirSync } = await import("node:fs");
  const f = readdirSync(".").find(n => /^[0-9a-f]{32}\.txt$/.test(n));
  expect(f).toBeTruthy();
  expect((await (await request.get("/" + f)).text()).trim()).toBe(f.slice(0, 32));
});

test("application : manifeste, icônes, service hors connexion et page sans réseau", async ({ page, request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.short_name).toBe("JolofMaths");
  expect(m.display).toBe("standalone");
  for (const i of m.icons) expect((await request.get(i.src)).status(), i.src).toBe(200);
  expect(m.icons.some(i => i.purpose === "maskable")).toBe(true);
  const cache = (await (await request.get("/sw.js")).text()).match(/jm-site-v\d+/)[0];
  /* les pages enregistrées « hors connexion » par la page de classe doivent aller dans le cache que lit sw.js */
  expect([...(await (await request.get("/js/site.js")).text()).matchAll(/jm-site-v\d+/g)].map(x => x[0])).toEqual([cache, cache]);
  for (const u of ["/", "/cours.html", "/manuels.html", "/cours/3e/", "/cours/3e/theoreme-de-thales.html", "/404.html", "/hors-ligne.html"]) {
    await page.goto(u);
    await expect(page.locator('link[rel="manifest"]'), u).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator(".footer-app a"), u).toHaveAttribute("href", "/#application");
    const logo = page.locator(".brand img");
    await expect(page.locator(".brand"), u).toHaveText("JolofMaths");
    await expect.poll(() => logo.evaluate(i => i.complete && i.naturalWidth), u).toBeGreaterThan(0);
  }
  await page.goto("/hors-ligne.html");
  await expect(page.locator("h1")).toHaveText("Pas de connexion");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});

test("application : section d'installation sur l'accueil et enregistrement d'une classe", async ({ page }) => {
  await page.goto("/");
  const app = page.locator("#application");
  await expect(app.locator("h2")).toHaveText("L’application JolofMaths");
  await expect(app.locator("[data-installer]")).toBeVisible(); // ouvre l’installation, ou le mode d’emploi selon le navigateur
  await app.locator("[data-installer]").click(); // pas d’installation directe dans les tests : le mode d’emploi s’ouvre
  await expect(app.locator("details")).toHaveAttribute("open", "");
  await expect(app.locator("[data-os]")).toHaveCount(3);
  await page.goto("/cours/1re-s1/");
  await expect(page.locator("[data-horsligne]")).toBeAttached();
  await expect(page.locator("[data-hl-etat]")).toContainText("Enregistre les 27 pages de 1re S1");
  await expect(page.locator(".classe-sommaire a")).toHaveCount(5);
});
