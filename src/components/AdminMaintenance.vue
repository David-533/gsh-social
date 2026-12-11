<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { startMaintenance, stopMaintenance, updateMaintenance, watchMaintenance } from "../services/maintenanceService";
import { countdown, maintenanceDoc, maintenanceNow, phase } from "../data/maintenanceState";
import { DEFAULT_MESSAGE, MESSAGE_MAX, MINUTES_MAX, cleanMinutes, adminTime, adminTimeText, formatCountdown, returnLabel } from "../utils/maintenance";

const message = ref("");
const delay = ref(5);
const duration = ref("");
const busy = ref(false);
const error = ref("");
const confirmCut = ref(false);
let stop;

const stateText = computed(() => {
  if (phase.value === "countdown") return `Coupure dans ${formatCountdown(countdown.value)}. Les membres sont prévenus.`;
  if (phase.value === "blocked") {
    const back = returnLabel(maintenanceDoc.value);
    return `Maintenance active : les membres sont bloqués.${back ? ` Retour annoncé vers ${back}.` : ""} ${adminTimeText(adminTime(maintenanceDoc.value, maintenanceNow.value))}.`;
  }
  return "L’appli est ouverte à tous.";
});

async function run(action) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  confirmCut.value = false;
  try {
    await action();
  } catch (failure) {
    console.error("Maintenance error", failure);
    error.value = failure.code === "permission-denied" ? "Accès refusé : la règle de maintenance n’est pas encore en ligne, ou ce compte n’est pas admin." : "Action impossible. Vérifie ta connexion et réessaie.";
  } finally {
    busy.value = false;
  }
}

const start = delayMin => run(() => startMaintenance({ delayMin, durationMin: duration.value, message: message.value.trim() || DEFAULT_MESSAGE }));
const reopen = () => run(async () => {
  await stopMaintenance();
  message.value = "";
  duration.value = "";
});

// Pendant la maintenance, les champs restent modifiables.
const newDelay = ref("");
const saved = ref("");
// Au passage au compte à rebours ou au blocage, on reprend ce qui est enregistré.
watch(phase, value => {
  if (value === "open") return;
  message.value = maintenanceDoc.value?.message || "";
  duration.value = value === "countdown" ? maintenanceDoc.value?.durationMin || "" : "";
  newDelay.value = "";
  saved.value = "";
}, { immediate: true });

const save = () => run(async () => {
  saved.value = "";
  const changes = { message: message.value.trim() || DEFAULT_MESSAGE };
  if (phase.value === "countdown") {
    changes.durationMin = duration.value;
    changes.delayMin = cleanMinutes(newDelay.value);
  } else if (cleanMinutes(duration.value)) {
    // Maintenance en cours : les minutes saisies comptent à partir de maintenant.
    const startsAt = maintenanceDoc.value.startsAt.toMillis();
    changes.durationMin = Math.ceil((maintenanceNow.value - startsAt) / 60000) + cleanMinutes(duration.value);
  }
  await updateMaintenance(changes);
  newDelay.value = "";
  if (phase.value === "blocked") duration.value = "";
  saved.value = "Changements enregistrés : les membres les voient aussitôt.";
});

onMounted(() => { stop = watchMaintenance(); });
onUnmounted(() => stop?.());
</script>

