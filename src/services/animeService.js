// Sorties, affiches et résumés d'animés et de mangas : données de l'API publique d'AniList.
// Les images restent chez AniList (on les affiche, on ne les copie jamais). AniList est cité dans la
// politique de confidentialité et dans l'appli.
import { expandSearch } from "../utils/frenchTitles";
import { previousSeasonId, byRecentYears, isForLittleKids, isSeries, scheduleToWeek } from "../utils/releases";

const API = "https://graphql.anilist.co";
const TTL = 10 * 60 * 1000;
const COVER_TTL = 60 * 60 * 1000;

export const SOURCE_NAME = "AniList";

// Genres proposés dans les questions de départ (clé AniList → texte français).
export const GENRES = {
  Action: "Action",
  Adventure: "Aventure",
  Comedy: "Comédie",
  Drama: "Drame",
  Fantasy: "Fantasy",
  Horror: "Horreur",
  Mecha: "Mecha",
  Music: "Musique",
  Mystery: "Mystère",
  Psychological: "Psychologique",
  Romance: "Romance",
  "Sci-Fi": "Science-fiction",
  "Slice of Life": "Tranche de vie",
  Sports: "Sport",
  Supernatural: "Surnaturel",
  Thriller: "Thriller",
};
// Styles (le public visé par l'œuvre) : ce sont des étiquettes d'AniList, pas des genres. Clé = "tag:" + nom.
export const STYLES = {
  "tag:Shounen": "Shōnen",
  "tag:Seinen": "Seinen",
  "tag:Shoujo": "Shōjo",
  "tag:Josei": "Josei",
  "tag:Isekai": "Isekai",
};
const TAG_PREFIX = "tag:";
// Ordre d'affichage : genres et styles mélangés.
export const TASTE_ORDER = ["Action", "tag:Shounen", "Adventure", "Comedy", "tag:Seinen", "Drama", "Fantasy", "tag:Isekai", "Horror", "tag:Shoujo", "Mecha", "Music", "Mystery", "tag:Josei", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];
export const genreLabel = genre => GENRES[genre] || STYLES[genre] || genre;
// Vrai si la série correspond à un goût (un genre, ou un style qui passe par les étiquettes).
export const matchesTaste = (item, key) => (key.startsWith(TAG_PREFIX)
  ? Boolean(item.tags?.some(tag => tag.name === key.slice(TAG_PREFIX.length)))
  : Boolean(item.genres?.includes(key)));

const ANIME_FIELDS = "id title{romaji} coverImage{large extraLarge color} bannerImage genres tags{name rank} format duration startDate{year} relations{edges{relationType node{id type format startDate{year}}}} averageScore episodes description(asHtml:false) nextAiringEpisode{airingAt episode}";
const SCHEDULE_MEDIA = "id title{romaji} coverImage{large extraLarge color} bannerImage genres tags{name rank} format duration averageScore episodes description(asHtml:false) popularity isAdult countryOfOrigin relations{edges{relationType node{id type format startDate{year}}}}";
const MANGA_FIELDS = "id title{romaji} coverImage{large extraLarge color} bannerImage genres tags{name rank} averageScore chapters volumes description(asHtml:false)";

const readCache = (key, ttl) => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || "null");
    if (stored && Date.now() - stored.t < ttl) return stored.d;
  } catch { /* cache illisible : on refait la demande */ }
  return null;
};
const writeCache = (key, value) => {
  try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: value })); } catch { /* stockage plein ou bloqué */ }
};

export class AnimeServiceError extends Error {
  constructor(message, { rateLimited = false } = {}) {
    super(message);
    this.rateLimited = rateLimited;
  }
}

