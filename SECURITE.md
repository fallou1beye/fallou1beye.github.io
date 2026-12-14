# Rapport de sécurité – JolofMaths

Contrôle du 14 décembre 2026 sur les 20 protections habituelles d'une application web.

Le site est **statique** (GitHub Pages). Il n'a ni comptes, ni mots de passe, ni paiement : les ventes passent par Chariow, et les commentaires et le compteur de visites par Supabase (projet `jollofmaths`). Beaucoup de protections sont donc « sans objet » : il n'y a rien à attaquer à cet endroit.

✅ en place · 🔧 corrigé ou ajouté aujourd'hui · — sans objet

## Connexion et données

| # | Protection | État | Détail |
|---|---|---|---|
| 1 | Vraie connexion | — | Aucun compte sur le site. L'administration passe par GitHub (Pages CMS) et le tableau de bord Supabase. |
| 2 | Mots de passe chiffrés | — | Aucun mot de passe stocké par le site. |
| 3 | Clés API sur le serveur | ✅ | Seule la clé **publique** Supabase (`sb_publishable_…`) est dans le code ; elle est faite pour le navigateur. Aucune clé secrète dans les fichiers ni dans l'historique Git. |
| 4 | Chacun ne voit que ses données | ✅ 🔧 | RLS active sur `commentaires` et `visites`. Un visiteur peut seulement proposer un commentaire (jamais publié sans validation) et lire les commentaires approuvés ; il ne peut ni lire les visites, ni les statistiques, ni modifier ou supprimer quoi que ce soit. Droits inutiles (`TRUNCATE`, `TRIGGER`, `REFERENCES`) retirés. |

## Formulaires et failles

| # | Protection | État | Détail |
|---|---|---|---|
| 5 | HTTPS partout | ✅ 🔧 | `http://` redirige vers `https://` (GitHub Pages). Ajout de `upgrade-insecure-requests` dans la CSP. |
| 6 | Formulaires vérifiés côté serveur | ✅ | La base refuse : nom de 1 à 40 caractères, message de 3 à 600, note de 0 à 5, classe ≤ 20, page ≤ 200 ; l'heure des visites doit être l'heure réelle (± 1 min). |
| 7 | Failles XSS bloquées | ✅ 🔧 | Tout texte venu de la base est échappé avant affichage ; liens filtrés (`https:` seulement). Ajout d'une **Content-Security-Policy** sur toutes les pages : scripts limités au site et à MathJax (jsDelivr), aucun plugin, aucun cadre. |
| 8 | Requêtes sécurisées (anti-SQL) | ✅ | Aucune requête SQL écrite à la main : l'API Supabase paramètre tout. Essai d'injection : bloqué. |

## Sessions

| # | Protection | État | Détail |
|---|---|---|---|
| 9 | Tentatives de connexion limitées | 🔧 | Pas de connexion, mais limite d'envoi ajoutée : 20 commentaires en attente par heure (300 au total), 300 visites par minute. Au-delà, la base refuse. |
| 10 | Protection CSRF | — | Pas de session ni de cookie d'authentification. |
| 11 | Cookies de session sécurisés | — | Le site ne pose aucun cookie. |
| 12 | Liens de réinitialisation qui expirent | — | Pas de mot de passe à réinitialiser. |

## Fichiers et admin

| # | Protection | État | Détail |
|---|---|---|---|
| 13 | Fichiers envoyés limités | — | Les visiteurs ne peuvent envoyer aucun fichier. |
| 14 | Pages d'admin verrouillées | ✅ | L'ancien espace d'ajout intégré ne s'active que dans Claude ; en ligne, il reste masqué et ne peut rien écrire. L'admin réelle (GitHub, Supabase, Chariow) demande une connexion. |
| 15 | Prix revérifiés sur le serveur | ✅ | Les prix du site sont indicatifs : le montant payé est celui de Chariow, fixé dans son tableau de bord. |
| 16 | Mode debug désactivé | ✅ | Aucun `console.log`, `debugger` ni fichier `.map` publié. |

## Paquets et historique

| # | Protection | État | Détail |
|---|---|---|---|
| 17 | Paquets à risque mis à jour | ✅ | `npm audit` : 0 vulnérabilité. Les paquets ne servent qu'aux tests, rien n'est publié avec le site. |
| 18 | Paquets inutiles supprimés | ✅ | 4 paquets de développement, tous utilisés (tests, validation HTML, Lighthouse). |
| 19 | Historique Git analysé | ✅ | Recherche de clés secrètes, jetons, clés privées et fichiers `.env` dans tous les commits : rien trouvé. |
| 20 | Tests | ✅ | Tests d'attaque en rôle visiteur, dans une transaction annulée : auto-publication, modification, suppression, vidage de table, message trop long, appel de fonction interne → tous refusés ; commentaire et visite normaux → acceptés. Rafale de 25 commentaires → 20 acceptés, 5 refusés. Les 48 tests du site passent. |

## Limites connues (hors de portée du code)

- **GitHub Pages ne permet pas d'en-têtes HTTP** : pas de HSTS ni de protection contre l'affichage du site dans un cadre (`frame-ancestors`). La CSP est posée par balise `<meta>`.
- **Comptes d'administration** : la vraie porte d'entrée, ce sont les comptes GitHub, Supabase, Chariow et l'e-mail. Activer la **double authentification** sur chacun.
- **Supabase → Authentication** : le site n'utilise pas les comptes ; on peut y désactiver les inscriptions (« Allow new users to sign up »).
