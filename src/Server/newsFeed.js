const rssUrls = Object.freeze({
  general: "https://www.france24.com/fr/rss",
  france: "https://www.france24.com/fr/france/rss",
  europe: "https://www.france24.com/fr/europe/rss",
  eco: "https://www.france24.com/fr/%C3%A9co-tech/rss",
  culture: "https://www.france24.com/fr/culture/rss",
  sports: "https://www.france24.com/fr/sports/rss",
  "lm-international": "https://www.lemonde.fr/international/rss_full.xml",
  "lm-politique": "https://www.lemonde.fr/politique/rss_full.xml",
  "lm-economie": "https://www.lemonde.fr/economie/rss_full.xml",
  "lm-societe": "https://www.lemonde.fr/societe/rss_full.xml",
  "lm-planete": "https://www.lemonde.fr/planete/rss_full.xml",
  "lm-sante": "https://www.lemonde.fr/sante/rss_full.xml",
  "lm-sciences": "https://www.lemonde.fr/sciences/rss_full.xml",
  "lm-pixels": "https://www.lemonde.fr/pixels/rss_full.xml",
  "lm-arts": "https://www.lemonde.fr/arts/rss_full.xml",
  "lm-musiques": "https://www.lemonde.fr/musiques/rss_full.xml",
  "lm-livres": "https://www.lemonde.fr/livres/rss_full.xml",
  "lm-cinema": "https://www.lemonde.fr/cinema/rss_full.xml",
  "lm-sport": "https://www.lemonde.fr/sport/rss_full.xml",
  "lm-jeux": "https://www.lemonde.fr/jeux-video/rss_full.xml",
  "lm-gastronomie": "https://www.lemonde.fr/m-gastronomie/rss_full.xml",
  "lm-styles": "https://www.lemonde.fr/m-styles/rss_full.xml",
  "lm-voyage": "https://www.lemonde.fr/m-voyage/rss_full.xml",
  tech: "https://www.numerama.com/feed/",
  frandroid: "https://www.frandroid.com/feed",
  "01net": "https://www.01net.com/feed/",
  jeux: "https://www.jeuxvideo.com/rss/rss.xml",
  gamekult: "https://www.gamekult.com/feed.xml",
  jdg: "https://www.journaldugeek.com/feed/",
  cinema: "https://www.allocine.fr/rss/news.xml",
  ecranlarge: "https://www.ecranlarge.com/feed",
  sciav: "https://www.sciencesetavenir.fr/rss.xml",
});
export const newsTopics = Object.keys(rssUrls);
const maxFeedBytes = 1024 * 1024;
const feedCache = new Map();
const pendingFeeds = new Map();

export async function loadNewsFeed(topic = "general") {
  if (!Object.hasOwn(rssUrls, topic)) throw new TypeError("Unknown news topic");
  const cached = feedCache.get(topic);
  if (cached && Date.now() < cached.expiresAt) return cached.xml;
  if (!pendingFeeds.has(topic)) {
    const pending = (async () => {
      const response = await fetch(rssUrls[topic], { headers: { "User-Agent": "Mozilla/5.0 (compatible; SIO-Social)" }, signal: AbortSignal.timeout(10000) });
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
      feedCache.set(topic, { xml, expiresAt: Date.now() + 10 * 60 * 1000 });
      return xml;
    })().finally(() => { pendingFeeds.delete(topic); });
    pendingFeeds.set(topic, pending);
  }
  return pendingFeeds.get(topic);
}