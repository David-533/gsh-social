<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { checkIsAdmin } from "../services/adminService";
import { watchMaintenance } from "../services/maintenanceService";
import { countdown, maintenanceDoc, maintenanceNow, membersBlocked, phase } from "../data/maintenanceState";
import { DEFAULT_MESSAGE, adminTime, adminTimeText, formatCountdown, isOverdue, returnLabel } from "../utils/maintenance";
import { useUserStore } from "../stores/userStore";

const userStore = useUserStore();
const router = useRouter();
// null tant qu'on ne sait pas : on évite de bloquer l'admin par erreur.
const isAdmin = ref(null);
const blocked = computed(() => phase.value === "blocked" && isAdmin.value === false);
const message = computed(() => maintenanceDoc.value?.message || DEFAULT_MESSAGE);
const backAt = computed(() => returnLabel(maintenanceDoc.value));
const adminText = computed(() => adminTimeText(adminTime(maintenanceDoc.value, maintenanceNow.value)));
const late = computed(() => isOverdue(maintenanceDoc.value, maintenanceNow.value));
let stop;
// Couleur du chrono : vert, puis orange à la dernière minute, puis rouge pour les 10 dernières secondes.
const level = computed(() => phase.value !== "countdown" ? "off" : countdown.value <= 10 ? "red" : countdown.value <= 60 ? "orange" : "green");

// Le message du compte à rebours s'affiche quelques secondes, puis se réduit au chrono.
const open = ref(false);
let fold;
function unfold() {
  open.value = true;
  clearTimeout(fold);
  fold = setTimeout(() => { open.value = false; }, 6000);
}
watch(() => phase.value === "countdown", counting => { if (counting) unfold(); else clearTimeout(fold); }, { immediate: true });
// Rappel à la dernière minute.
watch(countdown, seconds => { if (seconds === 60 && phase.value === "countdown") unfold(); });

// L'appli reste en place derrière (rien n'est perdu), mais on ne peut plus la toucher.
const setInert = value => { const app = document.getElementById("app"); if (app) app.inert = value; };
watch(blocked, value => {
  membersBlocked.value = value;
  setInert(value);
  document.body.style.overflow = value ? "hidden" : "";
});

async function logout() {
  await signOut(auth).catch(error => console.error("Sign out error", error));
  userStore.logout();
  router.push("/login");
}

