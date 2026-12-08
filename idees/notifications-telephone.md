# Notifications sur le téléphone (push)

## L'idée
Prévenir la personne **directement sur son téléphone**, même quand l'appli est fermée : une réponse du staff, un j'aime, un commentaire, un abonnement, une invitation de groupe. C'est ce que font Instagram et TikTok.

## Pourquoi
La cloche ne prévient que quand l'appli est ouverte. Une personne qui n'ouvre pas l'appli pendant trois jours ne sait pas qu'on lui a répondu.

## Comment (piste)
- L'appli est déjà installable sur Android (voir [lancement](lancement.md)). Les notifications push passent par cette version installée.
- Technique : **Firebase Cloud Messaging** (gratuit) + un service worker dans l'appli.
- Le téléphone demande l'autorisation une seule fois ; la personne peut la refuser ou la couper dans Paramètres.
- Il faut un petit morceau de code côté serveur pour envoyer la notification quand une cloche est créée (Cloud Functions, ce qui demande le plan Blaze de Firebase) ou un envoi depuis l'appli de l'admin pour les réponses du staff seulement (plus simple, mais limité).
- Sur iPhone : possible seulement si l'appli est ajoutée à l'écran d'accueil, et avec des limites.

## À décider avant
- Quelles notifications envoyer en push (commencer par les réponses du staff, pas tout).
- Un réglage dans Paramètres pour choisir ce qu'on reçoit.
- Texte sans contenu privé (« Le staff t'a répondu », pas le texte de la réponse).
- Alternative plus simple pour commencer : un e-mail de prévenance (« Le staff t'a répondu, ouvre l'appli »).

## Statut
💡 Idée, à faire plus tard (après l'espace admin et avant une ouverture publique si possible).
