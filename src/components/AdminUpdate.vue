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
.upd { color: var(--text); }
.upd-card { display: grid; justify-items: start; gap: 8px; padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); font-size: 13px; }
.upd-card p { margin: 0; color: var(--muted); }
.upd-card button { height: 38px; padding: 0 18px; border: 0; border-radius: 10px; color: var(--on); background: var(--accent); font: 700 14px 'DM Sans', sans-serif; cursor: pointer; }
.upd-card button:disabled { opacity: .5; cursor: default; }
</style>
