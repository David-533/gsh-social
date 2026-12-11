# Plan de lancement en deux temps

## Étape 1 : ouverture à des proches (maintenant)
Quelques personnes que tu connais, retours directs. Rien d'obligatoire de plus que ci-dessous.
- [ ] Mettre le nom public « SIO Social » dans Firebase (Paramètres du projet, onglet Général).
- [ ] Tester « Rester connecté », « Mot de passe oublié » et la confirmation d'e-mail sur le site en ligne.
- [x] Tester la cloche de notifications avec deux vrais comptes ([détail](notifications-et-accueil.md)) : fait.
- [ ] Nettoyer les données de test avant d'inviter : comptes Auth de test, collections Firestore
      (en ciblant, jamais la collection `groups` entière : de vrais groupes peuvent y être),
      fichiers de test sur Cloudinary (`sio-social`).
- [ ] Prévenir tes proches que c'est une version de départ (bandeau d'annonce possible), et que les photos de messages privés ne sont pas encore totalement privées.
- [ ] Après la 1re semaine : regarder l'utilisation réelle (lectures Firestore par jour, quota Cloudinary) pour savoir combien de personnes l'app accepte.

## Étape 2 : avant une ouverture publique (mises à jour)
- [x] Accès restreint si l'e-mail n'est pas confirmé ([détail](acces-restreint-email-non-confirme.md)) : fait.
- [ ] Activer App Check (reCAPTCHA v3, secret `VITE_RECAPTCHA_SITE_KEY`).
- [ ] Acheter un nom de domaine et le brancher (liens d'e-mails propres).
- [ ] Surveiller le quota Cloudinary et le plan Firebase (Spark). Vidéos déjà limitées à 1 minute et 25 Mo.
- [ ] Photos de messages privés vraiment privées ([détail](photos-privees-et-historique.md)).
- [x] Guide du premier lancement pour les nouveaux inscrits ([détail](notifications-et-accueil.md)) : fait.
- [ ] Retirer les pages d'aperçu de développement si besoin (dont `/apercu-cloche`, `/apercu-notifications` et `/apercu-guide`).
- [ ] Décider du bandeau de lancement (liste vide dans `announcements.js` = pas de bandeau).
- [ ] Relire les textes légaux (Mentions légales, Conditions, Confidentialité).
- [ ] Revérifier les conditions d'utilisation des sources du fil d'actualité.
- [ ] Mettre en place des sauvegardes de la base (aucune pour l'instant).
- [x] Phase de test : `noindex, nofollow` dans `index.html` et `public/robots.txt` (Disallow). **À RETIRER au lancement public**, sinon Google ne référencera jamais l’appli.
- [ ] Supprimer l'ancien compte admin de test dans Firebase Authentication (il n'a plus de badge).
- [x] Appli installable sur Android (portrait bloqué, plein écran) : fait. Chrome, menu ⋮, « Installer l'application ». Sur iPhone, Apple ne permet pas le blocage de la rotation pour un site.
- [x] Photo de la page de connexion (`src/assets/connexion.jpg`) : remplacée par « Eiffel Tower sunset, 3 July 2015 » de Joe deSousa, **licence CC0 vérifiée sur Wikimedia Commons** (usage libre, même commercial, sans obligation de citer). Page : https://commons.wikimedia.org/wiki/File:Eiffel_Tower_sunset,_3_July_2015.jpg . L'ancienne photo (coucher de soleil sur la tour) n'avait pas de source certaine : retirée. Règle pour toute autre image : licence CC0 / Unsplash / Pexels / Pixabay, ou une photo à toi, avec la source notée ici. Jamais une image prise au hasard sur Google.
- [ ] Mettre l'appli sur le **Play Store** (optionnel) : l'emballer en vraie appli Android à partir du site. Il faut un compte développeur Google (25 $ une seule fois), des captures d'écran, une politique de confidentialité en ligne (la page Confidentialité existe déjà) et la validation de Google. Pas nécessaire tant que les gens peuvent installer depuis Chrome.

## Après le lancement
Chaque amélioration est annoncée dans le bandeau (nouveauté, maintenance) via `src/data/announcements.js`.
