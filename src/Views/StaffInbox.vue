<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import StaffReplyDialog from "../components/StaffReplyDialog.vue";
import { markReplySeen, markStaffMessageRead, sendMemberReply, sendSupportMessage, subscribeMyRequests, subscribeMySanction, subscribeStaffMessages } from "../services/supportService";
import { useUserStore } from "../stores/userStore";
import { buildEntries, countUnread, filterEntries, sanctionState } from "../utils/staffInbox";

// Une seule page pour tout ce qui concerne le staff : demandes, réponses, messages et sanctions.
const userStore = useUserStore();
const router = useRouter();
const route = useRoute();
const replyOpen = ref(false);
const uid = userStore.user?.uid;

const TABS = [
  { id: "request", label: "Mes demandes", icon: "?" },
  { id: "staff", label: "Messages du staff", icon: "✉" },
  { id: "sanction", label: "Sanctions", icon: "!" },
];
const ICONS = { request: "?", staff: "✉", sanction: "!" };
const TYPE_LABEL = { request: "Ta demande", staff: "Le staff", sanction: "Sanction" };

const requests = ref([]);
const messages = ref([]);
const sanction = ref(null);
const loaded = ref(false);
const tab = ref("request");
const openKey = ref(null);
let stops = [];

onMounted(() => {
  if (!uid) return;
  stops = [
    subscribeMyRequests(uid, list => { requests.value = list; loaded.value = true; }, () => { loaded.value = true; }),
    subscribeStaffMessages(uid, list => { messages.value = list; }, () => {}),
    subscribeMySanction(uid, value => { sanction.value = value; }),
  ];
});
onBeforeUnmount(() => stops.forEach(stop => stop?.()));

const entries = computed(() => buildEntries(requests.value, messages.value));
const visible = computed(() => filterEntries(entries.value, tab.value));
const opened = computed(() => entries.value.find(entry => entry.key === openKey.value) || null);
const state = computed(() => sanctionState(sanction.value));
const unread = id => countUnread(entries.value, id);

const date = value => {
  const d = value?.toDate ? value.toDate() : null;
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "À l’instant";
};
const shortDate = value => {
  const d = value?.toDate ? value.toDate() : null;
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "À l’instant";
};

// Arrivée depuis une notification (`?open=`) : on ouvre directement le bon onglet et l'échange, une seule fois.
let arrivedOpen = false;
watch(entries, list => {
  const wanted = route.query.open;
  if (arrivedOpen || typeof wanted !== "string") return;
  const entry = list.find(item => item.key === wanted);
  if (!entry) return;
  arrivedOpen = true;
  tab.value = entry.type;
  open(entry);
});

// Ouvrir un message = l'avoir lu : la pastille rouge disparaît.
const open = entry => {
  openKey.value = entry.key;
  if (!entry.unread) return;
  if (entry.source === "request") markReplySeen(entry.id).catch(() => {});
  else markStaffMessageRead(uid, entry.id).catch(() => {});
};
const pick = id => { tab.value = id; openKey.value = null; };
// Répondre à la réponse du staff : le message rejoint la même conversation. Répondre à un message du staff (sanction, merci…) :
// nouveau message au staff qui rappelle ce à quoi on répond.
const sendReply = ({ message }) => {
  const entry = opened.value;
  if (entry?.linked) return sendMemberReply(entry.id, message, entry.moreThread);
  const flat = String(entry?.quote || "").replace(/\s+/g, " ").trim();
  const quote = flat ? `En réponse à « ${flat.slice(0, 80)}${flat.length > 80 ? "…" : ""} » :\n\n` : "";
  // Sanction terminée : la réponse redevient un message ordinaire.
  const category = entry?.replyCategory === "appeal" && !state.value ? "other" : entry?.replyCategory || "other";
  return sendSupportMessage({ category, message: quote + message, pseudo: userStore.user?.pseudo });
};
</script>

