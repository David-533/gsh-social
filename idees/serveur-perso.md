# Monter mon propre serveur — projet d'apprentissage

**Statut : idée, à part de l'appli.** Décision actuelle : l'appli reste sur Firebase + Cloudinary (voir [photos privées et historique](photos-privees-et-historique.md)). Le serveur perso est un projet pour apprendre, pas une urgence.

## Pourquoi c'est intéressant
- Comprendre ce que Firebase et Cloudinary font à ma place : serveur, base de données, stockage, HTTPS, sauvegardes.
- Apprendre Node.js côté serveur (déjà le même langage que l'appli), Linux et SSH.
- Éventuellement héberger un jour des photos vraiment privées sans passer par Cloudinary.

## Ce que ça veut dire concrètement
- Le code du serveur peut vivre dans ce dépôt (un dossier `server/`), en JavaScript avec Node.js.
- **Mais il ne peut pas tourner sur GitHub Pages** (qui ne sert que des fichiers). Il faut une machine allumée en permanence, avec une adresse accessible depuis internet et du HTTPS.

## Où le faire tourner
1. **Une VM gratuite chez un hébergeur** (offre « toujours gratuite » type Oracle Cloud) : un vrai serveur à moi, mais inscription avec carte bancaire et disponibilité variable.
2. **Un Raspberry Pi ou un vieux PC chez moi** : gratuit à l'usage, mais il faut configurer la box ; si elle tombe, le serveur tombe.
3. **Une offre gratuite type Render** : facile, mais le serveur s'endort sans visite, premier chargement lent.

## Ce que ça demande d'apprendre
- Node.js côté serveur, Linux, SSH, pare-feu.
- HTTPS (certificat), nom de domaine.
- Sauvegardes et mises à jour de sécurité : si je ne les fais pas, c'est moi le responsable en cas de fuite.

## Règles pour rester prudent
- **Tester uniquement avec de faux fichiers**, jamais avec les vraies photos ou données de mes proches.
- Ne pas brancher l'appli en production dessus tant que je ne maîtrise pas la sécurité et les sauvegardes.
- « Gratuit » = pas de facture, mais du temps et de la maintenance.

## Quand y revenir
Quand le reste est stable (cloche testée, accueil, espace admin) et que j'ai envie d'apprendre. Pas avant le lancement aux proches.
