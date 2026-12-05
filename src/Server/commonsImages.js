// Illustrations Wikimedia Commons pour le double flux (Actualité / Divertissement).
// Règles :
//  - uniquement des fichiers sous licence libre vérifiée (CC0, domaine public, CC BY, CC BY-SA) ;
//  - auteur et licence toujours renvoyés pour afficher le crédit ;
//  - aucune image si le fichier ne correspond pas clairement à l'article (mieux vaut rien qu'une image hors sujet).

const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "gsh-social/1.0 (https://github.com/David-533/gsh-social)";
const MAX_RESPONSE_BYTES = 512 * 1024;
const FOUND_TTL = 6 * 60 * 60 * 1000;
const NOT_FOUND_TTL = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const MAX_CONCURRENT_REQUESTS = 3;

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const LICENSE_SHORT_NAME = /^(?:cc0(?: 1\.0)?|public domain|cc by(?:-sa)? \d\.\d(?: [a-z]{2,3})?)$/i;
const LICENSE_CODE = /^(?:cc0|pd|cc-by(?:-sa)?-\d\.\d(?:-[a-z]{2,3})?)$/i;
// Fichiers qui ne sont presque jamais une illustration pertinente d'un article.
const EXCLUDED_FILE_WORDS = /\b(?:logo|logotype|flag|drapeau|map|carte|locator|blason|coat of arms|icon|icone|signature|diagram|diagramme|graph|chart|screenshot|capture)\b/;

const STOPWORDS = new Set(`
a au aux avec ce ces cet cette dans de des du elle elles en entre et il ils je la le les leur leurs lui ma mais me meme mes moi mon ne nos notre nous on ou par pas pour qu que qui sa se ses son sont sur ta te tes toi ton tu un une vos votre vous y
apres avant aussi alors encore deja depuis sans sous vers chez contre selon pendant comme tout tous toute toutes plus moins tres trop bien peu fait faire font etre avoir ete sera seront etait sont ont avait doit peut veut
deux trois quatre cinq six sept huit neuf dix cent mille premier premiere dernier derniere nouveau nouvelle nouveaux nouvelles grand grande petit petite
the and for with from that this into over after
video videos direct live info infos journal edition actualite actualites france monde international focus reportage interview entretien debat analyse decryptage chronique invite invitee replay episode semaine jour jours annee annees heure heures
`.trim().split(/\s+/));

const cache = new Map();
const pending = new Map();
let activeRequests = 0;
const waitingRequests = [];

export function clearCommonsCache() {
  cache.clear();
  pending.clear();
}

