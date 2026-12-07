# Bouton "Créer une publication" et page Communauté

**Statut :** 🔧 construit, à valider en usage réel

## Ce qui a été fait
- Nouvelle page **Communauté** (`/communaute`, [Communaute.vue](../src/Views/Communaute.vue)) : champ de
  publication en haut, publications de **tous les membres, toi compris**, défilement continu par
  lots de 12 (plafond 120).
- Tes publications ont un contour vert discret et « Supprimer » dans le menu ⋯ (« Signaler » pour les autres) ; message « Publié » après l'envoi.
- Le bouton « Créer une publication » a quitté la barre ; l'accueil ne garde que Actualité et Divertissement.
- Plus tard : onglet « Abonnements » pour filtrer sur les personnes suivies.
- Plus tard, quand l'appli aura de vrais membres : une carte « Membres à suivre » dans l'espace libre à
  droite de la page sur grand écran (inutile avec quelques comptes de test).
- Les vidéos supprimées d'une publication restent sur Cloudinary (envoi non signé : suppression impossible depuis l'appli).

## Le constat
Le bouton "Créer une publication" de la navbar paraît décoratif. Tout le monde peut
déjà publier, liker et commenter (les règles Firestore l'autorisent), donc le
problème n'est pas les droits. C'est ce que l'auteur voit après avoir publié :
- [followedFeed.js](../src/utils/followedFeed.js) retire du fil les publications de
  l'utilisateur lui-même : il ne voit rien apparaître chez lui ;
- ces publications (surface "feed") ne s'affichent pas non plus dans son profil,
  qui ne montre que la galerie ;
- l'auteur n'a donc aucune preuve que son post existe.

## Ce que je ferais (par ordre d'importance)
1. **Montrer sa publication à son auteur** dans le fil, avec un repère "Toi" et la
   possibilité de la supprimer.
2. **Un retour clair après publication** : message "Publié" et fil remonté sur le post.
3. Ne pas toucher aux droits : ils sont déjà ouverts à tous les membres connectés.

## Option plus ambitieuse : une page ou un onglet "Communauté"
- Uniquement les publications des membres, avec le bouton de publication bien visible.
- Le fil Actualité reste consacré aux articles. Aujourd'hui, les publications des
  membres sont au-dessus des articles dans la colonne Actualité, ce qui les mélange.
- Ça aide à se démarquer : les articles d'un côté, la vie du cercle de l'autre.

## À vérifier avant de modifier
- Le fait de ne pas se voir dans le fil était peut-être voulu : le test
  `tests/followedFeed.test.js` suppose peut-être ce comportement. À regarder d'abord.

## Questions à trancher
- Les membres se voient-ils eux-mêmes dans le fil, ou une page Communauté à part ?
- Où placer l'accès : navbar, onglet de la page d'accueil, ou les deux ?
