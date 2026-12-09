# Bandeau d'annonces (maintenance et nouveautés)

**Statut :** ✅ fait : géré depuis l’espace admin, section « Annonces » (cinq couleurs, date de fin facultative, message de bienvenue gardé). Les pistes ci-dessous sont celles d’origine

## Le principe
Un bandeau discret en haut de l'appli pour prévenir les utilisateurs : maintenance
prévue, nouveautés à venir. L'administrateur (toi) publie lui-même les annonces.
Le bandeau se ferme, et une petite cloche pourrait garder l'historique.

## Pourquoi c'est intéressant
- Apporte de la confiance : personne n'est surpris par une coupure.
- Peu de notifications, seulement ce qui compte. C'est l'inverse des réseaux
  classiques qui cherchent à te ramener sur l'appli. Ça peut devenir un argument.

## Pistes techniques (non testées)
- Collection Firestore `announcements`, remplie à la main depuis la console Firebase.
- Règles : lecture pour tout utilisateur connecté, écriture interdite depuis l'appli
  (personne d'autre que toi ne peut publier).
- Chaque annonce : titre, message, type (maintenance / nouveauté), date de début et de fin.
- L'appli retient en local les annonces déjà fermées ou lues.
- Notifications push (appli fermée) : à éviter au début, car elles demandent un
  service worker, la permission de l'utilisateur et, en général, l'offre payante
  de Firebase. Sur iPhone, seulement si l'appli est installée sur l'écran d'accueil.

## Et après ?
Voir aussi [le journal des nouveautés](journal-des-nouveautes.md) : le bandeau prévient *avant*, le journal raconte *après* ce qui a été fait.

## Points à décider
- Combien d'annonces affichées en même temps (une seule, la plus récente ?).
- Faut-il la cloche avec l'historique, ou seulement le bandeau ?
