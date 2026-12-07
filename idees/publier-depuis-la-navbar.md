# Bouton "Créer une publication" et page Communauté

**Statut :** 💡 idée, analysée (à reprendre plus tard)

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