onMounted(async () => {
  stop = watchMaintenance();
  isAdmin.value = await checkIsAdmin(auth.currentUser?.uid || userStore.user?.uid).catch(() => false);
});
onUnmounted(() => {
  stop?.();
  clearTimeout(fold);
  membersBlocked.value = false;
  setInert(false);
  document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <p v-if="phase !== 'open' && isAdmin" :class="['mnt-admin', `mnt-admin--${level}`]" role="status">
      <i aria-hidden="true"></i>{{ phase === "blocked" ? `Maintenance · ${adminText}` : `Maintenance dans ${formatCountdown(countdown)}` }}
    </p>

    <button v-else-if="phase === 'countdown' && isAdmin === false" type="button" :class="['mnt-chip', { 'mnt-chip--open': open, [`mnt-chip--${level}`]: true }]" :aria-label="`Maintenance dans ${formatCountdown(countdown)}.`" @click="unfold">
      <i class="mnt-chip-dot" aria-hidden="true"></i>
      <span class="mnt-chip-text" aria-hidden="true">Maintenance bientôt</span>
      <b aria-hidden="true">{{ formatCountdown(countdown) }}</b>
    </button>

    <div v-if="blocked" class="mnt-wall" role="alertdialog" aria-modal="true" aria-labelledby="mnt-title">
      <span class="mnt-gear" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2" /><circle cx="12" cy="12" r="6.6" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></svg></span>
      <h2 id="mnt-title">Maintenance en cours</h2>
      <p>{{ message }}</p>
      <span v-if="late" class="mnt-back">Désolé pour l’attente, l’appli revient très bientôt.</span>
      <span v-else-if="backAt" class="mnt-back">Retour prévu vers {{ backAt }}</span>
      <p class="mnt-small">Rien à faire : l’appli revient toute seule.</p>
      <button type="button" @click="logout">Se déconnecter</button>
    </div>
  </Teleport>
</template>

<style scoped>
.mnt-admin { position: fixed; right: 14px; bottom: 14px; z-index: 90; display: flex; align-items: center; gap: 7px; margin: 0; padding: 6px 11px; border: 1px solid #f3d49a; border-radius: 999px; color: #6e4a08; background: #fff0d6; font: 700 11px 'DM Sans', sans-serif; white-space: nowrap; pointer-events: none; }
.mnt-admin i { width: 8px; height: 8px; border-radius: 50%; background: #e8a53a; }
.mnt-admin--green { border-color: #bfe3cf; color: #1f5a45; background: #dff1e7; }
.mnt-admin--green i { background: #3f9b6d; }
.mnt-admin--orange { border-color: #d98a2b; color: #fff; background: #b9610f; }
.mnt-admin--red { border-color: #c0362c; color: #fff; background: #c0362c; }
.mnt-admin--orange i, .mnt-admin--red i { background: #fff; }
.mnt-chip { position: fixed; top: calc(12px + env(safe-area-inset-top, 0px)); right: 14px; z-index: 90; display: flex; align-items: center; gap: 6px; padding: 8px 12px; border: 0; border-radius: 999px; color: #fff; background: #19382f; box-shadow: 0 6px 18px rgba(0, 0, 0, .22); font: 700 12px 'DM Sans', sans-serif; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
.mnt-chip-text { max-width: 0; margin-left: -6px; overflow: hidden; opacity: 0; transition: max-width .5s ease, opacity .3s, margin-left .5s ease; }
.mnt-chip--open .mnt-chip-text { max-width: 240px; margin-left: 0; opacity: 1; }
.mnt-chip b { color: #c9ef74; }
.mnt-chip-dot { width: 8px; height: 8px; flex: none; border-radius: 50%; background: #c9ef74; }
.mnt-chip--orange { background: #b9610f; }
.mnt-chip--red { background: #c0362c; }
.mnt-chip--orange b, .mnt-chip--red b { color: #fff; }
.mnt-chip--orange .mnt-chip-dot, .mnt-chip--red .mnt-chip-dot { background: #fff; }
@media (max-width: 760px) {
  .mnt-chip { top: calc(64px + env(safe-area-inset-top, 0px)); right: 10px; }
  .mnt-admin { right: 10px; bottom: calc(76px + env(safe-area-inset-bottom, 0px)); }
}
@media (prefers-reduced-motion: reduce) { .mnt-chip-text { transition: none; } }
.mnt-wall { position: fixed; inset: 0; z-index: 100; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; overflow-y: auto; padding: 28px; color: #eef4ef; background: linear-gradient(160deg, #19382f, #2f5a45); font-family: 'DM Sans', sans-serif; text-align: center; }
.mnt-wall h2 { margin: 0; font: 600 24px 'Space Grotesk', sans-serif; }
.mnt-wall p { max-width: 360px; margin: 0; color: #cfe0d4; font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.mnt-gear { display: grid; width: 82px; height: 82px; place-items: center; border-radius: 50%; color: #19382f; background: #c9ef74; }
.mnt-gear svg { width: 44px; height: 44px; animation: mnt-spin 6s linear infinite; }
.mnt-back { padding: 8px 14px; border-radius: 999px; background: rgba(255, 255, 255, .12); font-size: 13px; font-weight: 700; }
.mnt-wall .mnt-small { font-size: 12px; opacity: .8; }
.mnt-wall button { margin-top: 10px; padding: 0; border: 0; color: #cfe0d4; background: none; font: 600 12px 'DM Sans', sans-serif; text-decoration: underline; cursor: pointer; }
@keyframes mnt-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .mnt-gear svg { animation: none; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .mnt-admin--green { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .mnt-admin--green i { background: #46519a; }
html[data-theme="dark"] .mnt-chip { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .mnt-chip b { color: #8b9bff; }
html[data-theme="dark"] .mnt-chip-dot { background: #8b9bff; }
html[data-theme="dark"] .mnt-wall { background: linear-gradient(160deg, #8b9bff, #8b9bff); }
html[data-theme="dark"] .mnt-gear { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .mnt-wall { background: linear-gradient(160deg, #07080d, #232a55); }
html[data-theme="dark"] .mnt-wall p, html[data-theme="dark"] .mnt-wall button { color: #c9cee4; }
html[data-theme="dark"] .mnt-chip { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .mnt-chip b { color: #aab5ff; }
html[data-theme="dark"] .mnt-chip--orange { color: #fff; background: #b9610f; }
html[data-theme="dark"] .mnt-chip--red { color: #fff; background: #c0362c; }
html[data-theme="dark"] .mnt-chip--orange b, html[data-theme="dark"] .mnt-chip--red b { color: #fff; }
html[data-theme="dark"] .mnt-chip--orange .mnt-chip-dot, html[data-theme="dark"] .mnt-chip--red .mnt-chip-dot { background: #fff; }
</style>
