import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const previewPath = fileURLToPath(new URL("../apercu-double-flux.html", import.meta.url));
const rssUrl = "https://www.france24.com/fr/rss";
const maxFeedBytes = 1024 * 1024;
let cachedFeed = null;
let cachedUntil = 0;
let pendingFeed = null;

async function loadFeed() {
  if (cachedFeed && Date.now() < cachedUntil) return cachedFeed;
  if (!pendingFeed) {
    pendingFeed = (async () => {
      const response = await fetch(rssUrl, { signal: AbortSignal.timeout(10000) });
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
      cachedFeed = Buffer.concat(chunks).toString("utf8");
      cachedUntil = Date.now() + 10 * 60 * 1000;
      return cachedFeed;
    })().finally(() => { pendingFeed = null; });
  }
  return pendingFeed;
}

createServer(async (req, res) => {
  if (req.method !== "GET") {
    res.writeHead(405, { Allow: "GET" }).end();
    return;
  }
  try {
    if (req.url === "/" || req.url === "/apercu-double-flux.html") {
      const html = await readFile(previewPath);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(html);
    } else if (req.url === "/news.xml") {
      const feed = await loadFeed();
      res.writeHead(200, { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }).end(feed);
    } else {
      res.writeHead(404).end();
    }
  } catch (error) {
    console.error("Preview request failed:", error.message);
    res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }).end("Actualités indisponibles");
  }
}).listen(4179, "127.0.0.1", () => {
  console.log("Aperçu : http://127.0.0.1:4179/");
});