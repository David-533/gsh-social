<script setup>
import { onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import SocialLayout from "./components/SocialLayout.vue";
import { adminSession } from "./data/adminSession";
import { theme } from "./utils/theme";

const route = useRoute();

// L’espace admin (et la vue « juge un signalement ») est toujours en mode sombre. Le reste de l’appli suit le thème choisi, admin compris.
const forceDark = () => adminSession.value && (route.name === "Admin" || route.query.staff === "1");
watch([adminSession, () => route.name, () => route.query.staff, theme], () => { document.documentElement.dataset.theme = forceDark() ? "dark" : theme.value; }, { immediate: true });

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
