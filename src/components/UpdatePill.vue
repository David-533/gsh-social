<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { applyUpdate, checkForUpdate, consumeUpdatedNotice, updateAvailable, updateDismissed, watchForUpdate } from "../services/appUpdate";
import { membersBlocked } from "../data/maintenanceState";

const done = ref(false);
const busy = ref(false);
const pill = ref(null);
const SHOWN_FOR = 8000;
let timer;
let hideTimer;

// Sur Paramètres, la ligne « Mise à jour disponible » est déjà sous les yeux : pas de pastille.
const route = useRoute();
const onSettings = computed(() => route.path === "/parametres");
// Pendant une maintenance, la pastille attend : elle serait cachée derrière l’écran et partirait sans être vue.
const visible = computed(() => updateAvailable.value && !updateDismissed.value && !onSettings.value && !membersBlocked.value);
// À la réouverture, on revérifie aussitôt et la pastille se (re)montre.
watch(membersBlocked, (blocked, before) => {
  if (!before || blocked) return;
  updateDismissed.value = false;
  checkForUpdate();
});
// Une fois vue dans Paramètres, la pastille ne revient pas en quittant la page.
watch(onSettings, here => { if (here && updateAvailable.value) updateDismissed.value = true; }, { immediate: true });

// Sans appui, la pastille file vers le bouton Paramètres : c'est là qu'on retrouve la mise à jour.
function flyToSettings() {
  const element = pill.value;
  if (!element || busy.value) return;
  const target = [...document.querySelectorAll('a[href$="/parametres"]')].find(link => link.getClientRects().length);
  // Pas de bouton Paramètres (compte admin) : la pastille reste, c’est le seul moyen de mettre à jour.
  if (!target) return;
  if (!element.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    updateDismissed.value = true;
    return;
  }
  const from = element.getBoundingClientRect();
  const to = target?.getBoundingClientRect();
  const x = to ? to.left + to.width / 2 - (from.left + from.width / 2) : 0;
  const y = to ? to.top + to.height / 2 - (from.top + from.height / 2) : -70;
  element.style.animation = "none";
  const flight = element.animate([
    { transform: "translate(0, 0) scale(1)", opacity: 1 },
    { transform: "translate(0, -6px) scale(1.05)", opacity: 1, offset: 0.18 },
    { transform: `translate(${x}px, ${y}px) scale(0.08)`, opacity: 0.2 },
  ], { duration: 750, easing: "cubic-bezier(.5, 0, .3, 1)", fill: "forwards" });
  flight.onfinish = () => {
    updateDismissed.value = true;
    target?.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
  };
}

watch(visible, shown => {
  clearTimeout(hideTimer);
  if (shown) hideTimer = setTimeout(flyToSettings, SHOWN_FOR);
}, { immediate: true });

function update() {
  busy.value = true;
  applyUpdate();
}

onMounted(() => {
  watchForUpdate();
  if (consumeUpdatedNotice()) {
    done.value = true;
    timer = setTimeout(() => { done.value = false; }, 4000);
  }
});
onUnmounted(() => { clearTimeout(timer); clearTimeout(hideTimer); });
</script>

<template>
  <div class="update-zone" aria-live="polite">
    <p v-if="done" class="update-done">✓ L’appli est à jour.</p>
    <div v-else-if="visible" ref="pill" class="update-pill">
      <button type="button" class="update-go" :disabled="busy" @click="update"><span class="update-dot"></span>{{ busy ? "Mise à jour…" : "Nouvelle version : mettre à jour" }}</button>
    </div>
  </div>
</template>

<style scoped>
.update-zone { position: fixed; top: calc(12px + env(safe-area-inset-top, 0px)); left: 0; right: 0; z-index: 50; display: flex; justify-content: center; pointer-events: none; }
.update-pill, .update-done { pointer-events: auto; border-radius: 999px; box-shadow: 0 8px 22px rgba(0, 0, 0, .25); white-space: nowrap; animation: update-drop .5s cubic-bezier(.2, 1.4, .4, 1); }
.update-pill { display: flex; align-items: center; padding: 4px 6px; background: #19382f; }
.update-pill button { border: 0; background: none; color: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.update-go { display: flex; align-items: center; gap: 8px; padding: 8px 10px; }
.update-go:disabled { cursor: wait; }
.update-dot { width: 8px; height: 8px; border-radius: 50%; background: #c9ef74; animation: update-pulse 1.6s infinite; }
.update-done { margin: 0; padding: 10px 16px; color: #1f5a45; background: #dff1e7; font: 700 12px 'DM Sans', sans-serif; }
@keyframes update-drop { from { transform: translateY(-70px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes update-pulse { 0% { box-shadow: 0 0 0 0 rgba(201, 239, 116, .7); } 70% { box-shadow: 0 0 0 8px rgba(201, 239, 116, 0); } 100% { box-shadow: 0 0 0 0 rgba(201, 239, 116, 0); } }
@media (prefers-reduced-motion: reduce) { .update-pill, .update-done, .update-dot { animation: none; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .update-pill { background: #8b9bff; }
html[data-theme="dark"] .update-dot { background: #8b9bff; }
html[data-theme="dark"] .update-done { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .update-pill { background: #232a55; }
</style>
