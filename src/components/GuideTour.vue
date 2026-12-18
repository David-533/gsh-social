<script setup>
// Guide du premier lancement : un curseur et une bulle pointent les éléments du menu, étape par étape.
// Les éléments visés portent un attribut data-guide (menu, cloche) dans SocialLayout.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

const emit = defineEmits(["close"]);

const STEPS = [
  { id: "welcome", title: "Bienvenue sur Animecle. 👋", text: "Fais un tour rapide de 30 secondes pour savoir où tout se trouve. Tu peux passer à tout moment." },
  { id: "community", title: "Communauté", text: "Partage tes photos et tes vidéos, et aime ou commente celles des autres membres." },
  { id: "search", title: "Recherche", text: "Trouve des amis par leur pseudo et abonne-toi pour les suivre." },
  { id: "bell", title: "La cloche", text: "Elle te prévient quand quelqu’un aime ou commente ta publication, s’abonne à toi ou t’invite dans un groupe. Un clic t’emmène au bon endroit." },
  { id: "messages", title: "Messages", text: "Tes conversations et tes groupes sont ici, à part de la cloche. Une pastille rouge te prévient d’un nouveau message." },
  { id: "settings", title: "Paramètres", text: "Choisis ton thème, gère ta confidentialité et tes données, ou écris au staff." },
  { id: "done", title: "C’est parti !", text: "Tu peux revoir ce guide à tout moment dans Paramètres. Commence par publier ta première photo ou chercher un ami." },
];
const POINTED = ["community", "search", "bell", "messages", "settings"];

const index = ref(0);
const step = computed(() => STEPS[index.value]);
const isLast = computed(() => index.value === STEPS.length - 1);
const centered = computed(() => !POINTED.includes(step.value.id));

const spot = ref({ x: 0, y: 0, w: 0, h: 0 });
const tipStyle = ref({});
const cursor = ref({ x: -40, y: -40 });
const pulse = ref(0);
const tipEl = ref(null);

const targetRect = id => {
  const element = [...document.querySelectorAll(`[data-guide="${id}"]`)]
    .find(item => { const box = item.getBoundingClientRect(); return box.width > 0 && box.height > 0; });
  return element?.getBoundingClientRect() || null;
};

// La bulle reste invisible tant qu'elle n'est pas à sa place : sans ça, elle apparaissait d'abord
// à l'ancienne position (le centre) puis « descendait » vers le menu.
const ready = ref(false);

const place = async () => {
  await nextTick();
  const rect = centered.value ? null : targetRect(step.value.id);
  if (!rect) {
    spot.value = { x: window.innerWidth / 2, y: window.innerHeight / 2, w: 0, h: 0 };
    tipStyle.value = { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(420px, calc(100vw - 32px))" };
    cursor.value = { x: window.innerWidth / 2 + 6, y: window.innerHeight / 2 + 80 };
    pulse.value++;
    ready.value = true;
    return;
  }
  const pad = 6;
  spot.value = { x: rect.left - pad, y: rect.top - pad, w: rect.width + pad * 2, h: rect.height + pad * 2 };
  cursor.value = { x: rect.left + rect.width / 2 + 4, y: rect.top + rect.height / 2 + 4 };
  const height = tipEl.value?.offsetHeight || 200;
  if (window.innerWidth > 760 && rect.top < 100) {
    // Menu en haut de la page : la bulle s'ouvre juste dessous, centrée sur l'élément.
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - 170), window.innerWidth - 352);
    tipStyle.value = { left: `${left}px`, top: `${rect.bottom + 18}px`, width: "340px" };
  } else if (window.innerWidth > 760) {
    const top = Math.min(Math.max(12, rect.top + rect.height / 2 - height / 2), window.innerHeight - height - 12);
    tipStyle.value = { left: `${rect.right + 20}px`, top: `${top}px`, width: "340px" };
  } else if (rect.top > window.innerHeight / 2) {
    tipStyle.value = { left: "12px", right: "12px", bottom: `${window.innerHeight - rect.top + 16}px` };
  } else {
    tipStyle.value = { left: "12px", right: "12px", top: `${rect.bottom + 16}px` };
  }
  pulse.value++;
  ready.value = true;
};

const go = delta => { index.value = Math.min(STEPS.length - 1, Math.max(0, index.value + delta)); };
const finish = () => emit("close");
const onKey = event => {
  if (event.key === "ArrowRight" || event.key === "Enter") { isLast.value ? finish() : go(1); event.preventDefault(); }
  else if (event.key === "ArrowLeft") go(-1);
  else if (event.key === "Escape") finish();
};

watch(index, () => { ready.value = false; place(); });
onMounted(() => {
  place();
  setTimeout(place, 200);
  window.addEventListener("resize", place);
  window.addEventListener("keydown", onKey);
});
onBeforeUnmount(() => {
  window.removeEventListener("resize", place);
  window.removeEventListener("keydown", onKey);
});
</script>

