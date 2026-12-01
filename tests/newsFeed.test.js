import test from "node:test";
import assert from "node:assert/strict";

test("news feed caches successful responses and retries failures", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response("Unavailable", { status: 503 });
      return new Response("<rss><channel><item><title>Article</title></item></channel></rss>");
    };
    const { loadNewsFeed } = await import("../src/Server/newsFeed.js");
    await assert.rejects(loadNewsFeed(), /RSS status 503/);
    const [first, second] = await Promise.all([loadNewsFeed(), loadNewsFeed()]);
    assert.match(first, /<item>/);
    assert.equal(first, second);
    assert.equal(await loadNewsFeed(), first);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("news topics use separate cached sources and reject unknown topics", async () => {
  const originalFetch = globalThis.fetch;
  const urls = [];
  try {
    globalThis.fetch = async url => {
      urls.push(url);
      return new Response(`<rss><channel><title>${url}</title></channel></rss>`);
    };
    const { loadNewsFeed } = await import("../src/Server/newsFeed.js");
    const culture = await loadNewsFeed("culture");
    const sports = await loadNewsFeed("sports");
    assert.match(culture, /culture\/rss/);
    assert.match(sports, /sports\/rss/);
    await loadNewsFeed("culture");
    assert.equal(urls.length, 2);
    await assert.rejects(loadNewsFeed("https://example.com"), /Unknown news topic/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});