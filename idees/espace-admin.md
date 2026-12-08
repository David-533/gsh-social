# Espace admin (messages du staff, signalements, modération)

**Statut :** 💡 idée, à construire en mise à jour après l'ouverture aux proches
Un visuel de test existe en développement (`/apercu-admin`, données fictives) : validé, voir en bas.

## Le principe
Une page `/admin` dans la même appli, visible seulement pour toi. Tu y lis et traites tout
ce qui arrive : messages du staff (« Contacter le staff »), signalements de contenus, etc.,
au lieu de fouiller la console Firebase (peu lisible, un mauvais clic peut effacer des données).

## À savoir
- Ça n'allège pas Firebase (les données y restent) : l'intérêt est le confort et la modération.
- Indispensable avant une ouverture publique ; en attendant, la console suffit pour quelques messages.

## Plan
- Première version : deux listes (messages du staff, signalements), statut (nouveau, en cours,
  traité), détail du message, bouton traité / supprimer.
- Ensuite, selon le besoin : actions sur un signalement (masquer un contenu, suspendre un compte),
  gestion des annonces du bandeau, liste des utilisateurs, statistiques simples.

## Sécurité (le point sensible)
- Ce sont les **règles Firestore** qui décident qui est admin, pas l'interface (sinon n'importe qui
  pourrait taper `/admin`).
- Piste simple : une collection `admins/{uid}`, modifiable seulement depuis la console Firebase ;
  les règles testent `exists(/admins/uid)`. Alternative : claim personnalisé via le SDK Admin.
- Les règles actuelles interdisent déjà toute lecture de `support` côté appli : il faudra ouvrir
  la lecture, la mise à jour du statut et la suppression aux seuls admins.
- Tester avec des comptes jetables (admin / non-admin) et nettoyer cibler, comme pour les groupes.
- Penser aux statuts : ajouter un champ `status` au message ne doit pas être modifiable par l'auteur.

## Visuel validé
Le visuel de test (`src/Views/AdminPreview.vue`, route de développement `/apercu-admin`) a été validé : **« j'adore »**.
À garder comme base quand on construira la vraie page.
- Menu vert foncé à gauche : Messages du staff, Signalements (pastille rouge = nombre de nouveaux),
  Annonces du bandeau et Utilisateurs (grisés « bientôt »), lien « Retour à l'appli ».
- Au centre : liste des messages (pseudo, sujet, date, aperçu, badge Nouveau / En cours / Traité).
- À droite : détail (pseudo, e-mail, message complet) et boutons En cours, Marquer comme traité, Supprimer.
- Filtres en haut : Nouveau, En cours, Traité, Tous. Petite bulle de confirmation après chaque action.
- Il reste à brancher sur les vrais messages (`support`) et à sécuriser avec les règles Firestore (voir Sécurité).
