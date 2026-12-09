# Journal des nouveautés (ce qui a été fait après une maintenance ou une mise à jour)

**Statut :** 💡 idée, mise de côté (le bandeau suffit pendant la phase de test)

**Si on le fait un jour, version simple :** pas de section en plus. Dans « Annonces », une case « Garder dans les Nouveautés » ; les annonces cochées restent lisibles dans une page « Nouveautés » (Paramètres), même après leur arrêt.

## Le principe
Quand une maintenance, une mise à jour ou une nouveauté est terminée, l'admin (toi) publie une courte note : « Ce qui change ». Les membres la retrouvent dans une page « Nouveautés » (par exemple dans Paramètres, ou depuis le bandeau d'annonces). Une note = un titre, une date, trois lignes maximum.

## Pourquoi ça reste un réseau social et pas un jeu
- C'est un **journal d'information**, comme le « Quoi de neuf » de Discord, Notion ou Instagram. Rien à gagner, rien à débloquer.
- Ça deviendrait « jeu » seulement avec des points, des séries, des badges, des compteurs ou des pastilles qui poussent à revenir. **On n'en met pas.**
- Ça colle même au concept calme de l'appli (voir [annonces-bandeau.md](annonces-bandeau.md)) : peu de notifications, seulement ce qui compte, et de la transparence sur ce qui évolue.

## Règles pour que ça reste sobre
- Pas de pastille rouge ni de notification push pour une nouveauté : au plus un petit point discret sur le lien, qui disparaît quand on ouvre.
- Un ton simple, en français, sans jargon. Pas de « version 1.4.2 ».
- Seulement ce qui change pour le membre (une maintenance terminée, un bouton nouveau, un bug gênant corrigé).

## Pistes techniques (non testées)
- Collection Firestore `announcements` (la même que le bandeau) avec un type « nouveauté » et la date de fin de maintenance.
- Espace admin : un petit formulaire « Publier une nouveauté » (titre + texte), réservé aux admins par les règles Firestore.
- Côté membre : page « Nouveautés » en lecture seule, plus récente d'abord.
- On pourrait aussi relier un bug corrigé à sa note : quand le staff clique sur « c'est corrigé », proposer d'en faire une nouveauté.
