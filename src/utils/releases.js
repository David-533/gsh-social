// Fonctions pures autour des sorties d'animés : jours de la semaine, compte à rebours, regroupement.
// Séparées de l'affichage pour pouvoir les tester.

const pad = value => String(value).padStart(2, "0");

// Clé de jour locale, ex. « 2026-11-14 » (mois commençant à 0 : seule la comparaison compte).
export const dayKey = date => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

// Les `count` prochains jours à partir d'aujourd'hui (aujourd'hui compris).
export const nextDays = (count = 7, from = new Date()) => {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return {
      key: dayKey(date),
      index,
      number: date.getDate(),
      weekday: date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
    };
  });
};

// Texte du compte à rebours : « 2 j 03 h 15 min », « 08 h 52 min 14 s ».
export const countdown = (airingAtSeconds, nowMs = Date.now()) => {
  let rest = Math.max(0, Math.floor(airingAtSeconds - nowMs / 1000));
  const days = Math.floor(rest / 86400);
  rest %= 86400;
  const hours = Math.floor(rest / 3600);
  rest %= 3600;
  const minutes = Math.floor(rest / 60);
  const seconds = rest % 60;
  if (days) return `${days} j ${pad(hours)} h ${pad(minutes)} min`;
  return `${pad(hours)} h ${pad(minutes)} min ${pad(seconds)} s`;
};

export const airingHour = airingAtSeconds => new Date(airingAtSeconds * 1000)
  .toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

// Ne garde que les séries qui sortent dans la semaine, de la plus proche à la plus lointaine.
export const releasesThisWeek = (media, nowMs = Date.now(), days = 7) => {
  const limit = nowMs / 1000 + days * 86400;
  return (media || [])
    .filter(item => item?.nextAiringEpisode && item.nextAiringEpisode.airingAt < limit)
    .sort((a, b) => a.nextAiringEpisode.airingAt - b.nextAiringEpisode.airingAt);
};

// Nombre de sorties par jour : { clé de jour: nombre }.
export const countByDay = media => {
  const counts = {};
  for (const item of media || []) {
    const key = dayKey(item.nextAiringEpisode.airingAt * 1000);
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
};

// Texte sans balises, raccourci (les résumés d'AniList contiennent du HTML).
export const plainSummary = (html, max = 330) => String(html || "")
  .replace(/<br\s*\/?>/gi, " ")
  .replace(/<[^>]+>/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, max);

// Identifiant d'un cercle : un seul par animé ou manga.
export const circleIdFor = (kind, mediaId) => `${kind === "manga" ? "manga" : "anime"}-${Number(mediaId)}`;
