// Mode maintenance : « open » (ouvert), « countdown » (coupure annoncée), « blocked » (membres bloqués).
export const MESSAGE_MAX = 200;
export const DEFAULT_MESSAGE = "On améliore l’appli. Tout sera de retour très vite, merci pour ta patience.";
export const MINUTES_MAX = 10080; // une semaine

const millis = value => value?.toMillis?.() ?? Number(value) ?? 0;

export function maintenancePhase(data, now = Date.now()) {
  if (!data?.active) return "open";
  return now < millis(data.startsAt) ? "countdown" : "blocked";
}

export const secondsLeft = (data, now = Date.now()) => Math.max(0, Math.ceil((millis(data?.startsAt) - now) / 1000));

export function formatCountdown(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours} h ${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

// Heure de retour prévue (affichée seulement : la réouverture reste manuelle).
export function returnLabel(data) {
  if (!data?.durationMin) return "";
  const date = new Date(millis(data.startsAt) + data.durationMin * 60000);
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
}

export const cleanMinutes = value => Math.min(MINUTES_MAX, Math.max(0, Math.round(Number(value) || 0)));

// Vrai quand la durée annoncée est passée et que l'appli n'est pas encore rouverte.
export const isOverdue = (data, now = Date.now()) => Boolean(data?.durationMin) && now >= millis(data.startsAt) + data.durationMin * 60000;
