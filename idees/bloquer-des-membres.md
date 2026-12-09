# Compléter le blocage de membres

**Statut :** 💡 idée

## Ce qui existe déjà
- Bouton **Bloquer / Débloquer** dans la conversation avec un membre (Messages).
- Les règles Firestore empêchent deux membres de s'écrire quand l'un a bloqué l'autre (collection `users/{uid}/blocked`).
- Dans un groupe, les messages d'une personne bloquée sont masqués.
- Un membre suspendu ou banni par le staff voit une bannière « Ton compte est suspendu jusqu'au… » (ce n'est pas du blocage entre membres).

## Ce qui manque
1. **Bloquer depuis le profil** d'un membre, pas seulement depuis une conversation.
2. **Masquer ses publications** (et commentaires) dans la communauté et le profil quand on l'a bloqué ; aujourd'hui seuls les messages de groupe sont masqués.
3. **Liste des membres bloqués** dans Paramètres, pour les voir et les débloquer facilement.

## À décider
- Un membre bloqué doit-il savoir qu'il est bloqué ? Par défaut non (comme sur la plupart des réseaux), il ne voit simplement plus la personne.
- Masquer côté affichage seulement (simple), ou aussi interdire par les règles Firestore de lire ses publications (plus sûr, plus long).
