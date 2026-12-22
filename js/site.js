/* Site JolofMaths : interactions (script classique, chargé en `defer`).
   Les noms globaux (LIVE, ADMIN, DB, ASSETS, esc, level, sub, CYC, render…) sont partagés
   avec l'espace d'administration qui ne s'active que dans l'environnement Claude (window.claude). */
"use strict";

const R = document.documentElement;
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s);
/* racine du site (ce script est dans js/) : les pages de cours/<classe>/ lisent aussi donnees/*.json */
const RACINE = document.currentScript ? new URL("..", document.currentScript.src).href : location.href;
const $$ = s => [...document.querySelectorAll(s)];

window.MathJax = {
  tex: { inlineMath: [["\\(", "\\)"]], displayMath: [["\\[", "\\]"]], macros: { N: "\\mathbb{N}", D: "\\mathbb{D}", Z: "\\mathbb{Z}", Q: "\\mathbb{Q}" } },
  svg: { fontCache: "global" }, options: { enableMenu: false }, startup: { typeset: !!$(".chapitre .chbody") },
};
/* Pages de chapitre (cours/<classe>/…) : le cours est déjà dans la page, les formules sont rendues à l'ouverture */
if ($(".chapitre .chbody")) {
  const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js"; s.async = true;
  document.head.appendChild(s);
}

let LIVE = [], ADMIN = false, DB = null, ASSETS = null;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* I9 : n'accepte que des liens sûrs (https, blob, chemins relatifs) */
const safeUrl = u => { u = String(u || "").trim(); return /^(https:|blob:)/i.test(u) || (!/^[a-z][\w+.-]*:/i.test(u) && !u.startsWith("//")) ? u : ""; };
const frList = a => a.length > 1 ? a.slice(0, -1).join(", ") + " et " + a[a.length - 1] : (a[0] || "");

/* ---------- Thème clair / sombre ---------- */
const ICON_SUN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
(() => {
  const b = $("#themeBtn"), mq = matchMedia("(prefers-color-scheme: light)");
  const isLight = () => R.classList.contains("lt") || (!R.classList.contains("dk") && mq.matches);
  const upd = () => {
    const lt = isLight(), t = lt ? "Passer au thème sombre" : "Passer au thème clair";
    b.querySelector("[data-icon]").innerHTML = lt ? ICON_MOON : ICON_SUN;
    b.setAttribute("aria-label", t); b.title = t;
    $$('meta[name="theme-color"]').forEach(m => m.setAttribute("content", lt ? "#f6f1e3" : "#0a2a24"));
  };
  b.addEventListener("click", () => {
    const lt = !isLight();
    R.classList.toggle("lt", lt); R.classList.toggle("dk", !lt);
    try { localStorage.setItem("mode", lt ? "light" : "dark"); } catch (e) { /* stockage indisponible */ }
    upd();
  });
  mq.addEventListener && mq.addEventListener("change", upd);
  upd();
})();

/* ---------- Menu mobile ---------- */
(() => {
  const btn = $("#menuBtn"), nav = $("#mainNav");
  const set = open => { btn.setAttribute("aria-expanded", open); nav.classList.toggle("open", open); };
  btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { set(false); btn.focus(); } });
  document.addEventListener("click", e => { if (!e.target.closest(".bar")) set(false); });
})();

/* ---------- Décor : formules en filigrane (purement décoratif) ---------- */
(() => {
  const bg = $(".bg .fxs"); if (!bg) return;
  const F = [["a² + b² = c²", 4, 10, 1, -6], ["x = (−b ± √Δ) / 2a", 38, 6, .9, 3], ["e<sup>iπ</sup> + 1 = 0", 70, 12, 1.1, -4], ["Σ 1/n² = π²/6", 82, 27, .9, 5],
    ["P² ≥ 4πA", 11, 28, 1.2, -8], ["Δ<sub>p</sub>u = div(|∇u|<sup>p−2</sup>∇u)", 47, 21, .85, 2], ["δJ(u) = 0", 25, 45, 1.3, -5], ["∫₀¹ x dx = ½", 72, 41, 1, 6],
    ["sin²x + cos²x = 1", 7, 57, .9, 4], ["lim (1 + 1/n)ⁿ = e", 38, 51, .85, -3], ["P = 2πr", 61, 59, 1.1, -7], ["A = πr²", 87, 53, 1, 4],
    ["(a + b)² = a² + 2ab + b²", 15, 73, .85, -2], ["ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ", 51, 71, 1, 5], ["∀ ε > 0, ∃ δ > 0", 78, 69, .85, -5], ["x² − 1 = (x − 1)(x + 1)", 28, 85, .85, 3],
    ["‖x‖ ≤ 1", 65, 87, 1, -4], ["√2 ≈ 1,414", 5, 87, 1, 6], ["∂u/∂x", 33, 35, 1, -6], ["J(Ω) = ∫ F(x, u, ∇u) dx", 55, 95, .85, -2],
    ["∞", 92, 8, 2.4, 0], ["θ", 57, 36, 2, -10], ["Ω", 2, 41, 2.2, 8], ["∮", 93, 88, 2.2, 0], ["λ", 45, 91, 2, -6], ["π", 15, 5, 2, -4]];
  bg.innerHTML = F.map(([t, x, y, s, r], i) => `<span style="--x:${x}%;--y:${y}%;--s:${s};--r:${r}deg;--d:${-(i % 11)}s">${t}</span>`).join("");
})();

/* ---------- Filtres niveau / classe ---------- */
let level = "", sub = "";
const CYC = { "Collège": ["6e", "5e", "4e", "3e"], "Lycée": ["2nde S", "1re S1", "1re S2", "Tle S1", "Tle S2"], "Université": ["L1", "L2", "L3", "M1", "M2"] };
const fb = $("#filters");
let builtFor = "";
function pdfCard(d, i) {
  const url = safeUrl(d.url);
  return `<article class="card doc" style="--i:${i}"><h4>${esc(d.t)}</h4><p class="meta"${d.sz && url ? ` data-size="${esc(url)}"` : ""}>${esc(d.f || "PDF")}</p><ul class="badges">${(d.b || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>${url ? `<div class="doc-actions">${d.dl ? `<a class="btn btn-primary" href="${esc(url)}" download>Télécharger<span class="sr"> : ${esc(d.t)}</span></a>` : ""}<a class="link-cta" href="${esc(url)}" target="_blank" rel="noopener">Ouvrir le PDF<span class="sr"> : ${esc(d.t)} (nouvel onglet)</span></a></div>` : ""}${ADMIN && d.id ? `<button type="button" class="btn btn-danger pdel" data-id="${esc(d.id)}" data-asset="${esc(d.asset)}">Supprimer</button>` : ""}</article>`;
}
/* Contenu modifiable (Pages CMS) : donnees/pdfs.json, donnees/profil.json, donnees/videos.json.
   Le CMS enregistre « /pdfs/x.pdf » ou « pdfs/x.pdf » : on ne garde que le nom du fichier,
   pour que le lien reste relatif (le site peut vivre dans un sous-dossier, ex. GitHub Pages). */
