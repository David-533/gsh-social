<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { applyUpdate, consumeUpdatedNotice, updateAvailable, updateDismissed, watchForUpdate } from "../services/appUpdate";

const done = ref(false);
const busy = ref(false);
let timer;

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
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <div class="update-zone" aria-live="polite">
    <p v-if="done" class="update-done">✓ L’appli est à jour.</p>
    <div v-else-if="updateAvailable && !updateDismissed" class="update-pill">
      <button type="button" class="update-go" :disabled="busy" @click="update"><span class="update-dot"></span>{{ busy ? "Mise à jour…" : "Nouvelle version : mettre à jour" }}</button>
      <button type="button" class="update-close" aria-label="Fermer" @click="updateDismissed = true">×</button>
    </div>
  </div>
</template>

<style scoped>
.update-zone { position: fixed; top: calc(12px + env(safe-area-inset-top, 0px)); left: 0; right: 0; z-index: 50; display: flex; justify-content: center; pointer-events: none; }
.update-pill, .update-done { pointer-events: auto; border-radius: 999px; box-shadow: 0 8px 22px rgba(0, 0, 0, .25); white-space: nowrap; animation: update-drop .5s cubic-bezier(.2, 1.4, .4, 1); }
.update-pill { display: flex; align-items: center; padding: 4px 6px 4px 4px; background: #19382f; }
.update-pill button { border: 0; background: none; color: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.update-go { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 10px; }
.update-go:disabled { cursor: wait; }
.update-pill .update-close { padding: 4px 8px; color: #b9ccc0; font-size: 18px; }
.update-dot { width: 8px; height: 8px; border-radius: 50%; background: #c9ef74; animation: update-pulse 1.6s infinite; }
.update-done { margin: 0; padding: 10px 16px; color: #1f5a45; background: #dff1e7; font: 700 12px 'DM Sans', sans-serif; }
@keyframes update-drop { from { transform: translateY(-70px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes update-pulse { 0% { box-shadow: 0 0 0 0 rgba(201, 239, 116, .7); } 70% { box-shadow: 0 0 0 8px rgba(201, 239, 116, 0); } 100% { box-shadow: 0 0 0 0 rgba(201, 239, 116, 0); } }
@media (prefers-reduced-motion: reduce) { .update-pill, .update-done, .update-dot { animation: none; } }
</style>
