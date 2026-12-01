const rssUrls = Object.freeze({
  general: "https://www.france24.com/fr/rss",
  culture: "https://www.france24.com/fr/culture/rss",
  sports: "https://www.france24.com/fr/sports/rss",
});
const maxFeedBytes = 1024 * 1024;
const feedCache = new Map();
const pendingFeeds = new Map();

export async function loadNewsFeed(topic = "general") {
  if (!Object.hasOwn(rssUrls, topic)) throw new TypeError("Unknown news topic");
  const cached = feedCache.get(topic);
  if (cached && Date.now() < cached.expiresAt) return cached.xml;
  if (!pendingFeeds.has(topic)) {
    const pending = (async () => {
      const response = await fetch(rssUrls[topic], { signal: AbortSignal.timeout(10000) });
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