const getJSON = u => fetch(new URL(u, RACINE), { cache: "no-cache" }).then(r => r.ok ? r.json() : Promise.reject(new Error(u + " : " + r.status)));
const pdfName = f => String(f || "").split(/[\\/]/).pop();
let STATIC_PDFS = [];
const toPdf = d => ({ t: d.titre, n: d.classe, part: d.partie === "geo" ? "geo" : "num", b: Array.isArray(d.badges) ? d.badges : [],
  f: [d.type || "PDF", d.taille].filter(Boolean).join(" · "), url: "pdfs/" + encodeURIComponent(pdfName(d.fichier)), dl: true, sz: !d.taille });
/* Taille non renseignée : on la lit sur le serveur (requête HEAD, sans télécharger le fichier). */
const fmtSize = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " Ko" : (n / 1048576).toFixed(1).replace(".", ",") + " Mo";
function fillSizes(box) {
  box.querySelectorAll("[data-size]").forEach(el => {
    const u = el.dataset.size; el.removeAttribute("data-size");
    fetch(u, { method: "HEAD" }).then(r => { const n = +r.headers.get("content-length"); if (r.ok && n) el.textContent += " · " + fmtSize(n); }).catch(() => {});
  });
}
getJSON("donnees/pdfs.json").then(a => {
  STATIC_PDFS = (Array.isArray(a) ? a : []).filter(d => d && pdfName(d.fichier) && d.titre && d.classe).map(toPdf);
  /* page d'une classe (cours/<classe>/) : ses PDF gratuits, liens remontés à la racine du site */
  const pc = $("#pdfsClasse");
  if (pc) {
    const L = STATIC_PDFS.filter(d => d.n === pc.dataset.classe).map(d => Object.assign({}, d, { url: "../../" + d.url }));
    if (L.length) { pc.innerHTML = '<h2>Documents gratuits</h2><div class="grid pdfs">' + L.map(pdfCard).join("") + "</div>"; pc.hidden = false; fillSizes(pc); }
  }
  if (sub) renderPdfs();
  updStats();
}).catch(() => {});
function renderPdfs() {
  [["num", "pdfNum"], ["geo", "pdfGeo"]].forEach(([p, id]) => {
    const box = document.getElementById(id); if (!box) return;
    const L = STATIC_PDFS.concat(LIVE).filter(d => d.n === sub && (d.part || "num") === p);
    const m = p === "num" && SHOP && SHOP.manuels.find(x => x.classe === sub); /* un manuel par classe, sous le premier onglet */
    box.innerHTML = (m ? buyCard(m) : "") + (L.length ? '<h4 class="pdfh">Documents gratuits</h4><div class="grid pdfs">' + L.map(pdfCard).join("") + "</div>" : "");
    fillSizes(box);
  });
}

/* ---------- Boutique : manuels PDF payants (donnees/boutique.json, modifiable dans Pages CMS) ----------
   L'élève commande sur WhatsApp (ou par e-mail tant qu'aucun numéro n'est renseigné),
   paie par Wave ou Orange Money, puis reçoit le PDF. */
