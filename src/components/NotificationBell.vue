<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { notificationRoute, notificationText, relativeTime } from "../utils/notificationText";

const props = defineProps({
  items: { type: Array, default: () => [] },
  unreadCount: { type: Number, default: 0 },
  variant: { type: String, default: "desktop" },
});
const emit = defineEmits(["read", "read-all", "open"]);

const route = useRoute();
const root = ref(null);
const panel = ref(null);
const open = ref(false);
const now = ref(Date.now());
let timer;

const ICONS = { like: "♥", comment: "💬", follow: "＋", group: "◎", staff: "✉", staffmsg: "✉" };
const fresh = computed(() => props.items.filter(item => !item.read));
const older = computed(() => props.items.filter(item => item.read));
const badgeLabel = computed(() => (props.unreadCount > 99 ? "99+" : String(props.unreadCount)));

const close = () => { open.value = false; };
const toggle = () => { open.value = !open.value; now.value = Date.now(); };

const choose = item => {
  if (!item.read) emit("read", item.id);
  close();
  emit("open", notificationRoute(item));
};

// Sur téléphone, la liste est une page entière : tant qu'elle est ouverte, la page derrière ne défile plus.
const isMobile = computed(() => props.variant === "mobile");
watch(open, value => { if (isMobile.value) document.body.style.overflow = value ? "hidden" : ""; });
const handleOutside = event => {
  if (!open.value || isMobile.value) return; // plein écran sur téléphone : on ferme avec la flèche retour
  const target = event.target;
  if (root.value && !root.value.contains(target) && !(panel.value && panel.value.contains(target))) close();
};
const handleKey = event => { if (event.key === "Escape") close(); };

onMounted(() => {
  document.addEventListener("pointerdown", handleOutside);
  document.addEventListener("keydown", handleKey);
  timer = setInterval(() => { now.value = Date.now(); }, 60000);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", handleOutside);
  document.removeEventListener("keydown", handleKey);
  clearInterval(timer);
  if (isMobile.value) document.body.style.overflow = "";
});
watch(() => route.fullPath, close);
</script>

<template>
  <div ref="root" class="notif" :class="`notif--${variant}`">
    <button type="button" class="notif-bell" :class="{ 'notif-bell--on': open }" :aria-expanded="open" aria-label="Notifications" @click="toggle">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 20a2 2 0 0 0 3.4 0" /></svg>
      <span v-if="unreadCount" class="notif-badge" :aria-label="`${unreadCount} notifications non lues`">{{ badgeLabel }}</span>
    </button>

    <Teleport to="body" :disabled="!isMobile">
    <Transition :name="isMobile ? 'notif-page' : 'notif-pop'">
      <section v-if="open" ref="panel" class="notif-panel" :class="['notif-panel--' + variant]" aria-label="Notifications">
        <header class="notif-head">
          <button v-if="isMobile" type="button" class="notif-back" aria-label="Retour" @click="close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <strong>Notifications</strong>
          <button v-if="unreadCount" type="button" class="notif-link" @click="emit('read-all')">Tout marquer comme lu</button>
        </header>

        <div class="notif-scroll">
          <div v-if="!items.length" class="notif-empty">
            <span aria-hidden="true">🔔</span>
            <strong>Rien de nouveau</strong>
            <p>Quand quelqu’un aimera, commentera ou s’abonnera, tu le verras ici.</p>
          </div>

          <template v-else>
            <p v-if="fresh.length" class="notif-group">Nouveau</p>
            <button v-for="item in fresh" :key="item.id" type="button" class="notif-item notif-item--unread" @click="choose(item)">
              <span class="notif-ico" :data-t="item.type" aria-hidden="true">{{ ICONS[item.type] || "•" }}</span>
              <span class="notif-txt">
                <span class="notif-line"><b>{{ item.actorName }}</b> {{ notificationText(item) }}</span>
                <small>{{ relativeTime(item.createdAt, now) }}</small>
              </span>
              <i class="notif-dot" aria-hidden="true" />
            </button>

            <p v-if="older.length" class="notif-group">Plus tôt</p>
            <button v-for="item in older" :key="item.id" type="button" class="notif-item" @click="choose(item)">
              <span class="notif-ico" :data-t="item.type" aria-hidden="true">{{ ICONS[item.type] || "•" }}</span>
              <span class="notif-txt">
                <span class="notif-line"><b>{{ item.actorName }}</b> {{ notificationText(item) }}</span>
                <small>{{ relativeTime(item.createdAt, now) }}</small>
              </span>
            </button>
          </template>
        </div>
      </section>
    </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.notif { position: relative; flex: 0 0 auto; }
