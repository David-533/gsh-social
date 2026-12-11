<script setup>
import { onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import SocialLayout from "./components/SocialLayout.vue";
import { adminSession } from "./data/adminSession";
import { theme } from "./utils/theme";

const route = useRoute();

// Le compte admin est toujours en mode sombre (il n'a pas de réglage de thème). Les membres gardent leur choix.
watch(adminSession, admin => { document.documentElement.dataset.theme = admin ? "dark" : theme.value; }, { immediate: true });

// Verrouille le portrait quand le navigateur le permet (appli installée sur l'écran d'accueil).
onMounted(() => { try { screen.orientation?.lock?.("portrait").catch(() => {}); } catch { /* non supporté */ } });
</script>

<template>
  <SocialLayout v-if="route.meta.social">
    <RouterView />
  </SocialLayout>
  <RouterView v-else />
</template>

<style>
*, *::before, *::after { box-sizing: border-box; }
html, body, #app { width: 100%; min-width: 320px; margin: 0 !important; padding: 0; }
</style>
