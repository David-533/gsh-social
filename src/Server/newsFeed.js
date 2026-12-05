// Rubriques du fil d'actualité. Chaque rubrique a une ou plusieurs sources RSS/Atom :
// si la première ne répond pas, la suivante est essayée.
export const NEWS_TOPICS = Object.freeze({
  general: { label: "À la une", urls: ["https://www.france24.com/fr/rss"] },
  culture: { label: "Culture", urls: ["https://www.france24.com/fr/culture/rss"] },
  sports: { label: "Sport", urls: ["https://www.france24.com/fr/sports/rss"] },
  tech: {
    label: "Tech",
    urls: ["https://www.01net.com/feed/", "https://www.lesnumeriques.com/informatique/rss.xml"],
  },
  jeux: {
    label: "Jeux vidéo",
    urls: ["https://www.jeuxvideo.com/rss/rss.xml", "https://fr.ign.com/feed.xml"],
  },
  cuisine: {
    label: "Cuisine",
    urls: ["https://www.lefigaro.fr/rss/figaro_gastronomie.xml", "https://www.lemonde.fr/les-recettes-du-monde/rss_full.xml"],
  },
  sciences: {
    label: "Sciences",
    urls: ["https://www.lefigaro.fr/rss/figaro_sciences.xml"],
  },
});

const USER_AGENT = "gsh-social/1.0 (+https://github.com/David-533/gsh-social)";
const maxFeedBytes = 1024 * 1024;
const feedCache = new Map();
const pendingFeeds = new Map();

export function isNewsTopic(topic) {
  return typeof topic === "string" && Object.hasOwn(NEWS_TOPICS, topic);
}

export async function fetchFeed(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`RSS status ${response.status}`);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxFeedBytes) {
      await reader.cancel();
      throw new Error("RSS feed too large");
    }
    chunks.push(value);
  }
  const xml = Buffer.concat(chunks).toString("utf8");
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error("Not an RSS or Atom feed");
  return xml;
}

export async function loadNewsFeed(topic = "general") {
  if (!isNewsTopic(topic)) throw new TypeError("Unknown news topic");
  const cached = feedCache.get(topic);
  if (cached && Date.now() < cached.expiresAt) return cached.xml;
  if (!pendingFeeds.has(topic)) {
    const pending = (async () => {
      let lastError = null;
      for (const url of NEWS_TOPICS[topic].urls) {
        try {
          const xml = await fetchFeed(url);
          feedCache.set(topic, { xml, expiresAt: Date.now() + 10 * 60 * 1000 });
          return xml;
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError ?? new Error("No source for topic");
    })().finally(() => { pendingFeeds.delete(topic); });
    pendingFeeds.set(topic, pending);
  }
  return pendingFeeds.get(topic);
}
