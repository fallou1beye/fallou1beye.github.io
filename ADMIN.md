# Modifier le site sans toucher au code (Pages CMS)

Le site est hébergé sur **GitHub Pages**. Pour le modifier, on passe par **Pages CMS**, un panneau d'administration gratuit qui enregistre les changements directement dans le dépôt GitHub. Le site se met à jour tout seul en 1 à 2 minutes.

## Se connecter (la première fois)

1. Va sur **https://app.pagescms.org** et clique sur « Sign in with GitHub ».
2. Accepte d'installer l'application **Pages CMS** sur ton compte GitHub. Choisis « Only select repositories », puis le dépôt du site.
3. Ouvre le dépôt dans Pages CMS. Le menu de gauche affiche trois rubriques.

Ensuite, garde simplement app.pagescms.org dans tes favoris.

## Ce que tu peux modifier

| Rubrique | Ce qu'elle contient | Fichier dans le dépôt |
|---|---|---|
| **Manuels à vendre** | Prix, numéros WhatsApp / Wave / Orange Money, liste des manuels vendus | `donnees/boutique.json` |
| **Documents PDF gratuits** | Les PDF gratuits à télécharger en bas du programme de chaque classe | `donnees/pdfs.json` + dossier `pdfs/` |
| **Vidéos** | Les capsules de la section « Vidéos » | `donnees/videos.json` |
| **Ma présentation et mes liens** | Phrase d'accueil, « À propos », e-mail, YouTube, Instagram, TikTok, LinkedIn | `donnees/profil.json` |

### Vendre les manuels

Les manuels vendus ne sont **jamais** mis sur le site : tout ce qui est dans `pdfs/` est téléchargeable par tout le monde.

#### Vente automatique avec Chariow (recommandé)

L'élève paie en ligne (Wave, Orange Money ou carte) et reçoit son PDF tout seul : tu n'as rien à faire.