<template>
  <main class="inbox-page">
    <section class="inbox" :class="{ 'has-open': opened }">
      <aside class="side">
        <h1>Staff</h1>
        <p class="side-note">Tes demandes, les réponses et les messages du staff.</p>
        <nav class="tabs" aria-label="Trier les messages">
          <button v-for="entry in TABS" :key="entry.id" type="button" :class="{ on: tab === entry.id }" @click="pick(entry.id)">
            <span class="ico" aria-hidden="true">{{ entry.icon }}</span>
            <span class="lbl">{{ entry.label }}</span>
            <b v-if="unread(entry.id)" class="badge" :aria-label="`${unread(entry.id)} non lu(s)`">{{ unread(entry.id) }}</b>
          </button>
        </nav>
        <button type="button" class="write" @click="router.push('/parametres')">← Retour aux paramètres</button>
      </aside>

      <div class="list">
        <div class="list-head">
          <strong>{{ TABS.find(entry => entry.id === tab).label }}</strong>
          <span>{{ visible.length }} message{{ visible.length > 1 ? "s" : "" }}</span>
        </div>
        <p v-if="tab === 'sanction'" class="state" :class="state ? 'bad' : 'ok'">
          {{ state || "Aucune sanction en cours. Tout va bien." }}
        </p>
        <p v-if="!visible.length" class="empty">{{ loaded ? "Rien ici pour l’instant." : "Chargement…" }}</p>
        <button v-for="entry in visible" :key="entry.key" type="button" class="mail" :class="{ unread: entry.unread, on: openKey === entry.key }" @click="open(entry)">
          <span class="avatar" :class="entry.type" aria-hidden="true">{{ ICONS[entry.type] }}</span>
          <span class="mail-main">
            <span class="mail-top"><strong>{{ entry.title }}</strong><time>{{ shortDate(entry.at) }}</time></span>
            <span class="snip">{{ entry.snippet }}</span>
            <em class="tag" :class="entry.type">{{ TYPE_LABEL[entry.type] }}</em>
          </span>
          <span class="dot" :class="{ show: entry.unread }"></span>
        </button>
      </div>

      <article v-if="opened" class="detail">
        <button type="button" class="back" @click="openKey = null">← Retour</button>
        <header class="detail-head">
          <span class="avatar big" :class="opened.type" aria-hidden="true">{{ ICONS[opened.type] }}</span>
          <div><h2>{{ opened.title }}</h2><em class="tag" :class="opened.type">{{ TYPE_LABEL[opened.type] }}</em></div>
        </header>
        <div v-for="(msg, index) in opened.thread" :key="index" class="bubble" :class="msg.from">
          <small>{{ msg.from === "me" ? "Toi" : "Le staff" }} · {{ date(msg.at) }}</small>
          <p>{{ msg.text }}</p>
        </div>
        <button v-if="opened.canReply" type="button" class="reply-btn" @click="replyOpen = true">↩ Répondre</button>
        <p v-if="opened.waitNote" class="wait">{{ opened.waitNote }}</p>
      </article>
      <article v-else class="detail empty-detail"><p>✉<br />Choisis un message pour le lire.</p></article>
    </section>
    <StaffReplyDialog v-if="replyOpen && opened" :quote="opened.quote" :linked="opened.linked" :send="sendReply" @close="replyOpen = false" />
  </main>
</template>

