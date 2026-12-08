# Photos privées et historique personnel

**Statut :** 💡 idée, à traiter avant l'ouverture publique (messages) puis en mise à jour (historique)

## Le constat
Les photos et vidéos sont hébergées chez **Cloudinary**. Elles sont publiques pour toute personne qui connaît
leur lien (long et impossible à deviner, mais pas protégé). Et toi, en tant que propriétaire du compte
Cloudinary, tu peux toutes les ouvrir. Pour les **messages privés**, ce n'est pas idéal.
(Déjà écrit dans la politique de confidentialité.)

## Phase de test (maintenant)
- Prévenir les proches : les photos envoyées en message privé ne sont pas encore totalement privées.
- Ne pas parcourir les photos dans la bibliothèque Cloudinary.

## Rendre les messages vraiment privés (avant l'ouverture publique)
Deux pistes, de la plus simple à la plus sûre :
1. **Liens temporaires signés** : chaque photo de message ne s'affiche que pour les participants, avec un lien
   qui expire. Il faut un petit serveur pour fabriquer les liens (Cloud Function Firebase, donc probablement le
   plan payant). Les photos de profil et de publications publiques peuvent rester telles quelles.
   Limite : tu gardes théoriquement accès aux fichiers dans ton compte.
2. **Chiffrement de bout en bout** : la photo est brouillée sur l'appareil de l'expéditeur, seul le destinataire
   peut la lire. Même Cloudinary et toi ne voyez qu'un fichier illisible. Très sûr, mais complexe (gestion des clés).

## Idée de David : « Mon historique » en local
Une section où l'utilisateur retrouve ses propres publications, photos et vidéos, **sauvegardées sur son
appareil** (le propriétaire de l'app ne les voit jamais).
- **Ne remplace pas Cloudinary** : ce qui est partagé doit rester hébergé en ligne pour que les autres le voient.
  C'est une **copie personnelle** en plus, pas une alternative.
- Limites du stockage local : perdu si on vide les données du navigateur, change de téléphone ou désinstalle ;
  pas de synchronisation entre appareils ; espace limité (quelques centaines de Mo) et pouvant être effacé par
  le navigateur si l'appareil manque de place.
- Avantage : confidentialité maximale, argument rassurant pour les utilisateurs.
- À prévoir : un bouton pour exporter cet historique, et le dire clairement dans la politique de confidentialité.

## Décision
Garder Cloudinary pour tout ce qui est partagé. Messages privés : liens signés (ou chiffrement) avant l'ouverture
publique. « Mon historique » local : fonctionnalité en plus, plus tard.
