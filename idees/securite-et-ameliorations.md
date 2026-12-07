# Sécurité et améliorations de l'application

**Statut :** 🔧 priorités 1 à 4 en ligne ; signalement, RGPD et nettoyage codés (à tester et publier) ; point 5 à faire dans Cloudinary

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
- ✅ Vérification de l'e-mail à l'inscription (bandeau masquable, non obligatoire pour l'instant).
- ⏳ App Check, limite de budget Firebase, restriction de la clé d'API par domaine : à faire
  dans la console Firebase / Google Cloud avant d'ouvrir l'appli à du vrai public.
- ✅ **Signalement** (codé, à tester) : bouton « Signaler » sur les publications du fil, sur les
  profils et dans la visionneuse de publication. Motifs : spam, harcèlement, inapproprié,
  usurpation, autre. Un seul signalement par personne et par contenu. Les signalements sont
  dans la console Firebase, collection `reports` (illisible depuis l'appli). Pas d'outil de
  modération : c'est toi qui lis et qui supprimes à la main.
- ✅ **RGPD** (codé, à tester) : page /confidentialite (texte de base à faire relire),
  « Télécharger mes données » (JSON) et « Supprimer mon compte » dans Paramètres.
- ⏳ Coût et performance : le fil ouvre jusqu'à 200 écouteurs Firestore pour 100 publications ;
  les images en base64 alourdissent les documents.

### À faire de ton côté pour le RGPD
- Ajouter le secret GitHub `VITE_CONTACT_EMAIL` (dépôt → Settings → Secrets and variables →
  Actions) avec ton adresse de contact. Sans lui, la page dit « contacte l'administrateur ».
- Relire le texte de la politique (âge minimum de 15 ans, durée de conservation des
  signalements, liste des prestataires). C'est une base, pas un avis juridique.
- Limite connue : la suppression de compte ne retire pas les messages envoyés, ni les
  commentaires et likes laissés sur d'autres publications (les règles l'interdisent depuis
  l'appli). Un effacement complet demande une Cloud Function (offre Blaze).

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

## Nettoyage (fait)
- ✅ Point `/api/login` du serveur Express supprimé.
- ✅ `mediaStorage.js` supprimé.
- ✅ CSS mort retiré de Home.vue, Login.vue et Inscription.vue.
- ✅ `dist/` n'est plus suivi par git (il est reconstruit par le déploiement).
- ✅ `npm test` tourne maintenant avant chaque déploiement.
- Reste : `scripts/check-messaging-rules.cjs` (test des règles) n'est branché nulle part et
  demande l'émulateur Firebase (Java). `apercu-double-flux.html` et `scripts/preview-news.js`
  sont d'anciens aperçus probablement inutiles : à supprimer si tu confirmes.
- Le déploiement toutes les 30 minutes consomme des minutes GitHub Actions : à surveiller
  si le dépôt est privé.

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
