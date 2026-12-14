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
      <i class="mnt-blob mnt-b1" aria-hidden="true"></i><i class="mnt-blob mnt-b2" aria-hidden="true"></i><i class="mnt-blob mnt-b3" aria-hidden="true"></i>
      <div class="mnt-card">
        <span class="mnt-ring" aria-hidden="true"><b>a</b></span>
        <h2 id="mnt-title">Maintenance en cours</h2>
        <p>{{ message }}</p>
        <span v-if="late" class="mnt-back"><i aria-hidden="true"></i>Désolé pour l’attente, l’appli revient très bientôt.</span>
        <span v-else-if="backAt" class="mnt-back"><i aria-hidden="true"></i>Retour prévu vers {{ backAt }}</span>
        <p class="mnt-small">Rien à faire : l’appli revient toute seule.</p>
        <button type="button" @click="logout">Se déconnecter</button>
      </div>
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
.mnt-wall { --bg: #0f241d; --c1: #c9ef74; --c2: #e77b5d; --c3: #3f9b6d; --ink: #f1f6f1; --soft: #c3d6c9; --acc: #c9ef74; --on: #12281f; --glass: rgba(255, 255, 255, .09); --line: rgba(255, 255, 255, .16); position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; overflow-y: auto; padding: 24px; color: var(--ink); background: var(--bg); font-family: 'DM Sans', sans-serif; text-align: center; isolation: isolate; }
.mnt-blob { position: fixed; z-index: -1; width: 62vmax; max-width: 760px; aspect-ratio: 1; border-radius: 50%; filter: blur(60px); opacity: .5; pointer-events: none; will-change: transform; }
.mnt-b1 { left: -16%; top: -20%; background: var(--c1); animation: mnt-d1 14s ease-in-out infinite alternate; }
.mnt-b2 { right: -18%; bottom: -24%; background: var(--c2); opacity: .45; animation: mnt-d2 17s ease-in-out infinite alternate; }
.mnt-b3 { right: 4%; top: -28%; width: 44vmax; background: var(--c3); animation: mnt-d3 19s ease-in-out infinite alternate; }
@keyframes mnt-d1 { to { transform: translate(38%, 26%) scale(1.15); } }
@keyframes mnt-d2 { to { transform: translate(-34%, -30%) scale(.9); } }
@keyframes mnt-d3 { to { transform: translate(-40%, 46%) scale(1.2); } }
.mnt-card { display: flex; width: 100%; max-width: 400px; flex-direction: column; align-items: center; gap: 12px; margin: auto; padding: 28px 24px 22px; border: 1px solid var(--line); border-radius: 26px; background: var(--glass); }
.mnt-card h2 { margin: 0; font: 700 25px 'Space Grotesk', sans-serif; letter-spacing: -.01em; }
.mnt-card p { max-width: 310px; margin: 0; color: var(--soft); font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
.mnt-card .mnt-small { font-size: 12px; opacity: .8; }
.mnt-card button { margin-top: 6px; padding: 0; border: 0; color: var(--soft); background: none; font: 600 12px 'DM Sans', sans-serif; text-decoration: underline; cursor: pointer; }
.mnt-ring { position: relative; display: grid; width: 96px; height: 96px; place-items: center; }
.mnt-ring::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(from 0deg, transparent 0 55%, var(--c2) 78%, var(--c1) 100%); -webkit-mask: radial-gradient(circle, transparent 60%, #000 62%); mask: radial-gradient(circle, transparent 60%, #000 62%); animation: mnt-spin 2.6s linear infinite; }
.mnt-ring b { display: grid; width: 56px; height: 56px; place-items: center; border-radius: 18px; color: transparent; background: url("/icon-192.png") center / cover no-repeat; font-size: 0; animation: mnt-float 3.4s ease-in-out infinite; }
.mnt-back { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; color: var(--on); background: var(--acc); font-size: 13px; font-weight: 700; }
.mnt-back i { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--on); animation: mnt-blink 1.6s ease-in-out infinite; }
@keyframes mnt-spin { to { transform: rotate(360deg); } }
@keyframes mnt-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes mnt-blink { 0%, 100% { opacity: 1; } 50% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .mnt-blob, .mnt-ring::before, .mnt-ring b, .mnt-back i { animation: none; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .mnt-admin--green { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .mnt-admin--green i { background: #46519a; }
html[data-theme="dark"] .mnt-chip { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .mnt-chip b { color: #8b9bff; }
html[data-theme="dark"] .mnt-chip-dot { background: #8b9bff; }
html[data-theme="dark"] .mnt-wall { --bg: #07080d; --c1: #8b9bff; --c3: #4a5bd6; --ink: #f4f6ff; --soft: #c9cee4; --acc: #8b9bff; --on: #07080d; }
html[data-theme="dark"] .mnt-chip { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .mnt-chip b { color: #aab5ff; }
html[data-theme="dark"] .mnt-chip--orange { color: #fff; background: #b9610f; }
html[data-theme="dark"] .mnt-chip--red { color: #fff; background: #c0362c; }
html[data-theme="dark"] .mnt-chip--orange b, html[data-theme="dark"] .mnt-chip--red b { color: #fff; }
html[data-theme="dark"] .mnt-chip--orange .mnt-chip-dot, html[data-theme="dark"] .mnt-chip--red .mnt-chip-dot { background: #fff; }
</style>