let SHOP = null, SHOP_MAIL = "fallou1.beye@uadb.edu.sn";
const PARTS = { num: "activités numériques", geo: "activités géométriques", complet: "le manuel complet" };
const fcfa = n => Number(n).toLocaleString("fr-FR").replace(/\s/g, " ") + " F CFA";
/* Numéro sénégalais à 9 chiffres : on ajoute l'indicatif 221 */
const waNum = s => { const d = String(s || "").replace(/\D/g, ""); return d.length === 9 ? "221" + d : d.length >= 11 ? d : ""; };
const telFmt = s => { const d = String(s || "").replace(/\D/g, "").slice(-9); return d.length === 9 ? d.replace(/(\d{2})(\d{3})(\d{2})(\d{2})/, "$1 $2 $3 $4") : String(s || "").trim(); };
/* Lien de paiement en ligne (Chariow) : le PDF est livré automatiquement après paiement */
const payUrl = u => { u = String(u || "").trim(); return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; };
function orderLink(what, prix, cls, lien) {
  const pay = payUrl(lien);
  if (pay) return `<a class="${cls || "btn btn-primary"}" href="${esc(pay)}" target="_blank" rel="noopener" data-pay>Acheter<span class="sr"> : ${esc(what)} (paiement en ligne, nouvel onglet)</span></a>`;
  const msg = `Bonjour, je souhaite acheter : ${what} (${fcfa(prix)}). Je paie par Wave ou Orange Money.`;
  const w = SHOP && waNum(SHOP.whatsapp);
  const href = w ? "https://wa.me/" + w + "?text=" + encodeURIComponent(msg)
    : "mailto:" + SHOP_MAIL + "?subject=" + encodeURIComponent("Commande : " + what) + "&body=" + encodeURIComponent(msg);
  return `<a class="${cls || "btn btn-primary"}" href="${esc(href)}"${w ? ' target="_blank" rel="noopener"' : ""}>Commander<span class="sr"> : ${esc(what)}${w ? " (WhatsApp, nouvel onglet)" : " (par e-mail)"}</span></a>`;
}
const mTitle = m => m.titre || `Maths ${m.classe} – ${PARTS[m.partie || "complet"] || ""}`;
/* prix propre au manuel (champ « prix »), sinon le prix commun */
const mPrix = m => Number(m.prix) > 0 ? Number(m.prix) : SHOP.prix_manuel;
/* Page de garde du manuel : images/couvertures/maths-6e-numerique.webp (champ « couverture » pour une autre image du site) */
const mCover = m => {
  const c = String(m.couverture || "").trim();
  if (c) return /^[\w\/.-]+\.(webp|png|jpe?g)$/i.test(c) && !c.includes("..") ? c.replace(/^\//, "") : "";
  const p = { num: "numerique", geo: "geometrie" }[m.partie] || "complet";
  return p ? `images/couvertures/maths-${String(m.classe).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${p}.webp` : "";
};
const coverImg = (m, cls, alt) => { const u = mCover(m); return u ? `<img class="${cls}" src="${esc(u)}" alt="${esc(alt)}" width="423" height="600" loading="lazy" decoding="async">` : ""; };
const mMeta = m => [m.pages && m.pages + " pages", m.chapitres && m.chapitres + " chapitres", "cours, exercices et corrigés détaillés"].filter(Boolean).join(" · ");
function buyCard(m) {
  return `<div class="card buy"><div class="buy-info"><p class="kicker">Manuel PDF</p><h4>${esc(mTitle(m))}</h4><p class="meta">${esc(mMeta(m))}</p></div>`
    + `<div class="buy-act"><strong class="price">${fcfa(mPrix(m))}</strong>${orderLink(mTitle(m), mPrix(m), "", m.lien)}</div></div>`;
}
/* Page Manuels : filtre par classe (manuels.html?classe=6e), aussi via le menu « Manuels PDF » */
let SHOPCLS = new URLSearchParams(location.search).get("classe") || "";
function setShopCls(c) {
  SHOPCLS = c || ""; renderShop();
  const q = SHOPCLS ? "?classe=" + encodeURIComponent(SHOPCLS).replace(/%20/g, "+") : "";
  if (location.search !== q) history.replaceState(null, "", location.pathname + q);
}
const packLink = c => { const p = Array.isArray(SHOP.packs_classe) && SHOP.packs_classe.find(x => x && x.classe === c); return p ? p.lien : ""; };
/* Manuels du pack complet : classes de « classes_pack_complet » (par défaut, tous) */
const packNom = () => String(SHOP.titre_pack_complet || "").trim() || "Pack complet";
const packComplet = () => { const c = Array.isArray(SHOP.classes_pack_complet) && SHOP.classes_pack_complet.length ? SHOP.classes_pack_complet : null; return c ? SHOP.manuels.filter(m => c.includes(m.classe)) : SHOP.manuels; };
function renderShop() {
  const g = $("#shopGrid"), how = $("#shopHow"); if (!g || !SHOP) return;
  const all = [...new Set(SHOP.manuels.map(m => m.classe))];
  if (SHOPCLS && !all.includes(SHOPCLS)) SHOPCLS = "";
  const classes = SHOPCLS ? [SHOPCLS] : all;
  document.title = "Manuels PDF" + (SHOPCLS ? " " + SHOPCLS : "") + " – JolofMaths";
  const fl = $("#shopFilters");
  if (fl) {
    fl.innerHTML = [["", "Toutes les classes"]].concat(all.map(c => [c, c])).map(([c, l]) => `<button type="button" class="chip" data-mcls="${esc(c)}" aria-pressed="${c === SHOPCLS}">${esc(l)}</button>`).join("");
    fl.onclick = e => { const b = e.target.closest("button"); if (b) { setShopCls(b.dataset.mcls); b.blur(); const n = fl.querySelector(`[data-mcls="${CSS.escape(SHOPCLS)}"]`); if (n) n.focus(); } };
  }
  g.innerHTML = classes.map(c => {
    const L = SHOP.manuels.filter(m => m.classe === c);
    return `<article class="card shop" id="m-${esc(c.replace(/\s+/g, "-"))}"><h3>Classe de ${esc(c)}</h3><ul class="shop-list docs">`
      + L.map(m => { const P = PARTS[m.partie || "complet"]; return `<li>${coverImg(m, "cover", "Page de garde : " + mTitle(m))}<span><strong>${esc(m.sujet ? m.sujet + ", le manuel complet" : P ? P[0].toUpperCase() + P.slice(1) : mTitle(m))}</strong><span class="meta">${esc(mMeta(m))}</span></span><span class="shop-buy"><b>${fcfa(mPrix(m))}</b>${orderLink(mTitle(m), mPrix(m), "btn", m.lien)}</span></li>`; }).join("")
      + `</ul>` + (L.length > 1 && SHOP.prix_pack_classe ? `<div class="shop-pack"><span>Les ${L.length} manuels de ${esc(c)} : <b>${fcfa(SHOP.prix_pack_classe)}</b></span>${orderLink("pack " + c + " (" + L.length + " manuels)", SHOP.prix_pack_classe, "", packLink(c))}</div>` : "") + `</article>`;
  }).join("")
    + (() => {
      const PC = packComplet(); if (SHOPCLS || !SHOP.prix_pack_complet || PC.length <= 2) return "";
      const de = PC[0].classe, a = PC[PC.length - 1].classe, n = PC.length, nom = packNom();
      const total = PC.reduce((s, m) => s + mPrix(m), 0), eco = total - SHOP.prix_pack_complet;
      return `<article class="card shop best"><p class="kicker">${eco > 0 ? "Économise " + esc(fcfa(eco)) : "Meilleur prix"}</p><h3>${esc(nom)}</h3><div class="cover-strip" aria-hidden="true">${PC.map(m => coverImg(m, "mini", "")).join("")}</div><p>Les ${n} manuels, de la ${esc(de)} à la ${esc(a)}.</p><p class="price">${fcfa(SHOP.prix_pack_complet)}${eco > 0 ? ` <s>${fcfa(total)}</s>` : ""}</p>${orderLink(nom + " (" + n + " manuels, " + de + " à " + a + ")", SHOP.prix_pack_complet, "", SHOP.lien_pack_complet)}</article>`;
    })();
  g.querySelectorAll("img.cover, img.mini").forEach(i => i.addEventListener("error", () => i.remove(), { once: true }));
  /* Données structurées : chaque manuel est un produit avec son prix, lisible par les moteurs de recherche */
  let ld = $("#ldShop");
  if (!ld) { ld = document.createElement("script"); ld.type = "application/ld+json"; ld.id = "ldShop"; document.head.appendChild(ld); }
  ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "Manuels PDF de maths JolofMaths",
    itemListElement: SHOP.manuels.map((m, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Product", name: mTitle(m),
      description: mMeta(m), brand: { "@type": "Brand", name: "JolofMaths" },
      ...(mCover(m) ? { image: new URL(mCover(m), RACINE).href } : {}),
      offers: { "@type": "Offer", price: mPrix(m), priceCurrency: "XOF", availability: "https://schema.org/InStock", url: payUrl(m.lien) || location.href } } })) }).replace(/</g, "\\u003c");
  if (how) {
    /* Tout est en vente sur Chariow : achat direct ; sinon (ou en partie) commande par WhatsApp */
    const parClasse = [...new Set(SHOP.manuels.map(m => m.classe))].filter(c => SHOP.prix_pack_classe && SHOP.manuels.filter(m => m.classe === c).length > 1);
    const links = SHOP.manuels.map(m => m.lien).concat(parClasse.map(packLink), SHOP.prix_pack_complet ? [SHOP.lien_pack_complet] : []);
    const nPay = links.filter(payUrl).length;
    if (nPay && nPay === links.length) {
      how.innerHTML = `<li><strong>Clique</strong> sur « Acheter » : la page de paiement sécurisée s’ouvre.</li>`
        + `<li><strong>Paie</strong> par Wave, Orange Money ou carte bancaire.</li>`
        + `<li><strong>Reçois</strong> ton PDF tout de suite : le lien de téléchargement s’affiche après le paiement et arrive aussi par e-mail.</li>`;
      return;
    }
    const nums = [["Wave", SHOP.wave], ["Orange Money", SHOP.orange_money]].filter(x => String(x[1] || "").trim());
    how.innerHTML = (nPay ? `<li><strong>Bouton « Acheter »</strong> : paiement en ligne (Wave, Orange Money ou carte) et PDF reçu tout de suite.</li>` : "")
      + `<li><strong>${nPay ? "Bouton « Commander » : commande" : "Commande"}</strong> le manuel ou le pack avec le bouton « Commander »${waNum(SHOP.whatsapp) ? " : WhatsApp s’ouvre avec ton message déjà écrit" : " : ton message part par e-mail"}.</li>`
      + `<li><strong>Paie</strong> par Wave ou Orange Money${nums.length ? " : " + nums.map(([n, v]) => `${n} au <b>${esc(telFmt(v))}</b>`).join(", ") : " ; je t’indique le numéro en réponse"}.</li>`
      + `<li><strong>Reçois</strong> ton PDF dès que le paiement est confirmé.</li>`;
  }
}
getJSON("donnees/boutique.json").then(s => {
  if (!s || !Array.isArray(s.manuels)) return;
  s.manuels = s.manuels.filter(m => m && m.classe);
  SHOP = s; renderShop(); if (sub) renderPdfs(); updStats();
}).catch(() => {});
function syncClass() {
  const pn = $("#classPanel"), h = $("#pickHint");
  pn.hidden = !sub;
  h.hidden = !!sub;
  h.textContent = !level ? "Choisis un niveau (Collège, Lycée ou Université), puis ta classe." : "Choisis maintenant ta classe.";
  if (sub) {
    $("#clsTitle").textContent = "Classe de " + sub;
    if (builtFor !== sub) { builtFor = sub; if (window.buildCourses) window.buildCourses(); }
    renderPdfs();
  }
}
/* Page des cours d'une classe en ligne (liste dans #courseIndex de cours.html) : cours/<classe>/ */
const EN_LIGNE = (() => { const ci = $("#courseIndex"); try { return ci ? JSON.parse(ci.textContent) : {}; } catch (e) { return {}; } })();
const pageClasse = c => EN_LIGNE[c] ? "cours/" + c.toLowerCase().replace(/\s+/g, "-") + "/" : "";
function render() {
  if (!fb) return; /* page sans filtres (ex. manuels.html) */
  /* I4 : mémorise le bouton qui avait le focus pour le lui rendre après reconstruction */
  const a = document.activeElement, keep = a && fb.contains(a) ? a.textContent : null;
  fb.innerHTML = "";
  const mk = (label, on, fn, parent) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = label;
    b.setAttribute("aria-pressed", on); b.onclick = fn; parent.appendChild(b);
  };
  const lv = document.createElement("div");
  lv.className = "chips"; lv.setAttribute("role", "group"); lv.setAttribute("aria-label", "Niveau");
  Object.keys(CYC).forEach(c => mk(c, c === level, () => { level = c; sub = ""; render(); }, lv));
  fb.appendChild(lv);
  if (level) {
    const row = document.createElement("div");
    row.className = "chips chips-sm"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Classe (" + level + ")");
    /* une classe qui a ses cours en ligne ouvre sa page (cours/<classe>/) ; les autres s'affichent ici */
    CYC[level].forEach(n => mk(n, sub === n, () => { if (pageClasse(n)) { location.href = pageClasse(n); return; } sub = n; render(); }, row));
    fb.appendChild(row);
  }
  if (keep) { const t = [...fb.querySelectorAll("button")].find(b => b.textContent === keep); if (t) t.focus({ preventScroll: true }); }
  syncClass();
  /* chaque classe a sa propre adresse, à partager ou à mettre en favori */
  const q = sub ? "?classe=" + encodeURIComponent(sub).replace(/%20/g, "+") : level ? "?niveau=" + encodeURIComponent(level) : "";
  if (location.search !== q) history.replaceState(null, "", location.pathname + q + location.hash);
  document.title = (sub ? "Cours de maths " + sub : level ? "Cours de maths : " + level : "Cours de maths") + " – JolofMaths";
}
if (fb) {
  const q = new URLSearchParams(location.search), c = q.get("classe"), n = q.get("niveau");
  const cy = Object.keys(CYC).find(k => CYC[k].includes(c));
  if (cy) { level = cy; sub = c; } else if (CYC[n]) level = n;
}
render();

