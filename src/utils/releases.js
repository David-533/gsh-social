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

// Séries pour les tout-petits (étiquette « Kids » bien marquée) et mini-formats de 10 minutes ou moins :
// on ne les met pas dans « Cette semaine ».
const LITTLE_KIDS_TITLES = /keroro|sazae-?san|chibi maruko|doraemon|anpanman|crayon shin|nintama|hamtaro|oshiri tantei|tamagotchi|youkai watch|kirby/i;
export const isForLittleKids = media => {
  const tags = media?.tags || [];
  const rank = name => tags.find(tag => tag.name === name)?.rank ?? 0;
  if (rank("Kids") >= 20 || rank("Educational") >= 70) return true;
  if (LITTLE_KIDS_TITLES.test(media?.title?.romaji || "")) return true;
  return media?.format === "TV_SHORT" || (media?.duration != null && media.duration <= 10);
};

// Seules les séries (TV, ou ONA de plus de 10 minutes) ont un cercle : pas de films, d'OVA ni de spéciaux.
export const isSeries = media => !media?.format || media.format === "TV" || media.format === "ONA";

// Planning AniList (une ligne par épisode) -> une entrée par série, avec son prochain épisode.
// Ignore le contenu adulte et les séries non japonaises, comme le reste de l'accueil.
export const scheduleToWeek = (schedules) => {
  const seen = new Set();
  const out = [];
  for (const row of [...(schedules || [])].sort((a, b) => a.airingAt - b.airingAt)) {
    const media = row?.media;
    if (!media || media.isAdult || media.countryOfOrigin !== "JP" || isForLittleKids(media) || !isSeries(media) || seen.has(media.id)) continue;
    seen.add(media.id);
    out.push({ ...media, nextAiringEpisode: { airingAt: row.airingAt, episode: row.episode } });
  }
  return out;
};

// Les séries mises en avant en haut de l'accueil : les plus populaires, dans l'ordre de sortie.
export const featuredReleases = (week, count = 8) => [...(week || [])]
  .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
  .slice(0, count)
  .sort((a, b) => a.nextAiringEpisode.airingAt - b.nextAiringEpisode.airingAt);

// Mélange les années (la plus récente d'abord, puis 2025, 2024…) en gardant l'ordre de popularité dans chaque année,
// pour que la liste montre des séries récentes de plusieurs années et pas seulement les plus connues.
export const byRecentYears = list => {
  const groups = new Map();
  for (const item of list || []) {
    const year = item?.startDate?.year || 0;
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(item);
  }
  const columns = [...groups.entries()].sort((a, b) => b[0] - a[0]).map(entry => entry[1]);
  const out = [];
  for (let row = 0; columns.some(column => row < column.length); row += 1) {
    for (const column of columns) if (row < column.length) out.push(column[row]);
  }
  return out;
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

// Choisit la saison précédente parmi les relations d'un animé (la plus ancienne si plusieurs), ou 0.
export const previousSeasonId = media => {
  if (media?.format !== "TV") return 0;
  const before = (media.relations?.edges || [])
    .filter(edge => edge.relationType === "PREQUEL" && edge.node?.type === "ANIME" && edge.node.format === "TV")
    .sort((a, b) => (a.node.startDate?.year || 9999) - (b.node.startDate?.year || 9999));
  return before[0]?.node?.id || 0;
};
