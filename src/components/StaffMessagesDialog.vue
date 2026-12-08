<script setup>
import { onBeforeUnmount, onMounted } from "vue";
import { markStaffMessageRead } from "../services/supportService";

// `messages` : messages envoyés par le staff à ce membre ; `uid` : le membre connecté.
const props = defineProps({ messages: { type: Array, required: true }, uid: { type: String, required: true } });
const emit = defineEmits(["close"]);

const date = value => {
  const d = value?.toDate ? value.toDate() : null;
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "À l’instant";
};

const onKey = event => { if (event.key === "Escape") emit("close"); };
onMounted(() => {
  document.addEventListener("keydown", onKey);
  // Ouvrir la fenêtre = avoir lu les messages : la pastille rouge disparaît.
  props.messages.filter(item => item.read === false).forEach(item => markStaffMessageRead(props.uid, item.id).catch(() => {}));
});
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));
</script>

<template>
  <div class="sm-backdrop" @click.self="emit('close')">
    <section class="sm-dialog" role="dialog" aria-modal="true" aria-labelledby="sm-title">
      <header>
        <h2 id="sm-title">Messages du staff</h2>
        <button type="button" aria-label="Fermer" @click="emit('close')">×</button>
      </header>
      <div class="sm-body">
        <p v-if="!messages.length" class="sm-empty">Aucun message pour l’instant. Quand le staff t’écrit (suite à un signalement, par exemple), tu le retrouves ici.</p>
        <article v-for="item in messages" :key="item.id" class="sm-item" :class="{ new: item.read === false }">
          <p class="sm-meta"><strong>Le staff</strong> · {{ date(item.createdAt) }}</p>
          <p class="sm-text">{{ item.text }}</p>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sm-backdrop { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.sm-dialog { display: flex; width: min(100%, 480px); max-height: 88svh; flex-direction: column; overflow: hidden; border-radius: 8px; color: #23332d; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.sm-dialog header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-bottom: 1px solid #e6ebe5; }
.sm-dialog h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.sm-dialog header button { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #68766f; background: transparent; font-size: 22px; line-height: 1; cursor: pointer; }
.sm-body { display: grid; gap: 12px; padding: 16px 18px 20px; overflow-y: auto; }
.sm-empty { margin: 0; padding: 18px 0; color: #7d8b81; font-size: 13px; line-height: 1.5; text-align: center; }
.sm-item { display: grid; gap: 8px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.sm-item.new { border-color: #b9d98a; background: #f1f9e4; }
.sm-meta { margin: 0; color: #7d8b81; font-size: 12px; }
.sm-meta strong { color: #4f7a5a; }
.sm-text { margin: 0; font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>

<style>
html[data-theme="dark"] .sm-dialog { color: #dfe8e1; background: #18211c; }
html[data-theme="dark"] .sm-dialog h2 { color: #e7eee8; }
html[data-theme="dark"] .sm-dialog header { border-color: #34423a; }
html[data-theme="dark"] .sm-item { border-color: #34423a; background: #202b25; }
html[data-theme="dark"] .sm-item.new { border-color: #6f9a4f; background: #28381f; }
</style>
