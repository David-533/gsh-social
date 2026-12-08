<script setup>
import { onBeforeUnmount, onMounted } from "vue";
import { markReplySeen } from "../services/supportService";

// `requests` : demandes du membre (avec la réponse du staff s'il y en a une).
const props = defineProps({ requests: { type: Array, required: true } });
const emit = defineEmits(["close"]);

const CATEGORIES = { bug: "Bug", question: "Question", report: "Souci avec quelqu’un", other: "Autre" };
const date = value => {
  const d = value?.toDate ? value.toDate() : null;
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "À l’instant";
};

const onKey = event => { if (event.key === "Escape") emit("close"); };
onMounted(() => {
  document.addEventListener("keydown", onKey);
  // Ouvrir la fenêtre = avoir lu les réponses : la pastille rouge disparaît.
  props.requests.filter(item => item.reply && item.replySeen === false).forEach(item => markReplySeen(item.id).catch(() => {}));
});
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));
</script>

<template>
  <div class="mr-backdrop" @click.self="emit('close')">
    <section class="mr-dialog" role="dialog" aria-modal="true" aria-labelledby="mr-title">
      <header>
        <h2 id="mr-title">Mes demandes</h2>
        <button type="button" aria-label="Fermer" @click="emit('close')">×</button>
      </header>
      <div class="mr-body">
        <p v-if="!requests.length" class="mr-empty">Tu n’as pas encore écrit au staff. Tes messages et leurs réponses apparaîtront ici.</p>
        <article v-for="item in requests" :key="item.id" class="mr-item">
          <p class="mr-meta"><strong>{{ CATEGORIES[item.category] || "Autre" }}</strong> · {{ date(item.createdAt) }}</p>
          <p class="mr-text">{{ item.message }}</p>
          <div v-if="item.reply" class="mr-reply">
            <small>Réponse du staff · {{ date(item.replyAt) }}</small>
            <p>{{ item.reply }}</p>
          </div>
          <p v-else class="mr-wait">En attente de réponse</p>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mr-backdrop { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.mr-dialog { display: flex; width: min(100%, 480px); max-height: 88svh; flex-direction: column; overflow: hidden; border-radius: 8px; color: #23332d; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.mr-dialog header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-bottom: 1px solid #e6ebe5; }
.mr-dialog h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.mr-dialog header button { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #68766f; background: transparent; font-size: 22px; line-height: 1; cursor: pointer; }
.mr-body { display: grid; gap: 12px; padding: 16px 18px 20px; overflow-y: auto; }
.mr-empty { margin: 0; padding: 18px 0; color: #7d8b81; font-size: 13px; line-height: 1.5; text-align: center; }
.mr-item { display: grid; gap: 8px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.mr-meta { margin: 0; color: #7d8b81; font-size: 12px; }
.mr-meta strong { color: #4f7a5a; }
.mr-text { margin: 0; font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.mr-reply { padding: 12px 14px; border-radius: 8px; background: #eaf5dc; }
.mr-reply small { color: #5d7a56; font-size: 11px; font-weight: 700; }
.mr-reply p { margin: 6px 0 0; font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.mr-wait { margin: 0; color: #8a978e; font-size: 12px; font-style: italic; }
</style>

<style>
html[data-theme="dark"] .mr-dialog { color: #dfe8e1; background: #18211c; }
html[data-theme="dark"] .mr-dialog h2 { color: #e7eee8; }
html[data-theme="dark"] .mr-dialog header { border-color: #34423a; }
html[data-theme="dark"] .mr-item { border-color: #34423a; background: #202b25; }
html[data-theme="dark"] .mr-reply { background: #28381f; }
html[data-theme="dark"] .mr-reply small { color: #a9c98f; }
</style>
