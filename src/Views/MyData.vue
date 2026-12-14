<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { auth } from "../firebase";
import { subscribeUserProfile } from "../services/socialService";
import { downloadJson, exportUserData } from "../services/accountService";
import { useUserStore } from "../stores/userStore";

const userStore = useUserStore();
const profile = ref(null);
const jsonBusy = ref(false);
const errorMessage = ref("");
let stopProfile;

const formatDate = value => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "Non disponible";
};
const exportedAt = formatDate(new Date());

const user = computed(() => auth.currentUser);
const pseudo = computed(() => profile.value?.pseudo || userStore.user?.pseudo || "Non renseigné");
const methods = computed(() => {
  const ids = user.value?.providerData?.map(provider => provider.providerId) || [];
  const labels = [];
  if (ids.includes("password")) labels.push("E-mail et mot de passe");
  if (ids.includes("google.com")) labels.push("Google");
  return labels.join(" + ") || "Non disponible";
});
const emailConfirmed = computed(() => Boolean(user.value?.emailVerified));
const visibility = computed(() => profile.value?.profilePublic === false ? "Profil privé" : "Profil public");

const printPage = () => window.print();

async function downloadTechnical() {
  if (jsonBusy.value) return;
  jsonBusy.value = true;
  errorMessage.value = "";
  try {
    downloadJson(await exportUserData(userStore.user.uid), "mes-donnees-animecle.json");
  } catch (error) {
    console.error("Export error", error);
    errorMessage.value = "Impossible de préparer le fichier technique. Réessaie.";
  } finally {
    jsonBusy.value = false;
  }
}

onMounted(() => {
  stopProfile = subscribeUserProfile(userStore.user.uid, value => { profile.value = value; }, error => console.error("Profile error", error));
});
onUnmounted(() => stopProfile?.());
</script>

<template>
  <main class="export-page">
    <div class="toolbar no-print">
      <div>
        <RouterLink class="back" to="/parametres">← Paramètres</RouterLink>
        <h1>Mes données</h1>
        <p>Voici un résumé lisible des informations que Animecle conserve sur toi.</p>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="primary" @click="printPage">Enregistrer en PDF</button>
        <button type="button" class="link" :disabled="jsonBusy" @click="downloadTechnical">{{ jsonBusy ? "Préparation…" : "Version technique (JSON)" }}</button>
      </div>
    </div>
    <p v-if="errorMessage" class="error no-print" role="alert">{{ errorMessage }}</p>

    <article class="sheet">
      <header class="sheet-head">
        <div class="brand"><span>a</span><strong>Animecle<em>.</em></strong></div>
        <div class="doc-title">
          <h2>Mes données personnelles</h2>
          <p>Exportées le {{ exportedAt }}</p>
        </div>
      </header>

      <section>
        <h3>Compte</h3>
        <dl>
          <div><dt>Pseudo</dt><dd>{{ pseudo }}</dd></div>
          <div><dt>Adresse e-mail</dt><dd>{{ user?.email || "Non renseignée" }} <span v-if="user?.email && emailConfirmed" class="ok">✓ confirmée</span><span v-else-if="user?.email" class="todo">à confirmer</span></dd></div>
          <div><dt>Connexion</dt><dd>{{ methods }}</dd></div>
          <div><dt>Compte créé le</dt><dd>{{ formatDate(user?.metadata?.creationTime) }}</dd></div>
          <div><dt>Profil</dt><dd>{{ visibility }}</dd></div>
        </dl>
      </section>

      <section class="rights">
        <h3>Tes droits</h3>
        <p>Tu peux à tout moment modifier ton profil ou supprimer ton compte depuis les Paramètres.</p>
      </section>
    </article>
  </main>
</template>

<style scoped>
.export-page { max-width: 820px; margin: 0 auto; color: #23332d; font-family: 'DM Sans', sans-serif; }
.toolbar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 20px; }
.back { display: inline-block; margin-bottom: 8px; color: #2f6b4a; font-size: 12px; font-weight: 700; text-decoration: none; }
.toolbar h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.toolbar p { margin: 4px 0 0; color: #68756e; font-size: 13px; }
.toolbar-actions { display: flex; align-items: center; gap: 14px; }
.primary { padding: 11px 16px; border: 0; border-radius: 5px; color: #19382f; background: #c9ef74; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.link { padding: 0; border: 0; color: #2f6b4a; background: none; font: 700 12px 'DM Sans', sans-serif; text-decoration: underline; cursor: pointer; }
.link:disabled { opacity: .6; cursor: wait; }
.error { margin: 0 0 14px; color: #a64e43; font-size: 13px; }
.sheet { padding: 40px 44px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; box-shadow: 0 8px 30px rgba(25,56,47,.08); }
.sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 22px; border-bottom: 2px solid #c9ef74; }
.brand { display: flex; align-items: center; gap: 10px; color: #19382f; font: 700 18px 'Space Grotesk', sans-serif; }
.brand span { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 9px; color: transparent; background: url("/icon-192.png") center / cover no-repeat; font-size: 0; }
.brand em { color: #7fae5a; font-style: normal; }
.doc-title { text-align: right; }
.doc-title h2 { margin: 0; color: #19382f; font: 600 18px 'Space Grotesk', sans-serif; }
.doc-title p { margin: 3px 0 0; color: #7d8b81; font-size: 12px; }
section { margin-top: 26px; }
h3 { margin: 0 0 10px; padding-bottom: 6px; border-bottom: 1px solid #e6ebe5; color: #2f6b4a; font: 700 12px 'DM Sans', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
dl { display: grid; gap: 10px; margin: 0; }
dl > div { display: grid; grid-template-columns: 160px 1fr; gap: 12px; }
dt { color: #7d8b81; font-size: 13px; }
dd { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
.ok, .todo { margin-left: 6px; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 700; }
.ok { color: #1f5a45; background: #dff1e7; }
.todo { color: #7a5a12; background: #fff1c9; }
.rights p { margin: 0; color: #4f5f56; font-size: 13px; line-height: 1.6; }
@media (max-width: 600px) {
  .sheet { padding: 24px 18px; }
  .sheet-head { flex-direction: column; align-items: flex-start; }
  .doc-title { text-align: left; }
  dl > div { grid-template-columns: 1fr; gap: 2px; }
}
</style>

<style>
/* Impression / PDF : seulement la feuille (sans menu ni bandeaux), avec les couleurs, sans l'en-tête
   ni le pied de page ajoutés par le navigateur (titre, adresse du site : marge de page à 0). */
@page { size: A4; margin: 0; }
@media print {
  .desktop-sidebar, .mobile-header, .mobile-nav, .no-print, .announce, .verify-banner { display: none !important; }
  .social-workspace { margin: 0 !important; padding: 0 !important; }
  .workspace-inner { width: 100% !important; }
  .export-page { max-width: none !important; padding: 18mm 16mm !important; }
  .export-page .sheet { border: 0 !important; box-shadow: none !important; padding: 0 !important; }
  .export-page, .export-page * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { background: #fff !important; }
}
/* Mode sombre : le haut de la page seulement ; la feuille reste un document blanc, comme à l’impression. */
html[data-theme="dark"] .toolbar h1 { color: #f4f6ff; }
html[data-theme="dark"] .toolbar p { color: #9097b5; }
html[data-theme="dark"] .back, html[data-theme="dark"] .link { color: #aab5ff; }
html[data-theme="dark"] .primary { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .sheet { color: #23332d; }
</style>
