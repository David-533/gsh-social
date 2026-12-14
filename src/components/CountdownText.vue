<script setup>
// Compte à rebours d'une sortie. Chaque instance a son propre minuteur : seule cette ligne se redessine
// (pas toute la page), et le minuteur s'arrête quand l'onglet est caché.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { countdown } from "../utils/releases";

const props = defineProps({ at: { type: Number, required: true } });
const now = ref(Date.now());
let timer;
const tick = () => { now.value = Date.now(); };
const start = () => { stop(); timer = setInterval(tick, 1000); };
const stop = () => { clearInterval(timer); timer = null; };
const onVisibility = () => { if (document.hidden) stop(); else { tick(); start(); } };

onMounted(() => { start(); document.addEventListener("visibilitychange", onVisibility); });
onBeforeUnmount(() => { stop(); document.removeEventListener("visibilitychange", onVisibility); });
const text = computed(() => countdown(props.at, now.value));
</script>

<template><b>{{ text }}</b></template>
