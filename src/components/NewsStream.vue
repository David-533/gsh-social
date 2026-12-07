<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { parseNewsFeed } from "../utils/newsParser";
import { feedSources } from "../utils/newsConfig";

const props = defineProps({
  themes: { type: Array, required: true },
});

const PAGE_SIZE = 12;
const DAY = 24 * 60 * 60 * 1000;

const articles = ref([]);
const loading = ref(true);
const failedFeeds = ref(0);
const activeTheme = ref("all");
const visibleCount = ref(PAGE_SIZE);
const brokenImages = ref(new Set());
const sentinel = ref(null);
let controller = null;
let observer = null;

const relativeFormat = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

const formatAge = timestamp => {
  const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
  if (minutes < 60) return relativeFormat.format(-Math.max(1, minutes), "minute");
  if (minutes < 24 * 60) return relativeFormat.format(-Math.round(minutes / 60), "hour");
  if (minutes < 7 * 24 * 60) return relativeFormat.format(-Math.round(minutes / 60 / 24), "day");
  return dateFormat.format(timestamp);
};

// Articles récents d'abord : on garde les dernières 48 h, puis on élargit seulement
// si la rubrique est trop pauvre. Jamais plus de 30 jours, jamais de date future.
const selectRecent = list => {
  const now = Date.now();
  const fresh = list.filter(item => item.timestamp <= now + 3600000);
  for (const days of [2, 7, 30]) {
    const recent = fresh.filter(item => now - item.timestamp <= days * DAY);
    if (recent.length >= 12 || days === 30) return recent;
  }
  return [];
};

const shown = computed(() => {
  const pool = activeTheme.value === "all" ? articles.value : articles.value.filter(item => item.themeId === activeTheme.value);
  return selectRecent(pool).sort((left, right) => right.timestamp - left.timestamp);
});
const visible = computed(() => shown.value.slice(0, visibleCount.value));
const hasMore = computed(() => visibleCount.value < shown.value.length);

async function fetchFeed(feedId, signal) {
  const response = await fetch(`/api/news.xml?topic=${encodeURIComponent(feedId)}`, { signal });
  if (!response.ok) throw new Error("News feed unavailable");
  return parseNewsFeed(await response.text());
}

async function load() {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  loading.value = true;
  failedFeeds.value = 0;
  const jobs = props.themes.flatMap(theme => theme.feeds.map(feedId => ({ theme, feedId })));
  const results = await Promise.allSettled(jobs.map(job => fetchFeed(job.feedId, current.signal)));
  if (current.signal.aborted) return;
  const seenUrls = new Set();
  const seenTitles = new Set();
  const merged = [];
  results.forEach((result, index) => {
    if (result.status !== "fulfilled") { failedFeeds.value += 1; return; }
    const { theme, feedId } = jobs[index];
    result.value.forEach(item => {
      const titleKey = item.title.toLowerCase();
      if (seenUrls.has(item.url) || seenTitles.has(titleKey)) return;
      seenUrls.add(item.url);
      seenTitles.add(titleKey);
      merged.push({ ...item, themeId: theme.id, themeLabel: theme.label, source: feedSources[feedId] || "" });
    });
  });
  articles.value = merged;
  loading.value = false;
}

const imageFailed = url => { brokenImages.value = new Set(brokenImages.value).add(url); };
const showMore = () => { if (hasMore.value) visibleCount.value += PAGE_SIZE; };

watch(activeTheme, () => { visibleCount.value = PAGE_SIZE; });

onMounted(() => {
  load();
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) showMore();
    }, { rootMargin: "400px" });
  }
});

watch(sentinel, (element, previous) => {
  if (previous) observer?.unobserve(previous);
  if (element) observer?.observe(element);
});

onUnmounted(() => {
  controller?.abort();
  observer?.disconnect();
});
</script>

<template>
  <div class="news-stream">
    <div class="theme-chips" role="group" aria-label="Filtrer par thème">
      <button type="button" :aria-pressed="activeTheme === 'all'" @click="activeTheme = 'all'">Tout</button>
      <button v-for="theme in themes" :key="theme.id" type="button" :aria-pressed="activeTheme === theme.id" @click="activeTheme = theme.id">{{ theme.label }}</button>
    </div>

    <div v-if="loading" class="news-skeletons" aria-hidden="true"><span v-for="n in 6" :key="n"></span></div>
    <template v-else>
      <p v-if="failedFeeds" class="news-status" role="status">
        {{ failedFeeds }} source{{ failedFeeds > 1 ? "s" : "" }} indisponible{{ failedFeeds > 1 ? "s" : "" }}.
        <button type="button" @click="load">Réessayer</button>
      </p>
      <p v-if="!shown.length" class="news-status">Aucun article récent pour le moment.</p>
      <div v-else class="news-list">
        <a v-for="item in visible" :key="item.url" class="news-card" :href="item.url" target="_blank" rel="noopener noreferrer">
          <span class="news-card-image">
            <img v-if="item.image && !brokenImages.has(item.image)" :src="item.image" alt="" loading="lazy" referrerpolicy="no-referrer" @error="imageFailed(item.image)" />
            <span v-else class="news-card-fallback" aria-hidden="true">{{ item.themeLabel.charAt(0) }}</span>
          </span>
          <span class="news-card-body">
            <span class="news-card-meta"><b>{{ item.themeLabel }}</b><time :datetime="new Date(item.timestamp).toISOString()">{{ formatAge(item.timestamp) }}</time></span>
            <strong>{{ item.title }}</strong>
            <small v-if="item.source">{{ item.source }}</small>
          </span>
        </a>
        <div v-if="hasMore" ref="sentinel" class="news-more"><button type="button" @click="showMore">Voir plus</button></div>
        <p v-else class="news-end">Tu as tout vu pour le moment.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.news-stream { min-width: 0; }
