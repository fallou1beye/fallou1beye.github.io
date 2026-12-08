/* JollofMaths (page d'accueil) : livre 3D, programme chapitre par chapitre, commentaires.
   Module chargé en plus de site.js. Three.js n'est téléchargé qu'après l'affichage de la page,
   et jamais en mode économie de données : la couverture en image reste alors visible. */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };

const CLASSES = ["6e", "5e", "4e", "3e", "2nde S"];
const COULEUR = { "6e": "#11795f", "5e": "#b5441c", "4e": "#6a2c86", "3e": "#1f3f78", "2nde S": "#8c1d3c" };
const slug = c => c.toLowerCase().replace(/\s+/g, "-");
const couverture = (c, t) => `images/couvertures/maths-${slug(c)}-${t === "num" ? "numerique" : "geometrie"}.webp`;
const coursUrl = c => "cours.html?classe=" + encodeURIComponent(c).replace(/%20/g, "+");

/* ================= Livre 3D ================= */
(() => {
  const scene = $("#scene3d"); if (!scene) return;
  const etat = { c: "3e", t: "num" };
  let MAN = {}; /* "3e|num" -> { pages, lien, titre } */
  let prix = 1500, livre = null;

  const fiche = () => {
    const m = MAN[etat.c + "|" + etat.t] || {};
    $("#livreTitre").textContent = `Maths ${etat.c}, activités ${etat.t === "num" ? "numériques" : "géométriques"}`;
    $("#livrePages").textContent = m.pages ? m.pages + " pages" : "";
    $(".livre-prix").textContent = prix.toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + " F";
    const a = $("#livreAchat");
    if (m.lien) { a.href = m.lien; a.hidden = false; } else a.hidden = true;
    $("#livreSecours").src = couverture(etat.c, etat.t);
    scene.style.setProperty("--classe", COULEUR[etat.c]);
  };
  fetch("donnees/boutique.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    if (+d.prix_manuel) prix = +d.prix_manuel;
    (d.manuels || []).forEach(m => { if (m && m.classe) MAN[m.classe + "|" + (m.partie === "geo" ? "geo" : "num")] = { pages: m.pages, lien: String(m.lien || "").startsWith("https://") ? m.lien : "" }; });
    fiche(); livre && livre.maj();
  }).catch(() => {});

  const choisir = (c, t) => {
    if (c === etat.c && t === etat.t) return;
    etat.c = c; etat.t = t;
    $$("[data-lc]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lc === c));
    $$("[data-lt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lt === t));
    fiche(); livre ? livre.tourner() : null;
  };
  $$("[data-lc]").forEach(b => b.addEventListener("click", () => choisir(b.dataset.lc, etat.t)));
  $$("[data-lt]").forEach(b => b.addEventListener("click", () => choisir(etat.c, b.dataset.lt)));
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
    const couv = (c, t) => {
      const k = c + t;
      if (!cache[k]) { const x = tex.load(couverture(c, t)); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; cache[k] = x; }
      return cache[k];
    };
    const toile = (w, h, f) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; f(cv.getContext("2d"), w, h); const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; return x; };
    const tranche = toile(64, 512, (g, w, h) => { g.fillStyle = "#f7f4ec"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(120,110,90,${.06 + Math.random() * .08})`; g.fillRect(x, 0, 1, h); } });
    const dos = (c, t) => toile(96, 1024, (g, w, h) => {
      g.fillStyle = COULEUR[c]; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(0, 40, w, 6); g.fillRect(0, h - 46, w, 6);
      g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 38px Poppins, Arial, sans-serif"; g.fillText(`MATHS ${c.toUpperCase()}  ·  ${t === "num" ? "NUMÉRIQUE" : "GÉOMÉTRIE"}`, 0, 0); g.restore();
    });
    const M = {
      devant: new THREE.MeshStandardMaterial({ roughness: .5 }), arriere: new THREE.MeshStandardMaterial({ roughness: .6 }),
      dos: new THREE.MeshStandardMaterial({ roughness: .55 }), pages: new THREE.MeshStandardMaterial({ map: tranche, roughness: .9 })
    };
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.986, 1), [M.pages, M.dos, M.pages, M.pages, M.devant, M.arriere]);
    const grp = new THREE.Group(); grp.add(mesh); sc.add(grp);
    const maj = () => {
      M.devant.map = couv(etat.c, etat.t); M.devant.needsUpdate = true;
      M.arriere.color.set(COULEUR[etat.c]);
      if (M.dos.map) M.dos.map.dispose(); M.dos.map = dos(etat.c, etat.t); M.dos.needsUpdate = true;
      const m = MAN[etat.c + "|" + etat.t]; mesh.scale.z = .05 + (m && m.pages ? m.pages : 110) * .00105;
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

/* ================= Programme chapitre par chapitre ================= */
(() => {
  const listes = $("#progListes"); if (!listes) return;
  /* Chapitres des manuels (titre, page du manuel), dans l'ordre du programme. */
  const CH = {
    "6e": { num: [["Nombres décimaux arithmétiques", 3], ["Addition des nombres décimaux", 16], ["Soustraction des nombres décimaux", 27], ["Rangement des nombres décimaux", 37], ["Multiplication des nombres décimaux", 48], ["Division des nombres décimaux et fractions", 60], ["Organisation d’un calcul", 74], ["Proportionnalité", 85], ["Nombres décimaux relatifs", 97], ["Repérage sur une droite et dans le plan", 109]],
      geo: [["Introduction à la géométrie", 3], ["Le cercle", 16], ["Droites perpendiculaires et droites parallèles", 27], ["Symétrie orthogonale par rapport à une droite", 39], ["Les angles", 51], ["Les polygones", 63], ["Les aires", 81], ["Géométrie dans l’espace", 93], ["Repérage sur la sphère", 105]] },
    "5e": { num: [["Puissances dans 𝔻", 3], ["Multiples et diviseurs", 16], ["Nombres premiers, PPCM et PGCD", 28], ["Fractions : simplifier et comparer", 41], ["Opérations sur les fractions", 54], ["Proportionnalité", 67], ["Décimaux relatifs : rangement, somme", 82], ["Produit, quotient et puissances", 96], ["Équations et inéquations", 109], ["Repère et représentation graphique", 123]],
      geo: [["La symétrie centrale", 3], ["Les angles", 18], ["Le parallélogramme", 32], ["Les triangles", 46], ["Triangles particuliers", 59], ["Le trapèze et le rectangle", 71], ["Le losange et le carré", 82], ["Géométrie dans l’espace : le prisme droit", 95]] },
    "4e": { num: [["Les nombres rationnels", 3], ["Opérations dans ℚ", 14], ["Valeur absolue, comparaison et approximation", 26], ["Calcul algébrique", 37], ["Équations à une inconnue", 47], ["Inéquations et systèmes d’inéquations", 57], ["Applications linéaires", 68], ["Statistique", 78]],
      geo: [["Distance", 3], ["Droite des milieux", 24], ["Droites remarquables du triangle", 39], ["Triangle rectangle", 55], ["Translations et vecteurs", 72], ["Rotations et polygones réguliers", 89], ["Projection orthogonale dans le plan", 107], ["Géométrie dans l’espace", 122]] },
    "3e": { num: [["Racine carrée et valeur absolue", 3], ["Équations et inéquations à une inconnue", 21], ["Équations et systèmes à deux inconnues", 37], ["Inéquations et systèmes à deux inconnues", 51], ["Applications affines", 64], ["Statistique", 77]],
      geo: [["Théorème de Thalès", 3], ["Relations trigonométriques dans un triangle rectangle", 18], ["Angles inscrits, angles au centre", 31], ["Vecteurs", 43], ["Transformations du plan", 56], ["Repérage dans le plan", 70], ["Géométrie dans l’espace", 85]] },
    "2nde S": { num: [["Calcul dans ℝ", 3], ["Intervalles et calcul approché", 18], ["Équations, inéquations et systèmes du premier degré", 30], ["Équations et inéquations du second degré", 42], ["Polynômes et fractions rationnelles", 54], ["Généralités sur les fonctions", 65], ["Statistique", 84]],
      geo: [["Calcul vectoriel", 3], ["Barycentre", 16], ["Repérage cartésien", 27], ["Angles orientés et trigonométrie", 38], ["Produit scalaire", 50], ["Transformations du plan", 61], ["Géométrie dans l’espace", 73]] }
  };
  const vus = new Set(lsGet("jm-vus", []));
  let classe = lsGet("jm-classe", "3e"); if (!CH[classe]) classe = "3e";
  const q = $("#progQ"), sans = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const cle = (c, t, i) => `${slug(c)}-${t}-${i}`;
  const ligne = (c, t, i, [titre, page], avecClasse) => {
    const k = cle(c, t, i), vu = vus.has(k);
    return `<li class="pchap${vu ? " est-vu" : ""}"><span class="chap-n">${i + 1}</span>
      <a class="chap-t" href="${coursUrl(c)}">${esc(titre)}<small>${avecClasse ? esc(c) + ", " : ""}manuel ${t === "num" ? "numérique" : "géométrie"}, p. ${page}</small></a>
      <label class="chap-vu"><input type="checkbox" data-k="${k}"${vu ? " checked" : ""}><span>Vu</span></label></li>`;
  };
  const suivi = () => {
    const tous = ["num", "geo"].flatMap(t => CH[classe][t].map((ch, i) => ({ k: cle(classe, t, i), titre: ch[0] })));
    const n = tous.filter(x => vus.has(x.k)).length, suivant = tous.find(x => !vus.has(x.k));
    $("#progJauge").style.width = (100 * n / tous.length) + "%";
    $("#progTexte").textContent = `${classe} : ${n} chapitre${n > 1 ? "s" : ""} vu${n > 1 ? "s" : ""} sur ${tous.length}`;
    const r = $("#progReprendre");
    r.hidden = !suivant; if (suivant) { r.textContent = "Continuer : " + suivant.titre; r.href = coursUrl(classe); }
  };
  const rendre = () => {
    const m = sans(q.value.trim());
    $$("[data-pc]").forEach(b => b.setAttribute("aria-selected", b.dataset.pc === classe));
    let html = "";
    if (m) {
      const res = [];
      CLASSES.forEach(c => ["num", "geo"].forEach(t => CH[c][t].forEach((ch, i) => { if (sans(ch[0]).includes(m)) res.push(ligne(c, t, i, ch, true)); })));
      if (res.length) html = `<div class="prog-col" style="grid-column:1/-1"><h3>${res.length} résultat${res.length > 1 ? "s" : ""}</h3><ol>${res.join("")}</ol></div>`;
    } else {
      html = ["num", "geo"].map(t => `<div class="prog-col"><h3>Activités ${t === "num" ? "numériques" : "géométriques"}</h3><ol>${CH[classe][t].map((ch, i) => ligne(classe, t, i, ch)).join("")}</ol></div>`).join("");
    }
    listes.innerHTML = html;
    $("#progVide").hidden = !!html;
    $("#progSuivi").hidden = !!m;
    suivi();
  };
  $$("[data-pc]").forEach(b => b.addEventListener("click", () => { classe = b.dataset.pc; lsSet("jm-classe", classe); q.value = ""; rendre(); }));
  q.addEventListener("input", rendre);
  listes.addEventListener("change", e => {
    const k = e.target.dataset.k; if (!k) return;
    e.target.checked ? vus.add(k) : vus.delete(k); lsSet("jm-vus", [...vus]);
    e.target.closest(".pchap").classList.toggle("est-vu", e.target.checked); suivi();
  });
  rendre();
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
      .catch(() => dire("L’envoi a échoué. Vérifie ta connexion et réessaie.", true))
      .finally(() => { btn.disabled = false; });
  });
})();
