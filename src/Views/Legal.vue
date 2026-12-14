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
    <h1>Mentions légales</h1>
    <p class="privacy-date">Dernière mise à jour : 9 décembre 2026</p>

    <section>
      <h2>Éditeur du site</h2>
      <p>Animecle est une application sociale non commerciale, éditée à titre personnel par un particulier. Conformément à la loi pour la confiance dans l’économie numérique (article 6, III-2), l’éditeur a choisi de rester anonyme auprès du public : son identité a été communiquée aux hébergeurs ci-dessous.</p>
      <p>Responsable de la publication : l’éditeur du site.</p>
      <p>L’application est conçue et dirigée par son éditeur, et développée avec l’aide d’outils d’intelligence artificielle (Claude, d’Anthropic).</p>
      <p>Contact : <a v-if="contactEmail" :href="`mailto:${contactEmail}`">{{ contactEmail }}</a><span v-else>via « Contacter le staff » dans les Paramètres de l’application</span>.</p>
    </section>

    <section>
      <h2>Hébergement</h2>
      <ul>
        <li><strong>Site (pages de l’application) :</strong> GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</li>
        <li><strong>Comptes et données (authentification, base de données) :</strong> Google Firebase, Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irlande.</li>
        <li><strong>Photos et vidéos :</strong> Cloudinary Ltd. (coordonnées sur cloudinary.com).</li>
      </ul>
    </section>

    <section>
      <h2>Phase de test</h2>
      <p>L’application est actuellement en phase de test. Des fonctions peuvent changer ou être interrompues, et des données de test peuvent être effacées.</p>
    </section>

    <section>
      <h2>Contenus des membres et signalement</h2>
      <p>Les publications, commentaires et messages sont écrits par les membres, qui en restent responsables. L’éditeur n’a pas d’obligation de surveiller ces contenus, mais les retire dès qu’il a connaissance de leur caractère manifestement illicite.</p>
      <p>Pour signaler un contenu ou un membre : bouton « Signaler » sur la publication ou le profil, ou « Contacter le staff » dans les Paramètres. Le staff examine chaque signalement.</p>
    </section>

    <section>
      <h2>Actualités</h2>
      <p>Le fil d’actualité affiche les titres d’articles issus des flux publics de médias (par exemple France 24 ou Le Monde), avec le nom de la source. Chaque titre renvoie vers l’article sur le site du média, qui reste propriétaire de son contenu.</p>
      <p>Les vignettes sont créées pour l’application et ne reprennent aucune image de média.</p>
      <p>Un média ou un auteur qui souhaite le retrait d’un titre ou d’une source peut écrire à l’adresse de contact ci-dessus : la demande sera traitée rapidement.</p>
    </section>

    <section>
      <h2>Propriété intellectuelle</h2>
      <p>Le nom, le design et le code de l’application appartiennent à son éditeur. Chaque membre conserve les droits sur les photos, vidéos et textes qu’il publie, et autorise seulement leur affichage dans l’application selon ses réglages de confidentialité.</p>
    </section>

    <section>
      <h2>Données personnelles</h2>
      <p>Les données collectées, leur durée de conservation et tes droits sont détaillés dans la <RouterLink to="/confidentialite">politique de confidentialité</RouterLink>. Les règles d’usage sont dans les <RouterLink to="/conditions">conditions d’utilisation</RouterLink>.</p>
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
