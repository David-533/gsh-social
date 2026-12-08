# Notifications (cloche) et accueil du premier lancement

## 1. Cloche de notifications — ✅ fait (à valider en usage réel)
Une cloche en haut du menu (ordinateur) et en haut de l'écran (téléphone), avec une pastille « non lues ».
- **4 types :** j'aime, commentaire (avec un extrait), nouvel abonné, invitation de groupe.
- **Le clic ouvre le bon endroit :** la publication (mise en avant dans le fil, ou photo / vidéo ouverte sur le profil), le profil de la personne, ou l'invitation dans Messages > Groupes.
- **Messages privés :** pas dans la cloche, ils gardent leur pastille sur « Messages ». **Décision : on garde les messages séparés** (la cloche = ce qui se passe autour de toi, Messages = les conversations ; évite le doublon et une cloche noyée).
- **Sécurité :** une notification n'est acceptée que si l'action existe vraiment (règles Firestore, testées avec deux comptes jetables). Chacun ne lit que sa boîte.
- **Données :** `users/{uid}/notifications`, les 30 dernières affichées, supprimées avec le compte. Mentionné dans la politique de confidentialité.
- **Aperçus de développement :** `/apercu-cloche` (vraie cloche, fausses données) et `/apercu-notifications` (maquette). À retirer avant l'ouverture publique.

### À faire
- [x] **Testé de bout en bout avec deux vrais comptes** (cloche et guide, sur le site en ligne) : validé par David.
- [ ] Les notifications **ne préviennent pas sur le téléphone** si l'appli est fermée. Suffisant pour un cercle de proches. Les notifications téléphone demanderaient un serveur ou une fonction Firebase : à voir seulement si le besoin se confirme.

## 2. Guide du premier lancement — ✅ fait (à valider en usage réel)
Quelqu'un crée son compte et arrive sur un fil presque vide : le guide lui montre où tout se trouve.
- **Un curseur animé et une bulle** pointent les éléments, 6 étapes : Bienvenue, Communauté (photos et vidéos, avec une petite animation), Recherche, La cloche, Messages, C'est parti.
- **Affiché une seule fois** à la première connexion (mémorisé sur l'appareil, par compte). « Passer » à tout moment, flèches du clavier acceptées.
- **Revoir le guide :** bouton dans Paramètres > Aide.
- **Téléphone et thème sombre** gérés. Aperçu de développement : `/apercu-guide`.
- Idée plus tard : étapes « Profil » et « Paramètres », ou un guide qui évolue avec les nouveautés.
- Note technique : une règle de la page de connexion coupait toutes les animations de l'appli pour les personnes qui ont « réduire les animations » activé sur leur appareil. Elle est maintenant limitée à la page de connexion.

## 3. Identité : la phrase de l'appli — ✅ fait
Choisie : **« UN RÉSEAU CALME · SANS PUB · À TON RYTHME »**, en étiquette sur la page de connexion (au-dessus du titre) et sous le logo sur téléphone.
- Vraie aujourd'hui : aucune publicité, aucun algorithme de recommandation (le fil Communauté est trié par date), rien qui retienne de force.
- À éviter dans les futures versions : « ton cercle » / « petit réseau » (faux dès l'ouverture au public) et « photos privées » (faux tant que les photos de messages ne sont pas privées).
- Idée plus tard : reprendre la phrase dans la 1re étape du guide, ou sur la page d'accueil publique.

## Ordre conseillé pour la suite
1. ✅ Cloche testée avec deux vrais comptes.
2. ✅ Guide du premier lancement.
3. ✅ Phrase d'identité.
4. [Espace admin](espace-admin.md), quand le lancement approche.
