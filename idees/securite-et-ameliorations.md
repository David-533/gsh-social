# Sécurité et améliorations : ce qui reste à faire

**Statut :** 🔧 en cours. Le reste est fait et en ligne (voir l'historique git pour le détail).

## À faire de ton côté
- **Surveiller le quota Cloudinary** (forfait gratuit, préréglage `sio-social-videos` limité à
  mp4/mov/webm). Les vidéos sont limitées à 25 Mo côté appli. Si l'appli grandit : limiter la durée
  ou changer d'hébergeur (l'envoi vidéo est isolé dans `socialService.js`).
- **Page de confidentialité** : relue. Quand App Check sera activé, y ajouter Google reCAPTCHA
  dans la liste des prestataires. C'est une base, pas un avis juridique.

## Avant d'ouvrir l'appli à du vrai public
- **Faire le ménage des données de test** (en dernier, quand les améliorations sont finies) :
  - Authentication → Users : supprimer les comptes de test.
  - Firestore : supprimer leurs documents dans `users`, `usernameReservations`, `posts`,
    `conversations` (et messages) et tous les `reports` de test. Supprimer un compte dans
    Authentication n'efface pas ses données.
  - Cloudinary : vider le dossier `sio-social` des vidéos de test.
  - Après le lancement : supprimer les signalements traités, et au plus tard 12 mois après leur
    création (promesse de la page de confidentialité).
- **App Check** (Firebase) : le code est prêt (`src/firebase.js`), inactif sans clé. Reste à faire :
  1. créer une clé reCAPTCHA v3 (google.com/recaptcha/admin) pour `david-533.github.io`,
     `projet-sio-83c18.firebaseapp.com` et `localhost` ;
  2. Firebase → App Check → Applications : enregistrer l'appli avec la clé secrète ;
  3. GitHub → secret `VITE_RECAPTCHA_SITE_KEY` = clé de site (publique), puis redéployer ;
  4. observer les statistiques quelques jours, puis seulement **appliquer** pour Cloud Firestore
     (trop tôt, tout le monde est bloqué). En local, enregistrer le jeton de débogage affiché
     dans la console du navigateur.
- Si tu passes sur le forfait **Blaze** : créer une alerte de budget (Google Cloud → Facturation).
  Sur Spark (cas actuel), rien à faire.
- **Exiger l'e-mail confirmé** pour publier et pour écrire à quelqu'un qu'on ne suit pas. La règle
  à ajouter dans `firestore.rules` (créations de `posts` et de `conversations`) :

  ```
  function emailConfirmed() {
    return request.auth.token.email_verified == true;
  }
  ```

  Les comptes Google sont déjà confirmés. Ne pas activer tant que les comptes existants n'ont pas
  confirmé leur adresse. Après confirmation, l'utilisateur doit se reconnecter (ou attendre environ
  une heure) pour que Firebase mette son jeton à jour.

## Limites connues
- **Pseudos avec accent, espace ou symbole :** la vérification d'unicité côté règles ne les couvre pas
  (les règles ne savent pas encoder l'identifiant de réservation). Un doublon visuel reste possible.
  Une vraie solution demande une Cloud Function.
- **Suppression de compte incomplète :** les messages envoyés, ainsi que les commentaires et « J'aime »
  laissés sur d'autres publications, subsistent (les règles interdisent de les supprimer depuis
  l'appli). C'est écrit dans la page de confidentialité. Un effacement complet demande une Cloud
  Function (offre Blaze).
- **Modération manuelle :** les signalements sont dans la console Firebase, collection `reports`.
  Il n'y a pas d'outil pour les traiter : tu lis et tu agis à la main.

## Performance et coût
- Le fil ouvre jusqu'à 200 écouteurs Firestore pour 100 publications.
- Les photos des publications partent sur Cloudinary (2000 px, WebP/JPEG automatique, qualité maximale).
  Si Cloudinary est indisponible, repli sur Firestore (2048 px, plafond 600 Ko). Le préréglage
  `sio-social-videos` accepte mp4, mov, webm et jpg. Les fichiers restent sur Cloudinary après la
  suppression d'une publication (envoi non signé) : c'est écrit dans la page de confidentialité.
- Seules les photos des messages (privées) et les photos de profil restent en base64 dans Firestore
  (voir [groupes-et-photos-messages.md](groupes-et-photos-messages.md)).
- Surveille le quota gratuit Cloudinary : les photos y comptent désormais comme les vidéos.
- Le déploiement toutes les 30 minutes consomme des minutes GitHub Actions : à surveiller si le
  dépôt est privé.

## Nettoyage restant
- [scripts/check-messaging-rules.cjs](../scripts/check-messaging-rules.cjs) (test des règles de la
  messagerie) n'est branché nulle part et demande l'émulateur Firebase (Java).
- Les pages d'aperçu `/apercu-actualites` et `/apercu-mobile` n'existent qu'en mode développement :
  à retirer quand tu n'en auras plus besoin.

## Rappel : publier les règles Firestore
Les règles ne s'appliquent qu'après `firebase deploy --only firestore:rules --project projet-sio-83c18`
(connexion avec `npx firebase-tools login`). La console garde l'historique des règles pour revenir
en arrière si besoin. Toujours pousser l'appli d'abord quand les règles changent la forme des données.
