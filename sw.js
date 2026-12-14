/* JolofMaths : service de l'application (lecture hors connexion).
   - Pages et fichiers du site : réseau d'abord (toujours la dernière version), copie gardée pour lire sans connexion.
     Si le réseau traîne plus de 5 s et qu'une copie existe, on l'affiche.
   - MathJax et polices : copie d'abord (adresses versionnées, elles ne changent pas).
   - Rien d'autre n'est intercepté (commentaires, compteur de visites, boutique Chariow). */
const SITE = "jm-site-v3"; /* changer le numéro renouvelle la copie de tous les visiteurs ; garder le même nom dans js/site.js */
const EXTERNE = "jm-externe-v1";
const ESSENTIEL = [
  "/", "/cours.html", "/manuels.html", "/hors-ligne.html",
  "/css/site.css", "/js/site.js", "/js/jolof.js", "/favicon.svg", "/images/logo/icone.svg", "/manifest.webmanifest",
  "/images/app/icone-192.png", "/donnees/boutique.json", "/donnees/profil.json", "/donnees/pdfs.json",
];
const EXTERNES = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SITE).then(c => c.addAll(ESSENTIEL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith("jm-") && n !== SITE && n !== EXTERNE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (u.pathname.startsWith("/pdfs/")) return;
    e.respondWith(reseauDabord(e, r.mode === "navigate"));
  } else if (EXTERNES.includes(u.hostname)) {
    e.respondWith(copieDabord(r));
  }
});

async function reseauDabord(e, navigation) {
  const r = e.request, c = await caches.open(SITE);
  const copie = await c.match(r, { ignoreSearch: navigation }) || (navigation ? await c.match(r.url.split("?")[0]) : undefined);
  const reseau = fetch(r).then(rep => {
    if (rep.ok && rep.type === "basic") e.waitUntil(c.put(r, rep.clone()));
    return rep;
  });
  if (copie) {
    const attente = new Promise(ok => setTimeout(() => ok(copie), 5000));
    return Promise.race([reseau.catch(() => copie), attente]);
  }
  try { return await reseau; }
  catch (x) {
    if (navigation) return (await c.match("/hors-ligne.html")) || Response.error();
    return Response.error();
  }
}

async function copieDabord(r) {
  const c = await caches.open(EXTERNE);
  const copie = await c.match(r);
  if (copie) return copie;
  const rep = await fetch(r);
  if (rep.ok || rep.type === "opaque") c.put(r, rep.clone());
  return rep;
}
