/* Liste des PDF téléchargeables du site.
   Pour ajouter un PDF : déposez le fichier dans ce dossier (pdfs/), puis ajoutez une ligne ci-dessous.

   Champs :
     fichier  nom du fichier dans pdfs/ (obligatoire), ex. "6e-fractions-td1.pdf"
     titre    titre affiché (obligatoire)
     classe   "6e", "5e", "4e", "3e", "2nde S", "1ère S", "Tle S", "L1", "L2", "L3", "M1" ou "M2" (obligatoire)
     partie   "num" (Activités numériques) ou "geo" (Activités géométriques) ; "num" si absent
     type     ex. "Fiche de TD", "Devoir", "Cours", "Corrigé" (facultatif)
     taille   ex. "1,2 Mo" (facultatif, affiché sur la carte)
     badges   accessibilité, ex. ["Gros caractères", "Police adaptée dyslexie"] (facultatif)

   Exemple (retirez les // pour l'activer) :
   // { fichier: "6e-nombres-decimaux-td1.pdf", titre: "Fiche de TD n°1 : nombres décimaux", classe: "6e", partie: "num", type: "Fiche de TD", taille: "350 Ko", badges: ["Gros caractères"] },
*/
window.PDFS = [
  { fichier: "maths-6e-activites-numeriques.pdf", titre: "Maths 6e – activités numériques : le programme complet", classe: "6e", partie: "num", type: "Manuel · 90 pages · 10 chapitres, devoirs et corrigés", taille: "745 Ko" },
  { fichier: "maths-6e-activites-geometriques.pdf", titre: "Maths 6e – activités géométriques : le programme complet", classe: "6e", partie: "geo", type: "Manuel · 102 pages · 9 chapitres, devoirs et corrigés", taille: "807 Ko" },
  { fichier: "maths-5e-activites-numeriques.pdf", titre: "Maths 5e – activités numériques : le programme complet", classe: "5e", partie: "num", type: "Manuel · 105 pages · 10 chapitres, devoirs et corrigés", taille: "840 Ko" },
  { fichier: "maths-5e-activites-geometriques.pdf", titre: "Maths 5e – activités géométriques : le programme complet", classe: "5e", partie: "geo", type: "Manuel · 94 pages · 8 chapitres, devoirs et corrigés", taille: "445 Ko" },
  { fichier: "maths-4e-activites-numeriques.pdf", titre: "Maths 4e – activités numériques : le programme complet", classe: "4e", partie: "num", type: "Manuel · 79 pages · 8 chapitres, devoirs et corrigés", taille: "393 Ko" },
  { fichier: "maths-4e-activites-geometriques.pdf", titre: "Maths 4e – activités géométriques : le programme complet", classe: "4e", partie: "geo", type: "Manuel · 114 pages · 8 chapitres, devoirs et corrigés", taille: "901 Ko" },
  { fichier: "maths-3e-activites-numeriques.pdf", titre: "Maths 3e – activités numériques : le programme complet", classe: "3e", partie: "num", type: "Manuel · 81 pages · 6 chapitres, devoirs et corrigés", taille: "787 Ko" },
  { fichier: "maths-3e-activites-geometriques.pdf", titre: "Maths 3e – activités géométriques : le programme complet", classe: "3e", partie: "geo", type: "Manuel · 83 pages · 7 chapitres, devoirs et corrigés", taille: "828 Ko" },
];
