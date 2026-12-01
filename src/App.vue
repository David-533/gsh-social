<script setup>
import { useRoute } from "vue-router";
import SocialLayout from "./components/SocialLayout.vue";

const route = useRoute();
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