<template>
  <div class="mnt">
    <p v-if="error" class="mnt-error" role="alert">{{ error }}</p>
    <p :class="['mnt-state', { 'mnt-state--on': phase !== 'open' }]" role="status">{{ stateText }}</p>

    <div v-if="phase === 'open'" class="mnt-card">
      <label>Message aux membres<textarea v-model="message" rows="2" :maxlength="MESSAGE_MAX" :placeholder="DEFAULT_MESSAGE"></textarea></label>
      <label>Prévenir combien de minutes avant la coupure<input v-model="delay" type="number" min="1" :max="MINUTES_MAX" step="1" inputmode="numeric" /></label>
      <div class="mnt-chips">
        <button v-for="value in [1, 2, 5, 15]" :key="value" type="button" :aria-pressed="Number(delay) === value" @click="delay = value">{{ value }} min</button>
      </div>
      <label>Durée prévue de la maintenance, en minutes (facultatif)<input v-model="duration" type="number" min="1" :max="MINUTES_MAX" step="1" inputmode="numeric" placeholder="30" /></label>
      <p class="mnt-help">La durée sert à afficher l’heure de retour. L’appli ne rouvre que quand tu appuies sur « Rouvrir ».</p>
      <div class="mnt-actions">
        <button type="button" class="mnt-start" :disabled="busy || !cleanMinutes(delay)" @click="start(delay)">Lancer le compte à rebours</button>
        <button type="button" class="mnt-cut" :disabled="busy" @click="confirmCut = true">Couper tout de suite</button>
      </div>
      <div v-if="confirmCut" class="mnt-confirm">
        Tous les membres seront bloqués immédiatement, même ceux qui sont en train d’écrire. À garder pour un bug grave.
        <div class="mnt-actions"><button type="button" class="mnt-start" @click="start(0)">Oui, couper</button><button type="button" class="mnt-plain" @click="confirmCut = false">Annuler</button></div>
      </div>
    </div>

    <form v-else class="mnt-card" @submit.prevent="save">
      <label>Message aux membres<textarea v-model="message" rows="2" :maxlength="MESSAGE_MAX" :placeholder="DEFAULT_MESSAGE"></textarea></label>
      <label v-if="phase === 'countdown'">Changer le délai : couper dans combien de minutes (facultatif)<input v-model="newDelay" type="number" min="1" :max="MINUTES_MAX" step="1" inputmode="numeric" /></label>
      <label>{{ phase === "countdown" ? "Durée prévue de la maintenance, en minutes (facultatif)" : "Retour prévu dans combien de minutes, à partir de maintenant (facultatif)" }}<input v-model="duration" type="number" min="1" :max="MINUTES_MAX" step="1" inputmode="numeric" placeholder="30" /></label>
      <p v-if="saved" class="mnt-help" role="status">{{ saved }}</p>
      <div class="mnt-actions">
        <button type="submit" :disabled="busy">Enregistrer les changements</button>
        <button type="button" class="mnt-reopen" :disabled="busy" @click="reopen">{{ phase === "countdown" ? "Annuler le compte à rebours" : "Rouvrir l’appli" }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.mnt { display: grid; align-content: start; gap: 12px; color: var(--text); }
.mnt-card { display: grid; gap: 12px; padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.mnt label { display: grid; gap: 5px; color: var(--soft); font-size: 13px; }
.mnt input, .mnt textarea { width: 100%; padding: 9px 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: var(--bg); font: 400 14px 'DM Sans', sans-serif; resize: vertical; }
.mnt input::placeholder, .mnt textarea::placeholder { color: var(--muted); }
.mnt button { padding: 10px 16px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: none; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.mnt button:disabled { opacity: .5; cursor: default; }
.mnt-chips, .mnt-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.mnt-chips button { padding: 6px 12px; border-radius: 999px; font-size: 12px; }
.mnt-chips button[aria-pressed="true"] { border-color: var(--accent); color: var(--on); background: var(--accent); }
.mnt .mnt-start { border-color: var(--accent); color: var(--on); background: var(--accent); }
.mnt .mnt-cut { border-color: var(--redbg); color: var(--red); background: var(--redbg); }
.mnt .mnt-reopen { justify-self: start; border-color: var(--accent); color: var(--on); background: var(--accent); }
.mnt-help { margin: 0; color: var(--muted); font-size: 12px; }
.mnt-confirm { display: grid; gap: 10px; padding: 12px; border-radius: 10px; color: var(--amber); background: var(--amberbg); font-size: 13px; line-height: 1.5; }
.mnt-state { margin: 0; padding: 12px 14px; border-radius: 12px; color: var(--green); background: var(--greenbg); font-size: 13px; font-weight: 700; }
.mnt-state--on { color: var(--amber); background: var(--amberbg); }
.mnt-error { margin: 0; padding: 10px 12px; border-radius: 10px; color: var(--red); background: var(--redbg); font-size: 13px; }
</style>
