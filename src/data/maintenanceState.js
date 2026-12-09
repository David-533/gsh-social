import { computed, ref } from "vue";
import { maintenancePhase, secondsLeft } from "../utils/maintenance.js";

export const maintenanceDoc = ref(null);
export const maintenanceNow = ref(Date.now());
export const phase = computed(() => maintenancePhase(maintenanceDoc.value, maintenanceNow.value));
export const countdown = computed(() => secondsLeft(maintenanceDoc.value, maintenanceNow.value));