.theme-chips { position: sticky; top: 0; z-index: 2; display: flex; gap: 6px; padding: 8px 0 10px; overflow-x: auto; background: var(--paper, #f5f7f3); scrollbar-width: none; }
.theme-chips::-webkit-scrollbar { display: none; }
.theme-chips button { flex: 0 0 auto; padding: 6px 11px; border: 1px solid #dfe6dc; border-radius: 999px; color: #53625b; background: #fff; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; white-space: nowrap; }
.theme-chips button[aria-pressed="true"] { border-color: #19382f; color: #c9ef74; background: #19382f; }
.news-list { display: grid; }
.news-card { display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 13px; padding: 12px 0; border-bottom: 1px solid #e1e9e1; color: #233b30; text-decoration: none; }
.news-card:focus-visible { outline: 2px solid #527d5a; outline-offset: 3px; }
.news-card-image { display: block; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 5px; background: #e7ece6; }
.news-card-image img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform .25s ease; }
.news-card:hover .news-card-image img { transform: scale(1.05); }
.news-card-fallback { display: grid; width: 100%; height: 100%; place-items: center; color: #c9ef74; background: linear-gradient(135deg, #1f4a3b, #3d7652); font: 700 28px 'Space Grotesk', sans-serif; }
.news-card-body { display: grid; min-width: 0; gap: 5px; }
.news-card-meta { display: flex; align-items: center; gap: 7px; color: #718078; font-size: 10px; }
.news-card-meta b { padding: 2px 6px; border-radius: 3px; color: #2f503c; background: #eaf2e4; font-size: 9px; letter-spacing: .3px; text-transform: uppercase; }
.news-card-body strong { display: -webkit-box; overflow: hidden; font-size: 13px; line-height: 1.45; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.news-card-body small { color: #8a968f; font-size: 10px; }
.news-card:hover strong { text-decoration: underline; }
.news-more { display: grid; place-items: center; padding: 14px 0; }
.news-more button, .news-status button { padding: 7px 12px; border: 1px solid #dfe6dc; border-radius: 4px; color: #405c47; background: #fff; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; }
.news-end { margin: 0; padding: 16px 0; color: #8a968f; font-size: 11px; text-align: center; }
.news-skeletons { display: grid; gap: 12px; padding-top: 10px; }
.news-skeletons span { height: 84px; border-radius: 5px; background: linear-gradient(90deg, #edf1eb 25%, #f7f8f6 50%, #edf1eb 75%); background-size: 200% 100%; animation: news-shimmer 1.2s ease-in-out infinite; }
.news-status { margin: 8px 0; color: #718078; font-size: 12px; }
.news-status button { margin-left: 6px; }

:global(html[data-theme="dark"]) .theme-chips { background: var(--paper, #141b17); }
:global(html[data-theme="dark"]) .theme-chips button, :global(html[data-theme="dark"]) .news-more button, :global(html[data-theme="dark"]) .news-status button { border-color: #34423a; color: #e7eee8; background: #222d27; }
:global(html[data-theme="dark"]) .theme-chips button[aria-pressed="true"] { border-color: #c9ef74; color: #19382f; background: #c9ef74; }
:global(html[data-theme="dark"]) .news-card { border-color: #34423a; color: #e7eee8; }
:global(html[data-theme="dark"]) .news-card-meta, :global(html[data-theme="dark"]) .news-status, :global(html[data-theme="dark"]) .news-card-body small, :global(html[data-theme="dark"]) .news-end { color: #a4b0a7; }
:global(html[data-theme="dark"]) .news-card-meta b { color: #c9ef74; background: #2c3a32; }
:global(html[data-theme="dark"]) .news-card-image { background: #141b17; }
:global(html[data-theme="dark"]) .news-skeletons span { background: #222d27; }

@keyframes news-shimmer { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .news-skeletons span, .news-card-image img { animation: none; transition: none; } }
</style>
