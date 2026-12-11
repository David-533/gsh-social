<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { parseNewsFeed } from "../utils/newsParser";
import { feedSources } from "../utils/newsConfig";
import { newsThumb } from "../utils/newsThumb";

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
const sentinel = ref(null);
const chips = ref(null);
const canGoLeft = ref(false);
const canGoRight = ref(false);
let sweep = 0;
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

// Fenêtre d'un mois (pas de date future). Le tri par date garde les plus récents en tête.
const selectRecent = list => {
  const now = Date.now();
  return list.filter(item => item.timestamp <= now + 3600000 && now - item.timestamp <= 30 * DAY);
};

const shown = computed(() => {
  const pool = activeTheme.value === "all" ? articles.value : articles.value.filter(item => item.themeId === activeTheme.value);
  return selectRecent(pool).sort((left, right) => right.timestamp - left.timestamp);
});
const visible = computed(() => shown.value.slice(0, visibleCount.value));
const hasMore = computed(() => visibleCount.value < shown.value.length);

// Dev : proxy Express. Production (GitHub Pages) : fichiers générés par scripts/fetch-news.mjs.
const feedUrl = feedId => import.meta.env.DEV
  ? `/api/news.xml?topic=${encodeURIComponent(feedId)}`
  : `${import.meta.env.BASE_URL}news/${encodeURIComponent(feedId)}.xml`;

async function fetchFeed(feedId, signal) {
  const response = await fetch(feedUrl(feedId), { signal });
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

// Flèches de la rangée de thèmes : un appui fait défiler toute la rangée, avec une animation.
const updateArrows = () => {
  const el = chips.value;
  if (!el) return;
  canGoLeft.value = el.scrollLeft > 4;
  canGoRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
};

const stopSweep = () => { cancelAnimationFrame(sweep); sweep = 0; };

function sweepChips(direction) {
  const el = chips.value;
  if (!el) return;
  stopSweep();
  const from = el.scrollLeft;
  const to = direction > 0 ? el.scrollWidth - el.clientWidth : 0;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.scrollLeft = to; return; }
  const duration = Math.min(1600, Math.max(700, Math.abs(to - from) * 2));
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    el.scrollLeft = from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    sweep = t < 1 ? requestAnimationFrame(step) : 0;
  };
  sweep = requestAnimationFrame(step);
}

const showMore = () => { if (hasMore.value) visibleCount.value += PAGE_SIZE; };

watch(activeTheme, () => { if (observer) visibleCount.value = PAGE_SIZE; });