1. Crée ton compte sur [chariow.com](https://www.chariow.com/) et ta boutique, puis renseigne comment tu veux recevoir l'argent (retraits).
2. Crée un **produit numérique** par manuel : titre, prix, et **dépose le PDF** du manuel. Chaque classe a **un seul manuel complet**. Fais de même pour le pack (ex. **Pack Collège** : les 4 PDF de la 6e à la 3e).
3. Copie l'**adresse de la page de chaque produit** (elle commence par `https://`).
4. Dans Pages CMS, **Manuels à vendre** : colle chaque adresse dans le champ **Lien Chariow** du manuel ou du pack, puis **Save**.
5. Sur le site, le bouton devient « Acheter » et ouvre la page de paiement. Quand tous les liens sont remplis, « Comment acheter » explique le paiement en ligne. Fais un premier achat test pour vérifier.

Un produit sans lien garde le bouton « Commander » (WhatsApp) décrit ci-dessous. Pense à garder les **mêmes prix** sur le site et sur Chariow.

#### Commande par WhatsApp (sans Chariow)

1. **Manuels à vendre** : renseigne le **numéro WhatsApp** qui reçoit les commandes (ex. `77 123 45 67`). Tant qu'il est vide, le bouton « Commander » ouvre un e-mail vers l'adresse de « Ma présentation ».
2. Renseigne les numéros **Wave** et **Orange Money** pour qu'ils s'affichent dans « Comment acheter » (facultatif).
3. Les **prix** se modifient au même endroit : chaque manuel a son propre **Prix** (vide : prix par défaut), et le pack a son **nom**, son **prix** et ses **classes**. Le prix barré et « Économise » se calculent tout seuls.
4. Quand une commande arrive, vérifie le paiement dans Wave ou Orange Money, puis envoie le PDF à l'élève par WhatsApp ou par e-mail.

### Ajouter un PDF gratuit

1. **Documents PDF gratuits** → « Add an entry », en bas de la liste.
2. **Fichier PDF** : clique, puis « Upload » et choisis ton fichier. Les espaces et les accents du nom sont corrigés automatiquement.
3. Remplis le **titre**, la **classe** et la **partie** (numérique ou géométrique). La **description courte** est facultative, par exemple « Fiche de TD ». La **taille** aussi : si tu la laisses vide, le site l'affiche tout seul.
4. Clique sur **Save**. Le PDF apparaît sur le site 1 à 2 minutes plus tard.

Pour retirer un PDF de la liste, supprime son entrée puis clique sur Save. Le fichier lui-même reste dans **Media**, d'où tu peux aussi le supprimer.

### Liens des réseaux sociaux

Colle l'adresse complète de ton profil, par exemple `https://www.youtube.com/@ton-pseudo`. **Si tu laisses un champ vide, le bouton disparaît du site.**

### « À propos : thèse et formation »

Écris une information par ligne. Si une ligne a la forme `Libellé : texte`, le libellé s'affiche en gras, par exemple `Thèse : « … »`.

## Ce qui passe toujours par Claude

- **Un nouveau cours complet en LaTeX** : il doit être converti en pages web avec ses encadrés, ses figures et ses formules (outil `tools/tex2course.py`, ou `tools/manuel2course.py` pour un manuel complet découpé en parties, comme la 2nde S et la 1re S). Envoie les sources `.tex`. Chaque exercice est mis en ligne avec son corrigé détaillé (bouton « Voir la correction »).
- Les changements de mise en page ou de design.
- **Les pages de chapitre pour Google** (`cours/<classe>/…`) : elles sont régénérées avec `npm run pages` après chaque modification d’un cours, d’un corrigé, d’un lien ou d’un prix de la boutique. Le fichier `sitemap.xml` est mis à jour en même temps.

## En cas de problème

- **Le site n'a pas changé** : attends 2 minutes et recharge la page. L'onglet **Actions** du dépôt GitHub montre la publication en cours (rond orange), réussie (coche verte) ou échouée (croix rouge).
- **Une erreur de saisie** : chaque enregistrement est un « commit ». On peut toujours revenir en arrière depuis l'historique du dépôt.
- **Vérification technique**, en local : `npm run lint` contrôle les fichiers `donnees/*.json` (champs obligatoires, PDF présents et valides, liens en https).

> L'ancien espace d'ajout intégré au site ne fonctionne que si le site est ouvert dans Claude. Sur GitHub Pages, il reste masqué : c'est Pages CMS qui le remplace.

## Créer des exercices avec l'IA

L'IA (Claude) lit un chapitre du site, rédige des exercices nouveaux avec leur correction détaillée, puis refait les calculs une seconde fois et signale ce qui lui semble faux.

**Une seule fois : la clé**

1. Crée un compte sur [platform.claude.com](https://platform.claude.com), ajoute un peu de crédit et fixe une limite de dépense mensuelle. C'est un compte séparé de l'abonnement claude.ai.
2. Crée une clé API et copie-la.
3. Dans le dépôt GitHub : **Settings → Secrets and variables → Actions → New repository secret**. Nom : `ANTHROPIC_API_KEY`. Colle la clé, puis enregistre.

Ne colle jamais cette clé ailleurs (fichier du site, message, capture d'écran) : elle permet de dépenser ton crédit.

**À chaque fois**

1. Onglet **Actions** → **Créer des exercices** → **Run workflow**.
2. Choisis la classe, écris le chapitre (un mot suffit, ex. `thalès` ; vide : la liste des chapitres s'affiche, sans rien dépenser), le nombre et la difficulté. « Demande particulière » est facultatif, ex. : `contexte : commerce au marché Sandaga`.
3. Après quelques minutes, ouvre l'exécution : les exercices s'affichent en bas de la page, avec le coût estimé.
4. Pour imprimer, télécharge **exercices** (rubrique « Artifacts ») : `exercices.html` pour les élèves, `corrige.html` pour toi, `serie.tex` pour LaTeX.

- **Relis toujours** avant de distribuer, surtout les exercices marqués « À vérifier ». L'IA peut se tromper, même après son contrôle.
- Rien n'est ajouté au site automatiquement.
- **Le dépôt est public : les résultats aussi.** Un élève qui connaît le dépôt peut voir la page de l'exécution et ses corrigés. Pour un devoir surveillé, supprime l'exécution (« … » → « Delete workflow run ») après le téléchargement, ou lance l'outil sur ton ordinateur : `npm run exercices -- --classe 3e --chapitre thalès`.

## Valider les commentaires

Les commentaires laissés en bas de la page d'accueil (section « Vos commentaires ») sont enregistrés dans le projet Supabase **jollofmaths**. Ils ne s'affichent qu'après ta validation :

1. Ouvre [supabase.com/dashboard](https://supabase.com/dashboard), projet **jollofmaths**, puis **Table Editor** → table **commentaires**.
2. Pour publier un commentaire, coche sa case **approuve** (passe-la à `true`) et enregistre.
3. Pour refuser un commentaire, supprime sa ligne (ou laisse `approuve` à `false` : il reste invisible).

Les visiteurs peuvent seulement proposer un commentaire : ils ne peuvent ni le publier eux-mêmes, ni modifier ou lire ceux qui ne sont pas validés.

## Voir le nombre de visiteurs

Le site compte ses visites lui-même, sans cookie ni donnée personnelle (pas d'adresse IP, pas de nom) : seulement la page vue, la date et le site d'où vient le visiteur (Google, TikTok…).

1. Ouvre [supabase.com/dashboard](https://supabase.com/dashboard), projet **jollofmaths**, puis **Table Editor**.
2. Vue **visites_par_jour** : pour chaque jour, le nombre de **visiteurs**, de **nouveaux visiteurs** et de **pages vues**.
3. Vue **pages_les_plus_vues** : les pages les plus lues des 30 derniers jours.

Pour un total, ouvre **SQL Editor** et lance : `select sum(visiteurs) as visiteurs, sum(pages_vues) as pages_vues from visites_par_jour;`

Un même élève compte pour un visiteur par jour. Ce qui est vu en local (pendant les tests) n'est pas compté. Les ventes, elles, se suivent dans Chariow, rubrique **Analytiques**.

## L'application JolofMaths

Le site s'installe comme une application, sans Play Store : bouton « Installer l'application » sur l'accueil (section **Application**), ou lien en bas de chaque page. Sur iPhone, le bouton affiche le mode d'emploi (Safari → Partager → « Sur l'écran d'accueil »).

- L'application affiche toujours la dernière version du site quand il y a du réseau ; rien à republier de ton côté.
- Sans réseau, elle montre les pages déjà ouvertes, et les classes enregistrées avec le bouton « Lire hors connexion » de chaque page de classe.
- Fichiers concernés : `manifest.webmanifest`, `sw.js`, `images/app/` (icônes, refaites avec `node tools/icones-app.mjs`), `hors-ligne.html` (page « Pas de connexion », générée avec les pages de cours).
- Contrôle complet sans réseau : `node tools/verifier-hors-ligne.mjs`.

## Être trouvé sur Google et Bing

Une seule fois, avec ton compte Google : ouvre [Google Search Console](https://search.google.com/search-console), ajoute le site (« Domaine » ou « Préfixe d’URL »), valide la propriété, puis dans **Sitemaps** envoie `sitemap.xml`. Fais de même sur [Bing Webmaster Tools](https://www.bing.com/webmasters) (il peut importer le site depuis Search Console). Les pages apparaissent ensuite dans les résultats en quelques jours à quelques semaines.

Bing est aussi prévenu tout seul après chaque publication (IndexNow, onglet **Actions** du dépôt GitHub). Ne supprime pas le fichier `<suite de chiffres et lettres>.txt` à la racine : c’est la clé qui prouve à Bing que le site est à toi.
