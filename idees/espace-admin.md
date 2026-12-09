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

## Décisions et précisions (à reprendre plus tard, quand on peaufinera)

**Statut :** pour l'instant, on garde seulement le visuel de test. On construira la vraie page plus tard.
D'ici là, les messages du staff se lisent dans la console Firebase (collection `support`).

### Classement des messages
- Le formulaire « Contacter le staff » enregistre déjà le sujet de chaque message
  (Bug, Question, Signalement, Autre) : le classement sera donc **automatique**, sans rien trier à la main.
- Dans l'espace admin, chaque sujet est une **section de la barre de gauche**, dans cet ordre :
  Bug, Question, Signalements, Autre (avec compteur de messages à traiter).
- La section **Signalements** regroupe deux choses : les signalements de membres ou de contenus
  (bouton signaler de l'appli) et les messages du formulaire dont le sujet est « Signalement ».
  Chaque fiche indique son origine (« via le formulaire » ou « signalement d'un membre »).
- Dans chaque section, filtres de statut : Nouveau, En cours, Traité, Tous.

### Agir sur un signalement (comme Discord)
Dans la fiche d'un signalement de membre :
- **Voir le profil** et **Voir la publication** (pour vérifier avant de décider).
- Actions : classer sans suite, avertir, masquer la publication, **suspendre** (24 h / 7 j / 30 j), **bannir**.
- **Motif obligatoire** pour chaque sanction, et **historique** de la personne (sanctions et signalements passés).
- Technique : la suspension et le bannissement sont imposés par les **règles Firestore** (la personne
  ne peut plus publier ni écrire, elle voit « Ton compte est suspendu jusqu'au… »). Désactiver vraiment
  le compte à la connexion demanderait une fonction serveur (plan payant) : pas nécessaire au début.
- Version simple pour commencer : Voir le profil, Voir la publication, Classer sans suite, Suspendre.
  Avertir, bannir et l'historique complet ensuite.

### Répondre aux utilisateurs (sections Question, Autre, Bug…)
Le principe : l'utilisateur écrit, tu réponds depuis l'espace admin, il lit ta réponse dans l'appli.
- Dans la fiche : champ « Répondre » + bouton « Envoyer la réponse » (et lien « Répondre par e-mail » en secours).
- Côté utilisateur : Paramètres, puis **Aide**, puis **Mes demandes** : chaque demande avec son état
  (En attente / Répondu), la conversation avec ta réponse, et une **pastille rouge** sur « Aide » tant
  qu'une réponse n'est pas lue.
- **Pas de notification appli fermée ni d'e-mail automatique** au début : il faudrait des Cloud Functions
  (probablement le plan payant de Firebase). La pastille rouge ne s'affiche qu'à l'ouverture de l'appli.
- Option la plus simple si besoin : seulement « Répondre par e-mail » (l'adresse est déjà enregistrée
  avec le message), sans conversation dans l'appli.
- Règles Firestore à prévoir : l'utilisateur peut lire seulement ses propres demandes et tes réponses ;
  aujourd'hui il ne peut rien relire de ce qu'il envoie.

### Visuels de test déjà faits (développement uniquement, données fictives)
- `/apercu-admin` : espace admin complet (sections, fiche, réponse, actions sur signalement).
- `/apercu-contact` : formulaire « Contacter le staff » + liste « Mes demandes » côté utilisateur.

### Où se trouve l'espace admin, et qui est admin ?
- **Pas de site à part** : l'espace admin est dans la **même application**, à l'adresse `/admin`.
  Un seul site à maintenir, utilisable aussi depuis un téléphone, avec « Retour à l'appli ».
- **Tu es à la fois utilisateur et admin avec le même compte** (c'est normal, comme sur Discord,
  Instagram ou YouTube) : un compte normal + un **badge administrateur** donné à la main dans Firebase
  (par exemple une entrée `admins/{ton uid}`, créée seulement depuis la console).
- Un lien **« Admin »** n'apparaît que dans ton menu (par exemple dans les paramètres). Les autres
  utilisateurs ne le voient jamais.
- Ce sont les **règles Firestore** qui vérifient que tu es admin, pas seulement le menu : quelqu'un qui tape
  `/admin` voit une page vide ou est renvoyé, et ne peut lire aucun message.
- **Vigilance :** ton compte admin doit avoir un mot de passe solide, utilisé nulle part ailleurs
  (s'il est piraté, l'espace admin l'est aussi). Plus tard : confirmation supplémentaire possible.
- **Option plus tard :** un second compte réservé à l'administration (autre adresse e-mail), utile s'il y a
  plusieurs admins ou modérateurs. Pas nécessaire pour toi seul : on commence avec un seul compte + badge.
- Séparer l'espace admin sur un autre site : possible un jour (équipe de modérateurs), inutile pour l'instant.

## État (au 9 décembre 2026)
- ✅ Page `/admin` : messages du staff (Bug, Question, Signalements, Autre) + signalements, statuts Nouveau / En cours / Traité (affichés tout de suite), captures d'écran.
- ✅ Règles Firestore en ligne : admin = document `admins/{uid}` créé à la main dans la console.
- ✅ Réponses dans l'appli, messages au signalant et au signalé (textes pré-écrits, modifiables), liens « Voir la publication signalée » et « Voir le profil du signalé ».
- ✅ **Sanctions** : classer sans suite, avertir, suspendre (24 h / 7 j / 30 j), bannir. Motif obligatoire, historique de la personne, « Lever la sanction ». Imposées par les règles Firestore (la personne ne peut plus publier, commenter ni écrire).
- ✅ **Retirer une sanction (erreur)** : lève le compte, supprime le message de sanction et sa notification chez le membre, envoie des excuses, garde la trace dans l'historique du staff. Valable pleinement pour les sanctions posées après le 9 décembre 2026.
- ✅ Côté membre : page **Staff** (`/staff`), façon boîte mail : Mes demandes / Messages du staff / Sanctions (pas de « Tout »), état du compte en haut de l'onglet Sanctions, adaptée au téléphone (onglets en grille, retour aux paramètres en haut). Un clic sur la notification de la cloche ouvre directement le bon onglet et l'échange. Accès : Paramètres, « Mes échanges avec le staff » (caché pour les admins, petit badge rouge tant qu'il y a du non lu).
- ✅ **Plus rien ne passe « Traité » tout seul (sauf un message simple après réponse)** : le bouton « Marquer comme traité » n'apparaît que lorsque le cas est complet. Tant qu'il manque quelque chose, une ligne rouge dit ce qu'il reste à faire. Signalement d'une personne : 3 étapes (prévenir la personne qui a signalé, prévenir la personne signalée, décider). Message « souci avec quelqu'un » : répondre, plus décider si la personne est connue. Bug : répondre, puis prévenir que c'est corrigé.
- ✅ **Un échange complet dans le même cas** (Bug, Question, Autre) : demande du membre → réponse du staff → réponse du membre → le staff peut **demander plus d'infos** (le cas reste « En cours », le membre répond une fois par demande, 20 messages au plus), **prévenir qu'on s'en occupe** (message prêt, le cas reste « En cours ») ou **répondre et clore** (dernier message, le cas passe « Traité »). Tout reste dans la même conversation côté membre et côté admin.
- ✅ **Bug** : après ta première réponse il reste « En cours » jusqu'au message « c'est corrigé » (un seul, gardé dans le cas).
- ✅ **Historique des personnes signalées** : section « Historique » du menu (liste classée par nombre de signalements, fiche avec signalements reçus et décisions du staff, « Voir le profil »), et une ligne « Déjà signalée N autres fois » dans un cas. Pas encore de bouton « Ouvrir le cas » depuis l'Historique, et les messages « souci avec quelqu'un » ne sont pas comptés.
- ✅ **Mode sombre** de l'espace admin (texte lisible, boutons vert citron / vert-gris au lieu de noirs). **Messages types** : zones d'écriture vides avec l'exemple en gris (réponses, demandes d'infos, prévenir, clore, prévenir les personnes d'un signalement).
- ✅ Côté admin : une réponse du membre à traiter porte l'étiquette « ↩ Réponse du membre » et compte dans la pastille rouge de sa section. Pas de vraie notification (pas de push) : il faut ouvrir l'espace admin.
- ✅ Confort : sur téléphone, la liste d'abord puis chaque cas sur sa propre page ; sur ordinateur, menu fixe et seule la zone des cas défile ; filtres Nouveau / En cours / Traité (pas de « Tous ») ; les admins ne voient pas « Contacter le staff » ni « Mes échanges avec le staff » dans Paramètres.
- ❌ Volontairement retiré : le bouton « Supprimer » (un cas se marque « Traité », il reste consultable ; le spam se supprime à la main dans la console Firebase) et les liens vers le profil du signalant / de l'auteur du message (peu utiles pour le travail du staff).
- ⏳ Plus tard : message clair pour un membre bloqué (aujourd'hui l'erreur est générique), gestion des annonces, liste des utilisateurs, masquer une publication signalée, notifications push pour l'admin (cf. notifications-telephone.md).

## À reprendre : le compte admin (à faire avant l'ouverture au public)
- Aujourd'hui le compte admin est un compte normal : son profil est visible des membres (recherche, publications). Les messages du staff sont signés « Le staff », pas avec son pseudo.
- Choix à faire : le laisser tel quel, le passer en **profil privé** avec un pseudo neutre, ou créer un **compte admin dédié** (adresse à part, sans publications) et garder un autre compte pour utiliser l'appli.
- Si l'adresse e-mail du **même compte** change dans Firebase, le badge admin reste (il est lié à l'identifiant du compte). Un **nouveau compte** n'est pas admin : créer à la main, dans la console Firebase, un document `admins/{identifiant du nouveau compte}`.

## Le membre peut-il répondre au staff ? (fait)
Oui, dans le même cas, une réponse à chaque message du staff.
- **Garde-fous** : chacun parle à son tour (le staff ne peut redemander que si le membre a répondu en dernier, le membre ne répond que si le staff a parlé en dernier), 20 messages au plus par cas, plus aucun message une fois le cas clos. Évite que l'espace admin devienne un chat de support.
- **Répondre à un message du staff qui ne vient pas d'une demande** (sanction, merci après un signalement) : le bouton crée un nouveau cas « Autre » avec le rappel du message.
- **Si le besoin se voit** : autoriser plusieurs allers-retours (vrai fil), ou un bouton « Ça ne règle pas mon problème » qui rouvre un cas déjà traité.
