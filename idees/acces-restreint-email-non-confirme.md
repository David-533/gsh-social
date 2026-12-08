# Accès restreint tant que l'e-mail n'est pas confirmé

**Statut :** 💡 idée, gardée pour une mise à jour (avant un lancement public)

## Le principe
Un compte créé avec e-mail et mot de passe peut aujourd'hui tout faire, même sans avoir
cliqué sur le lien de confirmation. Le bandeau jaune (niveau 1, déjà fait) prévient
seulement l'utilisateur. Le niveau 2 bloque certaines actions tant que l'adresse n'est
pas confirmée.

## Périmètre proposé
- **Bloquées :** publier une photo ou un post, créer un groupe, écrire dans un groupe
  ou en message privé, inviter dans un groupe.
- **Autorisées :** consulter profils, communauté et actualités, modifier son profil,
  supprimer son compte.
- Les comptes Google ne sont pas concernés (Google confirme déjà l'adresse).

## Pourquoi c'est intéressant
Empêche de s'inscrire avec l'e-mail d'un autre ou avec de fausses adresses pour spammer.

## Pistes techniques (non faites)
- Interface : boutons désactivés avec « Confirme ton adresse pour faire ça ».
- Pour que ce soit réellement sûr, ajouter la condition `request.auth.token.email_verified == true`
  dans les règles Firestore (sinon contournable). À tester avec des comptes jetables, puis
  nettoyage ciblé (jamais une collection entière).
- Le jeton d'authentification doit être rafraîchi après la confirmation (`getIdToken(true)`),
  sinon les règles refusent encore pendant un moment.

## Que faire si l'utilisateur ignore l'avertissement ?
Aujourd'hui : rien, il utilise l'appli normalement. Le bandeau reste affiché, se masque avec
la croix et revient à la prochaine visite (simple rappel, pas un blocage).

Options, de la plus douce à la plus stricte :
1. **Ne rien faire** : suffisant pour une ouverture entre proches. Inconvénient : des comptes
   avec de fausses adresses peuvent exister.
2. **Accès restreint** (ci-dessus) : bloque publier et écrire, laisse regarder. Le bon compromis
   pour l'ouverture publique, le bandeau devient alors une vraie raison de confirmer.
3. **Délai (ex. 7 jours)** : au-delà, compte limité à la lecture ou supprimé. Plus lourd : demande
   une tâche automatique (probablement le plan payant de Firebase). À éviter au début, utile
   seulement si beaucoup de comptes sont abandonnés.

**Décision :** entre proches → option 1. Ouverture publique → option 2. Option 3 seulement si besoin.
