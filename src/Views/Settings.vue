<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { signOut } from "firebase/auth";
import { useRouter } from "vue-router";
import { auth } from "../firebase";
import { subscribeUserProfile, updateProfileVisibility } from "../services/socialService";
import { useUserStore } from "../stores/userStore";
import { setTheme, theme } from "../utils/theme";
import ContactStaffDialog from "../components/ContactStaffDialog.vue";
import { applyUpdate, updateAvailable } from "../services/appUpdate";
import { sendSupportMessage, subscribeMyRequests, subscribeStaffMessages } from "../services/supportService";
import { checkIsAdmin } from "../services/adminService";
import { clearLocalAccountData, deleteAccount } from "../services/accountService";

// Relance le guide du premier lancement (affiché par SocialLayout).
const startGuide = () => window.dispatchEvent(new CustomEvent("guide:start"));

// Le lien n'apparaît que pour les admins ; les règles Firestore restent la vraie protection.
const isAdmin = ref(false);
onMounted(async () => { isAdmin.value = await checkIsAdmin(auth.currentUser?.uid); });

const router = useRouter();
const userStore = useUserStore();
const profile = ref(null);
const isSaving = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
let unsubscribe;
let unsubscribeRequests;
let unsubscribeStaff;
const staffMessages = ref([]);
const unreadStaff = computed(() => staffMessages.value.filter(item => item.read === false).length);
const requests = ref([]);
const unseenReplies = computed(() => requests.value.filter(item => item.reply && item.replySeen === false).length);
const unseenStaff = computed(() => unseenReplies.value + unreadStaff.value);
const contactOpen = ref(false);
const sendToStaff = payload => sendSupportMessage({ ...payload, pseudo: userStore.user?.pseudo });
const deleteOpen = ref(false);
const deleteBusy = ref(false);
const deletePassword = ref("");
const hasPassword = computed(() => Boolean(auth.currentUser?.providerData.some(provider => provider.providerId === "password")));

function closeDelete() {
  deleteOpen.value = false;
  deletePassword.value = "";
}

