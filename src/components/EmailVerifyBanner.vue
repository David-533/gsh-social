<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { onAuthStateChanged, sendEmailVerification } from "firebase/auth";
import { auth } from "../firebase";

// `demo` : mode d'aperçu (développement) qui simule un compte non confirmé, sans toucher à Firebase.
const props = defineProps({ demo: { type: Boolean, default: false } });

const DISMISS_KEY = "sio:verify-banner-dismissed";
const unverifiedEmail = ref("");
const bannerDismissed = ref(false);
const verificationSent = ref(false);
const verificationBusy = ref(false);
const verificationError = ref("");
const checking = ref(false);
const stillUnverified = ref(false);
const justVerified = ref(false);
let stopAuthWatch;
let thanksTimer;
let demoChecks = 0;

if (!props.demo) {
  try { bannerDismissed.value = sessionStorage.getItem(DISMISS_KEY) === "1"; } catch { /* stockage indisponible */ }
}
const dismissBanner = () => {
  bannerDismissed.value = true;
  try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch { /* stockage indisponible */ }
};

// Seuls les comptes e-mail / mot de passe doivent confirmer leur adresse (Google la confirme déjà).
const readVerification = user => {
  const needsCheck = user && user.email && !user.emailVerified
    && user.providerData.some(provider => provider.providerId === "password");
  unverifiedEmail.value = needsCheck ? user.email : "";
};

const resendVerification = async () => {
  if (verificationBusy.value) return;
  verificationBusy.value = true;
  verificationError.value = "";
  stillUnverified.value = false;
  try {
    if (props.demo) await new Promise(resolve => setTimeout(resolve, 600));
    else if (auth.currentUser) await sendEmailVerification(auth.currentUser);
    else return;
    verificationSent.value = true;
  } catch (error) {
    verificationError.value = error.code === "auth/too-many-requests"
      ? "Trop de demandes. Réessaie dans quelques minutes."
      : "Impossible d’envoyer l’e-mail pour le moment.";
  } finally {
    verificationBusy.value = false;
  }
};

const refreshVerification = async () => {
  if (checking.value) return;
  checking.value = true;
  stillUnverified.value = false;
  verificationError.value = "";
  let confirmed = false;
  if (props.demo) {
    await new Promise(resolve => setTimeout(resolve, 900));
    demoChecks += 1;
    confirmed = demoChecks >= 2;
  } else if (auth.currentUser) {
    await auth.currentUser.reload().catch(() => {});
    confirmed = auth.currentUser.emailVerified;
    if (confirmed) await auth.currentUser.getIdToken(true).catch(() => {});
  }
  checking.value = false;
  if (confirmed) {
    justVerified.value = true;
    unverifiedEmail.value = "";
    clearTimeout(thanksTimer);
    thanksTimer = setTimeout(() => { justVerified.value = false; }, 4500);
  } else {
    stillUnverified.value = true;
  }
};

onMounted(() => {
  if (props.demo) unverifiedEmail.value = "toi@exemple.fr";
  else stopAuthWatch = onAuthStateChanged(auth, readVerification);
});
onUnmounted(() => {
  stopAuthWatch?.();
  clearTimeout(thanksTimer);
});
</script>

<template>
  <div v-if="justVerified" class="verify-banner verify-banner--ok" role="status">
    <p>Merci, ton adresse e-mail est confirmée ✓</p>
  </div>
  <div v-else-if="unverifiedEmail && !bannerDismissed" class="verify-banner" :class="{ 'verify-banner--warn': stillUnverified }" role="status">
    <p>
      <template v-if="stillUnverified">
        <strong>Ton adresse n’est pas encore confirmée.</strong> Ouvre le lien reçu par e-mail (regarde aussi dans les indésirables), ou clique sur « Renvoyer ».
      </template>
      <template v-else>
        Confirme ton adresse e-mail (<strong>{{ unverifiedEmail }}</strong>) avec le lien que nous t’avons envoyé. Tant qu’elle n’est pas confirmée, tu peux regarder mais pas publier ni écrire.
      </template>
      <span v-if="verificationError"> {{ verificationError }}</span>
    </p>
    <div class="verify-actions">
      <button type="button" :disabled="verificationBusy || verificationSent" @click="resendVerification">{{ verificationSent ? "E-mail envoyé" : "Renvoyer" }}</button>
      <button type="button" :disabled="checking" @click="refreshVerification">{{ checking ? "Vérification…" : "J’ai confirmé" }}</button>
      <button type="button" class="verify-close" aria-label="Masquer ce message" title="Masquer jusqu’à la prochaine session" @click="dismissBanner">×</button>
    </div>
  </div>
</template>

<style scoped>
.verify-banner { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 22px; padding: 11px 14px; border: 1px solid #e9dca8; border-radius: 6px; color: #5a4a12; background: #fff8dc; font-size: 12px; line-height: 1.5; transition: background .25s ease, border-color .25s ease; }
.verify-banner p { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.verify-banner--warn { border-color: #e8b4a8; color: #7a2a1d; background: #fdeeea; }
.verify-banner--ok { border-color: #bcd8cb; color: #1f5a45; background: #eaf3ee; font-weight: 600; }
.verify-actions { display: flex; flex: 0 0 auto; gap: 6px; }
.verify-actions button { padding: 7px 11px; border: 1px solid #dccd8e; border-radius: 4px; color: #5a4a12; background: #fff; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; }
.verify-banner--warn .verify-actions button { border-color: #e8b4a8; color: #7a2a1d; }
.verify-actions .verify-close { padding: 7px 9px; font-size: 14px; line-height: 1; }
.verify-actions button:disabled { opacity: .6; cursor: default; }
@media (max-width: 760px) { .verify-banner { flex-direction: column; align-items: flex-start; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .verify-banner--ok { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .verify-banner { border-color: #5c4415; color: #ffc561; background: #36270c; }
html[data-theme="dark"] .verify-actions button { border-color: #5c4415; color: #ffc561; background: #36270c; }
html[data-theme="dark"] .verify-banner--warn { border-color: #6b2b39; color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .verify-banner--warn .verify-actions button { border-color: #6b2b39; color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .verify-banner--ok { border-color: #1c5a43; color: #5fdca3; background: #0e3023; }
</style>
