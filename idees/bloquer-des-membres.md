# Blocage de membres

**Statut :** ✅ fait

## Comment ça marche
- On **bloque** depuis le profil d'un membre (avec confirmation).
- On **débloque** uniquement dans Paramètres, « Membres bloqués ».
- Les publications et commentaires d'un membre bloqué disparaissent pour la personne qui a bloqué, et personne d'autre. Le membre bloqué n'est pas prévenu.
- Les règles Firestore empêchent les deux de s'écrire ; dans un groupe, ses messages sont masqués.

## Limites (masquage à l'affichage seulement)
- Le membre bloqué peut encore voir les publications publiques, commenter et rester abonné.
- Pour l'empêcher, il faudrait des règles Firestore plus strictes. Pas utile pendant la phase de test.
