# Mise à jour automatique de l'appli installée

**Statut :** ✅ fait, testé sur téléphone et sur ordinateur

## Comment ça marche
- Le site publie `version.json` (le numéro du dernier envoi sur GitHub). L'appli le compare au sien à l'ouverture, au retour dans l'appli et toutes les 15 minutes.
- Si une version plus récente existe : pastille « Nouvelle version : mettre à jour » et ligne « Mise à jour disponible » dans Paramètres.
- Rien ne se recharge sans un appui, pour ne pas effacer un texte en cours.
- Les reconstructions du site pour les actualités gardent le même numéro : pas de message.
- Pas de service worker, donc aucun risque de rester bloqué sur une ancienne version.
