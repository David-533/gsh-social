# Mise à jour automatique de l'appli installée

**Statut : 💡 idée, pas urgent**

## Le constat
Quand l'appli est installée sur un téléphone, elle garde sa propre mémoire (cache), séparée de celle du navigateur. GitHub Pages lui demande de garder la page d'accueil 10 minutes. Après une mise à jour, un testeur peut donc voir l'ancienne version pendant un moment, jusqu'à ce qu'il ferme complètement l'appli et la rouvre après ce délai.

## L'idée
Ajouter un « service worker » : un petit programme qui vérifie à chaque ouverture s'il existe une nouvelle version, la télécharge et la met en place. Les testeurs auraient toujours la dernière version, sans rien faire.

## Précautions à prévoir
- Ne pas bloquer les gens sur une ancienne version (c'est le piège classique : un service worker mal fait garde l'ancienne page en mémoire pour toujours).
- Prévoir un message « Nouvelle version disponible, recharger » plutôt qu'un rechargement brutal au milieu d'une action.
- Bien tester sur un vrai téléphone avec l'appli installée, avant de l'ouvrir aux testeurs.
- Garder une façon simple de le désactiver si ça pose problème.

## Quand le faire
Pas avant que les premiers testeurs signalent le problème. En attendant : fermer l'appli complètement, attendre quelques minutes, la rouvrir (ou vider le cache dans les infos de l'appli).