function normalize(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function stripHtml(html) {
  return String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Extrait les mots-clés d'un titre d'article.
 * Les noms propres (majuscule hors début de phrase, sigles) sont « forts » :
 * ce sont eux qui garantissent qu'une image parle vraiment du sujet.
 */
export function extractKeywords(title) {
  const strong = [];
  const all = [];
  const tokens = String(title ?? "").match(/[\p{L}\p{N}]+/gu) ?? [];
  let sentenceStart = true;
  const raw = String(title ?? "");
  let cursor = 0;
  for (const token of tokens) {
    const index = raw.indexOf(token, cursor);
    const before = raw.slice(cursor, index);
    cursor = index + token.length;
    // En français, après « : » le mot suivant garde sa casse : une majuscule y signale un nom propre.
    if (/[.!?«"]/.test(before)) sentenceStart = true;
    const word = normalize(token);
    const isAcronym = token.length >= 2 && token === token.toUpperCase() && /\p{Lu}/u.test(token);
    const isCapitalized = /^\p{Lu}/u.test(token);
    const startsSentence = sentenceStart;
    sentenceStart = false;
    if (!word || STOPWORDS.has(word) || /^\d+$/.test(word)) continue;
    if (word.length < (isAcronym ? 2 : 4)) continue;
    if (!all.includes(word)) all.push(word);
    if ((isAcronym || (isCapitalized && !startsSentence)) && !strong.includes(word)) strong.push(word);
  }
  return { strong, all };
}

export function isAllowedLicense(metadata = {}) {
  const value = key => stripHtml(metadata[key]?.value);
  const shortName = value("LicenseShortName");
  const code = value("License");
  if (!LICENSE_SHORT_NAME.test(shortName)) return false;
  if (code && !LICENSE_CODE.test(code)) return false;
  if (/^(?:true|1|yes)$/i.test(value("NonFree"))) return false;
  // Restrictions (marque déposée, droit à l'image, etc.) : on préfère ne pas afficher.
  if (value("Restrictions")) return false;
  const needsAttribution = /^cc by/i.test(shortName);
  if (needsAttribution && !(value("Artist") || value("Credit"))) return false;
  if (needsAttribution && !/^https:\/\//.test(value("LicenseUrl"))) return false;
  return true;
}

function hasWord(text, word) {
  const words = new Set(text.split(" "));
  return words.has(word) || words.has(`${word}s`) || (word.endsWith("s") && words.has(word.slice(0, -1)));
}

/** Score de pertinence : null si l'image n'est pas assez liée à l'article. */
export function relevanceScore(keywords, page) {
  const metadata = page.imageinfo?.[0]?.extmetadata ?? {};
  const fileTitle = normalize(String(page.title ?? "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, ""));
  if (EXCLUDED_FILE_WORDS.test(fileTitle)) return null;
  const text = normalize([
    page.title,
    stripHtml(metadata.ObjectName?.value),
    stripHtml(metadata.ImageDescription?.value),
    stripHtml(metadata.Categories?.value).replace(/\|/g, " "),
  ].join(" "));
  const strongMatches = keywords.strong.filter(word => hasWord(text, word)).length;
  const allMatches = keywords.all.filter(word => hasWord(text, word)).length;
  const strongNeeded = Math.min(2, keywords.strong.length);
  if (strongMatches < strongNeeded || allMatches < 2) return null;
  // Bonus si le mot-clé est dans le nom du fichier lui-même (signal le plus fiable).
  const titleMatches = keywords.all.filter(word => hasWord(fileTitle, word)).length;
  return strongMatches * 3 + allMatches + titleMatches;
}

// Tailles de miniatures standard de Wikimedia : on propose plusieurs résolutions au navigateur
// (srcset) pour que l'image reste nette sur mobile et sur écran haute densité, sans jamais
// dépasser la taille réelle du fichier (pas d'agrandissement donc pas de flou).
const THUMB_WIDTHS = [500, 960, 1280];

function buildSrcset(info) {
  const match = String(info.thumburl ?? "").match(/\/(\d+)px-[^/]+$/);
  if (!match || !info.width) return null;
  const candidates = THUMB_WIDTHS.filter(width => width < info.width)
    .map(width => `${info.thumburl.replace(/\/\d+px-([^/]+)$/, `/${width}px-$1`)} ${width}w`);
  if (info.width <= 1920 && info.url) candidates.push(`${info.url} ${info.width}w`);
  return candidates.length ? candidates.join(", ") : null;
}

function toImage(page) {
  const info = page.imageinfo?.[0];
  const metadata = info?.extmetadata ?? {};
  try {
    const src = new URL(info.thumburl || info.url);
    const pageUrl = new URL(info.descriptionurl);
    if (src.protocol !== "https:" || src.hostname !== "upload.wikimedia.org") return null;
    if (pageUrl.protocol !== "https:" || pageUrl.hostname !== "commons.wikimedia.org") return null;
    const licenseUrlRaw = stripHtml(metadata.LicenseUrl?.value);
    let licenseUrl = null;
    if (licenseUrlRaw) {
      const parsed = new URL(licenseUrlRaw);
      if (parsed.protocol === "https:") licenseUrl = parsed.href;
    }
    const fileName = String(page.title ?? "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ");
    const description = stripHtml(metadata.ObjectName?.value) || stripHtml(metadata.ImageDescription?.value) || fileName;
    return {
      src: src.href,
      srcset: buildSrcset(info),
      // Dimensions réelles du fichier : le navigateur réserve la bonne place et ne l'agrandit jamais au-delà.
      width: info.width || info.thumbwidth || null,
      height: info.height || info.thumbheight || null,
      pageUrl: pageUrl.href,
      alt: truncate(description, 140),
      author: truncate(stripHtml(metadata.Artist?.value) || stripHtml(metadata.Credit?.value) || "Auteur inconnu", 80),
      license: stripHtml(metadata.LicenseShortName?.value),
      licenseUrl,
    };
  } catch {
    return null;
  }
}

async function withSlot(task) {
  if (activeRequests >= MAX_CONCURRENT_REQUESTS) await new Promise(resolve => waitingRequests.push(resolve));
  activeRequests += 1;
  try {
    return await task();
  } finally {
    activeRequests -= 1;
    waitingRequests.shift()?.();
  }
}

async function readJson(response) {
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error("Commons response too large");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function searchCommons(terms) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: `${terms.join(" ")} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: "12",
    prop: "imageinfo",
    iiprop: "url|mime|size|extmetadata",
    iiurlwidth: "960",
    iiextmetadatafilter: "LicenseShortName|License|LicenseUrl|NonFree|Restrictions|Artist|Credit|ImageDescription|ObjectName|Categories",
    iiextmetadatalanguage: "fr",
  });
  return withSlot(async () => {
    const response = await fetch(`${COMMONS_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Commons status ${response.status}`);
    const data = await readJson(response);
    return data?.query?.pages ?? [];
  });
}

function pickBest(keywords, pages) {
  let best = null;
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info || !ALLOWED_MIME.has(info.mime)) continue;
    if (!isAllowedLicense(info.extmetadata)) continue;
    const score = relevanceScore(keywords, page);
    if (score === null) continue;
    const image = toImage(page);
    if (image && (!best || score > best.score)) best = { score, image };
  }
  return best?.image ?? null;
}

async function lookup(keywords) {
  // Sans nom propre, une recherche donnerait des photos génériques : on n'affiche rien.
  if (!keywords.strong.length || keywords.all.length < 2) return null;
  const attempts = [keywords.strong.slice(0, 3), keywords.strong.slice(0, 2)]
    .filter((terms, index, list) => terms.length && list.findIndex(other => other.join(" ") === terms.join(" ")) === index);
  for (const terms of attempts) {
    const image = pickBest(keywords, await searchCommons(terms));
    if (image) return image;
  }
  return null;
}

/** Renvoie une illustration Commons libre et pertinente pour ce titre, ou null. */
export async function findCommonsImage(title) {
  const keywords = extractKeywords(title);
  const key = [...keywords.strong, "|", ...keywords.all].join(" ");
  const cached = cache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.image;
  if (!pending.has(key)) {
    const request = lookup(keywords)
      .then(image => {
        if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
        cache.set(key, { image, expiresAt: Date.now() + (image ? FOUND_TTL : NOT_FOUND_TTL) });
        return image;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return pending.get(key);
}