<template>
  <Teleport to="body">
    <div class="gd" role="dialog" aria-modal="true" aria-label="Guide de l’application">
      <div class="gd-spot" :class="{ 'gd-spot--none': centered }" :style="{ width: spot.w + 'px', height: spot.h + 'px', transform: `translate(${spot.x}px, ${spot.y}px)` }" />

      <svg class="gd-cursor" :style="{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
        <path d="M5 3l14 7-6 2-2 6z" fill="#19382f" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" />
      </svg>
      <span :key="pulse" class="gd-ripple" :class="{ 'gd-ripple--hide': centered }" :style="{ left: cursor.x - 4 + 'px', top: cursor.y - 4 + 'px' }" />

      <section ref="tipEl" :key="`tip-${index}`" class="gd-tip" :class="{ 'gd-tip--center': centered, 'gd-tip--wait': !ready }" :style="tipStyle">
        <p class="gd-count">Étape {{ index + 1 }} sur {{ STEPS.length }}</p>
        <h2>{{ step.title }}</h2>

        <!-- Petite animation de l'étape Communauté : une photo qui reçoit un cœur et une vidéo en lecture -->
        <div v-if="step.id === 'community'" :key="`art-${index}`" class="gd-art" aria-hidden="true">
          <div class="gd-photo">
            <i class="gd-sun" />
            <i class="gd-hill gd-hill--1" /><i class="gd-hill gd-hill--2" />
            <span class="gd-heart">♥</span>
          </div>
          <div class="gd-video">
            <i class="gd-play" />
            <span class="gd-bar"><b /></span>
          </div>
        </div>

        <p class="gd-text">{{ step.text }}</p>
        <div class="gd-dots" aria-hidden="true"><i v-for="(s, i) in STEPS" :key="s.id" :class="{ on: i === index, done: i < index }" /></div>
        <div class="gd-actions">
          <button v-if="!isLast" type="button" class="gd-skip" @click="finish">Passer</button>
          <span class="gd-spacer" />
          <button v-if="index > 0" type="button" class="gd-prev" @click="go(-1)">Retour</button>
          <button type="button" class="gd-next" @click="isLast ? finish() : go(1)">{{ isLast ? "Terminer" : index === 0 ? "Commencer" : "Suivant" }}</button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style>
.gd { position: fixed; inset: 0; z-index: 200; }
/* Le halo ne glisse que par « transform » (calculé par la carte graphique) : animer left/top/width/height
   avec une ombre géante recalculait toute la page à chaque image et saccadait sur téléphone. */
