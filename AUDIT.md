# Audit du site « Fallou BÉYE – Doctorant en mathématiques »

Site statique (un `index.html` + 4 fichiers `corr-*.js`), sans framework ni build.
Export d'un artefact Claude : l'espace d'administration (ajout de PDF, vidéos, profil) ne s'active
que si `window.claude` est présent ; hors de cet environnement le site est en lecture seule.

**Mesures initiales** (serveur local gzip, Chrome 14x, `captures/avant/`, `.lighthouse/avant/`) :

| Lighthouse | Performance | Accessibilité | Bonnes pratiques | SEO |
|---|---|---|---|---|
| Mobile | **43** | 100 | 96 | 90 |
| Ordinateur | 84 | 100 | 96 | 90 |

FCP mobile 7,1 s · LCP 11,4 s · TBT 610 ms. `html-validate` : 40 erreurs. Aucun scroll horizontal
de 320 à 2560 px (mais masqué par `body{overflow-x:clip}`). 1 erreur console (favicon 404).

Statut : ✅ corrigé · ⏸️ en attente d'une information (voir « Reste à faire »)

---

## 🔴 Critique

| # | Fichier : ligne | Description | Cause probable | Correction prévue | Statut |
|---|---|---|---|---|---|
| C1 | `index.html:780` | La page pèse **4,5 Mo** : tout le contenu des cours (7 parties, 140 images en base64) est inline dans un `<script type="application/json">` parsé deux fois au chargement (l. 783 et 829). Mobile : FCP 7,1 s, LCP 11,4 s, Performance 43. | Données de cours embarquées dans la page d'accueil. | Sortir chaque classe dans `courses/<classe>.js`, chargé **à la demande** quand l'élève choisit sa classe. Garder dans la page un petit manifeste (classes et parties disponibles). | ✅ |
| C2 | `index.html:785` | Les 4 fichiers de corrigés (450 Ko) sont téléchargés au démarrage, en `async`, sans attendre. Si l'élève ouvre un cours avant leur arrivée, les corrections détaillées ne remplacent jamais les corrections courtes (course `applyOv`). | Chargement non coordonné avec `buildCourses`. | Charger `corr-<classe>.js` avec le cours, attendre les deux avant de construire les chapitres. | ✅ |

## 🟠 Important

| # | Fichier : ligne | Description | Cause probable | Correction prévue | Statut |
|---|---|---|---|---|---|
| I1 | `index.html:360` | MathJax (≈ 140 Ko inutilisés, Lighthouse « unused-javascript ») chargé sur toutes les visites. | Script CDN dans `<head>`. | Charger MathJax seulement à la première ouverture d'un chapitre. | ✅ |
| I2 | `index.html:7` | Feuille Google Fonts bloquante (≈ 630 ms gagnables sur mobile). | `<link rel="stylesheet">` synchrone, pas de `preconnect`. | `preconnect` + chargement non bloquant, polices de secours métriquement proches. | ✅ |
| I3 | `index.html:3-8` | Pas de `meta description`, ni favicon (erreur console 404), ni `theme-color`, ni Open Graph. SEO 90, Bonnes pratiques 96. | Oubli. | Ajouter les métadonnées et un favicon SVG. | ✅ |
| I4 | `index.html:635-641` | Choisir un niveau ou une classe **fait perdre le focus clavier** : `render()` vide et recrée tous les boutons. | `fb.innerHTML=""` à chaque clic. | Redonner le focus au bouton équivalent après le rendu ; groupes avec `aria-label`. | ✅ |
| I5 | `index.html:560-565, 804-806` | Onglets « Activités numériques / géométriques » : `role="tab"` sans navigation aux flèches ni `tabindex` géré ; boutons sans `type`. | Implémentation ARIA partielle. | Motif d'onglets ARIA complet (flèches, Début/Fin, `tabindex`). | ✅ |
| I6 | `index.html:324, 430, 436` | En mobile, liens de navigation en 12 px et bouton de thème de 28 px : cibles tactiles < 44 px ; l'en-tête occupe 3 lignes. | Réductions successives pour faire tenir le menu. | Menu mobile repliable (bouton « Menu »), cibles ≥ 44 px. | ✅ |
| I7 | `index.html:299, 285, 294, 373` | Plusieurs textes entre 11,5 et 13 px (`.lv small` .72rem, labels .8rem, `.lab p` .85rem) : sous le minimum de lisibilité visé. | Échelle typographique non définie. | Échelle fluide `clamp()`, plancher 0,875 rem pour les métadonnées, 1 rem pour le texte. | ✅ |
| I8 | `index.html:507-510, 652` | Les chiffres clés valent **« 0 »** dans le HTML et tant que la section n'a pas été vue (robots, impression, captures pleine page). | Valeur réelle seulement posée par l'animation. | Valeur réelle dans le HTML ; animation depuis 0 seulement si le mouvement est autorisé. | ✅ |
| I9 | `index.html:617` | URL de PDF injectée dans `href` sans contrôle du protocole (`javascript:` possible si la base est altérée). | `esc()` échappe le HTML, pas le schéma. | N'accepter que `https:`/`blob:`/chemins relatifs. | ✅ |
| I10 | `index.html:574-601` | Liens vidéo et réseaux sociaux pointent vers les **pages d'accueil** génériques (youtube.com, instagram.com…). | Contenu provisoire. | Je ne peux pas inventer les vraies URL : à fournir. En attendant, libellés explicites et ouverture dans un nouvel onglet signalée. | ⏸️ |
| I11 | `index.html:9-215` | ~200 lignes de CSS d'un ancien thème (« cahier ») écrasées par les thèmes suivants à coups de `!important` ; polices « Bricolage Grotesque » et « Source Serif 4 » référencées mais jamais chargées → titres de cours en Arial. | Trois couches de design empilées. | Réécrire la feuille de style autour d'un design system (variables couleurs, espacements, rayons, ombres, typo). | ✅ |

