<script setup>
import { computed } from "vue";
import { useUserStore } from "../stores/userStore";

const userStore = useUserStore();
const backPath = computed(() => userStore.isLoggedIn ? "/parametres" : "/login");
const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || "";
</script>

<template>
  <main class="privacy-page">
    <RouterLink class="privacy-back" :to="backPath">← Retour</RouterLink>
    <h1>Politique de confidentialité</h1>
    <p class="privacy-date">Dernière mise à jour : 11 décembre 2026</p>

    <section>
      <h2>Qui es-tu en train d’utiliser ?</h2>
      <p>Animecle est une application sociale indépendante, réalisée à titre personnel. Elle est éditée par son auteur, qui est responsable du traitement de tes données.</p>
      <p>
        Pour toute question ou pour exercer tes droits :
        <a v-if="contactEmail" :href="`mailto:${contactEmail}`">{{ contactEmail }}</a>
        <span v-else>contacte l’administrateur de l’application.</span>
      </p>
    </section>

    <section>
      <h2>Les données que nous conservons</h2>
      <ul>
        <li><strong>Compte :</strong> adresse e-mail et mot de passe (le mot de passe est géré par Firebase Authentication, nous ne le voyons jamais), ou compte Google.</li>
        <li><strong>Profil :</strong> pseudo, photo, bio et choix de profil privé ou public.</li>
        <li><strong>Contenus :</strong> publications (texte, photos, vidéos), commentaires, « J’aime » et vues de tes publications.</li>
        <li><strong>Relations :</strong> les membres que tu suis, qui te suivent, et ceux que tu bloques.</li>
        <li><strong>Groupes :</strong> le nom du groupe, la liste de ses membres et les messages échangés (textes et photos). Un groupe est privé : seuls ses membres peuvent le lire, et on n’y entre que sur invitation, acceptée, d’un abonné mutuel du créateur du groupe. Quand tu quittes un groupe, tes anciens messages y restent visibles pour ses membres.</li>
        <li><strong>Messages privés :</strong> les demandes et les conversations avec d’autres membres, textes et photos compris. Les textes ne sont pas visibles par les autres membres ni dans l’espace staff de l’application. Ils ne sont toutefois pas chiffrés de bout en bout : l’éditeur, qui administre la base de données, et son hébergeur peuvent techniquement y accéder (cela vaut aussi pour les messages de groupe). Les photos sont hébergées chez Cloudinary : leur lien est long et impossible à deviner, mais toute personne qui le connaît peut les voir.</li>
        <li><strong>Cercles :</strong> les séries que tu rejoins (titre, image, date) et les messages que tu écris dans un cercle (texte, pseudo, mention « spoiler »). Les messages ne sont lisibles que par les membres du cercle ; les cercles ne sont pas chiffrés de bout en bout.</li>
        <li><strong>Notifications :</strong> la cloche de l’application garde les dernières alertes te concernant (quelqu’un a aimé ou commenté ta publication, s’est abonné à toi ou t’a invité dans un groupe), avec le pseudo de la personne et un extrait du commentaire.</li>
        <li><strong>Messages au staff :</strong> quand tu utilises « Contacter le staff », ton message, le sujet choisi, ton pseudo, ton adresse e-mail et ton identifiant, ainsi que, si tu les ajoutes, le pseudo de la personne concernée et jusqu’à 3 captures d’écran. Les captures sont hébergées chez Cloudinary : leur lien est long et impossible à deviner, mais toute personne qui le connaît peut les voir. Ne montre que ce qui est nécessaire et cache les informations privées. Seul le staff peut lire ton message ; tu retrouves tes demandes et les réponses dans « Mes échanges avec le staff ».</li>
        <li><strong>Signalements :</strong> si tu signales un contenu, ton identifiant, le contenu concerné, le motif et tes précisions.</li>
        <li><strong>Modération :</strong> les messages que le staff t’envoie et, en cas d’avertissement, de suspension ou de bannissement, le motif, la date et l’historique des décisions.</li>
      </ul>
      <p>Nous n’utilisons ni publicité, ni outil de mesure d’audience, ni cookie de suivi.</p>
    </section>

    <section>
      <h2>À quoi servent ces données</h2>
      <ul>
        <li>Faire fonctionner le service : te connecter, afficher ton profil, tes publications et tes messages. Base légale : l’exécution du service que tu demandes en créant ton compte (article 6.1.b du RGPD).</li>
        <li>Assurer la sécurité et la modération : limiter les abus, traiter les signalements. Base légale : notre intérêt légitime à protéger les membres et l’application (article 6.1.f du RGPD).</li>
      </ul>
    </section>

    <section>
      <h2>Qui les héberge ou les reçoit</h2>
      <ul>
        <li><strong>Google Firebase</strong> (authentification et base de données) : héberge ton compte, ton profil, tes publications et tes messages.</li>
        <li><strong>Cloudinary</strong> : héberge les photos et les vidéos que tu publies.</li>
        <li><strong>AniList</strong> : fournit les titres, images et dates de sorties des animés et mangas. Ton navigateur contacte leurs serveurs (adresse IP visible) quand tu ouvres l’accueil.</li>
        <li><strong>GitHub Pages</strong> : héberge le site.</li>
        <li><strong>Sources d’actualités</strong> (France 24, Le Monde et autres médias) : le fil affiche les titres de leurs articles (sans leurs images), et ouvrir un article te mène sur leur site.</li>
      </ul>
      <p>Certains de ces prestataires peuvent traiter des données en dehors de l’Union européenne.</p>
    </section>

    <section>
      <h2>Ce qui reste sur ton appareil</h2>
      <p>Tes goûts choisis au début (genres, façon de regarder) restent uniquement dans ton navigateur et ne sont pas envoyés à nos serveurs. L’application enregistre dans ton navigateur ta session (si tu laisses « Rester connecté » coché), ton adresse e-mail pour la préremplir à ta prochaine visite (jamais ton mot de passe, et elle reste après la déconnexion), ton thème clair ou sombre et quelques réglages. Ce ne sont pas des cookies de suivi, La déconnexion efface ta session ; pour effacer le reste, vide les données du site dans ton navigateur.</p>
    </section>

    <section>
      <h2>Combien de temps</h2>
      <p>Tes données sont conservées tant que ton compte existe. Quand tu le supprimes, ton profil, tes publications, tes commentaires, « J’aime » et vues, tes abonnements (dans les deux sens), tes blocages, tes notifications, tes messages au staff et ses réponses, ta présence dans les groupes et ton pseudo sont effacés. Les signalements, l’historique de modération et, tant que ton compte existe, les messages au staff sont conservés le temps de traiter les demandes et de protéger la communauté. Leur effacement n’est pas encore automatique : tu peux le demander via le contact ci-dessus, nous te répondrons sous un mois.</p>
      <p><strong>Ce qui peut subsister après la suppression :</strong> les messages que tu as envoyés à d’autres membres ou dans un groupe (ils restent visibles pour leurs destinataires), un groupe que tu as créé tant qu’il a d’autres membres, les signalements et l’historique de modération, et, si ton compte est suspendu ou banni au moment de la suppression, tes messages au staff. Les photos et vidéos hébergées chez Cloudinary peuvent aussi y rester après la suppression d’une publication ou de ton compte : écris-nous pour demander leur retrait.</p>
    </section>

    <section>
      <h2>Tes droits</h2>
      <ul>
        <li><strong>Accès et portabilité :</strong> Paramètres → « Télécharger mes données ». Les signalements que tu as envoyés et les décisions de modération te concernant te sont communiqués sur demande.</li>
        <li><strong>Rectification :</strong> Paramètres → « Modifier » ton profil.</li>
        <li><strong>Effacement :</strong> Paramètres → « Supprimer mon compte ».</li>
        <li><strong>Opposition, limitation ou question :</strong> écris-nous via le contact ci-dessus.</li>
      </ul>
      <p>Tu peux aussi adresser une réclamation à la CNIL (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">cnil.fr</a>).</p>
    </section>

    <section>
      <h2>Âge minimum</h2>
      <p>Le service est réservé aux personnes de 15 ans ou plus. À l’inscription, tu confirmes avoir cet âge en cochant une case. Nous ne vérifions pas ton âge avec un document d’identité.</p>
      <p>Si tu penses qu’un compte appartient à une personne de moins de 15 ans, signale-le avec « Contacter le staff » (dans les Paramètres) : le compte sera fermé.</p>
    </section>
  </main>
</template>

<style scoped>
.privacy-page { max-width: 720px; margin: 0 auto; padding: 32px 20px 70px; color: #23332d; font-family: 'DM Sans', sans-serif; line-height: 1.65; }
.privacy-back { color: #4c6852; font-size: 12px; font-weight: 600; text-decoration: none; }
h1 { margin: 18px 0 4px; color: #19382f; font: 600 28px 'Space Grotesk', sans-serif; }
.privacy-date { margin: 0 0 26px; color: #849087; font-size: 12px; }
h2 { margin: 28px 0 8px; color: #263c31; font: 600 17px 'Space Grotesk', sans-serif; }
p, li { font-size: 14px; }
p { margin: 8px 0; }
ul { margin: 8px 0; padding-left: 20px; }
li { margin: 6px 0; }
a { color: #2f6b4a; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .privacy-page { color: #f4f6ff; }
html[data-theme="dark"] .privacy-back { color: #c9cee4; }
html[data-theme="dark"] h1 { color: #f4f6ff; }
html[data-theme="dark"] .privacy-date { color: #9097b5; }
html[data-theme="dark"] h2 { color: #f4f6ff; }
html[data-theme="dark"] a { color: #aab5ff; }
</style>

<style>
/* Mode sombre : tout le texte de la page en blanc (règles hors du bloc « scoped »). */
html[data-theme="dark"] .privacy-page,
html[data-theme="dark"] .privacy-page h1,
html[data-theme="dark"] .privacy-page h2,
html[data-theme="dark"] .privacy-page p,
html[data-theme="dark"] .privacy-page li,
html[data-theme="dark"] .privacy-page strong,
html[data-theme="dark"] .privacy-page a { color: #fff; }
html[data-theme="dark"] .privacy-page .privacy-date { color: #fff; }
</style>
