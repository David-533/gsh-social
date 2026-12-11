<script setup>
import { ref, watch } from "vue";
import { REPORT_REASONS, submitReport } from "../services/reportService";
import { useUserStore } from "../stores/userStore";

// target : { type: "post" | "profile", id, ownerId, label }
const props = defineProps({ target: { type: Object, default: null } });
const emit = defineEmits(["close"]);

const userStore = useUserStore();
const reason = ref("");
const details = ref("");
const busy = ref(false);
const done = ref(false);
const error = ref("");

watch(() => props.target, () => {
  reason.value = "";
  details.value = "";
  busy.value = false;
  done.value = false;
  error.value = "";
});

async function send() {
  if (!reason.value || busy.value || !props.target) return;
  busy.value = true;
  error.value = "";
  try {
    await submitReport({
      reporterId: userStore.user.uid,
      targetType: props.target.type,
      targetId: props.target.id,
      targetOwnerId: props.target.ownerId,
      reason: reason.value,
      details: details.value,
    });
    done.value = true;
  } catch (reportError) {
    console.error("Report error", reportError);
    error.value = reportError.code === "permission-denied"
      ? "Signalement refusé. Tu l’as peut-être déjà signalé."
      : "Impossible d’envoyer le signalement. Réessaie.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="target" class="report-overlay" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div class="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-title">
      <header>
        <h2 id="report-title">Signaler {{ target.label }}</h2>
        <button type="button" class="report-close" aria-label="Fermer" @click="emit('close')">×</button>
      </header>

      <div v-if="done" class="report-done" role="status">
        <p><strong>Merci, c’est envoyé.</strong></p>
        <p>Nous examinerons ce signalement. Tu ne verras pas le résultat, mais il sera pris en compte.</p>
        <button type="button" class="report-submit" @click="emit('close')">Fermer</button>
      </div>

      <form v-else @submit.prevent="send">
        <fieldset>
          <legend>Pourquoi signales-tu ceci ?</legend>
          <label v-for="item in REPORT_REASONS" :key="item.id" class="report-reason">
            <input v-model="reason" type="radio" name="report-reason" :value="item.id" />
            <span>{{ item.label }}</span>
          </label>
        </fieldset>
        <label class="report-details">
          <span>Précisions (facultatif)</span>
          <textarea v-model="details" maxlength="500" rows="3"></textarea>
        </label>
        <p v-if="error" class="report-error" role="alert">{{ error }}</p>
        <div class="report-actions">
          <button type="button" class="report-cancel" @click="emit('close')">Annuler</button>
          <button type="submit" class="report-submit" :disabled="!reason || busy">{{ busy ? "Envoi…" : "Signaler" }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.report-overlay { position: fixed; inset: 0; z-index: 120; display: grid; place-items: center; padding: 16px; background: rgba(17, 29, 23, .6); }
.report-dialog { width: min(100%, 440px); max-height: 90svh; overflow-y: auto; padding: 20px; border-radius: 8px; color: #23332d; background: #fff; font-family: 'DM Sans', sans-serif; box-shadow: 0 22px 70px rgba(24, 45, 34, .25); }
header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.report-close { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #637168; background: #f0f3ef; font-size: 20px; cursor: pointer; }
fieldset { margin: 16px 0 0; padding: 0; border: 0; }
legend { padding: 0; margin-bottom: 8px; color: #526158; font-size: 12px; }
.report-reason { display: flex; align-items: center; gap: 9px; padding: 8px 0; font-size: 13px; cursor: pointer; }
.report-details { display: grid; gap: 6px; margin-top: 10px; color: #526158; font-size: 12px; }
.report-details textarea { width: 100%; padding: 9px 10px; border: 1px solid #dfe6dc; border-radius: 5px; font: 13px 'DM Sans', sans-serif; resize: vertical; box-sizing: border-box; }
.report-error { margin: 10px 0 0; color: #a9463b; font-size: 12px; }
.report-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.report-cancel, .report-submit { padding: 9px 14px; border: 1px solid #dfe6dc; border-radius: 5px; color: #526158; background: #fff; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.report-submit { border-color: #c9ef74; color: #19382f; background: #c9ef74; }
.report-submit:disabled { opacity: .55; cursor: not-allowed; }
.report-done { display: grid; gap: 6px; margin-top: 14px; font-size: 13px; line-height: 1.5; }
.report-done p { margin: 0; }
.report-done .report-submit { justify-self: end; margin-top: 10px; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .report-overlay { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .report-dialog { color: #f4f6ff; box-shadow: 0 22px 70px rgba(0,0,0,0.50); }
html[data-theme="dark"] h2 { color: #f4f6ff; }
html[data-theme="dark"] .report-close { color: #c9cee4; }
html[data-theme="dark"] legend { color: #c9cee4; }
html[data-theme="dark"] .report-cancel { border: 1px solid #2a2e40; color: #c9cee4; }
html[data-theme="dark"] .report-submit { border: 1px solid #2a2e40; color: #c9cee4; }
html[data-theme="dark"] .report-submit { border-color: #8b9bff; color: #07080d; background: #8b9bff; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .report-dialog { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] h2 { color: #f4f6ff; }
html[data-theme="dark"] .report-details textarea { border-color: #2a2e40; color: #f4f6ff; background: #0b0d14; }
html[data-theme="dark"] .report-cancel { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .report-close { color: #9097b5; background: #2a2e40; }
html[data-theme="dark"] .report-details span { color: #9097b5; }
</style>
