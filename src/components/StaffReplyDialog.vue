<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

// Répondre au staff depuis la boîte « Staff ». `quote` : le message du staff auquel on répond ;
// `send` : fonction asynchrone fournie par la page ({ message }) qui lève une erreur en cas d'échec.
const props = defineProps({ quote: { type: String, default: "" }, send: { type: Function, required: true }, linked: { type: Boolean, default: false } });
const emit = defineEmits(["close"]);

const MAX = 850; // le rappel du message du staff est ajouté en plus, la limite totale reste 1000
const text = ref("");
const busy = ref(false);
const sent = ref(false);
const errorMessage = ref("");
const canSend = computed(() => text.value.trim().length >= 10 && !busy.value);
const shortQuote = computed(() => {
  const flat = props.quote.replace(/\s+/g, " ").trim();
  return flat.length > 140 ? `${flat.slice(0, 139)}…` : flat;
});

const onKey = event => { if (event.key === "Escape" && !busy.value) emit("close"); };
onMounted(() => document.addEventListener("keydown", onKey));
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));

async function submit() {
  if (!canSend.value) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    await props.send({ message: text.value.trim() });
    sent.value = true;
  } catch (error) {
    errorMessage.value = error?.message || "Impossible d’envoyer ton message. Réessaie dans un instant.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="rp-backdrop" @click.self="!busy && emit('close')">
    <form class="rp-dialog" role="dialog" aria-modal="true" aria-labelledby="rp-title" @submit.prevent="submit">
      <header>
        <h2 id="rp-title">Répondre au staff</h2>
        <button type="button" aria-label="Fermer" :disabled="busy" @click="emit('close')">×</button>
      </header>

      <div v-if="sent" class="rp-sent">
        <span aria-hidden="true">✓</span>
        <strong>Message envoyé</strong>
        <p>{{ linked ? "Le staff lira ta réponse. Elle apparaît dans cette conversation." : "Le staff lira ta réponse. Tu la retrouveras dans « Mes demandes », avec sa réponse." }}</p>
        <button type="button" class="rp-primary" @click="emit('close')">Fermer</button>
      </div>

      <template v-else>
        <div class="rp-body">
          <p v-if="shortQuote" class="rp-quote"><small>Tu réponds à</small>« {{ shortQuote }} »</p>
          <label>Ta réponse
            <textarea v-model="text" rows="5" :maxlength="MAX" placeholder="Écris ta réponse…" :disabled="busy"></textarea>
          </label>
          <p class="rp-count">{{ text.trim().length < 10 ? "10 caractères minimum" : `${MAX - text.length} caractères restants` }}</p>
          <p v-if="errorMessage" class="rp-error" role="alert">{{ errorMessage }}</p>
        </div>
        <footer>
          <button type="button" class="rp-ghost" :disabled="busy" @click="emit('close')">Annuler</button>
          <button type="submit" class="rp-primary" :disabled="!canSend">{{ busy ? "Envoi…" : "Envoyer" }}</button>
        </footer>
      </template>
    </form>
  </div>
</template>

<style scoped>
.rp-backdrop { position: fixed; inset: 0; z-index: 250; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.rp-dialog { display: flex; width: min(100%, 460px); max-height: 90svh; flex-direction: column; overflow: hidden; border-radius: 10px; color: #23332d; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.rp-dialog header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-bottom: 1px solid #e6ebe5; }
.rp-dialog h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.rp-dialog header button { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #68766f; background: transparent; font-size: 22px; line-height: 1; cursor: pointer; }
.rp-body { display: grid; gap: 12px; padding: 16px 18px; overflow-y: auto; }
.rp-quote { margin: 0; padding: 10px 12px; border-left: 3px solid #9fcf6a; border-radius: 4px; color: #4a5c52; background: #f2f8ea; font-size: 13px; line-height: 1.5; }
.rp-quote small { display: block; margin-bottom: 3px; color: #5d7a56; font-weight: 700; }
.rp-body label { display: grid; gap: 6px; color: #405c47; font-size: 13px; font-weight: 700; }
.rp-body textarea { width: 100%; padding: 11px 12px; border: 1px solid #d7dfd3; border-radius: 8px; color: #23332d; background: #fbfcfa; font: 400 15px/1.5 'DM Sans', sans-serif; resize: vertical; box-sizing: border-box; }
.rp-count { margin: -4px 0 0; color: #8a978e; font-size: 12px; text-align: right; }
.rp-error { margin: 0; padding: 9px 11px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 13px; }
.rp-dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px 16px; border-top: 1px solid #e6ebe5; }
.rp-primary, .rp-ghost { padding: 10px 16px; border: 0; border-radius: 6px; font: 700 14px 'DM Sans', sans-serif; cursor: pointer; }
.rp-primary { color: #19382f; background: #c9ef74; }
.rp-primary:disabled { opacity: .5; cursor: not-allowed; }
.rp-ghost { color: #4f5f56; background: #edf1ec; }
.rp-sent { display: grid; justify-items: center; gap: 8px; padding: 30px 22px 24px; text-align: center; }
.rp-sent span { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 50%; color: #19382f; background: #c9ef74; font-size: 22px; font-weight: 700; }
.rp-sent p { margin: 0 0 6px; color: #68756e; font-size: 13px; line-height: 1.5; }
</style>

<style>
html[data-theme="dark"] .rp-dialog { color: #dfe8e1; background: #18211c; }
html[data-theme="dark"] .rp-dialog h2 { color: #e7eee8; }
html[data-theme="dark"] .rp-dialog header, html[data-theme="dark"] .rp-dialog footer { border-color: #34423a; }
html[data-theme="dark"] .rp-quote { color: #c5d2c8; background: #25301f; border-color: #6f9a4f; }
html[data-theme="dark"] .rp-body label { color: #c5d2c8; }
html[data-theme="dark"] .rp-body textarea { border-color: #34423a; color: #dfe8e1; background: #202b25; }
html[data-theme="dark"] .rp-ghost { color: #c5d2c8; background: #26332b; }
</style>
