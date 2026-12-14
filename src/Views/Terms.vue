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
    <h1>Conditions d’utilisation</h1>
    <p class="privacy-date">Dernière mise à jour : 9 décembre 2026</p>

    <section>
      <h2>En bref</h2>
      <p>Animecle est un petit réseau social calme. Pour que tout le monde s’y sente bien, voici les règles. En créant un compte ou en utilisant l’application, tu les acceptes.</p>
      <p>L’application est en phase de test : elle est fournie telle quelle, peut évoluer ou s’interrompre, et des données de test peuvent être effacées.</p>
    </section>

    <section>
      <h2>Qui peut s’inscrire</h2>
      <ul>
        <li>Les personnes de 15 ans ou plus.</li>
        <li>Une seule personne par compte, avec des informations vraies : pas d’usurpation d’identité.</li>
        <li>Tu es responsable de ton mot de passe et de ce qui se passe avec ton compte.</li>
      </ul>
    </section>

    <section>
      <h2>Ce qui n’est pas permis</h2>
      <ul>
        <li>Les insultes, le harcèlement, les menaces, la haine ou la discrimination.</li>
        <li>Les contenus choquants, violents, sexuels, ou illégaux.</li>
        <li>Publier la photo ou les informations privées de quelqu’un sans son accord.</li>
        <li>Le spam, les arnaques, la publicité non demandée, les faux comptes.</li>
        <li>Chercher à contourner les protections de l’application ou à accéder aux données des autres.</li>
      </ul>
    </section>

    <section>
      <h2>Tes contenus</h2>
      <p>Tu restes propriétaire de tes photos, vidéos et textes. Tu autorises seulement leur affichage dans l’application, selon tes réglages (profil privé ou public). Ne publie que ce que tu as le droit de publier.</p>
    </section>

    <section>
      <h2>Modération</h2>
      <p>Le staff peut retirer un contenu et, selon la gravité, <strong>avertir</strong>, <strong>suspendre</strong> (24 heures, 7 jours ou 30 jours) ou <strong>bannir</strong> un compte. Tu es prévenu dans « Mes échanges avec le staff », avec le motif. Si tu penses que c’est une erreur, tu peux répondre au staff : une sanction posée par erreur est retirée, avec des excuses.</p>
      <p>Tu peux signaler un contenu ou un membre avec le bouton « Signaler », bloquer un membre depuis une conversation, ou écrire au staff avec « Contacter le staff » (Paramètres).</p>
    </section>

    <section>
      <h2>Fermer ton compte</h2>
      <p>Tu peux supprimer ton compte à tout moment : Paramètres → « Supprimer mon compte ». Ce qui est effacé et ce qui peut subsister est expliqué dans la <RouterLink to="/confidentialite">politique de confidentialité</RouterLink>.</p>
    </section>

    <section>
      <h2>Responsabilité</h2>
      <p>Chaque membre est responsable de ce qu’il publie. Quand le staff apprend qu’un contenu est illicite (par exemple grâce à un signalement), il le retire rapidement.</p>
      <p><strong>Phase de test :</strong> l’application évolue encore. Elle peut changer, s’interrompre ou perdre des données (publications, messages, comptes de test). Nous faisons de notre mieux pour l’éviter, mais nous ne pouvons pas le garantir pour l’instant. Un bandeau « Version de test » te le rappelle à l’inscription et dans les Paramètres.</p>
    </section>

    <section>
      <h2>Contact et informations légales</h2>
      <p>Une question : <a v-if="contactEmail" :href="`mailto:${contactEmail}`">{{ contactEmail }}</a><span v-else>via « Contacter le staff » dans les Paramètres de l’application</span>. Voir aussi les <RouterLink to="/mentions-legales">mentions légales</RouterLink>.</p>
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
html[data-theme="dark"] .privacy-page,
html[data-theme="dark"] .privacy-page h1,
html[data-theme="dark"] .privacy-page h2,
html[data-theme="dark"] .privacy-page p,
html[data-theme="dark"] .privacy-page li,
html[data-theme="dark"] .privacy-page strong,
html[data-theme="dark"] .privacy-page a { color: #fff; }
html[data-theme="dark"] .privacy-page .privacy-date { color: #fff; }
</style>