onMounted(() => {
  load();
  updateArrows();
  window.addEventListener("resize", updateArrows);
  if (!("IntersectionObserver" in window)) visibleCount.value = Infinity;
  else {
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
  stopSweep();
  window.removeEventListener("resize", updateArrows);
  controller?.abort();
  observer?.disconnect();
});
</script>

<template>
  <div class="news-stream">
    <div class="theme-bar">
      <div ref="chips" class="theme-chips" role="group" aria-label="Filtrer par thème" @scroll.passive="updateArrows" @touchstart.passive="stopSweep" @wheel.passive="stopSweep">
        <button type="button" :aria-pressed="activeTheme === 'all'" @click="activeTheme = 'all'">Tout</button>
        <button v-for="theme in themes" :key="theme.id" type="button" :aria-pressed="activeTheme === theme.id" @click="activeTheme = theme.id">{{ theme.label }}</button>
      </div>
      <div class="chips-fade chips-fade--left" :class="{ show: canGoLeft }"><button type="button" tabindex="-1" aria-label="Voir les thèmes précédents" @click="sweepChips(-1)">‹</button></div>
      <div class="chips-fade chips-fade--right" :class="{ show: canGoRight }"><button type="button" tabindex="-1" aria-label="Voir les thèmes suivants" @click="sweepChips(1)">›</button></div>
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
          <span class="news-card-image" :style="{ background: newsThumb(item.themeId, item.title).background }" aria-hidden="true">
            <svg class="news-card-deco" viewBox="0 0 112 84" preserveAspectRatio="xMidYMid slice" v-html="newsThumb(item.themeId, item.title).deco"></svg>
            <span class="news-card-badge"><svg viewBox="0 0 24 24" v-html="newsThumb(item.themeId, item.title).icon"></svg></span>
          </span>
          <span class="news-card-body">
            <span class="news-card-meta"><b v-if="activeTheme === 'all'">{{ item.themeLabel }}</b><time :datetime="new Date(item.timestamp).toISOString()">{{ formatAge(item.timestamp) }}</time><template v-if="item.source"><span aria-hidden="true">·</span><span>{{ item.source }}</span></template></span>
            <strong>{{ item.title }}</strong>
          </span>
        </a>
        <div v-if="hasMore" ref="sentinel" class="news-more" aria-hidden="true"></div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.news-stream { min-width: 0; }
.theme-bar { position: sticky; top: 0; z-index: 2; background: var(--paper, #f5f7f3); }
.theme-chips { display: flex; gap: 6px; padding: 8px 0 10px; overflow-x: auto; scrollbar-width: none; }
.theme-chips::-webkit-scrollbar { display: none; }
@media (min-width: 761px) {
  .theme-bar { position: static; }
  .theme-chips { flex-wrap: wrap; overflow: visible; }
  .chips-fade { display: none; }
}
.chips-fade { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; width: 46px; opacity: 0; pointer-events: none; transition: opacity .2s; }
.chips-fade.show { opacity: 1; }
.chips-fade--right { right: 0; justify-content: flex-end; background: linear-gradient(to left, var(--paper, #f5f7f3) 38%, rgba(245, 247, 243, 0)); }
.chips-fade--left { left: 0; background: linear-gradient(to right, var(--paper, #f5f7f3) 38%, rgba(245, 247, 243, 0)); }
.chips-fade button { width: 26px; height: 26px; padding: 0; border: 1px solid #dfe6dc; border-radius: 50%; color: #19382f; background: #fff; box-shadow: 0 1px 4px rgba(25, 56, 47, .15); font: 700 15px/1 'DM Sans', sans-serif; cursor: pointer; pointer-events: none; }
.chips-fade.show button { pointer-events: auto; }
.theme-chips button { flex: 0 0 auto; padding: 6px 11px; border: 1px solid #dfe6dc; border-radius: 999px; color: #53625b; background: #fff; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; white-space: nowrap; }
.theme-chips button[aria-pressed="true"] { border-color: #19382f; color: #c9ef74; background: #19382f; }
.news-list { display: grid; }
.news-card { display: grid; grid-template-columns: 112px minmax(0, 1fr); align-items: center; gap: 13px; padding: 12px 0; border-bottom: 1px solid #e1e9e1; color: #233b30; text-decoration: none; }
.news-card:focus-visible { outline: 2px solid #527d5a; outline-offset: 3px; }
.news-card-image { position: relative; display: grid; place-items: center; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 10px; background: #2f6b8a; }
.news-card-deco { position: absolute; inset: 0; width: 100%; height: 100%; }
.news-card-badge { position: relative; display: grid; width: 42%; aspect-ratio: 1; place-items: center; border-radius: 50%; background: rgba(255,255,255,.18); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.35); transition: transform .25s ease; }
.news-card-badge svg { width: 56%; height: 56%; fill: none; stroke: #fff; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.news-card:hover .news-card-badge { transform: scale(1.08); }
.news-card-body { display: grid; min-width: 0; gap: 5px; }
.news-card-meta { display: flex; align-items: center; gap: 7px; color: #718078; font-size: 10px; }
.news-card-meta b { padding: 2px 6px; border-radius: 3px; color: #2f503c; background: #eaf2e4; font-size: 9px; letter-spacing: .3px; text-transform: uppercase; }
.news-card-body strong { display: -webkit-box; overflow: hidden; font-size: 13px; line-height: 1.45; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.news-card:hover strong { text-decoration: underline; }
.news-more { height: 40px; }
.news-status button { padding: 7px 12px; border: 1px solid #dfe6dc; border-radius: 4px; color: #405c47; background: #fff; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; }
.news-skeletons { display: grid; gap: 12px; padding-top: 10px; }
.news-skeletons span { height: 84px; border-radius: 5px; background: linear-gradient(90deg, #edf1eb 25%, #f7f8f6 50%, #edf1eb 75%); background-size: 200% 100%; animation: news-shimmer 1.2s ease-in-out infinite; }
.news-status { margin: 8px 0; color: #718078; font-size: 12px; }
.news-status button { margin-left: 6px; }


@keyframes news-shimmer { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .news-skeletons span, .news-card-badge { animation: none; transition: none; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .chips-fade button { border: 1px solid #2a2e40; color: #f4f6ff; box-shadow: 0 1px 4px rgba(0,0,0,0.30); }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .theme-chips { background: var(--paper, #0b0d14); }
html[data-theme="dark"] .theme-chips button, html[data-theme="dark"] .news-status button { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .theme-chips button[aria-pressed="true"] { border-color: #8b9bff; color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .news-card { border-color: #2a2e40; color: #f4f6ff; }
html[data-theme="dark"] .news-card-meta, html[data-theme="dark"] .news-status { color: #9097b5; }
html[data-theme="dark"] .news-card-meta b { color: #8b9bff; background: #1a1d29; }
html[data-theme="dark"] .news-skeletons span { background: #1a1d29; }
html[data-theme="dark"] .chips-fade button { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
</style>
