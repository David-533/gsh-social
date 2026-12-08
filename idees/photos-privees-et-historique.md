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

## Alternatives à Cloudinary étudiées (décision : on garde Cloudinary pour l'instant)
**Décision de David : on garde Cloudinary.** Les prix et quotas changent souvent : revérifier sur les sites officiels avant de migrer.

| Option | À retenir |
|---|---|
| **Cloudinary** (en place) | Simple, miniatures et compression automatiques. Photos privées = liens signés, donc une petite fonction serveur. |
| **Firebase Storage** | Photos privées **sans serveur** grâce aux règles de sécurité (même outil que Firestore). Demande le plan Blaze, pas de miniatures automatiques, pas de traitement vidéo. |
| **Supabase Storage** | Règles par utilisateur et liens signés intégrés ; peu utile si on reste sur Firebase pour le reste. |
| **Cloudflare R2 (+ Images)** | Stockage très économique, sans frais de trafic ; liens privés demandent un petit script (Worker). |
| **ImageKit, Uploadthing** | Proches de Cloudinary, mêmes limites de confidentialité. |
| **Backblaze B2, Amazon S3** | Beaucoup de fichiers à petit prix ; plus technique. |
| **Bunny Stream, Mux, Cloudflare Stream** | Faits pour la vidéo, payants à l'usage. |
| **Serveur perso (VPS, MinIO)** | Contrôle total, mais il faut le faire tourner : sécurité, sauvegardes, pannes. Déconseillé quand on est seul. |

Quel que soit l'hébergeur, il peut techniquement voir les fichiers : seul le **chiffrement** avant l'envoi règle ça.

### Pistes retenues pour plus tard
- **Mixte possible :** Cloudinary pour les photos publiques (profils, publications), Firebase Storage seulement pour les photos de messages privés.
- **Petite fonction serverless** (Cloud Functions ou Worker Cloudflare) pour fabriquer des liens signés, plutôt qu'un serveur perso.
- À comparer vraiment avant l'ouverture publique, quand on verra l'usage réel (quota Cloudinary, nombre d'utilisateurs).