.notif-bell { position: relative; display: grid; width: 38px; height: 38px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: #19382f; background: transparent; cursor: pointer; transition: background .16s ease; }
.notif-bell:hover, .notif-bell--on { background: #e8f1dc; }
.notif-bell svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.notif-badge { position: absolute; top: 1px; right: -1px; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px; color: #fff; background: #d65b54; font: 700 10px/17px 'DM Sans', sans-serif; text-align: center; }

.notif-panel { position: fixed; z-index: 60; display: flex; flex-direction: column; overflow: hidden; border: 1px solid #dfe6dc; border-radius: 8px; color: #23332d; background: #fff; box-shadow: 0 14px 40px rgba(25,56,47,.18); }
.notif--desktop .notif-panel { top: 20px; left: 262px; width: 380px; max-height: min(560px, calc(100svh - 40px)); }
.notif-panel--mobile { inset: 0; z-index: 200; width: 100%; height: 100dvh; max-height: none; border: 0; border-radius: 0; box-shadow: none; }
.notif-panel--mobile .notif-head { padding: max(12px, env(safe-area-inset-top)) 12px 12px 8px; }
.notif-panel--mobile .notif-head strong { flex: 1; font-size: 17px; }
.notif-back { display: grid; flex: 0 0 auto; width: 40px; height: 40px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: #19382f; background: transparent; cursor: pointer; }
.notif-back:active { background: #e8f1dc; }
.notif-back svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2.2; }
.notif-panel--mobile .notif-scroll { flex: 1; padding-bottom: env(safe-area-inset-bottom); }
.notif-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; border-bottom: 1px solid #edf1ea; }
.notif-head strong { color: #19382f; font: 600 15px 'Space Grotesk', sans-serif; }
.notif-link { padding: 0; border: 0; color: #2f6b4a; background: none; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.notif-link:hover { text-decoration: underline; }
.notif-scroll { overflow-y: auto; overscroll-behavior: contain; }
.notif-group { margin: 0; padding: 10px 16px 4px; color: #7d8b81; font: 700 11px 'DM Sans', sans-serif; letter-spacing: .08em; text-transform: uppercase; }

.notif-item { display: flex; width: 100%; align-items: flex-start; gap: 12px; padding: 12px 16px; border: 0; color: inherit; background: transparent; font: inherit; text-align: left; cursor: pointer; }
.notif-item:hover { background: #f7faf4; }
.notif-item--unread { background: #f3f9e8; }
.notif-ico { display: grid; flex: 0 0 auto; width: 36px; height: 36px; place-items: center; border-radius: 50%; color: #19382f; background: #e8f1dc; font-size: 15px; font-weight: 700; }
.notif-ico[data-t="like"] { color: #c2384f; background: #fde6ea; }
.notif-ico[data-t="comment"] { background: #e3eefb; }
.notif-ico[data-t="follow"] { color: #1f5a45; background: #dff1e7; font-size: 18px; }
.notif-ico[data-t="group"] { color: #8a5a00; background: #fbefd2; }
.notif-ico[data-t="staffmsg"], .notif-ico[data-t="staff"] { color: #19382f; background: #c9ef74; }
.notif-txt { display: grid; min-width: 0; flex: 1; gap: 3px; }
.notif-line { font-size: 13.5px; line-height: 1.4; overflow-wrap: anywhere; }
.notif-txt small { color: #7d8b81; font-size: 11.5px; }
.notif-dot { align-self: center; flex: 0 0 auto; width: 9px; height: 9px; border-radius: 50%; background: #3f9b5f; }
.notif-empty { display: grid; justify-items: center; gap: 4px; padding: 34px 24px; text-align: center; }
.notif-empty span { font-size: 30px; }
.notif-empty strong { color: #19382f; font: 600 15px 'Space Grotesk', sans-serif; }
.notif-empty p { margin: 0; color: #68756e; font-size: 13px; line-height: 1.5; }

.notif-page-enter-active, .notif-page-leave-active { transition: transform .22s ease; }
.notif-page-enter-from, .notif-page-leave-to { transform: translateX(100%); }
.notif-pop-enter-active, .notif-pop-leave-active { transition: opacity .18s ease, transform .18s ease; }
.notif-pop-enter-from, .notif-pop-leave-to { opacity: 0; transform: translateY(-6px); }
@media (prefers-reduced-motion: reduce) { .notif-pop-enter-active, .notif-pop-leave-active, .notif-page-enter-active, .notif-page-leave-active { transition: none; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .notif-bell { color: #f4f6ff; }
html[data-theme="dark"] .notif-bell:hover { background: #1a1d29; }
html[data-theme="dark"] .notif-bell--on { background: #1a1d29; }
html[data-theme="dark"] .notif-panel { border: 1px solid #2a2e40; color: #f4f6ff; box-shadow: 0 14px 40px rgba(0,0,0,0.36); }
html[data-theme="dark"] .notif-back { color: #f4f6ff; }
html[data-theme="dark"] .notif-back:active { background: #1a1d29; }
html[data-theme="dark"] .notif-head { border-bottom: 1px solid #2a2e40; }
html[data-theme="dark"] .notif-head strong { color: #f4f6ff; }
html[data-theme="dark"] .notif-link { color: #aab5ff; }
html[data-theme="dark"] .notif-group { color: #9097b5; }
html[data-theme="dark"] .notif-item--unread { background: #1a1d29; }
html[data-theme="dark"] .notif-ico { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .notif-ico[data-t="follow"] { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .notif-ico[data-t="staffmsg"] { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .notif-ico[data-t="staff"] { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .notif-txt small { color: #9097b5; }
html[data-theme="dark"] .notif-dot { background: #46519a; }
html[data-theme="dark"] .notif-empty strong { color: #f4f6ff; }
html[data-theme="dark"] .notif-empty p { color: #c9cee4; }
</style>

<style>
html[data-theme="dark"] .notif-bell { color: #f4f6ff; }
html[data-theme="dark"] .notif-bell:hover, html[data-theme="dark"] .notif-bell--on { background: #232a55; }
html[data-theme="dark"] .notif-panel { border-color: #2a2e40; color: #f4f6ff; background: #11131c; box-shadow: 0 14px 40px rgba(0,0,0,.5); }
html[data-theme="dark"] .notif-head { border-bottom-color: #2a2e40; }
html[data-theme="dark"] .notif-back { color: #f4f6ff; }
html[data-theme="dark"] .notif-back:active { background: #232a55; }
html[data-theme="dark"] .notif-head strong, html[data-theme="dark"] .notif-empty strong { color: #f4f6ff; }
html[data-theme="dark"] .notif-link { color: #8b9bff; }
html[data-theme="dark"] .notif-group, html[data-theme="dark"] .notif-txt small { color: #9097b5; }
html[data-theme="dark"] .notif-empty p { color: #9097b5; }
html[data-theme="dark"] .notif-item:hover { background: #1a1d29; }
html[data-theme="dark"] .notif-item--unread { background: #1a1d29; }
html[data-theme="dark"] .notif-ico { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .notif-ico[data-t="like"] { color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .notif-ico[data-t="comment"] { background: #243a52; }
html[data-theme="dark"] .notif-ico[data-t="follow"] { color: #5fdca3; background: #0e3023; }
html[data-theme="dark"] .notif-ico[data-t="group"] { color: #ffc561; background: #36270c; }
</style>