/* ---------- Cours : chaque chapitre a sa propre page (cours/<classe>/<chapitre>.html) ---------- */
(() => {
  /* Manifeste léger des classes en ligne (#courseIndex de cours.html) ; leurs chapitres sont des pages
     générées par tools/pages-chapitres.mjs (cours/<classe>/<chapitre>.html). */
  const ci = $("#courseIndex"); if (!ci) return;
  const INDEX = JSON.parse(ci.textContent);
  let n = 0; for (const c in INDEX) n += INDEX[c].length;
  window.COURSE_N = n;
  /* Classes disponibles en ligne, affichées sur les cartes de niveau de l'accueil */
  $$("[data-info]").forEach(el => {
    const on = CYC[el.dataset.info].filter(c => INDEX[c]);
    if (on.length) el.textContent = "Cours en ligne : " + frList(on);
  });
  if (!fb) return; /* pas de cours sur cette page */
  /* I5 : onglets ARIA complets (clic, flèches, Début/Fin) */
  const tabs = [$("#tabNum"), $("#tabGeo")], panels = [$("#panNum"), $("#panGeo")];
  const show = (i, focus) => {
    tabs.forEach((t, j) => { t.setAttribute("aria-selected", i === j); t.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => show(i));
    t.addEventListener("keydown", e => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); show((k + tabs.length) % tabs.length, true);
    });
  });
  const boxes = { num: $("#courseNum"), geo: $("#courseGeo") };
  /* les classes en ligne ont leur page (cours/<classe>/) : ici ne restent que les classes à venir */
  window.buildCourses = () => {
    show(0);
    Object.values(boxes).forEach(b => { b.innerHTML = '<div class="card soon"><h4>Bientôt disponible</h4><p>Le cours en ligne n’est pas encore disponible pour cette classe.</p></div>'; });
  };
  /* Le cours a pu être choisi avant le chargement de ce bloc */
  if (sub && builtFor === sub) window.buildCourses();
})();