<style scoped>
.inbox-page { width: min(100%, 1180px); margin: 0 auto; color: #23332d; font-family: 'DM Sans', sans-serif; }
.inbox { display: grid; grid-template-columns: 220px minmax(280px, 380px) minmax(0, 1fr); min-height: min(76vh, 760px); overflow: hidden; border: 1px solid #dfe6de; border-radius: 10px; background: #fff; box-shadow: 0 10px 30px rgba(25,56,47,.06); }
.side { display: flex; flex-direction: column; gap: 6px; padding: 20px 14px; border-right: 1px solid #e6ebe5; background: #f7faf5; }
.side h1 { margin: 0 6px; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.side-note { margin: 0 6px 12px; color: #718078; font-size: 12px; line-height: 1.45; }
.tabs { display: grid; gap: 2px; }
.tabs button { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 0; border-radius: 8px; color: #44544b; background: none; font: 600 14px 'DM Sans', sans-serif; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* Survol réservé à la souris : sur téléphone il restait allumé après le toucher. */
@media (hover: hover) { .tabs button:hover { background: #edf3ea; } }
.tabs button.on { color: #19382f; background: #e2eed7; }
.ico { display: grid; flex: none; width: 24px; height: 24px; place-items: center; border-radius: 6px; color: #4f7a5a; background: #fff; font-size: 13px; }
.lbl { flex: 1; }
.badge { padding: 1px 8px; border-radius: 10px; color: #fff; background: #d0594a; font-size: 11px; }
.write { margin-top: auto; padding: 11px; border: 0; border-radius: 8px; color: #fff; background: #2f5d43; font: 600 14px 'DM Sans', sans-serif; cursor: pointer; }
.list { overflow-y: auto; border-right: 1px solid #e6ebe5; }
.list-head { display: flex; align-items: baseline; justify-content: space-between; padding: 18px 18px 10px; color: #19382f; font-size: 15px; }
.list-head span { color: #8a978e; font-size: 12px; }
.state { margin: 0 14px 8px; padding: 10px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; line-height: 1.45; }
.state.ok { color: #3f6a2c; background: #eef7e2; }
.state.bad { color: #9a3d2d; background: #fbeae6; }
.empty { margin: 0; padding: 30px 16px; color: #8a978e; font-size: 13px; text-align: center; }
.mail { display: flex; width: 100%; align-items: flex-start; gap: 12px; padding: 14px 16px; border: 0; border-top: 1px solid #eef1ec; color: inherit; background: #fff; text-align: left; cursor: pointer; }
.mail:hover { background: #f7faf5; }
.mail.on { background: #eef6e6; box-shadow: inset 3px 0 0 #4f7a5a; }
.mail.unread strong, .mail.unread .snip { font-weight: 700; color: #19382f; }
.avatar { display: grid; flex: none; width: 36px; height: 36px; place-items: center; border-radius: 50%; font: 700 15px 'Space Grotesk', sans-serif; }
.avatar.big { width: 46px; height: 46px; font-size: 19px; }
.avatar.request, .tag.request { color: #2f6676; background: #e0f0f5; }
.avatar.staff, .tag.staff { color: #3f6a2c; background: #e6f3d6; }
.avatar.sanction, .tag.sanction { color: #9a3d2d; background: #fbe6e0; }
.dot { flex: none; width: 9px; height: 9px; margin-top: 6px; border-radius: 50%; background: transparent; }
.dot.show { background: #d0594a; }
.mail-main { display: grid; min-width: 0; flex: 1; gap: 4px; }
.mail-top { display: flex; align-items: baseline; gap: 8px; }
.mail-top strong { font-size: 14px; overflow-wrap: anywhere; }
.mail-top time { margin-left: auto; flex: none; color: #8a978e; font-size: 11px; }
.tag { width: fit-content; padding: 1px 8px; border-radius: 10px; font-size: 10px; font-style: normal; font-weight: 700; }
.snip { color: #66756c; font-size: 13px; overflow-wrap: anywhere; }
.detail { padding: 26px 32px; overflow-y: auto; }
.detail-head { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #e6ebe5; }
.detail-head h2 { margin: 0 0 4px; color: #19382f; font: 600 20px 'Space Grotesk', sans-serif; }
.empty-detail { display: grid; place-items: center; color: #9aa79f; font-size: 14px; text-align: center; }
.empty-detail p { margin: 0; font-size: 34px; line-height: 1.6; }
.back { display: none; margin-bottom: 12px; padding: 0; border: 0; color: #4f7a5a; background: none; font: 600 14px 'DM Sans', sans-serif; cursor: pointer; }
.bubble { max-width: 640px; margin-bottom: 14px; padding: 14px 16px; border-radius: 10px; background: #f1f4ef; }
.bubble.me { margin-left: auto; background: #e8f1f5; }
.bubble.staff { background: #eaf5dc; }
.bubble small { color: #5d7a56; font-size: 11px; font-weight: 700; }
.bubble.me small { color: #4a6f7d; }
.bubble p { margin: 7px 0 0; color: #23332d; font-size: 15px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.reply-btn { margin-top: 4px; padding: 10px 16px; border: 0; border-radius: 8px; color: #19382f; background: #c9ef74; font: 700 14px 'DM Sans', sans-serif; cursor: pointer; }
.wait { margin: 0; color: #8a978e; font-size: 13px; font-style: italic; }
@media (max-width: 1000px) {
  .inbox { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .side, .list, .detail { min-width: 0; }
  .side { padding: 14px; border-right: 0; border-bottom: 1px solid #e6ebe5; }
  .side h1 { margin: 0 0 6px; }
  .side-note { display: none; }
  /* Le retour aux paramètres passe en haut, petit, au-dessus du titre. */
  .write { order: -1; align-self: flex-start; margin: 0 0 8px; padding: 0; color: #2f5d43; background: none; font-size: 14px; }
  .tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .tabs button { min-width: 0; padding: 9px 10px; background: #fff; font-size: 13px; }
  .tabs button.on { background: #e2eed7; }
  .tabs button:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .lbl { min-width: 0; overflow-wrap: anywhere; }
  .list { border-right: 0; }
  .inbox.has-open .list, .inbox.has-open .side, .inbox:not(.has-open) .detail { display: none; }
  .detail { padding: 18px; }
  .back { display: block; }
}
</style>

<style>
html[data-theme="dark"] .inbox-page { color: #dfe8e1; }
html[data-theme="dark"] .inbox { border-color: #34423a; background: #18211c; box-shadow: none; }
html[data-theme="dark"] .inbox .side { border-color: #34423a; background: #1d2822; }
html[data-theme="dark"] .inbox .side h1, html[data-theme="dark"] .inbox .list-head, html[data-theme="dark"] .inbox .detail-head h2 { color: #e7eee8; }
html[data-theme="dark"] .inbox .tabs button { color: #c5d2c8; }
@media (hover: hover) { html[data-theme="dark"] .inbox .tabs button:hover { background: #26332b; } }
html[data-theme="dark"] .inbox .tabs button.on { color: #e7eee8; background: #2d4034; }
html[data-theme="dark"] .inbox .ico { color: #a9c98f; background: #18211c; }
html[data-theme="dark"] .inbox .list, html[data-theme="dark"] .inbox .detail-head { border-color: #34423a; }
html[data-theme="dark"] .inbox .mail { border-color: #26332b; background: #18211c; }
html[data-theme="dark"] .inbox .mail:hover { background: #202b25; }
html[data-theme="dark"] .inbox .mail.on { background: #25301f; }
html[data-theme="dark"] .inbox .mail.unread strong, html[data-theme="dark"] .inbox .mail.unread .snip { color: #f1f6f2; }
html[data-theme="dark"] .inbox .snip { color: #9fb0a5; }
html[data-theme="dark"] .inbox .avatar.request, html[data-theme="dark"] .inbox .tag.request { color: #9ed3e3; background: #20343b; }
html[data-theme="dark"] .inbox .avatar.staff, html[data-theme="dark"] .inbox .tag.staff { color: #b6d99b; background: #2a3a21; }
html[data-theme="dark"] .inbox .avatar.sanction, html[data-theme="dark"] .inbox .tag.sanction { color: #f0a998; background: #3d2622; }
html[data-theme="dark"] .inbox .state.ok { color: #b6d99b; background: #25331f; }
html[data-theme="dark"] .inbox .state.bad { color: #f0a998; background: #3d2622; }
html[data-theme="dark"] .inbox .bubble { color: #dfe8e1; background: #202b25; }
html[data-theme="dark"] .inbox .bubble.me { background: #1f323a; }
html[data-theme="dark"] .inbox .bubble.staff { background: #28381f; }
html[data-theme="dark"] .inbox .bubble p { color: #dfe8e1; }
/* Téléphone : les catégories restent foncées, une seule est allumée (celle choisie). */
@media (max-width: 1000px) {
  html[data-theme="dark"] .inbox .tabs button { background: #18211c; }
  html[data-theme="dark"] .inbox .tabs button.on { background: #3a5230; }
  html[data-theme="dark"] .inbox .write { color: #a9c98f; background: none; }
}
</style>
