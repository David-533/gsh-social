// Sorties, affiches et résumés d'animés et de mangas : données de l'API publique d'AniList.
// Les images restent chez AniList (on les affiche, on ne les copie jamais). AniList est cité dans la
// politique de confidentialité et dans l'appli.
import { releasesThisWeek } from "../utils/releases";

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
export const genreLabel = genre => GENRES[genre] || genre;

const ANIME_FIELDS = "id title{romaji} coverImage{large} bannerImage genres averageScore episodes description(asHtml:false) nextAiringEpisode{airingAt episode}";
const MANGA_FIELDS = "id title{romaji} coverImage{large} bannerImage genres averageScore chapters volumes description(asHtml:false)";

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
  const key = `sio:anime:home:${[...genres].sort().join(",")}`;
  const cached = readCache(key, TTL);
  if (cached) return cached;
  const genreFilter = genres.length ? `genre_in:${JSON.stringify(genres)},` : "";
  const common = 'isAdult:false,countryOfOrigin:"JP"';
  const data = await request(`{
    week:Page(perPage:50){media(type:ANIME,status:RELEASING,sort:POPULARITY_DESC,${common}){${ANIME_FIELDS}}}
    pick:Page(perPage:24){media(type:ANIME,${genreFilter}status:RELEASING,sort:POPULARITY_DESC,${common}){${ANIME_FIELDS}}}
    old:Page(perPage:20){media(type:ANIME,${genreFilter}status:FINISHED,sort:SCORE_DESC,${common}){${ANIME_FIELDS}}}
    manga:Page(perPage:24){media(type:MANGA,${genreFilter}sort:TRENDING_DESC,${common}){${MANGA_FIELDS}}}
  }`, signal);
  const tag = kind => item => ({ ...item, kind });
  const result = {
    week: releasesThisWeek(data.week.media).map(tag("anime")),
    pick: data.pick.media.map(tag("anime")),
    classics: data.old.media.map(tag("anime")),
    manga: data.manga.media.map(tag("manga")),
  };
  writeCache(key, result);
  return result;
};

// Une image par genre pour les questions de départ : on prend à chaque fois une série différente.
export const fetchGenreCovers = async signal => {
  const cached = readCache("sio:anime:covers", COVER_TTL);
  if (cached) return cached;
  const keys = Object.keys(GENRES);
  const query = `{${keys.map((genre, index) => `g${index}:Page(perPage:8){media(type:ANIME,genre:${JSON.stringify(genre)},sort:POPULARITY_DESC,isAdult:false){id bannerImage coverImage{large}}}`).join("")}}`;
  const data = await request(query, signal);
  const used = new Set();
  const covers = {};
  keys.forEach((genre, index) => {
    const list = data[`g${index}`].media;
    const pick = list.find(item => !used.has(item.id)) || list[0];
    if (pick) {
      used.add(pick.id);
      covers[genre] = pick.bannerImage || pick.coverImage.large;
    }
  });
  writeCache("sio:anime:covers", covers);
  return covers;
};

// Une seule série (pour ouvrir un cercle depuis un lien direct).
export const fetchMedia = async (kind, id, signal) => {
  const type = kind === "manga" ? "MANGA" : "ANIME";
  const fields = kind === "manga" ? MANGA_FIELDS : ANIME_FIELDS;
  const data = await request(`{Media(id:${Number(id)},type:${type}){${fields}}}`, signal);
  return data.Media ? { ...data.Media, kind: kind === "manga" ? "manga" : "anime" } : null;
};