/* ---------- Menus déroulants : « Cours » (niveau → classe) et « Manuels PDF » (classe) ---------- */
$$(".dd").forEach(dd => {
  const btn = dd.querySelector(".ddbtn"); if (!btn) return;
  const isOpen = () => btn.getAttribute("aria-expanded") === "true";
  const set = open => { dd.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
  /* Sur ordinateur (souris), le menu s'ouvre au survol ; au clavier ou au doigt, au clic. */
  const hoverMQ = matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)");
  let tClose = 0;
  dd.addEventListener("mouseenter", () => { if (!hoverMQ.matches) return; clearTimeout(tClose); set(true); });
  dd.addEventListener("mouseleave", () => { if (!hoverMQ.matches) return; clearTimeout(tClose); tClose = setTimeout(() => set(false), 220); });
  /* clic souris quand le survol l'a déjà ouvert : on le laisse ouvert ; clavier (detail 0) : bascule */
  btn.addEventListener("click", e => set(hoverMQ.matches && e.detail > 0 ? true : !isOpen()));
  /* Échap ferme d'abord ce menu (et pas tout le menu mobile) */
  dd.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { e.stopPropagation(); set(false); btn.focus(); } });
  dd.addEventListener("focusout", e => { if (e.relatedTarget && !dd.contains(e.relatedTarget)) set(false); });
  document.addEventListener("click", e => { if (!dd.contains(e.target)) set(false); });
  /* fait défiler sous l'en-tête collant */
  const goTo = el => {
    const y = el.getBoundingClientRect().top + scrollY - ($("header.bar").offsetHeight + 24);
    scrollTo({ top: Math.max(0, y), behavior: RM ? "auto" : "smooth" });
  };
  dd.addEventListener("click", e => {
    const a = e.target.closest("a"); if (!a) return;
    set(false);
    if ("mcls" in a.dataset) { /* Manuels PDF : sur la page des manuels, filtre sur place */
      if (!$("#shopGrid")) return;
      e.preventDefault(); setShopCls(a.dataset.mcls); goTo($("#manuels")); return;
    }
    /* autre page, ou classe qui a sa propre page (cours/<classe>/) : le lien s’ouvre normalement */
    if (!fb || !/^cours\.html/.test(a.getAttribute("href") || "")) return;
    e.preventDefault();
    const cls = a.dataset.cls || "", cyc = a.dataset.cycGo || Object.keys(CYC).find(k => CYC[k].includes(cls));
    if (!cyc) return;
    level = cyc; sub = cls; render();
    if (sub) { const h = $("#clsTitle"); goTo($("#classPanel")); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    else { goTo($("#filters")); const t = [...fb.querySelectorAll("button")].find(x => x.textContent === level); if (t) t.focus({ preventScroll: true }); }
  });
});

/* ---------- Chiffres clés ---------- */
let VCNT = 0;
const chiffre = n => (+n).toLocaleString("fr-FR").replace(/\s/g, "\u00a0");
function updStats() {
  const m = { stDocs: STATIC_PDFS.length + LIVE.length + (window.COURSE_N || 0) + (SHOP ? SHOP.manuels.length : 0), stVids: VCNT };
  /* encadré « En chiffres » de l'accueil : manuels, pages et chapitres d'après donnees/boutique.json (valeurs du HTML en attendant) */
  if (SHOP && SHOP.manuels.length) {
    const somme = k => SHOP.manuels.reduce((s, x) => s + (Number(x[k]) || 0), 0);
    m.stMan = SHOP.manuels.length;
    if (somme("pages")) m.stPages = somme("pages");
    if (somme("chapitres")) m.stChap = somme("chapitres");
  }
  for (const k in m) { const el = document.getElementById(k); if (!el) continue; el.dataset.n = m[k]; if (el.dataset.done) el.textContent = chiffre(m[k]); }
  const vc = document.getElementById("stVidsCard"); if (vc) vc.hidden = !VCNT;
}
updStats();
(() => {
  /* I8 : la valeur réelle est dans le HTML ; l'animation part de 0 seulement si le mouvement est autorisé */
  const st = $(".stats"); if (!st || RM || !("IntersectionObserver" in window)) { $$(".stats strong").forEach(e => { e.textContent = (+e.dataset.n).toLocaleString("fr-FR").replace(/\s/g, "\u00a0"); e.dataset.done = "1"; }); return; }
  const els = $$(".stats strong");
  const count = el => {
    const to = +el.dataset.n, t0 = performance.now(), D = 1100; el.dataset.done = "1";
    const step = t => { const p = Math.min(1, (t - t0) / D); el.textContent = (p < 1 ? Math.round(to * (1 - Math.pow(1 - p, 3))) : to).toLocaleString("fr-FR").replace(/\s/g, "\u00a0"); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const o = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return;
    o.disconnect(); els.forEach(count);
  }, { threshold: .4 });
  const r = st.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) { els.forEach(e => { e.textContent = (+e.dataset.n).toLocaleString("fr-FR").replace(/\s/g, "\u00a0"); e.dataset.done = "1"; }); return; }
  els.forEach(e => { e.textContent = "0"; });
  o.observe(st);
})();

