# Sécurité et améliorations de l'application

**Statut :** 🔧 points 1 à 4 codés (non testés, non publiés), point 5 à faire dans Cloudinary

Basé sur la lecture du code uniquement. Je n'ai pas vu la console Firebase : je ne sais
pas si App Check ou les restrictions de clé sont en place, ni quelles règles sont
réellement publiées.

Bien fait : règles strictes pour la messagerie (blocage, demandes à accepter), texte
affiché échappé, flux d'actualités limité à une liste de thèmes connus.

## À corriger en priorité

> Fait dans le code le 7 décembre 2026 (non commité à ce moment-là). Voir « Mise en ligne » plus bas.
1. **E-mails lisibles par tous les membres.** Le profil `users/{uid}` contient l'e-mail
   et tout utilisateur connecté peut lire tous les profils. → ✅ l'e-mail n'est plus écrit dans le profil ; les anciens profils sont nettoyés
   à la prochaine connexion de leur propriétaire (`socialService.js` + règles).
2. **Publication modifiable sans limite par son auteur** (règle `update` de `posts` dans
   [firestore.rules](../firestore.rules)) : il peut changer `authorId`, la taille de
   l'image ou n'importe quel champ. → ✅ seule la modification du texte est autorisée ; limites de taille et champs
   ajoutés sur publications, commentaires et likes.
3. **Mots de passe en clair dans le navigateur.** Le code de migration des anciens comptes
   ([userStore.js](../src/stores/userStore.js)) garde des mots de passe dans `localStorage`.
   → ✅ code supprimé ; les mots de passe stockés (`users`) sont effacés du navigateur
   au démarrage. Les anciens comptes non migrés ne peuvent plus se connecter par pseudo.
4. **Unicité des pseudos vérifiée seulement côté client.** Les règles ne relient pas la
   réservation du pseudo au profil, et on peut réserver un pseudo comme "admin" avant les
   autres. → 🟡 partiellement : pseudos réservés bloqués, pseudo lié à `usernameLower`, réservation
   obligatoire pour les pseudos simples. Les pseudos avec accent, espace ou symbole
   échappent encore à la vérification (les règles ne savent pas encoder l'identifiant).
5. **Compte Cloudinary abusable.** Le préréglage d'envoi est public (`unsigned`).
   → ⏳ à faire par toi dans la console Cloudinary (Settings → Upload → préréglage) :
   limiter les formats (image/vidéo), la taille max, imposer un dossier, activer la
   modération si besoin. Rien à changer dans le code.

## À mettre en place ensuite
- App Check, une limite de budget Firebase, restriction de la clé d'API par domaine.
- Vérification de l'e-mail à l'inscription (limite les faux comptes).
- Bouton de signalement et moyen de modérer.
- RGPD : suppression de compte, mentions légales, politique de confidentialité.
- Coût et performance : le fil ouvre jusqu'à 200 écouteurs Firestore pour 100 publications ;
  les images en base64 alourdissent les documents.

## Obligation de confirmer l'e-mail (à activer plus tard)
Le bandeau de rappel existe, mais la confirmation n'est pas encore exigée : un compte non
confirmé peut tout faire. Pour qu'elle protège vraiment, il faut l'exiger dans les règles
Firestore, par exemple pour publier et pour écrire à quelqu'un qu'on ne suit pas :

```
function emailConfirmed() {
  return request.auth.token.email_verified == true;
}
// à ajouter dans la règle « allow create » de posts, et de conversations (demandes)
```

Les comptes Google sont déjà confirmés. **Ne pas activer tant que les comptes existants
n'ont pas confirmé leur adresse**, sinon ils ne pourraient plus publier. Une fois la
règle publiée, un utilisateur qui vient de confirmer doit se reconnecter (ou attendre
environ une heure) pour que Firebase mette son jeton à jour.

## Nettoyage
- Point `/api/login` du serveur Express : inutile.
- [mediaStorage.js](../src/utils/mediaStorage.js) : inutilisé.
- CSS mort dans [Home.vue](../src/Views/Home.vue).
- `npm test` ne tourne pas dans le déploiement ; le script de test des règles
  (`scripts/check-messaging-rules.cjs`) n'est branché nulle part et demande l'émulateur Firebase.
- Le déploiement toutes les 30 minutes consomme des minutes GitHub Actions : à surveiller si le dépôt est privé.

## Mise en ligne (ordre important)
1. Commit et push de l'appli, attendre la fin du déploiement GitHub Actions.
2. Seulement ensuite, publier `firestore.rules` (console Firebase → Firestore → Règles,
   ou `firebase deploy --only firestore:rules`). L'ancienne version de l'appli écrit encore
   l'e-mail dans le profil : avec les nouvelles règles, elle serait refusée.
3. Tester avec un compte existant : connexion, modifier le profil, rendre le profil privé,
   publier, commenter, liker. En cas de souci, la console garde l'historique des règles
   et permet de revenir à la version précédente.
4. Pour effacer tout de suite les e-mails déjà stockés chez tous les membres (sans attendre
   leur prochaine connexion), supprimer le champ `email` des documents `users` dans la console.

## À savoir avant de corriger
Les règles se modifient dans `firestore.rules` mais ne s'appliquent qu'après un
`firebase deploy --only firestore:rules`. Sans émulateur, je ne peux pas les tester ici.
