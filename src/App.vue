<script setup>
import { onMounted } from "vue";
import { useRoute } from "vue-router";
import SocialLayout from "./components/SocialLayout.vue";

const route = useRoute();

// Verrouille le portrait quand le navigateur le permet (appli installée / plein écran).
// Sinon, le voile « Tourne ton téléphone » ci-dessous prend le relais en mode paysage.
onMounted(() => { try { screen.orientation?.lock?.("portrait").catch(() => {}); } catch { /* non supporté */ } });
</script>

<template>
  <SocialLayout v-if="route.meta.social">
    <RouterView />
  </SocialLayout>
  <RouterView v-else />
  <div class="rotate-veil" role="alert">
    <span aria-hidden="true">⟳</span>
    <p>Remets ton téléphone à la verticale</p>
  </div>
</template>

<style>
*, *::before, *::after { box-sizing: border-box; }
html, body, #app { width: 100%; min-width: 320px; margin: 0 !important; padding: 0; }
.rotate-veil { display: none; }
@media (orientation: landscape) and (max-height: 500px) and (pointer: coarse) {
  .rotate-veil { position: fixed; inset: 0; z-index: 2147483000; display: grid; align-content: center; justify-items: center; gap: 10px; color: #dfe8e1; background: #19382f; font-family: "DM Sans", sans-serif; text-align: center; }
  .rotate-veil span { font-size: 44px; line-height: 1; }
  .rotate-veil p { margin: 0; font-size: 16px; font-weight: 600; }
}
</style>