/* ---------- En-tête, progression, retour en haut, lien actif ---------- */
(() => {
  const hb = $("header.bar"), prog = $(".prog"), top = $(".top"), links = $$('#mainNav > ul > li > a[href^="#"]:not(.cta), #coursBtn');
  let tk = false;
  const onScroll = () => {
    tk = false;
    const max = R.scrollHeight - innerHeight;
    hb.classList.toggle("compact", scrollY > 40);
    prog.style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0) + ")";
    top.classList.toggle("show", scrollY > 600);
    let cur = null;
    links.forEach(a => { const s = $(a.dataset.target || a.getAttribute("href")); if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = a; });
    if (max > 0 && scrollY >= max - 4) cur = links[links.length - 1];
    links.forEach(a => { a.classList.toggle("on", a === cur); if (a === cur && a.tagName === "A") a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
  };
  addEventListener("scroll", () => { if (!tk) { tk = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  top.addEventListener("click", () => { scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); $("#contenu").focus({ preventScroll: true }); });
  onScroll();
})();

/* ---------- Apparition discrète des cartes (le contenu reste visible sans animation) ---------- */
if (!RM && "IntersectionObserver" in window && Element.prototype.animate) {
  const io = new IntersectionObserver(es => {
    let i = 0;
    es.forEach(e => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      e.target.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: i++ * 70, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    });
  }, { threshold: .15 });
  $$(".stats li,#recherche .card,#videos .vid,.social li").forEach(x => io.observe(x));
}

/* ---------- Démo : forme d'aire constante qui tend vers le disque ---------- */
(() => {
  const r = $("#opt"), p = $("#shp"), out = $("#ratio"), v = $("#verdict"), fm = $("#fm");
  if (!r || !p) return;
  function draw(t) {
    const N = 360, k = 1 - t, pts = []; let A = 0, P = 0;
    for (let i = 0; i < N; i++) { const a = 2 * Math.PI * i / N, q = 1 + k * (.26 * Math.cos(3 * a) + .12 * Math.sin(5 * a)); pts.push([q * Math.cos(a), q * Math.sin(a)]); }
    for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N]; A += (a[0] * b[1] - b[0] * a[1]) / 2; P += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const s = 80 * Math.sqrt(Math.PI / A);
    p.setAttribute("d", "M" + pts.map(c => (c[0] * s).toFixed(1) + " " + (c[1] * s).toFixed(1)).join("L") + "Z");
    const q2 = t === 1 ? 1 : P * P / (4 * Math.PI * A);
    out.textContent = q2.toFixed(2).replace(".", ",");
    v.textContent = t === 1 ? "Optimum atteint : c’est le disque !" : "Minimum possible : 1 (le disque)";
  }
  let auto = !RM, t0 = null, vis = true, raf = 0;
  const stop = () => { auto = false; cancelAnimationFrame(raf); };
  r.addEventListener("pointerdown", stop); r.addEventListener("keydown", stop);
  r.addEventListener("input", () => { stop(); draw(r.value / 100); });
  draw(0);
  const step = now => {
    if (!auto || !vis) { raf = 0; return; }
    if (t0 === null) t0 = now;
    const x = ((now - t0) / 1000) % 9, t = x < 1 ? 0 : x < 4.5 ? (1 - Math.cos(Math.PI * (x - 1) / 3.5)) / 2 : x < 6.5 ? 1 : (1 + Math.cos(Math.PI * (x - 6.5) / 2.5)) / 2;
    r.value = Math.round(t * 100); draw(t);
    raf = requestAnimationFrame(step);
  };
  /* M5 : animation et formule tournante en pause hors écran */
  const F = ["x² + y² = r²", "Δ<sub>p</sub>u + Δ<sub>q</sub>u = f", "δJ(u) = 0", "J(Ω) = ∫ F dx"]; let k = 0, iv = 0;
  const rotate = on => {
    clearInterval(iv);
    if (on && !RM && fm) iv = setInterval(() => { k = (k + 1) % F.length; fm.classList.add("fade"); setTimeout(() => { fm.innerHTML = F[k]; fm.classList.remove("fade"); }, 300); }, 3200);
  };
  const setVis = on => { vis = on; rotate(on); if (on && auto && !raf) raf = requestAnimationFrame(step); };
  if ("IntersectionObserver" in window) new IntersectionObserver(e => setVis(e[0].isIntersecting)).observe(p.ownerSVGElement);
  else setVis(true);
})();

/* ---------- Présentation et vidéos (depuis donnees/*.json ou l'espace Claude) ---------- */
/* Paragraphe « faits » : une ligne par information, « Libellé : valeur » met le libellé en gras. */
function setFacts(el, v) {
  el.textContent = "";
  v.trim().split(/\r?\n/).forEach((line, i) => {
    if (i) el.appendChild(document.createElement("br"));
    const m = line.match(/^([^:]{1,40}?)\s*:\s+(.*)$/);
    if (m) { const s = document.createElement("strong"); s.textContent = m[1] + " :"; el.append(s, " " + m[2]); } else el.append(line);
  });
}
function applyProfile(p) {
  if (!p || typeof p !== "object") return;
  const set = (el, v) => { if (el && typeof v === "string" && v.trim()) el.textContent = v.trim(); };
  set($(".hero .lead"), p.lead);
  if (typeof p.email === "string" && /^[^\s@]+@[^\s@]+$/.test(p.email.trim())) { SHOP_MAIL = p.email.trim(); renderShop(); if (sub) renderPdfs(); }
  const ps = $$("#presentation .about p"); set(ps[0], p.about1);
  if (ps[1] && typeof p.about2 === "string" && p.about2.trim()) setFacts(ps[1], p.about2);
  if ("youtube" in p) {
    const ul = $(".social"); ul.innerHTML = "";
    [["YouTube", p.youtube], ["Instagram", p.instagram], ["TikTok", p.tiktok], ["LinkedIn", p.linkedin], ["Email", /^[^\s@]+@[^\s@]+$/.test(String(p.email || "").trim()) ? "mailto:" + String(p.email).trim() : ""]].forEach(([n, u]) => {
      u = String(u || "").trim();
      if (!u || !(u.startsWith("https://") || u.startsWith("mailto:"))) return;
      const li = document.createElement("li"), a = document.createElement("a");
      a.href = u; a.dataset.net = n;
      if (n === "Email") a.textContent = n;
      else { a.textContent = n; a.target = "_blank"; a.rel = "noopener"; const s = document.createElement("span"); s.className = "sr"; s.textContent = " (nouvel onglet)"; a.appendChild(s); }
      li.appendChild(a); ul.appendChild(li);
    });
  }
}
const vg = $("#videos .grid"), vDef = vg ? vg.innerHTML : "";
let VL = [], vFromData = false;
function renderVideos() {
  if (!vg) return;
  if (!VL.length) { vg.innerHTML = vDef; return; }
  vg.innerHTML = VL.map(v => `<article class="card vid"><span class="cover" aria-hidden="true"><span class="thumb"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><span>${esc(v.s || v.n)}</span></span></span><h3><a href="${v.url && v.url.startsWith("https://") ? esc(v.url) : "#videos"}" target="_blank" rel="noopener">${esc(v.t)}<span class="sr"> (nouvel onglet)</span></a></h3><p class="meta">${[v.d, v.n].filter(Boolean).map(esc).join(" · ")}</p><ul class="badges">${(v.b || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>${ADMIN && v.id ? `<div class="row"><button type="button" class="btn mod" data-id="${esc(v.id)}">Modifier</button> <button type="button" class="btn btn-danger rm" data-id="${esc(v.id)}">Supprimer</button></div>` : ""}</article>`).join("");
}
getJSON("donnees/profil.json").then(applyProfile).catch(() => {});
getJSON("donnees/videos.json").then(a => {
  if (!Array.isArray(a)) return;
  vFromData = true;
  VL = a.filter(v => v && v.titre).map(v => ({ t: v.titre, d: v.duree || "", n: v.niveau || "", s: v.symbole || "", url: String(v.lien || "").trim(), b: Array.isArray(v.accessibilite) ? v.accessibilite : [] }));
  renderVideos(); VCNT = VL.length; updStats();
}).catch(() => {});

/* ---------- Espace d'administration (environnement Claude uniquement) ---------- */
(async () => {
  if (!window.claude) return;
  try { const u = await claude.use("user"); ADMIN = !!(u && ((await u.canEdit()) || (await u.isOwner()))); } catch (e) { /* lecture seule */ }
  try {
    DB = await claude.use("db");
    if (DB) DB.collection("docs").orderBy("order", "desc").onSnapshot(s => { LIVE = s.docs.map(x => Object.assign({ id: x.id }, x.data())); render(); updStats(); }, () => {});
  } catch (e) { DB = null; }
  if (ADMIN) { try { ASSETS = await claude.use("assets"); } catch (e) { ASSETS = null; } }
  if (ADMIN && ASSETS && DB && $("#admin")) $("#admin").hidden = false;
  if (DB && $("#presentation")) siteInit();
  render();
})();
(() => {
  const fFile = $("#fFile"), fTitle = $("#fTitle"), fStatus = $("#fStatus"), fAdd = $("#fAdd"), fLevel = $("#fLevel"), fPart = $("#fPart");
  if (!fAdd) return;
  fAdd.addEventListener("click", async () => {
    const f = fFile.files[0], t = fTitle.value.trim();
    if (!f || !t) { fStatus.textContent = "Choisis un fichier et écris un titre."; return; }
    if (f.size > 20 * 1024 * 1024) { fStatus.textContent = "Le fichier dépasse 20 Mo."; return; }
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { fStatus.textContent = "Seuls les fichiers PDF sont acceptés."; return; }
    if (!ASSETS || !DB) { fStatus.textContent = "Espace d’ajout indisponible."; return; }
    fAdd.disabled = true; fStatus.textContent = "Envoi en cours…";
    try {
      const up = await ASSETS.upload(f);
      const b = $$("#admin .chk input:checked").map(x => x.value);
      const ext = (f.name.split(".").pop() || "").toUpperCase();
      await DB.collection("docs").add({ t, n: fLevel.value, part: fPart.value, f: ext, b, url: up.url, asset: up.id, order: Date.now() });
      fStatus.textContent = "Document ajouté."; fFile.value = ""; fTitle.value = "";
      $$("#admin .chk input").forEach(x => { x.checked = false; });
    } catch (e) { fStatus.textContent = "Échec : " + ((e && e.message) || "erreur inconnue"); }
    fAdd.disabled = false;
  });
  $("#classPanel").addEventListener("click", async e => {
    const b = e.target.closest(".pdel"); if (!b || !DB) return;
    if (b.dataset.arm !== "1") { b.dataset.arm = "1"; b.textContent = "Confirmer la suppression"; return; }
    try { await DB.collection("docs").doc(b.dataset.id).delete(); if (b.dataset.asset && ASSETS) await ASSETS.delete(b.dataset.asset); } catch (x) { b.textContent = "Suppression impossible"; }
  });
})();

async function siteInit() {
  const g = id => document.getElementById(id);
  let edit = null;
  const link = n => { const a = $$(".social a").find(x => x.dataset.net === n || x.textContent.trim() === n); return a ? a.href : ""; };
  const mail = () => { const a = $('.social a[href^="mailto:"]'); return a ? a.getAttribute("href").slice(7) : ""; };
  const apply = applyProfile, rv = renderVideos;
  DB.doc("site/profile").onSnapshot(s => { if (s.exists) apply(s.data()); }, () => {});
  /* une collection vide dans Claude ne masque pas les vidéos de donnees/videos.json */
  DB.collection("videos").orderBy("order", "desc").onSnapshot(s => { if (!s.docs.length && vFromData) return; VL = s.docs.map(x => Object.assign({ id: x.id }, x.data())); rv(); VCNT = VL.length; updStats(); }, () => {});
  if (!ADMIN) return;
  try { const s0 = await DB.doc("site/profile").get(); if (s0.exists) apply(s0.data()); } catch (e) { /* profil par défaut */ }
  const P = document.createElement("div"); P.className = "card adm";
  P.innerHTML = `<h3>Modifier mes informations (visible seulement par toi)</h3>
  <label for="pLead">Phrase d’accueil</label><textarea id="pLead" rows="4"></textarea>
  <label for="pA1">À propos : premier paragraphe</label><textarea id="pA1" rows="5"></textarea>
  <label for="pA2">À propos : thèse et formation</label><textarea id="pA2" rows="6"></textarea>
  <label for="pMail">E-mail</label><input id="pMail" type="email" autocomplete="email">
  <label for="pYt">Lien YouTube (vide = masqué)</label><input id="pYt" type="url" placeholder="https://…">
  <label for="pIg">Lien Instagram</label><input id="pIg" type="url" placeholder="https://…">
  <label for="pTt">Lien TikTok</label><input id="pTt" type="url" placeholder="https://…">
  <label for="pLi">Lien LinkedIn</label><input id="pLi" type="url" placeholder="https://…">
  <div class="row"><button type="button" class="btn btn-primary" id="pSave">Enregistrer</button></div><p id="pStat" class="meta" aria-live="polite"></p>`;
  $("#presentation").insertAdjacentElement("beforebegin", P);
  g("pLead").value = $(".hero .lead").textContent.trim();
  const ps = $$("#presentation .about p"); g("pA1").value = ps[0].textContent.trim(); g("pA2").value = ps[1].innerText.trim();
  g("pMail").value = mail(); [["pYt", "YouTube"], ["pIg", "Instagram"], ["pTt", "TikTok"], ["pLi", "LinkedIn"]].forEach(([i, n]) => { g(i).value = link(n); });
  g("pSave").onclick = async () => {
    const o = { lead: g("pLead").value.trim(), about1: g("pA1").value.trim(), about2: g("pA2").value.trim(), email: g("pMail").value.trim(), youtube: g("pYt").value.trim(), instagram: g("pIg").value.trim(), tiktok: g("pTt").value.trim(), linkedin: g("pLi").value.trim() };
    if (["youtube", "instagram", "tiktok", "linkedin"].some(k => o[k] && !o[k].startsWith("https://"))) { g("pStat").textContent = "Les liens doivent commencer par https://"; return; }
    if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) { g("pStat").textContent = "E-mail invalide."; return; }
    try { await DB.doc("site/profile").set(o); apply(o); g("pStat").textContent = "Enregistré."; } catch (e) { g("pStat").textContent = "Échec : " + ((e && e.message) || "erreur"); }
  };
  const V = document.createElement("div"); V.className = "card adm";
  V.innerHTML = `<h3>Ajouter ou modifier une vidéo</h3>
  <label for="vT">Titre</label><input id="vT" type="text">
  <label for="vD">Durée (ex. : 6 min)</label><input id="vD" type="text">
  <label for="vN">Niveau</label><select id="vN"><optgroup label="Collège"><option>6e</option><option>5e</option><option>4e</option><option>3e</option></optgroup><optgroup label="Lycée"><option>2nde S</option><option>1re S1</option><option>1re S2</option><option>Tle S1</option><option>Tle S2</option></optgroup><optgroup label="Université"><option>L1</option><option>L2</option><option>L3</option><option>M1</option><option>M2</option></optgroup></select>
  <label for="vU">Lien de la vidéo (https://…)</label><input id="vU" type="url">
  <fieldset class="chk"><legend>Accessibilité</legend><label><input class="vb" type="checkbox" value="Sous-titres">Sous-titres</label><label><input class="vb" type="checkbox" value="Transcription">Transcription</label><label><input class="vb" type="checkbox" value="Audiodescription">Audiodescription</label></fieldset>
  <div class="row"><button type="button" class="btn btn-primary" id="vSave">Ajouter la vidéo</button><button type="button" class="btn" id="vCancel">Annuler</button></div><p id="vStat" class="meta" aria-live="polite"></p>`;
  vg.parentElement.insertBefore(V, vg);
  const reset = () => { edit = null; ["vT", "vD", "vU"].forEach(i => { g(i).value = ""; }); V.querySelectorAll(".vb").forEach(x => { x.checked = false; }); g("vSave").textContent = "Ajouter la vidéo"; };
  g("vCancel").onclick = reset;
  g("vSave").onclick = async () => {
    const o = { t: g("vT").value.trim(), d: g("vD").value.trim(), n: g("vN").value, url: g("vU").value.trim(), b: [...V.querySelectorAll(".vb:checked")].map(x => x.value) };
    if (!o.t || !o.url.startsWith("https://")) { g("vStat").textContent = "Titre et lien en https:// obligatoires."; return; }
    try {
      if (edit) { const old = VL.find(x => x.id === edit); o.order = (old && old.order) || Date.now(); await DB.doc("videos/" + edit).set(o); }
      else { o.order = Date.now(); await DB.collection("videos").add(o); }
      g("vStat").textContent = "Enregistré."; reset();
    } catch (e) { g("vStat").textContent = "Échec : " + ((e && e.message) || "erreur"); }
  };
  vg.addEventListener("click", async e => {
    const m = e.target.closest(".mod"), r = e.target.closest(".rm");
    if (m) { const v = VL.find(x => x.id === m.dataset.id); if (!v) return; edit = v.id; g("vT").value = v.t || ""; g("vD").value = v.d || ""; g("vN").value = v.n || "L1"; g("vU").value = v.url || ""; V.querySelectorAll(".vb").forEach(x => { x.checked = (v.b || []).includes(x.value); }); g("vSave").textContent = "Mettre à jour la vidéo"; V.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); return; }
    if (r) { if (r.dataset.arm !== "1") { r.dataset.arm = "1"; r.textContent = "Confirmer"; return; } try { await DB.doc("videos/" + r.dataset.id).delete(); } catch (x) { r.textContent = "Suppression impossible"; } }
  });
}

