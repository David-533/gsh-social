<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { auth } from "../firebase";
import { subscribeMySanction } from "../services/supportService";

// Explique à la personne sanctionnée pourquoi elle ne peut plus publier ni écrire.
const sanction = ref(null);
const now = ref(Date.now());
let stop;
let timer = 0;

const untilMs = computed(() => (sanction.value?.until?.toMillis ? sanction.value.until.toMillis() : 0));
const active = computed(() => Boolean(sanction.value) && (sanction.value.kind === "banned" || untilMs.value > now.value));
const untilText = computed(() => new Date(untilMs.value).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }));

onMounted(() => {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  stop = subscribeMySanction(uid, value => { sanction.value = value; });
  timer = setInterval(() => { now.value = Date.now(); }, 30000);
});
onBeforeUnmount(() => { stop?.(); clearInterval(timer); });
</script>

<template>
  <div v-if="active" class="sanction-banner" role="alert">
    <strong>{{ sanction.kind === "banned" ? "Ton compte est banni." : `Ton compte est suspendu jusqu’au ${untilText}.` }}</strong>
    <span>Tu peux lire l’appli, mais pas publier, commenter ni écrire. Motif : {{ sanction.reason }}. Si tu veux t’expliquer, contacte le staff depuis Paramètres, Aide.</span>
  </div>
</template>

<style scoped>
.sanction-banner { display: grid; gap: 3px; margin-bottom: 14px; padding: 12px 14px; border: 1px solid #e8b9b1; border-radius: 8px; color: #7a2f25; background: #fdeeea; font-size: 13px; line-height: 1.45; }
.sanction-banner strong { color: #8a2f23; }
</style>

<style>
html[data-theme="dark"] .sanction-banner { border-color: #6d3a33; color: #f0c4bd; background: #3a1f1c; }
html[data-theme="dark"] .sanction-banner strong { color: #ffd2cb; }
</style>