## 🟡 Mineur

| # | Fichier : ligne | Description | Cause probable | Correction prévue | Statut |
|---|---|---|---|---|---|
| M1 | `index.html:467` | Le lien d'évitement mène à `#ressources` au lieu du contenu principal. | — | Cibler `<main id="contenu">`. | ✅ |
| M2 | `index.html:832` | « Cours en ligne : 6e et 5e et 4e et 3e ». | Jointure par « et ». | Liste française : « 6e, 5e, 4e et 3e ». | ✅ |
| M3 | `index.html:478, 559` | Bouton de thème sans texte dans le HTML, `<h3>` vide (validation HTML). | Rempli par JS. | Texte accessible par défaut, titre créé au rendu. | ✅ |
| M4 | `index.html:468, 517` | 26 styles inline (validation HTML). | Positionnement des formules décoratives. | Variables CSS via classes / attribut `style` limité aux variables. | ✅ |
| M5 | `index.html:669, 852` | Animations (formule qui change toutes les 3,2 s, forme) tournent même hors écran. | Pas de pause. | Pause quand l'élément n'est pas visible. | ✅ |
| M6 | `index.html:361` | Sans JS, le thème est toujours sombre, même si l'utilisateur préfère le clair. | Thème clair activé uniquement par script. | Sans JS, le thème suit `prefers-color-scheme` ; le choix manuel reste prioritaire. | ✅ |
| M7 | — | Aucun outil de lint, de test ni de vérification visuelle. | Projet statique sans outillage. | `package.json` (dev uniquement) : html-validate, Playwright, Lighthouse, serveur local. | ✅ |

---

## Résultats après correction (itération 1 — critères d'arrêt atteints)

| Lighthouse | Performance | Accessibilité | Bonnes pratiques | SEO |
|---|---|---|---|---|
| Mobile | 43 → **99** | 100 → **100** | 96 → **100** | 90 → **100** |
| Ordinateur | 84 → **99** | 100 → **100** | 96 → **100** | 90 → **100** |

Mobile : FCP 7,1 s → 1,0 s · LCP 11,4 s → 1,7 s · TBT 610 → 90 ms · CLS 0.
Page d'accueil : 4,5 Mo → 41 Ko ; chaque classe (0,6 à 1,3 Mo) n'est téléchargée qu'à sa sélection.

| Critère d'arrêt | Résultat |
|---|---|
| 1. Build, lint, tests | Pas d'étape de build (site statique). `npm run lint` : html-validate 0 erreur (40 avant), 9/9 scripts valides. `npm test` : 21/21 tests Playwright. |
| 2. Console navigateur | 0 erreur à toutes les largeurs testées, parcours « Collège → 3e → chapitre » compris. |
| 3. Débordement 320 → 2560 px | Aucun scroll horizontal ni élément coupé à 320, 360, 414, 768, 1024, 1280, 1440, 1920 et 2560 px (contrôle automatique de chaque élément). |
| 4. Lighthouse ≥ 90 | Oui (tableau ci-dessus). |
| 5. Parcours principaux | Testés de bout en bout : navigation/ancres, menu mobile, niveau → classe → chapitre (MathJax + corrigé détaillé), classe sans cours, échec réseau + Réessayer, onglets clavier, thème mémorisé, démo interactive, cartes de niveau du héros. |

Captures : `captures/avant/`, `captures/apres/` (360, 768, 1024, 1440 px, clair et sombre, écran et page entière)
et `captures/comparaison-<largeur>.png` (avant/après côte à côte).

## Reste à faire

- ⏸️ **I10** : remplacer les liens provisoires (pages d'accueil YouTube, Instagram, TikTok, LinkedIn et les
  3 vidéos) par les vraies URL. Dans l'environnement Claude, l'espace « Modifier mes informations » le permet sans toucher au code.
- Les mesures ont été faites sur un serveur local avec compression gzip : vérifier que l'hébergeur réel compresse aussi
  les fichiers `.js` et `.html` (gain ×4 sur les fichiers de cours).
- MathJax et les polices viennent de CDN (jsDelivr, Google Fonts) : hors ligne, les formules restent lisibles en LaTeX
  (message affiché) et le texte s'affiche avec une police système.
- Non vérifié : lecteurs d'écran réels (NVDA, VoiceOver) et navigateurs autres que Chrome (Firefox, Safari).

## Outils (dev uniquement, aucune dépendance pour le site publié)

```
npm install
npm run serve        # http://localhost:4173/
npm run lint         # html-validate + syntaxe des scripts
npm test             # Playwright (utilise le Chrome installé)
npm run shots -- captures/apres
npm run lighthouse -- .lighthouse/apres
```
