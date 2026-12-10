<script setup>
// L'admin n'a ni vignette ni page Paramètres : la mise à jour se fait depuis cet onglet.
import { ref } from "vue";
import { applyUpdate, updateAvailable } from "../services/appUpdate";

const busy = ref(false);
function update() {
  busy.value = true;
  applyUpdate();
}
</script>

<template>
  <div class="upd" aria-live="polite">
    <section class="upd-card">
      <template v-if="updateAvailable">
        <strong>Mise à jour disponible</strong>
        <p>Envoie d’abord ce que tu es en train d’écrire, puis recharge.</p>
        <button type="button" :disabled="busy" @click="update">{{ busy ? "Mise à jour…" : "Mettre à jour" }}</button>
      </template>
      <template v-else>
        <strong>✓ L’appli est à jour</strong>
        <p>Un point rouge apparaîtra sur cet onglet quand une nouvelle version sera en ligne.</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.upd { color: #233b30; }
.upd-card { display: grid; justify-items: start; gap: 8px; max-width: 720px; padding: 16px; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; font-size: 13px; }
.upd-card p { margin: 0; color: #68756e; }
.upd-card button { padding: 10px 18px; border: 0; border-radius: 6px; color: #19382f; background: #c9ef74; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.upd-card button:disabled { opacity: .55; cursor: default; }
html[data-theme="dark"] .upd { color: #e6efe9; }
html[data-theme="dark"] .upd-card { border-color: #33423a; background: #1b2420; }
html[data-theme="dark"] .upd-card p { color: #a9b8b0; }
</style>