async function removeAccount() {
  if (deleteBusy.value) return;
  deleteBusy.value = true;
  errorMessage.value = "";
  successMessage.value = "";
  const uid = userStore.user.uid;
  try {
    await deleteAccount({ password: deletePassword.value });
    clearLocalAccountData(uid);
    userStore.logout();
    await router.push("/login");
  } catch (error) {
    console.error("Delete account error", error);
    errorMessage.value = ["auth/wrong-password", "auth/invalid-credential"].includes(error.code)
      ? "Mot de passe incorrect."
      : ["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(error.code)
        ? "Confirmation annulée. Ton compte n’a pas été supprimé."
        : error.code === "auth/too-many-requests"
          ? "Trop de tentatives. Réessaie dans quelques minutes."
          : "La suppression a échoué. Ton compte est peut-être partiellement supprimé : réessaie.";
  } finally {
    deleteBusy.value = false;
  }
}

onMounted(() => {
  unsubscribeStaff = subscribeStaffMessages(userStore.user.uid, list => { staffMessages.value = list; }, () => {});
  unsubscribeRequests = subscribeMyRequests(userStore.user.uid, list => { requests.value = list; }, () => {});
  unsubscribe = subscribeUserProfile(userStore.user.uid, value => {
    profile.value = value;
    if (!value) errorMessage.value = "Profil introuvable.";
  }, error => {
    console.error("Settings profile error", error);
    errorMessage.value = "Impossible de charger les paramètres. Vérifie ta connexion et les règles Firestore.";
  });
});

onUnmounted(() => { unsubscribe?.(); unsubscribeRequests?.(); unsubscribeStaff?.(); });

async function changeVisibility(event) {
  const nextPublic = !event.target.checked;
  isSaving.value = true;
  errorMessage.value = "";
  successMessage.value = "";
  try {
    await updateProfileVisibility(userStore.user.uid, nextPublic);
    profile.value = { ...profile.value, profilePublic: nextPublic };
    successMessage.value = "Confidentialité enregistrée.";
  } catch (error) {
    console.error("Settings visibility error", error);
    event.target.checked = profile.value?.profilePublic === false;
    errorMessage.value = "Impossible d’enregistrer ce réglage. Vérifie ta connexion et les règles Firestore.";
  } finally {
    isSaving.value = false;
  }
}

async function logout() {
  errorMessage.value = "";
  try {
    await signOut(auth);
    userStore.logout();
    await router.push("/login");
  } catch (error) {
    console.error("Sign out error", error);
    errorMessage.value = "Impossible de te déconnecter. Réessaie.";
  }
}
</script>

<template>
  <main class="settings-page">
    <header class="settings-header">
      <p class="eyebrow">TON COMPTE</p>
      <h1>Paramètres</h1>
    </header>

    <p class="test-pill">Version de test : l’application évolue encore.</p>
    <p v-if="errorMessage" class="notice notice-error" role="alert">{{ errorMessage }}</p>
    <p v-if="successMessage" class="notice notice-success" role="status">{{ successMessage }}</p>

    <section v-if="updateAvailable" class="settings-section" aria-labelledby="update-heading">
      <div class="section-heading"><h2 id="update-heading">Application <i class="update-dot" aria-hidden="true"></i></h2></div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Mise à jour disponible</strong><p>Envoie d’abord ce que tu es en train d’écrire, puis recharge.</p></div>
        <button class="action-link update-action" type="button" @click="applyUpdate">Mettre à jour<i class="update-dot update-dot--btn" aria-hidden="true"></i></button>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="privacy-heading">
      <div class="section-heading"><h2 id="privacy-heading">Confidentialité</h2></div>
      <div class="setting-row">
        <div class="setting-copy">
          <strong>Profil privé</strong>
          <p>Si activé, seuls tes abonnés peuvent voir les photos et vidéos de ton profil.</p>
          <p>Les publications du fil restent visibles par tous les membres connectés.</p>
          <p>Les abonnements sont acceptés automatiquement.</p>
        </div>
        <label class="switch" :class="{ 'switch-disabled': !profile || isSaving }">
          <input type="checkbox" :checked="profile?.profilePublic === false" :disabled="!profile || isSaving" role="switch" aria-label="Profil privé" @change="changeVisibility" />
          <span aria-hidden="true"></span>
        </label>
      </div>
      <div class="setting-row">
        <div class="setting-copy">
          <strong>Membres bloqués</strong>
          <p>Un membre bloqué ne peut plus t’écrire et tu ne vois plus ses publications. Il n’est pas prévenu.</p>
        </div>
        <RouterLink class="action-link" to="/membres-bloques">Voir</RouterLink>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="appearance-heading">
      <div class="section-heading"><h2 id="appearance-heading">Apparence</h2></div>
      <div class="setting-row appearance-row">
        <div class="setting-copy"><strong>Thème</strong><p>Choisis l’apparence de l’application sur cet appareil.</p></div>
        <div class="theme-options" role="group" aria-label="Thème de l’application">
          <button type="button" :aria-pressed="theme === 'light'" :class="{ selected: theme === 'light' }" @click="setTheme('light')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
            Clair
          </button>
          <button type="button" :aria-pressed="theme === 'dark'" :class="{ selected: theme === 'dark' }" @click="setTheme('dark')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"/></svg>
            Sombre
          </button>
        </div>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="data-heading">
      <div class="section-heading"><h2 id="data-heading">Données et confidentialité</h2></div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Politique de confidentialité</strong><p>Quelles données sont conservées, pourquoi, et quels sont tes droits.</p></div>
        <RouterLink class="action-link" to="/confidentialite">Lire</RouterLink>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Conditions d’utilisation</strong><p>Les règles de l’application et ce que peut faire le staff.</p></div>
        <RouterLink class="action-link" to="/conditions">Lire</RouterLink>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Mentions légales</strong><p>Qui édite l’application et qui l’héberge.</p></div>
        <RouterLink class="action-link" to="/mentions-legales">Lire</RouterLink>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Télécharger mes données</strong><p>Un résumé lisible de ton compte, à enregistrer en PDF. Le fichier complet (JSON) y est aussi disponible.</p></div>
        <RouterLink class="action-link" to="/mes-donnees">Ouvrir</RouterLink>
      </div>
      <div class="setting-row">
        <div class="setting-copy">
          <strong>Supprimer mon compte</strong>
          <p>Action définitive : ton profil, tes publications, tes commentaires, tes « J’aime », tes abonnements et tes messages au staff sont effacés. Les messages déjà envoyés restent visibles pour leurs destinataires.</p>
          <form v-if="deleteOpen" class="delete-form" @submit.prevent="removeAccount">
            <label v-if="hasPassword">Confirme avec ton mot de passe
              <input v-model="deletePassword" type="password" autocomplete="current-password" required />
            </label>
            <p v-else>Google te demandera de confirmer ton identité.</p>
            <div class="delete-actions">
              <button type="button" class="action-link" @click="closeDelete">Annuler</button>
              <button type="submit" class="logout-action" :disabled="deleteBusy">{{ deleteBusy ? "Suppression…" : "Supprimer définitivement" }}</button>
            </div>
          </form>
        </div>
        <button v-if="!deleteOpen" class="logout-action" type="button" @click="deleteOpen = true">Supprimer</button>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="help-heading">
      <div class="section-heading"><h2 id="help-heading">Aide</h2></div>
      <div v-if="!isAdmin" class="setting-row">
        <div class="setting-copy"><strong>Contacter le staff</strong><p>Un bug, une question ou un contenu à signaler ? Écris-nous, le staff te répondra le plus vite possible.</p></div>
        <button class="action-link" type="button" @click="contactOpen = true">Écrire</button>
      </div>
      <div v-if="!isAdmin" class="setting-row">
        <div class="setting-copy"><strong>Mes échanges avec le staff <span v-if="unseenStaff" class="req-badge" :aria-label="`${unseenStaff} nouveau(x) message(s)`">{{ unseenStaff }}</span></strong><p>Tes demandes, les réponses du staff et les messages qu’il t’envoie, au même endroit.</p></div>
        <button class="action-link" type="button" @click="router.push('/staff')">Ouvrir</button>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Revoir le guide</strong><p>Un petit tour de l’application pour retrouver où se trouve chaque chose.</p></div>
        <button class="action-link" type="button" @click="startGuide">Revoir</button>
      </div>
      <div v-if="isAdmin" class="setting-row">
        <div class="setting-copy"><strong>Espace admin</strong><p>Messages du staff et signalements des membres.</p></div>
        <button class="action-link" type="button" @click="router.push('/admin')">Ouvrir</button>
      </div>
    </section>

    <section class="settings-section" aria-labelledby="account-heading">
      <div class="section-heading"><h2 id="account-heading">Compte</h2></div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Informations du profil</strong><p>Photo, pseudo et bio</p></div>
        <RouterLink class="action-link" to="/modifier-profil">Modifier</RouterLink>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Adresse e-mail</strong><p>{{ userStore.user?.email || "Non renseignée" }}</p></div>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><strong>Session</strong></div>
        <button class="logout-action" type="button" @click="logout">Se déconnecter</button>
      </div>
    </section>
    <ContactStaffDialog v-if="contactOpen" :send="sendToStaff" @close="contactOpen = false" />
  </main>
</template>

<style scoped>
.settings-page { width: min(100%, 760px); margin: 0 auto; color: #23332d; }
.settings-header { margin-bottom: 30px; }
.eyebrow { margin: 0 0 7px; color: #66836f; font-size: 10px; font-weight: 700; }
.settings-header h1 { margin: 0; color: #19382f; font: 600 30px/1.15 'Space Grotesk', sans-serif; }
.settings-section { margin-top: 30px; }
.section-heading { padding-bottom: 12px; border-bottom: 1px solid #dfe6de; }
.section-heading h2 { margin: 0; color: #263c31; font: 600 16px 'Space Grotesk', sans-serif; }
.setting-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 0; border-bottom: 1px solid #e6ebe5; }
.setting-copy { min-width: 0; }
.setting-copy strong { color: #263c31; font-size: 13px; }
.setting-copy p { max-width: 540px; margin: 5px 0 0; color: #718078; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.action-link, .logout-action { flex: 0 0 auto; padding: 9px 12px; border: 1px solid #dfe6dc; border-radius: 4px; background: #fff; color: #405c47; font: 600 11px 'DM Sans', sans-serif; text-decoration: none; cursor: pointer; }
.logout-action { color: #a64e43; }
.switch { position: relative; display: inline-flex; width: 44px; height: 26px; flex: 0 0 44px; cursor: pointer; }
.switch input { position: absolute; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.switch span { width: 100%; border-radius: 20px; background: #b6c1b8; transition: background .15s ease; }
.switch span::after { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; content: ''; transition: transform .15s ease; }
.switch input:checked + span { background: #3d7652; }
.switch input:checked + span::after { transform: translateX(18px); }
.switch input:focus-visible + span { outline: 3px solid #8eaf91; outline-offset: 3px; }
.switch-disabled { opacity: .55; cursor: wait; }
.delete-form { display: grid; gap: 10px; margin-top: 12px; max-width: 360px; }
.delete-form label { display: grid; gap: 6px; color: #34473b; font-size: 12px; font-weight: 600; }
.delete-form input { height: 38px; padding: 0 10px; border: 1px solid #dfe6dc; border-radius: 4px; font: 13px 'DM Sans', sans-serif; box-sizing: border-box; }
.delete-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.update-dot { display: inline-block; width: 9px; height: 9px; margin-left: 6px; border-radius: 50%; background: #d65b54; vertical-align: middle; }
.update-action { position: relative; }
.update-dot--btn { position: absolute; top: -4px; right: -4px; margin: 0; box-shadow: 0 0 0 2px var(--dot-ring, #fff); }
html[data-theme="dark"] .update-dot--btn { --dot-ring: #11131c; }
.action-link:disabled, .logout-action:disabled { opacity: .55; cursor: wait; }
.req-badge { display: inline-block; min-width: 18px; margin-left: 6px; padding: 1px 6px; border-radius: 10px; color: #fff; background: #d0594a; font-size: 11px; font-weight: 700; line-height: 1.4; text-align: center; vertical-align: 1px; }
.notice { margin: 0; padding: 12px; border-radius: 4px; font-size: 12px; line-height: 1.5; }
.notice-error { color: #9c4037; background: #fff1ed; }
.notice-success { color: #315d49; background: #edf4e5; }
.theme-options { display: flex; flex: 0 0 auto; gap: 5px; padding: 3px; border: 1px solid #dfe6dc; border-radius: 5px; background: #f3f6f1; }
.theme-options button { display: inline-flex; min-height: 34px; align-items: center; justify-content: center; gap: 6px; padding: 0 10px; border: 0; border-radius: 3px; color: #617267; background: transparent; font: 600 10px 'DM Sans', sans-serif; cursor: pointer; }
.theme-options button.selected { color: #19382f; background: #fff; box-shadow: 0 1px 3px rgba(20,40,28,.12); }
.theme-options svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
@media (max-width: 760px) {
  .settings-header h1 { font-size: 25px; }
  .settings-section { margin-top: 24px; }
  .setting-row { gap: 12px; padding: 16px 0; }
  .appearance-row { align-items: flex-start; flex-direction: column; }
  .theme-options { width: 100%; }
  .theme-options button { flex: 1; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .eyebrow { color: #c9cee4; }
html[data-theme="dark"] .action-link { border: 1px solid #2a2e40; color: #c9cee4; }
html[data-theme="dark"] .logout-action { border: 1px solid #2a2e40; color: #c9cee4; }
html[data-theme="dark"] .switch span { background: #232a55; }
html[data-theme="dark"] .switch input:checked + span { background: #8b9bff; }
html[data-theme="dark"] .switch input:focus-visible + span { outline: 3px solid #46519a; }
html[data-theme="dark"] .delete-form label { color: #f4f6ff; }
html[data-theme="dark"] .delete-form input { border: 1px solid #2a2e40; }
</style>