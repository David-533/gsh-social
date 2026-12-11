// Heures et jours affichés dans la messagerie.
export const toDate = value => value?.toDate?.() ?? (value instanceof Date ? value : null);

const daysBetween = (date, now) => Math.round(
  (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / 86400000,
);
const sameYear = (date, now) => date.getFullYear() === now.getFullYear();
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

export const clockTime = value => toDate(value)?.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) || "";

// Séparateur dans une conversation : « Aujourd’hui », « Hier », sinon la date.
export const dayLabel = (value, now = new Date()) => {
  const date = toDate(value);
  if (!date) return "Aujourd’hui";
  const days = daysBetween(date, now);
  if (days <= 0) return "Aujourd’hui";
  if (days === 1) return "Hier";
  return capitalize(date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(sameYear(date, now) ? {} : { year: "numeric" }) }));
};

// Dans la liste : l'heure aujourd'hui, « Hier », le jour dans la semaine, sinon la date courte.
export const listTime = (value, now = new Date()) => {
  const date = toDate(value);
  if (!date) return "";
  const days = daysBetween(date, now);
  if (days <= 0) return clockTime(date);
  if (days === 1) return "Hier";
  if (days < 7) return capitalize(date.toLocaleDateString("fr-FR", { weekday: "short" }));
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(sameYear(date, now) ? {} : { year: "numeric" }) });
};

// Ajoute à chaque message son heure, et le jour quand il change.
// Un message tout juste envoyé n'a pas encore la date du serveur : il compte comme « maintenant ».
export const withDays = (items, now = new Date()) => {
  let previous = "";
  return items.map(item => {
    const date = toDate(item.createdAt) || now;
    const label = dayLabel(date, now);
    const entry = { ...item, time: clockTime(date), day: label === previous ? "" : label };
    previous = label;
    return entry;
  });
};
