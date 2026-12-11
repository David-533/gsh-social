<template>
  <main ref="page" class="social-page feed-page" :style="{ '--announce-extra': announcementVisible ? '36px' : '0px', '--feed-max': feedMax }">
    <header class="page-heading">
      <div>
        <p class="page-eyebrow">TON CERCLE, EN DIRECT</p>
        <h1>Fil d’actualité</h1>
      </div>
    </header>

    <div class="feed-tabs" role="group" aria-label="Choisir un fil">
      <button type="button" :aria-pressed="activeFeed === 'news'" @click="activeFeed = 'news'">Actualité</button>
      <button type="button" :aria-pressed="activeFeed === 'entertainment'" @click="activeFeed = 'entertainment'">Divertissement</button>
    </div>

    <div class="feed-columns">
      <section class="feed-column feed-scroll" :class="{ 'feed-column--inactive': activeFeed !== 'news' }" aria-labelledby="actualite-heading">
        <div class="feed-column-heading"><h2 id="actualite-heading">Actualité</h2><span>Pour toi</span></div>
        <NewsStream :themes="newsThemes" />
      </section>
      <section class="feed-column feed-scroll entertainment-column" :class="{ 'feed-column--inactive': activeFeed !== 'entertainment' }" aria-labelledby="entertainment-heading">
        <div class="feed-column-heading"><h2 id="entertainment-heading">Divertissement</h2><span>Pour toi</span></div>
        <NewsStream :themes="entertainmentThemes" />
      </section>
    </div>
  </main>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { announcementVisible } from "../data/announcementState";
import NewsStream from "../components/NewsStream.vue";
import { entertainmentThemes, newsThemes } from "../utils/newsConfig";

const activeFeed = ref("news");

// Sur ordinateur, seule la liste des actualités défile : la page elle-même reste en place.
// La hauteur de la liste est calculée d'après sa position réelle : un bandeau au-dessus
// (confirmation d'e-mail, annonce) ne doit jamais faire déborder la page, qui est bloquée.
const page = ref(null);
const feedMax = ref("");
let resizeObserver;

const fit = async () => {
  await nextTick();
  const columns = page.value?.querySelector(".feed-columns");
  if (!columns || window.innerWidth <= 760) { feedMax.value = ""; return; }
  // On garde la marge du bas de la page : sinon la page dépasse l'écran et ne peut plus être remise en place.
  const workspace = page.value.closest(".social-workspace");
  const bottomSpace = workspace ? parseFloat(getComputedStyle(workspace).paddingBottom) || 0 : 60;
  feedMax.value = `${Math.max(240, Math.floor(window.innerHeight - columns.getBoundingClientRect().top - bottomSpace - 4))}px`;
};

onMounted(() => {
  document.documentElement.classList.add("feed-locked");
  // La page étant bloquée, on repart du haut : sinon un défilement hérité d'une autre page cache le haut du fil.
  window.scrollTo(0, 0);
  fit();
  window.addEventListener("resize", fit);
  if ("ResizeObserver" in window && page.value?.parentElement) {
    resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(page.value.parentElement);
  }
});
watch(announcementVisible, fit);
onBeforeUnmount(() => {
  document.documentElement.classList.remove("feed-locked");
  window.removeEventListener("resize", fit);
  resizeObserver?.disconnect();
});
</script>

<style scoped>
.social-page { width: 100%; color: #23332d; }
.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 25px; }
.page-eyebrow { margin: 0 0 7px; color: #66836f; font-size: 10px; font-weight: 700; }
.page-heading h1 { margin: 0; color: #19382f; font: 600 30px/1.15 'Space Grotesk', sans-serif; }
@media (min-width: 761px) {
  .feed-scroll { max-height: var(--feed-max, calc(100svh - 190px - var(--announce-extra, 0px))); overflow-y: auto; scrollbar-width: none; }
  :global(html.feed-locked) { overflow: hidden; }
  .feed-scroll::-webkit-scrollbar { display: none; }
}
.feed-tabs { display: none; }
.feed-columns { display: grid; width: min(100%, 1120px); grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 34px; align-items: start; margin: 0 auto; }
.feed-column { display: grid; min-width: 0; gap: 14px; align-content: start; }
.feed-column-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #dfe7df; }
.feed-column-heading h2 { margin: 0; color: #263c31; font: 600 17px 'Space Grotesk', sans-serif; }
.feed-column-heading span { color: #718078; font-size: 11px; }
@media (max-width: 700px) {
  .page-heading { align-items: flex-start; margin-bottom: 18px; }
  .page-heading h1 { font-size: 25px; }
  .feed-column { gap: 11px; }
}
@media (max-width: 760px) {
  .feed-tabs { display: flex; gap: 4px; padding: 3px; margin-bottom: 18px; border: 1px solid #dfe6dc; border-radius: 5px; background: #eaf0e9; }
  .feed-tabs button { min-width: 0; min-height: 38px; flex: 1; border: 0; border-radius: 3px; color: #617267; background: transparent; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
  .feed-tabs button[aria-pressed="true"] { color: #19382f; background: #fff; box-shadow: 0 1px 3px rgba(20,40,28,.12); }
  .feed-columns { display: block; }
  .feed-column--inactive { display: none; }
  .feed-column-heading h2 { font-size: 15px; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .page-eyebrow { color: #c9cee4; }
html[data-theme="dark"] .page-heading h1 { color: #f4f6ff; }
html[data-theme="dark"] .feed-column-heading { border-bottom: 1px solid #2a2e40; }
html[data-theme="dark"] .feed-column-heading h2 { color: #f4f6ff; }
html[data-theme="dark"] .feed-column-heading span { color: #c9cee4; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .feed-column-heading { border-color: #2a2e40; }
html[data-theme="dark"] .feed-column-heading h2 { color: #f4f6ff; }
html[data-theme="dark"] .feed-column-heading span { color: #9097b5; }
html[data-theme="dark"] .feed-tabs { border-color: #2a2e40; background: #0b0d14; }
html[data-theme="dark"] .feed-tabs button { color: #9097b5; }
html[data-theme="dark"] .feed-tabs button[aria-pressed="true"] { color: #f4f6ff; background: #2a2e40; box-shadow: none; }
</style>