/* Compteur de visites (Supabase, table « visites ») : sans cookie ni donnée personnelle.
   On enregistre la page, si c'est le premier passage sur ce navigateur et si c'est la première page du jour.
   Seulement sur le site en ligne (pas en local ni pendant les tests). Lecture : vues « visites_par_jour » et « pages_les_plus_vues ». */
(() => {
  if (!/(^|\.)falloubeye\.com$/.test(location.hostname) || navigator.webdriver) return;
  let nouveau = false, jour = false;
  try {
    const auj = new Date().toISOString().slice(0, 10);
    nouveau = !localStorage.getItem("jm_vu"); jour = localStorage.getItem("jm_jour") !== auj;
    localStorage.setItem("jm_vu", "1"); localStorage.setItem("jm_jour", auj);
  } catch (e) { /* stockage refusé : la page est quand même comptée */ }
  let provenance = null;
  try { const r = document.referrer && new URL(document.referrer).hostname; if (r && r !== location.hostname) provenance = r.slice(0, 100); } catch (e) { /* referrer illisible */ }
  const CLE = "sb_publishable_pcy5H_hzw7uxUpXtnt2EFw_fahTenfi"; /* clé publique du projet, faite pour le navigateur */
  fetch("https://ltgwicsetceyxxqeatkz.supabase.co/rest/v1/visites", {
    method: "POST", keepalive: true,
    headers: { apikey: CLE, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ page: (location.pathname || "/").slice(0, 200), nouveau, premiere_du_jour: jour, provenance }),
  }).catch(() => {});
})();

