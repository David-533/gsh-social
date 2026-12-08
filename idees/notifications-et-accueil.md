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
- [ ] **Tester de bout en bout avec deux vrais comptes** : aimer / commenter / s'abonner / inviter avec l'un, puis regarder la cloche de l'autre et cliquer. Seuls les règles et l'affichage ont été validés.
- [ ] Les notifications **ne préviennent pas sur le téléphone** si l'appli est fermée. Suffisant pour un cercle de proches. Les notifications téléphone demanderaient un serveur ou une fonction Firebase : à voir seulement si le besoin se confirme.

## 2. Accueil du premier lancement — 💡 idée
Quelqu'un crée son compte et arrive sur un fil presque vide : il risque de repartir tout de suite.
- Un petit guide affiché une seule fois : « ajoute un ami », « publie ta première photo », « complète ton profil ».
- Disparaît dès que les étapes sont faites, ou avec un bouton « Plus tard ».
- À faire avant d'inviter des gens qui ne te connaissent pas. Pour tes proches, ce n'est pas urgent.

## Ordre conseillé
1. Tester la cloche avec deux vrais comptes.
2. Accueil du premier lancement.
3. [Espace admin](espace-admin.md), quand le lancement approche.
