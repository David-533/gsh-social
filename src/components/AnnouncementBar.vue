<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { announcements } from "../data/announcements";
import { announcementVisible as visible, closeAnnouncements as close } from "../data/announcementState";

// Chaque moitié répète la liste 3 fois pour couvrir un grand écran ; la boucle est sans coupure.
const half = computed(() => [0, 1, 2].flatMap(round => announcements.map(item => ({ ...item, key: `${round}-${item.id}` }))));
const row = ref(null);
const SPEED = 60; // pixels par seconde
let frame = 0;
let last = 0;
let offset = 0;

function tick(now) {
  frame = requestAnimationFrame(tick);
  const element = row.value;
  const dt = last ? Math.min(now - last, 100) / 1000 : 0;
  last = now;
  if (!element) return;
  const loop = element.scrollWidth / 2;
  if (!loop) return;
  offset = (offset + SPEED * dt) % loop;
  element.style.transform = `translate3d(${-offset}px, 0, 0)`;
}

onMounted(() => { frame = requestAnimationFrame(tick); });
onBeforeUnmount(() => cancelAnimationFrame(frame));

</script>

<template>
  <section v-if="visible" class="announce" aria-label="Annonces">
    <p class="announce-sr">{{ announcements.map(item => `${item.title} ${item.text}`).join(" ") }}</p>
    <div class="announce-marquee" aria-hidden="true">
      <div ref="row" class="announce-row">
        <template v-for="copy in 2" :key="copy">
          <span v-for="item in half" :key="`${copy}-${item.key}`" class="announce-item">
            <strong>{{ item.title }}</strong>
            <span class="announce-text">{{ item.text }}</span>
            <RouterLink v-if="item.link" :to="item.link.to" tabindex="-1">{{ item.link.label }} →</RouterLink>
            <span class="announce-sep">●</span>
          </span>
        </template>
      </div>
    </div>
    <button type="button" class="announce-close" aria-label="Fermer le bandeau" @click="close">×</button>
  </section>
</template>

<style scoped>
.announce { position: relative; display: flex; height: 44px; align-items: center; gap: 8px; margin: -36px -34px 28px; padding: 0 12px 0 18px; overflow: hidden; border-bottom: 1px solid #dbe6d0; color: #19382f; background: #edf4e5; font-family: 'DM Sans', sans-serif; }
.announce-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.announce-marquee { min-width: 0; flex: 1; overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 3%, #000 97%, transparent); mask-image: linear-gradient(90deg, transparent, #000 3%, #000 97%, transparent); }
.announce-row { display: inline-flex; white-space: nowrap; will-change: transform; }
.announce-item { display: inline-flex; align-items: center; gap: 8px; }
.announce-item strong { font-size: 14px; font-weight: 700; }
.announce-text { font-size: 14px; font-weight: 500; color: #4a5b53; }
.announce-item a { color: #19382f; font-size: 13px; font-weight: 700; text-decoration: underline; }
.announce-sep { padding: 0 16px; color: #9bc24a; font-size: 9px; }
.announce-close { display: grid; width: 30px; height: 30px; flex: 0 0 auto; place-items: center; padding: 0; border: 0; border-radius: 5px; color: #68766f; background: transparent; font-size: 20px; line-height: 1; cursor: pointer; }
.announce-close:hover { color: #19382f; background: rgba(25,56,47,.08); }
@media (max-width: 760px) {
  .announce { margin: -16px -14px 16px; padding: 0 8px 0 12px; }
  .announce-item strong, .announce-text { font-size: 13px; }
}
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .announce { border-color: #2c3c2a; color: #e6efe0; background: #1b2a20; }
html[data-theme="dark"] .announce-text { color: #aebdb3; }
html[data-theme="dark"] .announce-item a { color: #c9ef74; }
html[data-theme="dark"] .announce-close { color: #9fb0a5; }
html[data-theme="dark"] .announce-close:hover { color: #fff; background: rgba(255,255,255,.1); }
</style>