/* ---------- Application : installation et lecture hors connexion (sw.js) ----------
   Pas pendant les tests automatiques (navigator.webdriver), pour qu'ils voient toujours le site tel quel. */
(() => {
  const autonome = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const btns = $$("[data-installer]"), etat = $("[data-app-etat]"), aide = $("[data-app-aide]");
  /* l'aide met en avant l'appareil du visiteur */
  const os = ios ? "ios" : android ? "android" : "ordi";
  $$(`[data-app-aide] [data-os="${os}"]`).forEach(li => li.classList.add("ici"));
  if (autonome) { if (etat) etat.textContent = "L’application est installée sur cet appareil."; }
  else btns.forEach(b => { b.hidden = false; });

  /* Chrome, Edge et Android proposent l'installation directe ; ailleurs (iPhone, navigateur de TikTok…) le bouton ouvre le mode d'emploi */
  let invite = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; });
  btns.forEach(b => b.addEventListener("click", async () => {
    if (!invite) {
      if (aide) { aide.open = true; const li = aide.querySelector(".ici") || aide; li.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); }
      return;
    }
    invite.prompt();
    const { outcome } = await invite.userChoice;
    invite = null; btns.forEach(x => { x.hidden = true; });
    if (etat) etat.textContent = outcome === "accepted" ? "Installation en cours : l’icône JolofMaths va apparaître sur ton écran d’accueil." : "";
  }));
  addEventListener("appinstalled", () => { btns.forEach(x => { x.hidden = true; }); if (etat) etat.textContent = "L’application est installée."; });

  if (!("serviceWorker" in navigator) || navigator.webdriver) return;
  if (location.protocol !== "https:" && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  navigator.serviceWorker.register(new URL("sw.js", RACINE).href).catch(() => {});

  /* page de classe : enregistrer tous ses chapitres pour les lire sans réseau */
  const zone = $("[data-horsligne]");
  if (!zone || !("caches" in window)) return;
  const bouton = zone.querySelector("[data-enregistrer]"), info = zone.querySelector("[data-hl-etat]");
  const adresses = [location.href.split(/[?#]/)[0], ...$$(".classe-chap a").map(a => a.href.split("#")[0])];
  const MATHJAX = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js";
  const dejaLa = async () => { const c = await caches.open("jm-site-v3"); return (await Promise.all(adresses.map(u => c.match(u)))).every(Boolean); };
  const fini = () => { bouton.textContent = "Mettre à jour"; info.textContent = "✓ Cette classe est lisible sans connexion sur cet appareil."; };
  zone.hidden = false;
  dejaLa().then(ok => { if (ok) fini(); }).catch(() => {});
  bouton.addEventListener("click", async () => {
    bouton.disabled = true;
    try {
      const c = await caches.open("jm-site-v3");
      let n = 0;
      for (const u of adresses) {
        const rep = await fetch(u, { cache: "no-cache" });
        if (!rep.ok) throw new Error(u);
        await c.put(u, rep);
        info.textContent = `Enregistrement… ${++n}/${adresses.length}`;
      }
      const ext = await caches.open("jm-externe-v1");
      if (!(await ext.match(MATHJAX))) await ext.put(MATHJAX, await fetch(MATHJAX, { mode: "no-cors" }));
      fini();
    } catch (e) {
      info.textContent = "Enregistrement interrompu (connexion perdue ?). Réessaie avec internet.";
    } finally { bouton.disabled = false; }
  });
})();
