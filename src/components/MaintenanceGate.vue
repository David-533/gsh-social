<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { checkIsAdmin } from "../services/adminService";
import { watchMaintenance } from "../services/maintenanceService";
import { countdown, maintenanceDoc, maintenanceNow, phase } from "../data/maintenanceState";
import { DEFAULT_MESSAGE, formatCountdown, isOverdue, returnLabel } from "../utils/maintenance";
import { useUserStore } from "../stores/userStore";

const userStore = useUserStore();
const router = useRouter();
// null tant qu'on ne sait pas : on évite de bloquer l'admin par erreur.
const isAdmin = ref(null);
const blocked = computed(() => phase.value === "blocked" && isAdmin.value === false);
const message = computed(() => maintenanceDoc.value?.message || DEFAULT_MESSAGE);
const backAt = computed(() => returnLabel(maintenanceDoc.value));
const late = computed(() => isOverdue(maintenanceDoc.value, maintenanceNow.value));
let stop;

// L'appli reste en place derrière (rien n'est perdu), mais on ne peut plus la toucher.
const setInert = value => { const app = document.getElementById("app"); if (app) app.inert = value; };
watch(blocked, value => {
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
  setInert(false);
  document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <div v-if="phase !== 'open' && isAdmin" class="mnt-admin" role="status">
      {{ phase === "blocked" ? "Maintenance active : seuls les admins peuvent utiliser l’appli." : `Coupure des membres dans ${formatCountdown(countdown)}` }}
    </div>

    <div v-else-if="phase === 'countdown' && isAdmin === false" :class="['mnt-count', { 'mnt-count--last': countdown <= 60 }]" role="status">
      <b>{{ formatCountdown(countdown) }}</b>
      <div><strong>Maintenance bientôt</strong>Termine et envoie ce que tu écris.</div>
    </div>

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
.mnt-admin { position: fixed; top: 0; left: 0; right: 0; z-index: 90; padding: calc(5px + env(safe-area-inset-top, 0px)) 12px 5px; color: #2c1d00; background: #f3c265; font: 700 11px 'DM Sans', sans-serif; text-align: center; pointer-events: none; }
.mnt-count { position: fixed; right: 16px; bottom: 16px; z-index: 90; display: flex; width: min(340px, calc(100% - 32px)); align-items: center; gap: 12px; box-sizing: border-box; padding: 12px 14px; border-radius: 12px; color: #eef4ef; background: #19382f; box-shadow: 0 10px 26px rgba(0, 0, 0, .25); font: 12px 'DM Sans', sans-serif; }
.mnt-count b { color: #c9ef74; font-size: 20px; font-variant-numeric: tabular-nums; }
.mnt-count strong { display: block; font-size: 13px; }
.mnt-count--last { background: #b9610f; }
.mnt-count--last b { color: #fff; }
@media (max-width: 760px) { .mnt-count { right: 10px; bottom: calc(76px + env(safe-area-inset-bottom, 0px)); width: calc(100% - 20px); } }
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
</style>
