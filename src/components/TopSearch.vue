<script setup>
// Recherche de séries (animés et mangas) en haut de la page : elle ouvre l'accueil avec les résultats.
import { onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();
const text = ref(String(route.query.q || ""));
let timer;

// Sur l'accueil, le champ suit la recherche en cours ; ailleurs il se vide.
watch(() => [route.name, route.query.q], ([name, q]) => { text.value = name === "Home" ? String(q || "") : text.value; });

const go = () => {
  clearTimeout(timer);
  const q = text.value.trim();
  const target = { name: "Home", query: q.length >= 2 ? { q } : {} };
  if (route.name === "Home") { if (q.length >= 2 || route.query.q) router.replace(target); } else if (q.length >= 2) router.push(target);
};
const onInput = () => { clearTimeout(timer); timer = setTimeout(go, 350); };
const clear = () => { text.value = ""; go(); };
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <form class="ts" role="search" @submit.prevent="go">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
    <input v-model="text" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="Chercher un animé ou un manga…" aria-label="Chercher un animé ou un manga" @input="onInput" @keydown.esc="clear" />
  </form>
</template>

<style scoped>
.ts { position: relative; display: flex; align-items: center; flex: 1 1 300px; max-width: 400px; margin-left: auto; }
.ts svg { position: absolute; left: 14px; width: 16px; height: 16px; fill: none; stroke: #8b86a8; stroke-linecap: round; stroke-width: 1.9; pointer-events: none; }
.ts input { width: 100%; height: 40px; padding: 0 14px 0 38px; border: 1px solid rgba(120, 100, 180, .2); border-radius: 99px; outline: none; color: inherit; background: rgba(255, 255, 255, .8); font: 500 13px 'DM Sans', sans-serif; transition: border-color .16s ease, box-shadow .16s ease, background .16s ease; }
.ts input::placeholder { color: #8b86a8; }
.ts input:focus { border-color: #ff3d81; background: #fff; box-shadow: 0 0 0 3px rgba(255, 61, 129, .15); }
html[data-theme="dark"] .ts input { border-color: #2a2e40; color: #f4f6ff; background: rgba(255, 255, 255, .06); }
html[data-theme="dark"] .ts input:focus { background: rgba(255, 255, 255, .1); }
</style>