.gd-spot { position: fixed; left: 0; top: 0; border-radius: 10px; box-shadow: 0 0 0 9999px rgba(16, 32, 26, .66); outline: 2px solid #c9ef74; transition: transform .6s cubic-bezier(.4,0,.2,1); will-change: transform; pointer-events: none; }
.gd-spot--none { outline: none; border-radius: 0; }
.gd-cursor { position: fixed; left: 0; top: 0; z-index: 3; filter: drop-shadow(0 3px 5px rgba(0,0,0,.35)); transition: transform .8s cubic-bezier(.45,0,.2,1); will-change: transform; pointer-events: none; }
.gd-ripple { position: fixed; z-index: 2; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: rgba(201, 239, 116, .9); opacity: 0; animation: gd-ripple 1s .75s ease-out; pointer-events: none; }
.gd-ripple--hide { display: none; }
@keyframes gd-ripple { 0% { opacity: .95; transform: scale(.6); } 100% { opacity: 0; transform: scale(4.2); } }

.gd-tip { position: fixed; z-index: 4; box-sizing: border-box; padding: 18px 18px 14px; border-radius: 12px; color: #23332d; background: #fff; box-shadow: 0 18px 50px rgba(0,0,0,.35); font-family: 'DM Sans', sans-serif; }
.gd-tip--wait { visibility: hidden; }
.gd-tip:not(.gd-tip--wait) { animation: gd-fade .3s ease-out; }
@keyframes gd-fade { from { opacity: 0; } to { opacity: 1; } }
.gd-tip--center { text-align: center; }
.gd-count { margin: 0 0 4px; color: #7d8b81; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.gd-tip h2 { margin: 0 0 8px; color: #19382f; font: 600 19px 'Space Grotesk', sans-serif; }
.gd-text { margin: 0; color: #4f5f56; font-size: 14px; line-height: 1.55; }
.gd-dots { display: flex; gap: 6px; margin: 14px 0 12px; }
.gd-tip--center .gd-dots { justify-content: center; }
.gd-dots i { width: 7px; height: 7px; border-radius: 50%; background: #dfe6dc; transition: background .3s ease; }
.gd-dots i.done { background: #9fc58a; }
.gd-dots i.on { width: 20px; border-radius: 4px; background: #3f9b5f; }
.gd-actions { display: flex; align-items: center; gap: 8px; }
.gd-spacer { flex: 1; }
.gd-actions button { padding: 10px 16px; border: 0; border-radius: 6px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.gd-skip { padding-left: 0 !important; color: #7d8b81; background: none; text-decoration: underline; }
.gd-prev { color: #19382f; background: #edf1ea; }
.gd-next { color: #19382f; background: #c9ef74; }

/* Animation « photos et vidéos » */
.gd-art { display: flex; gap: 10px; margin: 0 0 12px; }
.gd-photo, .gd-video { position: relative; flex: 1; height: 86px; overflow: hidden; border-radius: 8px; }
.gd-photo { background: linear-gradient(#bfe3f5 0%, #e8f6d4 100%); }
.gd-sun { position: absolute; top: 12px; right: 16px; width: 18px; height: 18px; border-radius: 50%; background: #ffd35c; animation: gd-sun 2.4s ease-in-out 4; }
.gd-hill { position: absolute; bottom: -22px; border-radius: 50%; }
.gd-hill--1 { left: -14px; width: 90px; height: 56px; background: #7fb86a; }
.gd-hill--2 { right: -20px; width: 100px; height: 48px; background: #5c9f5a; }
.gd-heart { position: absolute; top: 28px; left: 50%; color: #e4455f; font-size: 28px; line-height: 1; opacity: 0; transform: translateX(-50%) scale(.2); animation: gd-heart 2.4s ease-out .8s 4; }
.gd-video { background: #19382f; }
.gd-play { position: absolute; top: 24px; left: 50%; width: 0; height: 0; margin-left: -9px; border-style: solid; border-width: 15px 0 15px 26px; border-color: transparent transparent transparent #c9ef74; animation: gd-play 1.6s ease-in-out 6; }
.gd-bar { position: absolute; right: 10px; bottom: 9px; left: 10px; height: 4px; overflow: hidden; border-radius: 2px; background: rgba(255,255,255,.25); }
.gd-bar b { display: block; width: 100%; height: 100%; background: #c9ef74; transform-origin: left; animation: gd-bar 3.2s linear 3; }
@keyframes gd-sun { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-3px) scale(1.12); } }
@keyframes gd-heart { 0% { opacity: 0; transform: translateX(-50%) scale(.2); } 25% { opacity: 1; transform: translateX(-50%) scale(1.25); } 45% { transform: translateX(-50%) scale(1); } 80% { opacity: 1; transform: translateX(-50%) translateY(-6px) scale(1); } 100% { opacity: 0; transform: translateX(-50%) translateY(-14px) scale(1); } }
@keyframes gd-play { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.18); } }
@keyframes gd-bar { 0% { transform: scaleX(0); } 100% { transform: scaleX(1); } }

html[data-theme="dark"] .gd-tip { color: #f4f6ff; background: #11131c; box-shadow: 0 18px 50px rgba(0,0,0,.6); }
html[data-theme="dark"] .gd-tip h2 { color: #f4f6ff; }
html[data-theme="dark"] .gd-text { color: #c9cee4; }
html[data-theme="dark"] .gd-count, html[data-theme="dark"] .gd-skip { color: #9097b5; }
html[data-theme="dark"] .gd-dots i { background: #2a2e40; }
html[data-theme="dark"] .gd-prev { color: #f4f6ff; background: #1a1d29; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .gd-spot { box-shadow: 0 0 0 9999px rgba(0,0,0,0.60); outline: 2px solid #8b9bff; }
html[data-theme="dark"] .gd-ripple { background: #8b9bffe6; }
html[data-theme="dark"] .gd-tip { color: #f4f6ff; }
html[data-theme="dark"] .gd-count { color: #9097b5; }
html[data-theme="dark"] .gd-tip h2 { color: #f4f6ff; }
html[data-theme="dark"] .gd-text { color: #c9cee4; }
html[data-theme="dark"] .gd-dots i.done { background: #46519a; }
html[data-theme="dark"] .gd-dots i.on { background: #46519a; }
html[data-theme="dark"] .gd-skip { color: #9097b5; }
html[data-theme="dark"] .gd-prev { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .gd-next { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .gd-photo { background: linear-gradient(#bfe3f5 0%, #232a55 100%); }
html[data-theme="dark"] .gd-hill--1 { background: #46519a; }
html[data-theme="dark"] .gd-hill--2 { background: #46519a; }
html[data-theme="dark"] .gd-video { background: #8b9bff; }
html[data-theme="dark"] .gd-play { border-color: transparent transparent transparent #8b9bff; }
html[data-theme="dark"] .gd-bar b { background: #8b9bff; }
</style>
