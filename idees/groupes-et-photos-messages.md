# Groupes de discussion et photos dans les messages

**Statut :** 💡 idée, analysée

Deux idées liées, mais de taille très différente. Je les sépare.

## 1. Photos dans les messages

**Statut : ✅ fait.** La photo est envoyée à Cloudinary (jusqu'à 2000 px, qualité maximale) et le
message garde son lien ; sans Cloudinary, repli sur une photo réduite stockée dans le message.
Réservée aux conversations acceptées (pas dans la première demande). Photo seule autorisée (aperçu
« 📷 Photo »). Règles testées en réel (24 contrôles) : seuls les liens du Cloudinary du projet sont
acceptés. **Compromis assumé :** le lien d'une photo est long et impossible à deviner, mais quiconque
le connaît peut la voir (dit dans la page de confidentialité). Les fichiers restent sur Cloudinary.

**Avis :** utile et attendu, mais pas ce qui te démarquera. À faire en premier :
c'est le plus simple et ça change beaucoup l'usage.

**Ce qui existe déjà**
- Les images des publications sont compressées en base64 et stockées directement
  dans Firestore. Les vidéos passent par Cloudinary.
- Une conversation n'accepte aujourd'hui que du texte (champ `text`, 1 à 2000
  caractères, dans [firestore.rules](../firestore.rules)).

**Ce qu'il faudrait faire**
- Autoriser un champ image dans un message, et permettre un message sans texte.
- Compresser l'image avant envoi (déjà fait par `compressImage`).
- Afficher l'image dans la bulle de message, avec un clic pour l'agrandir.

**Choix technique à trancher**
- *Base64 dans Firestore* : simple, rien à ajouter, mais une conversation charge
  jusqu'à 100 messages d'un coup, donc c'est lourd, et un document est limité à 1 Mo.
- *Cloudinary* (déjà configuré pour les vidéos) : plus léger, on stocke seulement
  un lien. Mais les images sont accessibles à quiconque a le lien, ce qui est moins
  privé qu'un message. À savoir avant de choisir.
- Firebase Storage est préparé dans le projet ([storage.rules](../storage.rules))
  mais n'est pas déployé et peut demander l'offre payante.

**Points de sécurité**
- Interdire les photos dans la première demande de message : seulement du texte
  tant que l'autre n'a pas accepté. Sinon, on peut envoyer des images à des inconnus.
- Garder la limite de taille et vérifier que c'est bien une image.

**Effort estimé :** petit à moyen.

## 2. Groupes dans la messagerie privée

**Avis :** bonne idée, et elle colle bien avec le nom de l'appli ("cercle"). Un groupe
pourrait s'appeler un **cercle**, ce qui t'aide à te démarquer sans copier WhatsApp.
Mais c'est la partie la plus lourde, à faire après les photos.

**Pourquoi c'est lourd**
La messagerie actuelle est faite pour deux personnes uniquement :
- l'identifiant d'une conversation est `expéditeur_destinataire` ;
- les règles imposent exactement 2 participants, un expéditeur et un destinataire ;
- le statut (demande, acceptée, refusée) est unique pour toute la conversation ;
- le calcul des messages non lus et les onglets Demandes / Envoyées supposent
  ce modèle à deux.

**Ce qu'il faudrait faire**
- Un type de conversation (`direct` ou `groupe`), un nom, un créateur / administrateur.
- Une liste de membres avec un statut par personne (invité, a rejoint, a quitté).
- Une invitation que la personne doit **accepter** (pour éviter qu'on ajoute
  quelqu'un sans son accord), idéalement limitée aux personnes qu'on suit mutuellement.
- Une taille maximale (par exemple 20 membres) pour éviter les abus.
- Gérer : quitter le groupe, retirer un membre, blocage entre membres, notifications
  de messages non lus.
- Réécrire les règles Firestore et l'écran Messages.

**À décider avant de commencer**
- Qui peut inviter : seulement l'administrateur, ou tous les membres ?
- Groupes privés uniquement (sur invitation), ou aussi publics ? Je conseille privés d'abord.
- Que voit un nouveau membre : tout l'historique ou seulement les nouveaux messages ?

**Effort estimé :** grand (plusieurs jours, avec tests des règles Firestore).

## Ordre conseillé
1. Photos dans les messages.
2. Groupes ("cercles") sur invitation, privés, taille limitée.
