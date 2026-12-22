/* JolofMaths (page d'accueil) : livre 3D, boutique et commentaires.
   Module chargé en plus de site.js. Three.js n'est téléchargé qu'après l'affichage de la page,
   et jamais en mode économie de données : la couverture en image reste alors visible. */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const COULEUR = { "6e": "#11795f", "5e": "#b5441c", "4e": "#6a2c86", "3e": "#1f3f78", "2nde S": "#8c1d3c", "1re S1": "#1e5631", "1re S2": "#8a6500", "Tle S1": "#3a2c6e", "Tle S2": "#8c3a10", "L1": "#16263a" };
const slug = c => c.toLowerCase().replace(/\s+/g, "-");
/* couverture du manuel complet de la classe (champ « couverture » de boutique.json pour un autre manuel) */
const couverture = c => `images/couvertures/maths-${slug(c)}-complet.webp`;
/* couleur propre à un manuel quand une classe en a plusieurs (L1 : Analyse, Algèbre) */
const COULEUR_SUJET = { "Algèbre": "#0d4f57" };
const imageSure = u => /^[\w\/.-]+\.(webp|png|jpe?g)$/i.test(u) && !u.includes("..") ? u.replace(/^\//, "") : "";
const F = n => Number(n).toLocaleString("fr-FR").replace(/\s/g, " ") + " F";

/* ================= Livre 3D ================= */
(() => {
  const scene = $("#scene3d"); if (!scene) return;
  const etat = { c: "3e", i: 0 };
  let MAN = {}; /* "L1" -> [{ sujet, pages, prix, lien, couv, couleur }, …] */
  let prix = 2500, livre = null, choixFait = false;
  const cur = () => (MAN[etat.c] || [])[etat.i] || {};
  const couvDe = () => cur().couv || couverture(etat.c);
  const couleurDe = () => cur().couleur || COULEUR[etat.c];

  /* boutons des manuels d'une classe qui en a plusieurs (L1 : Analyse, Algèbre) */
  const sujets = $(".livre-sujets");
  const majSujets = () => {
    if (!sujets) return;
    const L = MAN[etat.c] || [];
    sujets.hidden = L.length < 2;
    sujets.innerHTML = L.length < 2 ? "" : L.map((m, i) => `<button type="button" class="chip" data-ls="${i}" aria-pressed="${i === etat.i}">${esc(m.sujet || "Manuel " + (i + 1))}</button>`).join("");
  };
  const montrer = i => { etat.i = i; $$("[data-ls]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ls === i)); fiche(); livre ? livre.tourner() : null; };
  if (sujets) sujets.addEventListener("click", e => { const b = e.target.closest("[data-ls]"); if (!b) return; choixFait = true; if (+b.dataset.ls !== etat.i) montrer(+b.dataset.ls); });

  const fiche = () => {
    const m = cur();
    $("#livreTitre").textContent = `Maths ${etat.c}${m.sujet ? " – " + m.sujet : ""}, le manuel complet`;
    $("#livrePages").textContent = m.pages ? m.pages + " pages" : "";
    $(".livre-prix").textContent = F(m.prix || prix);
    const a = $("#livreAchat");
    if (m.lien) { a.href = m.lien; a.hidden = false; } else a.hidden = true;
    $("#livreSecours").src = couvDe();
    scene.style.setProperty("--classe", couleurDe());
  };
  fetch("donnees/boutique.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    if (+d.prix_manuel) prix = +d.prix_manuel;
    (d.manuels || []).forEach(m => {
      if (!m || !m.classe) return;
      const sujet = typeof m.sujet === "string" ? m.sujet : "";
      (MAN[m.classe] = MAN[m.classe] || []).push({ sujet, pages: m.pages, prix: +m.prix || 0, lien: String(m.lien || "").startsWith("https://") ? m.lien : "",
        couv: imageSure(String(m.couverture || "").trim()), couleur: COULEUR_SUJET[sujet] || "" });
    });
    majSujets(); fiche(); livre && livre.maj();
  }).catch(() => {});

  const choisir = c => {
    if (c === etat.c) return;
    etat.c = c; etat.i = 0; choixFait = false;
    $$("[data-lc]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lc === c));
    majSujets(); fiche(); livre ? livre.tourner() : null;
  };
  /* une classe à plusieurs manuels : ils se relaient toutes les 6 s, jusqu'à ce qu'on en choisisse un */
  if (!RM) setInterval(() => {
    const n = (MAN[etat.c] || []).length;
    if (n > 1 && !choixFait && document.visibilityState === "visible" && !scene.matches(":hover")) montrer((etat.i + 1) % n);
  }, 6000);
  $$("[data-lc]").forEach(b => b.addEventListener("click", () => choisir(b.dataset.lc)));
  fiche();

  const co = navigator.connection || {};
  if (co.saveData || /2g/.test(co.effectiveType || "")) return;
  const lancer = () => import("./vendor/three.module.min.js").then(T => { livre = creerLivre(T); }).catch(() => {});
  if (document.readyState === "complete") setTimeout(lancer, 200); else addEventListener("load", () => setTimeout(lancer, 200), { once: true });

  function creerLivre(THREE) {
    const rd = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    rd.setPixelRatio(Math.min(devicePixelRatio, 2));
    rd.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
    cam.position.set(0, .1, 5.6);
    sc.add(new THREE.HemisphereLight(0xffffff, 0xd6e8e0, 2.1));
    const l1 = new THREE.DirectionalLight(0xffffff, 1.6); l1.position.set(-2.5, 3, 4); sc.add(l1);
    const l2 = new THREE.DirectionalLight(0xffe7a8, .8); l2.position.set(3, -1, -2); sc.add(l2);

    const tex = new THREE.TextureLoader(), cache = {};
    const couv = u => {
      if (!cache[u]) { const x = tex.load(u); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; cache[u] = x; }
      return cache[u];
    };
    const toile = (w, h, f) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; f(cv.getContext("2d"), w, h); const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; return x; };
    const tranche = toile(64, 512, (g, w, h) => { g.fillStyle = "#f7f4ec"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(120,110,90,${.06 + Math.random() * .08})`; g.fillRect(x, 0, 1, h); } });
    const dos = (c, coul, sujet) => toile(96, 1024, (g, w, h) => {
      g.fillStyle = coul; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(0, 40, w, 6); g.fillRect(0, h - 46, w, 6);
      g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 38px Poppins, Arial, sans-serif"; g.fillText(`MATHS ${c.toUpperCase()}  ·  ${sujet ? sujet.toUpperCase() : "MANUEL COMPLET"}`, 0, 0); g.restore();
    });
    const M = {
      devant: new THREE.MeshStandardMaterial({ roughness: .5 }), arriere: new THREE.MeshStandardMaterial({ roughness: .6 }),
      dos: new THREE.MeshStandardMaterial({ roughness: .55 }), pages: new THREE.MeshStandardMaterial({ map: tranche, roughness: .9 })
    };
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.986, 1), [M.pages, M.dos, M.pages, M.pages, M.devant, M.arriere]);
    const grp = new THREE.Group(); grp.add(mesh); sc.add(grp);
    const maj = () => {
      M.devant.map = couv(couvDe()); M.devant.needsUpdate = true;
      M.arriere.color.set(couleurDe());
      if (M.dos.map) M.dos.map.dispose(); M.dos.map = dos(etat.c, couleurDe(), cur().sujet); M.dos.needsUpdate = true;
      const m = cur(); mesh.scale.z = .05 + (m && m.pages ? m.pages : 220) * .00075;
    };
    maj(); if (document.fonts) document.fonts.ready.then(maj);

    const taille = () => { const r = scene.getBoundingClientRect(); if (!r.width) return; rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
    scene.prepend(rd.domElement); new ResizeObserver(taille).observe(scene); taille();
    scene.classList.add("pret");

    /* glisser pour tourner ; le livre revient ensuite doucement à sa place */
    const pose = { tour: 0, glisse: 0, chute: 0 }; let tire = null;
    scene.addEventListener("pointerdown", e => { tire = { x: e.clientX, b: pose.glisse }; scene.setPointerCapture(e.pointerId); });
    scene.addEventListener("pointermove", e => { if (tire) pose.glisse = tire.b + (e.clientX - tire.x) * .012; });
    const lacher = () => { tire = null; };
    scene.addEventListener("pointerup", lacher); scene.addEventListener("pointercancel", lacher);

    /* petites animations sans bibliothèque */
    const anims = [];
    const anime = (cle, de, a, ms, ease, fin) => { anims.push({ cle, de, a, ms, ease, fin, t0: performance.now() }); };
    const sortie = p => 1 - Math.pow(1 - p, 3), entree = p => p * p;
    const rebond = p => { const n = 7.5625, d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + .75; if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + .9375; return n * (p -= 2.625 / d) * p + .984375; };

    let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(scene);
    const t0 = performance.now();
    rd.setAnimationLoop(now => {
      if (!visible) return;
      for (let i = anims.length - 1; i >= 0; i--) {
        const a = anims[i], p = Math.min(1, (now - a.t0) / a.ms);
        pose[a.cle] = a.de + (a.a - a.de) * a.ease(p);
        if (p === 1) { anims.splice(i, 1); a.fin && a.fin(); }
      }
      const t = (now - t0) / 1000;
      if (!tire) pose.glisse *= .94;
      grp.rotation.y = -.42 + (RM ? 0 : Math.sin(t * .6) * .28) + pose.glisse + pose.tour;
      grp.rotation.x = -.08 + (RM ? 0 : Math.sin(t * .45) * .04);
      grp.rotation.z = .04;
      grp.position.y = (RM ? 0 : Math.sin(t * .9) * .05) + pose.chute;
      rd.render(sc, cam);
    });
    if (!RM) { pose.chute = 1.6; pose.tour = -Math.PI * 1.2; anime("chute", 1.6, 0, 1100, rebond); anime("tour", -Math.PI * 1.2, 0, 1400, sortie); }

    return {
      maj,
      tourner() {
        if (RM) { maj(); return; }
        for (let i = anims.length - 1; i >= 0; i--) if (anims[i].cle === "tour") anims.splice(i, 1);
        const d = pose.tour % (Math.PI * 2); pose.tour = d;
        anime("tour", d, d + Math.PI / 2, 320, entree, () => { maj(); anime("tour", d + Math.PI / 2, d + Math.PI * 2, 900, sortie); });
      }
    };
  }
})();

/* ================= Boutique : prix des manuels et du pack depuis donnees/boutique.json ================= */
(() => {
  if (!$("#boutique")) return;
  fetch("donnees/boutique.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d || !Array.isArray(d.manuels)) return;
    const prixDe = m => +m.prix > 0 ? +m.prix : +d.prix_manuel;
    /* prix d'un manuel des classes indiquées (« dès … » s'ils diffèrent) */
    $$("[data-prix-classes]").forEach(el => {
      const cl = el.dataset.prixClasses.split(","), v = d.manuels.filter(m => m && cl.includes(m.classe)).map(prixDe).filter(Boolean);
      if (v.length) el.textContent = (Math.min(...v) === Math.max(...v) ? "" : "dès ") + F(Math.min(...v));
    });
    $$("[data-prix]").forEach(el => { const v = +d[el.dataset.prix]; if (v) el.textContent = F(v); });
    /* pack : prix barré = somme des manuels qu'il contient */
    const pc = +d.prix_pack_complet, cl = Array.isArray(d.classes_pack_complet) ? d.classes_pack_complet : [];
    const total = d.manuels.filter(m => m && cl.includes(m.classe)).reduce((s, m) => s + prixDe(m), 0);
    const barre = $("[data-prix-barre]"), eco = $("[data-eco]");
    if (barre) { if (pc && total > pc) barre.textContent = F(total); else barre.remove(); }
    if (eco) { if (pc && total > pc) eco.textContent = "Économise " + F(total - pc); else eco.remove(); }
    const nom = $("[data-pack-nom]"); if (nom && String(d.titre_pack_complet || "").trim()) nom.textContent = d.titre_pack_complet.trim();
    const pack = $("#offrePackComplet");
    if (pack && String(d.lien_pack_complet || "").startsWith("https://")) pack.href = d.lien_pack_complet;
  }).catch(() => {});
})();

/* ================= Commentaires (Supabase) =================
   Table « commentaires » : tout le monde peut proposer un commentaire ;
   il n'apparaît qu'après validation (colonne « approuve » cochée dans Supabase).
   La clé ci-dessous est la clé publique du projet (faite pour être dans le navigateur). */
(() => {
  const form = $("#avisForm"); if (!form) return;
  const API = "https://ltgwicsetceyxxqeatkz.supabase.co/rest/v1/commentaires";
  const CLE = "sb_publishable_pcy5H_hzw7uxUpXtnt2EFw_fahTenfi";
  const H = { apikey: CLE, "Content-Type": "application/json" };
  const liste = $("#avisListe"), etat = $("#avisEtat");
  const date = d => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const dire = (t, err) => { etat.textContent = t; etat.classList.toggle("erreur", !!err); };

  const charger = () => fetch(API + "?select=nom,classe,note,message,cree_le&order=cree_le.desc&limit=100", { headers: H })
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(a => {
      $("#avisCompte").textContent = a.length ? `${a.length} commentaire${a.length > 1 ? "s" : ""}` : "";
      liste.innerHTML = a.length ? a.map(c => `<li class="avis-item"><div class="avis-tete"><span class="avis-nom">${esc(c.nom)}</span>${c.classe ? `<span class="avis-classe">${esc(c.classe)}</span>` : ""}${c.note ? `<span class="avis-note" role="img" aria-label="${c.note} sur 5">${"★".repeat(Math.min(5, c.note))}</span>` : ""}<time class="avis-date" datetime="${esc(c.cree_le)}">${date(c.cree_le)}</time></div><p>${esc(c.message)}</p></li>`).join("")
        : `<li class="avis-vide">Aucun commentaire pour l’instant. Sois le premier à écrire.</li>`;
    })
    .catch(() => { liste.innerHTML = `<li class="avis-vide">Les commentaires ne peuvent pas être affichés pour le moment. Réessaie plus tard.</li>`; });

  /* chargés quand la section approche de l'écran */
  if ("IntersectionObserver" in window) { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { o.disconnect(); charger(); } }, { rootMargin: "400px" }); o.observe(form); }
  else charger();

  form.addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(form), nom = String(f.get("nom") || "").trim(), message = String(f.get("message") || "").trim();
    if (f.get("site")) return; /* champ piège : rempli seulement par les robots */
    if (!nom) { dire("Écris ton prénom.", true); form.nom.focus(); return; }
    if (message.length < 3) { dire("Écris ton message.", true); form.message.focus(); return; }
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; dire("Envoi…");
    fetch(API, { method: "POST", headers: Object.assign({ Prefer: "return=minimal" }, H),
      body: JSON.stringify({ nom: nom.slice(0, 40), classe: String(f.get("classe") || "").slice(0, 20), note: +f.get("note") || 0, message: message.slice(0, 600) }) })
      .then(r => { if (!r.ok) throw new Error(r.status); form.reset(); dire("Merci ! Ton commentaire sera publié après relecture."); })
      /* 400 : refusé par la base (anti-flood ou message invalide) ; sinon, problème de réseau */
      .catch(e => dire(e.message === "400" ? "Beaucoup de commentaires attendent déjà d’être relus. Réessaie dans une heure." : "L’envoi a échoué. Vérifie ta connexion et réessaie.", true))
      .finally(() => { btn.disabled = false; });
  });
})();
