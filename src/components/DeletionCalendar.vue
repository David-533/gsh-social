<script setup>
import { computed, ref, watch } from "vue";

// Petit calendrier cliquable : choisir un jour puis une heure, entre `min` et `max` (en millisecondes).
const props = defineProps({
  modelValue: { type: Number, default: 0 },
  min: { type: Number, required: true },
  max: { type: Number, required: true },
});
const emit = defineEmits(["update:modelValue"]);

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const MINUTES = [0, 15, 30, 45];

const startOfDay = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const first = new Date(props.modelValue || props.min);
const viewYear = ref(first.getFullYear());
const viewMonth = ref(first.getMonth());
const day = ref(props.modelValue ? startOfDay(props.modelValue) : 0);
const hour = ref(props.modelValue ? new Date(props.modelValue).getHours() : new Date(props.min).getHours());
const minute = ref(props.modelValue ? Math.floor(new Date(props.modelValue).getMinutes() / 15) * 15 : 0);

const cells = computed(() => {
  const firstDay = new Date(viewYear.value, viewMonth.value, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const count = new Date(viewYear.value, viewMonth.value + 1, 0).getDate();
  const list = Array.from({ length: offset }, () => null);
  for (let number = 1; number <= count; number += 1) {
    const start = new Date(viewYear.value, viewMonth.value, number).getTime();
    list.push({ number, start, disabled: start + 86400e3 <= props.min || start > props.max, today: start === startOfDay(Date.now()) });
  }
  return list;
});

const canGoPrev = computed(() => new Date(viewYear.value, viewMonth.value, 1).getTime() > startOfDay(props.min));
const canGoNext = computed(() => new Date(viewYear.value, viewMonth.value + 1, 1).getTime() <= props.max);

function shiftMonth(step) {
  const date = new Date(viewYear.value, viewMonth.value + step, 1);
  viewYear.value = date.getFullYear();
  viewMonth.value = date.getMonth();
}

function compose(startMs) {
  const date = new Date(startMs);
  date.setHours(hour.value, minute.value, 0, 0);
  return date.getTime();
}

// Ramène l'heure dans la plage autorisée (par exemple le premier ou le dernier jour).
function clamp(startMs) {
  let value = compose(startMs);
  if (value < props.min) {
    const minDate = new Date(props.min);
    const rounded = Math.ceil(minDate.getMinutes() / 15) * 15;
    hour.value = minDate.getHours() + (rounded === 60 ? 1 : 0);
    minute.value = rounded === 60 ? 0 : rounded;
    value = compose(startMs);
  } else if (value > props.max) {
    const maxDate = new Date(props.max);
    hour.value = maxDate.getHours();
    minute.value = Math.floor(maxDate.getMinutes() / 15) * 15;
    value = compose(startMs);
  }
  return value;
}

function pick(cell) {
  if (!cell || cell.disabled) return;
  day.value = cell.start;
  emit("update:modelValue", clamp(cell.start));
}

function changeTime() {
  if (day.value) emit("update:modelValue", clamp(day.value));
}

watch(() => props.modelValue, value => { if (!value) day.value = 0; });

const summary = computed(() => props.modelValue
  ? new Date(props.modelValue).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
  : "");
</script>

<template>
  <div class="cal" role="group" aria-label="Choisir la date de suppression">
    <div class="cal-head">
      <button type="button" aria-label="Mois précédent" :disabled="!canGoPrev" @click="shiftMonth(-1)">‹</button>
      <strong>{{ MONTHS[viewMonth] }} {{ viewYear }}</strong>
      <button type="button" aria-label="Mois suivant" :disabled="!canGoNext" @click="shiftMonth(1)">›</button>
    </div>
    <div class="cal-grid cal-week" aria-hidden="true"><span v-for="(label, index) in WEEKDAYS" :key="index">{{ label }}</span></div>
    <div class="cal-grid">
      <template v-for="(cell, index) in cells" :key="index">
        <span v-if="!cell" class="cal-empty"></span>
        <button v-else type="button" class="cal-day" :class="{ selected: cell.start === day, today: cell.today }" :disabled="cell.disabled" :aria-pressed="cell.start === day" @click="pick(cell)">{{ cell.number }}</button>
      </template>
    </div>
    <div class="cal-time">
      <label>Heure
        <select v-model.number="hour" :disabled="!day" @change="changeTime">
          <option v-for="value in 24" :key="value - 1" :value="value - 1">{{ String(value - 1).padStart(2, "0") }} h</option>
        </select>
      </label>
      <label>Minutes
        <select v-model.number="minute" :disabled="!day" @change="changeTime">
          <option v-for="value in MINUTES" :key="value" :value="value">{{ String(value).padStart(2, "0") }}</option>
        </select>
      </label>
    </div>
    <p class="cal-summary" :class="{ empty: !summary }">{{ summary ? `Suppression le ${summary}` : "Clique sur un jour du calendrier." }}</p>
  </div>
</template>

<style scoped>
.cal { margin: 0 0 8px; padding: 10px; border: 1px solid #e1e8e1; border-radius: 8px; background: #fff; font-family: 'DM Sans', sans-serif; }
.cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.cal-head strong { color: #19382f; font: 600 13px 'Space Grotesk', sans-serif; text-transform: capitalize; }
.cal-head button { display: grid; width: 26px; height: 26px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: #4f5f56; background: #f0f3ef; font-size: 16px; line-height: 1; cursor: pointer; }
.cal-head button:hover:not(:disabled) { background: #e4ecdf; }
.cal-head button:disabled { opacity: .35; cursor: default; }
.cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
.cal-week { margin-bottom: 2px; }
.cal-week span { color: #8a968f; font-size: 10px; font-weight: 700; text-align: center; }
.cal-empty { height: 28px; }
.cal-day { height: 28px; padding: 0; border: 1px solid transparent; border-radius: 6px; color: #263c31; background: transparent; font-size: 12px; font-weight: 600; cursor: pointer; }
.cal-day:hover:not(:disabled):not(.selected) { background: #edf4e5; }
.cal-day.today { border-color: #c9ef74; }
.cal-day.selected { color: #fff; background: #19382f; }
.cal-day:disabled { color: #c3cbc6; cursor: default; }
.cal-time { display: flex; gap: 10px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #edf0ec; }
.cal-time label { display: grid; flex: 1; gap: 3px; color: #7d8b81; font-size: 10px; font-weight: 700; }
.cal-time select { padding: 6px 8px; border: 1px solid #dfe6dc; border-radius: 5px; color: #263c31; background: #f8faf7; font: 600 12px 'DM Sans', sans-serif; }
.cal-time select:disabled { opacity: .5; }
.cal-summary { margin: 10px 0 0; color: #2f6b4a; font-size: 12px; font-weight: 700; line-height: 1.4; }
.cal-summary.empty { color: #7d8b81; font-weight: 500; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .cal { border: 1px solid #2a2e40; }
html[data-theme="dark"] .cal-head strong { color: #f4f6ff; }
html[data-theme="dark"] .cal-head button { color: #c9cee4; }
html[data-theme="dark"] .cal-week span { color: #9097b5; }
html[data-theme="dark"] .cal-day { color: #f4f6ff; }
html[data-theme="dark"] .cal-day.today { border-color: #8b9bff; }
html[data-theme="dark"] .cal-day.selected { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .cal-time label { color: #9097b5; }
html[data-theme="dark"] .cal-time select { border: 1px solid #2a2e40; color: #f4f6ff; }
html[data-theme="dark"] .cal-summary { color: #aab5ff; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .cal { border-color: #2a2e40; background: #000000; }
html[data-theme="dark"] .cal-head strong { color: #f4f6ff; }
html[data-theme="dark"] .cal-head button { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .cal-head button:hover:not(:disabled) { background: #2a2e40; }
html[data-theme="dark"] .cal-day { color: #f4f6ff; }
html[data-theme="dark"] .cal-day:hover:not(:disabled):not(.selected) { background: #1a1d29; }
html[data-theme="dark"] .cal-day.today { border-color: #46519a; }
html[data-theme="dark"] .cal-day.selected { color: #000000; background: #8b9bff; }
html[data-theme="dark"] .cal-day:disabled { color: #4a5070; }
html[data-theme="dark"] .cal-time { border-color: #1a1d29; }
html[data-theme="dark"] .cal-time select { border-color: #2a2e40; color: #f4f6ff; background: #11131c; }
html[data-theme="dark"] .cal-summary { color: #5fdca3; }
html[data-theme="dark"] .cal-summary.empty { color: #9097b5; }
</style>