const requestPatient = async (query, signal) => {
  // Limite d'AniList atteinte : on attend quelques secondes et on réessaie (2 fois au plus).
  for (let attempt = 0; ; attempt += 1) {
    try { return await request(query, signal); } catch (error) {
      if (!error?.rateLimited || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
};

const request = async (query, signal) => {
  let response;
  try {
    response = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query }),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new AnimeServiceError("offline");
  }
  if (response.status === 429) throw new AnimeServiceError("rate-limited", { rateLimited: true });
  if (!response.ok) throw new AnimeServiceError(`http-${response.status}`);
  const json = await response.json();
  if (!json.data) throw new AnimeServiceError("empty");
  return json.data;
};

// Une seule demande pour toute la page d'accueil : sorties de la semaine, animés du moment pour les
// goûts choisis, classiques (terminés, les mieux notés) et mangas du moment. Gardée 10 minutes.
export const fetchHome = async (genres = [], signal) => {
  const key = `sio:anime:home9:${[...genres].sort().join(",")}`;
  const cached = readCache(key, TTL);
  if (cached) return cached;
  // Chez AniList, plusieurs genres dans une seule demande veulent dire « tous à la fois ». Pour « l'un ou l'autre »,
  // on fait une demande par goût (6 au maximum) puis on mélange les résultats.
  const filters = genres.filter(key => key !== "tag:Kids").slice(0, 6).map(key => (key.startsWith(TAG_PREFIX) ? `tag:${JSON.stringify(key.slice(TAG_PREFIX.length))},` : `genre:${JSON.stringify(key)},`));
  if (!filters.length) filters.push("");
  const share = count => Math.min(50, filters.length > 1 ? Math.max(8, Math.ceil(count / filters.length) + 3) : count);
  const common = 'isAdult:false,countryOfOrigin:"JP"';
  const section = (name, count, type, status, sort, fields) => filters.map((filter, index) =>
    `${name}${index}:Page(perPage:${share(count)}){media(type:${type},${filter}${status}sort:${sort},${common}){${fields}}}`).join("\n");
  // Planning complet des 7 prochains jours (toutes les séries, pas seulement les plus populaires) : 5 pages de 50.
  const now = Math.floor(Date.now() / 1000);
  const schedulePages = [1, 2, 3, 4, 5].map(page =>
    `week${page}:Page(page:${page},perPage:50){airingSchedules(airingAt_greater:${now},airingAt_lesser:${now + 7 * 86400},sort:TIME){airingAt episode media{${SCHEDULE_MEDIA}}}}`).join("\n");
  const data = await request(`{
    ${schedulePages}
    ${section("pick", 70, "ANIME", "startDate_greater:20231231,", "POPULARITY_DESC", ANIME_FIELDS)}
    ${section("old", 60, "ANIME", "status:FINISHED,startDate_lesser:20240101,", "SCORE_DESC", ANIME_FIELDS)}
    ${section("manga", 24, "MANGA", "", "TRENDING_DESC", MANGA_FIELDS)}
  }`, signal);
  const merge = name => {
    const seen = new Set();
    const lists = filters.map((_, index) => data[`${name}${index}`].media);
    const out = [];
    for (let position = 0; lists.some(list => position < list.length); position += 1) {
      lists.forEach(list => { const item = list[position]; if (item && !seen.has(item.id)) { seen.add(item.id); out.push(item); } });
    }
    return out;
  };
  // Pas de séries pour tout-petits : l'appli vise les 15-25 ans.
  const keepItem = item => !isForLittleKids(item) && isSeries(item);
  const week = scheduleToWeek([1, 2, 3, 4, 5].flatMap(page => data[`week${page}`].airingSchedules));
  const tag = kind => item => ({ ...item, kind });
  // Chaque section a ses propres séries : rien de déjà vu en haut de page ni dans une autre section.
  const taken = new Set(week.map(item => item.id));
  const fresh = list => list.filter(item => keepItem(item) && !taken.has(item.id) && taken.add(item.id));
  // « Pour toi » et les classiques ne montrent que des premières saisons (pas de saison 2, 3…).
  const pickAll = merge("pick");
  const oldAll = merge("old");
  // (les relations de chaque série viennent avec la demande : pas de requête en plus)
  const firstSeason = item => !previousSeasonId(item);
  const pick = byRecentYears(fresh(pickAll.filter(firstSeason)));
  const classics = fresh(oldAll.filter(firstSeason));
  const result = {
    week: week.map(tag("anime")),
    pick: pick.map(tag("anime")),
    classics: classics.map(tag("anime")),
    manga: merge("manga").filter(keepItem).map(tag("manga")),
  };
  writeCache(key, result);
  return result;
};

// Une image par genre pour les questions de départ : on prend à chaque fois une série différente.
export const fetchGenreCovers = async signal => {
  const cached = readCache("sio:anime:covers4", COVER_TTL);
  if (cached) return cached;
  const keys = [...Object.keys(GENRES), ...Object.keys(STYLES)];
  const filterFor = key => (key.startsWith(TAG_PREFIX) ? `tag:${JSON.stringify(key.slice(TAG_PREFIX.length))}` : `genre:${JSON.stringify(key)}`);
  const query = `{${keys.map((key, index) => `g${index}:Page(perPage:8){media(type:ANIME,${filterFor(key)},sort:POPULARITY_DESC,isAdult:false){id bannerImage coverImage{large}}}`).join("")}}`;
  const data = await request(query, signal);
  const used = new Set();
  const covers = {};
  keys.forEach((genre, index) => {
    const list = data[`g${index}`].media;
    const pick = list.find(item => !used.has(item.id)) || list[0];
    if (pick) {
      used.add(pick.id);
      covers[genre] = pick.coverImage.large;
    }
  });
  writeCache("sio:anime:covers4", covers);
  return covers;
};

// Recherche d'un animé ou d'un manga par son nom (une demande pour les deux, gardée 5 minutes).
export const searchMedia = async (text, signal) => {
  const term = String(text || "").trim().slice(0, 60);
  if (term.length < 2) return { anime: [], manga: [] };
  const key = `sio:anime:search2:${term.toLowerCase()}`;
  const cached = readCache(key, 5 * 60 * 1000);
  if (cached) return cached;
  // Un nom français connu est aussi cherché sous son titre japonais (voir utils/frenchTitles.js).
  const terms = expandSearch(term);
  const find = (type, text, index) => `${type === "MANGA" ? "m" : "a"}${index}:Page(perPage:14){media(search:${JSON.stringify(text)},type:${type},isAdult:false,sort:SEARCH_MATCH){${type === "MANGA" ? MANGA_FIELDS : ANIME_FIELDS}}}`;
  const data = await request(`{${terms.map((text, index) => find("ANIME", text, index)).join(" ")} ${terms.map((text, index) => find("MANGA", text, index)).join(" ")}}`, signal);
  const collect = (prefix, kind) => {
    const seen = new Set();
    return terms.flatMap((_, index) => data[`${prefix}${index}`].media)
      .filter(item => !isForLittleKids(item) && (kind === "manga" || isSeries(item)) && !seen.has(item.id) && seen.add(item.id))
      .slice(0, 14)
      .map(item => ({ ...item, kind }));
  };
  const result = { anime: collect("a", "anime"), manga: collect("m", "manga") };
  writeCache(key, result);
  return result;
};

// Une seule série (pour ouvrir un cercle depuis un lien direct).
export const fetchMedia = async (kind, id, signal) => {
  const type = kind === "manga" ? "MANGA" : "ANIME";
  const fields = kind === "manga" ? MANGA_FIELDS : ANIME_FIELDS;
  const data = await request(`{Media(id:${Number(id)},type:${type}){${fields}}}`, signal);
  return data.Media ? { ...data.Media, kind: kind === "manga" ? "manga" : "anime" } : null;
};

// ---- Un seul cercle par série : toutes les saisons d'une série pointent vers sa première saison. ----
// AniList indique la saison précédente (PREQUEL). On remonte de saison en saison (séries TV seulement :
// films, OVA et séries dérivées gardent leur propre cercle). Le résultat ne change presque jamais : gardé sur l'appareil.
const FRANCHISE_KEY = "sio:franchise:v1";
const readRoots = () => {
  try { return JSON.parse(localStorage.getItem(FRANCHISE_KEY) || "{}"); } catch { return {}; }
};
const writeRoots = roots => {
  try { localStorage.setItem(FRANCHISE_KEY, JSON.stringify(roots)); } catch { /* stockage plein ou bloqué */ }
};

// Pour une liste d'identifiants d'animés : { id → identifiant de la première saison }.
// `seeds` : saisons précédentes déjà connues { id → id précédent (0 = première saison) }, pour éviter des demandes.
export const resolveRoots = async (ids, signal, seeds = {}) => {
  const known = readRoots();
  const result = {};
  const pointer = {};
  const todo = new Set();
  for (const id of [...new Set(ids.map(Number))].filter(Boolean)) {
    if (known[id]) result[id] = known[id];
    else { pointer[id] = id; todo.add(id); }
  }
  const learned = {};
  for (let round = 0; round < 8 && todo.size; round += 1) {
    const nodes = [...todo];
    todo.clear();
    const previous = {};
    for (const id of nodes) if (id in seeds) previous[id] = seeds[id];
    const toAsk = nodes.filter(id => !(id in previous));
    for (let start = 0; start < toAsk.length; start += 20) {
      const chunk = toAsk.slice(start, start + 20);
      const data = await requestPatient(`{${chunk.map((id, index) => `n${index}:Media(id:${id},type:ANIME){id format relations{edges{relationType node{id type format startDate{year}}}}}`).join(" ")}}`, signal);
      chunk.forEach((id, index) => { previous[id] = previousSeasonId(data[`n${index}`]); });
    }
    for (const id of Object.keys(pointer)) {
      const at = pointer[id];
      if (at === undefined || !(at in previous)) continue;
      const before = previous[at];
      if (!before || before === Number(id)) { learned[id] = at; delete pointer[id]; continue; }
      if (known[before]) { learned[id] = known[before]; delete pointer[id]; continue; }
      pointer[id] = before;
      todo.add(before);
    }
  }
  for (const id of Object.keys(pointer)) learned[id] = pointer[id]; // chaîne trop longue : on s'arrête là
  Object.assign(result, learned);
  if (Object.keys(learned).length) writeRoots({ ...known, ...learned });
  return result;
};

export const resolveRootId = async (kind, id, signal) => {
  if (kind === "manga") return Number(id);
  try { return (await resolveRoots([id], signal))[Number(id)] || Number(id); } catch (error) {
    if (error?.name === "AbortError") throw error;
    return Number(id); // hors connexion ou limite atteinte : on garde la saison demandée
  }
};

// Remplace chaque saison d'une liste par la fiche de sa première saison, sans doublon.
export const groupSeasons = async (items, signal) => {
  const anime = items.filter(item => item.kind === "anime");
  if (!anime.length) return items;
  let roots;
  const seeds = {};
  for (const item of anime) if (item.relations) seeds[item.id] = previousSeasonId(item);
  try { roots = await resolveRoots(anime.map(item => item.id), signal, seeds); } catch (error) {
    if (error?.name === "AbortError") throw error;
    return items.filter(item => item.kind !== "anime" || !item.relations || !previousSeasonId(item)); // à défaut : sans les saisons suivantes
  }
  const missing = [...new Set(anime.map(item => roots[item.id]).filter(id => id && !anime.some(item => item.id === id)))];
  const rootMedia = {};
  try {
    for (let start = 0; start < missing.length; start += 20) {
      const chunk = missing.slice(start, start + 20);
      const data = await requestPatient(`{${chunk.map((id, index) => `r${index}:Media(id:${id},type:ANIME){${ANIME_FIELDS}}`).join(" ")}}`, signal);
      chunk.forEach((id, index) => { if (data[`r${index}`]) rootMedia[id] = { ...data[`r${index}`], kind: "anime" }; });
    }
  } catch (error) {
    if (error?.name === "AbortError") throw error;
  }
  const seen = new Set();
  const out = [];
  for (const item of items) {
    let next = item;
    if (item.kind === "anime") {
      const root = roots[item.id];
      if (root && root !== item.id) next = rootMedia[root] || anime.find(other => other.id === root) || null;
      if (!next) continue; // fiche de la première saison introuvable pour l'instant : on ne montre pas la saison suivante
    }
    const key = next.kind + next.id;
    if (!seen.has(key)) { seen.add(key); out.push(next); }
  }
  return out;
};
