<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { markReplySeen, markStaffMessageRead, sendMemberReply, sendSupportMessage, subscribeMyRequests, subscribeMySanction, subscribeStaffMessages, SUPPORT_MESSAGE_MIN } from "../services/supportService";
import { useUserStore } from "../stores/userStore";
import { buildEntries, countUnread, filterEntries, sanctionState, STAGES, suspensionProgress } from "../utils/staffInbox";

// Une seule page pour lire tout ce qui concerne le staff : demandes, messages et sanctions.
// On y répond dans la conversation ; un nouveau message au staff s'écrit depuis Paramètres, Aide.
const userStore = useUserStore();
const router = useRouter();
const route = useRoute();
const uid = userStore.user?.uid;
const REPLY_MAX = 850; // le rappel du message du staff est ajouté en plus, la limite totale reste 1000

const TABS = [
  { id: "request", label: "Mes demandes" },
  { id: "staff", label: "Messages du staff" },
  { id: "sanction", label: "Sanctions" },
];
// Icônes au trait (grille 24).
const ICONS = {
  back: "M15 5l-7 7 7 7",
  bug: "M12 7a4 4 0 0 1 4 4v4a4 4 0 0 1-8 0v-4a4 4 0 0 1 4-4zM9 7a3 3 0 0 1 6 0M4 12h4M16 12h4M5 19l3-3M19 19l-3-3M5 6l3 3M19 6l-3 3",
  question: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01",
  talk: "M4 5h16v11H9l-5 4z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  check: "M5 13l4 4 10-10",
  cross: "M7 7l10 10M17 7L7 17",
  send: "M5 12h14M13 6l6 6-6 6",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
};
const iconOf = entry => (entry.type === "sanction" || entry.category === "appeal" ? "shield" : entry.category === "bug" ? "bug" : entry.category === "question" ? "question" : "talk");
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
const unread = id => countUnread(entries.value, id);
const tabIndex = computed(() => TABS.findIndex(item => item.id === tab.value));

// « Mes demandes » : la réponse pas encore lue en grand, puis les demandes en cours, puis les terminées.
const news = computed(() => (tab.value === "request" ? visible.value.find(entry => entry.unread) || null : null));
const groups = computed(() => {
  if (tab.value !== "request") return [{ id: tab.value, label: tab.value === "sanction" && visible.value.length ? "Messages reçus" : "", list: visible.value }];
  const rest = visible.value.filter(entry => entry !== news.value);
  return [
    { id: "open", label: "En cours", list: rest.filter(entry => entry.stage < 3) },
    { id: "done", label: "Terminées", list: rest.filter(entry => entry.stage === 3) },
  ].filter(group => group.list.length);
});

const state = computed(() => sanctionState(sanction.value));
const banned = computed(() => Boolean(state.value) && sanction.value?.kind === "banned");
const progress = computed(() => suspensionProgress(sanction.value));

const toDate = value => (value?.toDate ? value.toDate() : value instanceof Date ? value : null);
const dayLabel = value => {
  const d = toDate(value);
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "Aujourd’hui";
};
const timeLabel = value => {
  const d = toDate(value);
  return d ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "À l’instant";
};
const shortDate = value => {
  const d = toDate(value);
  if (!d) return "À l’instant";
  return d.toDateString() === new Date().toDateString() ? timeLabel(value) : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};
const longDay = ms => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
// Un séparateur de date à chaque changement de jour dans la conversation.
const bubbles = computed(() => (opened.value?.thread || []).map((message, index, list) => ({
  ...message,
  day: index === 0 || dayLabel(message.at) !== dayLabel(list[index - 1].at) ? dayLabel(message.at) : "",
})));

// ---- Répondre, directement en bas de la conversation ----
const draft = ref("");
const sending = ref(false);
const sendError = ref("");
const sentKey = ref(null);
const canSend = computed(() => draft.value.trim().length >= SUPPORT_MESSAGE_MIN && !sending.value);
watch(openKey, () => { draft.value = ""; sendError.value = ""; sentKey.value = null; });

// Répondre à la réponse du staff : le message rejoint la même conversation. Répondre à un message du staff (sanction, merci…) :
// nouveau message au staff qui rappelle ce à quoi on répond.
const submit = async () => {
  const entry = opened.value;
  if (!entry || !canSend.value) return;
  const message = draft.value.trim();
  sending.value = true;
  sendError.value = "";
  try {
    if (entry.linked) {
      await sendMemberReply(entry.id, message, entry.moreThread);
    } else {
      const flat = String(entry.quote || "").replace(/\s+/g, " ").trim();
      const quote = flat ? `En réponse à « ${flat.slice(0, 80)}${flat.length > 80 ? "…" : ""} » :\n\n` : "";
      // Sanction terminée : la réponse redevient un message ordinaire.
      const category = entry.replyCategory === "appeal" && !state.value ? "other" : entry.replyCategory || "other";
      await sendSupportMessage({ category, message: quote + message, pseudo: userStore.user?.pseudo });
      sentKey.value = entry.key;
    }
    draft.value = "";
  } catch (error) {
    sendError.value = error?.message || "Impossible d’envoyer ton message. Réessaie dans un instant.";
  } finally {
    sending.value = false;
  }
};

// Ouvrir un message = l'avoir lu : la pastille disparaît.
const open = async entry => {
  openKey.value = entry.key;
  if (entry.unread) {
    if (entry.source === "request") markReplySeen(entry.id).catch(() => {});
    else markStaffMessageRead(uid, entry.id).catch(() => {});
  }
  await nextTick();
  if (window.matchMedia("(max-width: 1000px)").matches) window.scrollTo({ top: 0 });
};
const pick = id => { tab.value = id; openKey.value = null; };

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
</script>

<template>
  <main class="inbox-page">
    <section class="inbox" :class="{ 'has-open': opened }">
      <div class="list-pane">
        <header class="top">
          <button type="button" class="round" aria-label="Retour aux paramètres" @click="router.push('/parametres')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.back" /></svg>
          </button>
          <h1>Mes échanges avec le staff</h1>
        </header>

        <nav class="tabs" aria-label="Catégories">
          <i :style="{ transform: `translateX(${tabIndex * 100}%)` }" aria-hidden="true"></i>
          <button v-for="item in TABS" :key="item.id" type="button" :class="{ on: tab === item.id }" @click="pick(item.id)">
            {{ item.label }}<em v-if="unread(item.id)" :aria-label="`${unread(item.id)} non lu(s)`"></em>
          </button>
        </nav>

        <div :key="tab" class="scroll enter">
          <template v-if="tab === 'sanction'">
            <div v-if="state" class="sanction">
              <div class="sanction-top">
                <small>{{ banned ? "Compte banni" : "Compte suspendu" }}</small>
                <strong v-if="progress">{{ progress.days }} jour{{ progress.days > 1 ? "s" : "" }} {{ progress.days > 1 ? "restants" : "restant" }}</strong>
                <strong v-else>Sans fin</strong>
              </div>
              <template v-if="progress">
                <div class="bar" role="img" :aria-label="`Suspension écoulée à ${Math.round(progress.done * 100)} %`"><b :style="{ width: `${Math.max(3, progress.done * 100)}%` }"></b></div>
                <div class="range"><span>{{ longDay(progress.start) }}</span><span>{{ longDay(progress.until) }}</span></div>
              </template>
              <dl class="rights">
                <div class="yes"><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.check" /></svg>Possible</dt><dd>Lire, aimer, suivre, écrire au staff</dd></div>
                <div class="no"><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.cross" /></svg>Bloqué</dt><dd>Publier, commenter, messages, groupes</dd></div>
              </dl>
            </div>
            <div v-else class="calm">
              <span class="kind"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.check" /></svg></span>
              <strong>Aucune sanction</strong>
              <span>Tout va bien sur ton compte.</span>
            </div>
          </template>

          <button v-if="news" type="button" class="hero" @click="open(news)">
            <small>Nouvelle réponse du staff</small>
            <strong>{{ news.title }}</strong>
            <p>{{ news.thread[news.thread.length - 1].text }}</p>
            <span>{{ news.canReply ? "Lire et répondre" : "Lire" }}</span>
          </button>

          <template v-for="group in groups" :key="group.id">
            <p v-if="group.label" class="group">{{ group.label }}</p>
            <button v-for="entry in group.list" :key="entry.key" type="button" class="card" :class="{ unread: entry.unread, on: openKey === entry.key }" @click="open(entry)">
              <span class="row">
                <span class="kind"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[iconOf(entry)]" /></svg></span>
                <span class="body"><strong>{{ entry.title }}</strong><span>{{ entry.thread[entry.thread.length - 1].text }}</span></span>
                <time>{{ shortDate(entry.at) }}</time>
              </span>
              <template v-if="entry.stage">
                <span class="track" aria-hidden="true"><b v-for="(label, index) in STAGES" :key="label" :class="{ done: index < entry.stage }"></b></span>
                <span class="step"><span>{{ entry.stageLabel }}</span><span v-if="entry.thread.length > 1">{{ entry.thread.length }} messages</span></span>
              </template>
            </button>
          </template>

          <p v-if="!loaded && !visible.length" class="empty">Chargement…</p>
          <div v-else-if="!visible.length && tab === 'request'" class="empty">
            <strong>Aucune demande</strong>
            <span>Pour écrire au staff, va dans Paramètres, puis Aide.</span>
          </div>
          <div v-else-if="!visible.length && tab === 'staff'" class="empty">
            <strong>Aucun message du staff</strong>
            <span>Ses messages arriveront ici.</span>
          </div>
        </div>
      </div>

      <article v-if="opened" :key="opened.key" class="detail enter">
        <header class="top">
          <button type="button" class="round back" aria-label="Retour" @click="openKey = null">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.back" /></svg>
          </button>
          <div><h2>{{ opened.title }}</h2><p>Avec le staff Cerclia</p></div>
        </header>

        <ol v-if="opened.stage" class="stages">
          <li v-for="(label, index) in STAGES" :key="label" :class="{ done: index < opened.stage }">{{ label }}</li>
        </ol>

        <div class="thread">
          <template v-for="(msg, index) in bubbles" :key="index">
            <p v-if="msg.day" class="day">{{ msg.day }}</p>
            <div class="msg" :class="msg.from">
              <span v-if="msg.from === 'staff'" class="who" aria-hidden="true">c</span>
              <div class="bubble">
                <span class="sr">{{ msg.from === "me" ? "Toi" : "Le staff" }} :</span>
                <p>{{ msg.text }}</p>
                <time>{{ timeLabel(msg.at) }}</time>
              </div>
            </div>
          </template>
        </div>

        <footer class="foot">
          <p v-if="sentKey === opened.key" class="note" role="status">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.check" /></svg>
            Message envoyé. Tu le retrouves dans « Mes demandes ».
          </p>
          <form v-else-if="opened.canReply" @submit.prevent="submit">
            <div v-if="opened.quickReplies?.length" class="chips">
              <button v-for="reply in opened.quickReplies" :key="reply" type="button" @click="draft = reply">{{ reply }}</button>
            </div>
            <div class="compose">
              <textarea v-model="draft" rows="1" :maxlength="REPLY_MAX" placeholder="Ta réponse" aria-label="Ta réponse" :disabled="sending"></textarea>
              <button type="submit" class="send" aria-label="Envoyer" :disabled="!canSend">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.send" /></svg>
              </button>
            </div>
            <p v-if="sendError" class="hint error" role="alert">{{ sendError }}</p>
            <p v-else-if="draft && !canSend && !sending" class="hint">{{ SUPPORT_MESSAGE_MIN }} caractères minimum</p>
          </form>
          <p v-else-if="opened.waitNote || opened.stage === 3" class="note">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="opened.stage === 3 ? ICONS.check : ICONS.clock" /></svg>
            {{ opened.waitNote || "Cette discussion est terminée." }}
          </p>
        </footer>
      </article>
      <article v-else class="detail empty-detail">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.talk" /></svg>
        <p>Choisis un message pour le lire</p>
      </article>
    </section>
  </main>
</template>

<style scoped>
.inbox-page { --page: #f4f6f1; --card: #fff; --raised: #e9ede5; --line: #e2e7dd; --text: #15251e; --soft: #4b5a52; --muted: #6d7b73; --mine: #c9ef74; --mine-text: #19382f; --accent: #5f9420; --red: #a3402f; --redbg: #fbe9e4; width: min(100%, 1060px); margin: 0 auto; color: var(--text); font-family: 'DM Sans', sans-serif; }
.inbox { display: grid; grid-template-columns: minmax(320px, 400px) minmax(0, 1fr); height: min(80svh, 780px); overflow: hidden; border: 1px solid var(--line); border-radius: 24px; background: var(--page); }
.list-pane, .detail { display: flex; min-width: 0; min-height: 0; flex-direction: column; }
.list-pane { border-right: 1px solid var(--line); }
button { -webkit-tap-highlight-color: transparent; }
button:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.top { display: flex; align-items: center; gap: 10px; padding: 16px 16px 12px; }
.top h1 { margin: 0; color: var(--text); font: 600 20px/1.2 'Space Grotesk', sans-serif; }
.top h2 { margin: 0; color: var(--text); font: 600 17px/1.2 'Space Grotesk', sans-serif; }
.top p { margin: 2px 0 0; color: var(--muted); font-size: 12px; }
.round { display: grid; width: 36px; height: 36px; flex: none; place-items: center; border: 0; border-radius: 12px; color: var(--text); background: var(--card); cursor: pointer; }

.tabs { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); margin: 0 16px 16px; padding: 4px; border-radius: 14px; background: var(--raised); }
.tabs i { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 8px) / 3); border-radius: 10px; background: var(--card); transition: transform .3s cubic-bezier(.22, 1, .36, 1); }
.tabs button { position: relative; min-width: 0; padding: 8px 2px; border: 0; color: var(--muted); background: none; font: 500 12px 'DM Sans', sans-serif; cursor: pointer; }
.tabs button.on { color: var(--text); font-weight: 600; }
.tabs em { position: absolute; top: 2px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }

.scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 16px 20px; }
.hero { display: block; width: 100%; margin-bottom: 20px; padding: 16px; border: 0; border-radius: 20px; color: #19382f; background: #c9ef74; font: inherit; text-align: left; cursor: pointer; }
.hero small { display: block; font-size: 12px; }
.hero strong { display: block; margin: 6px 0 2px; font: 600 18px/1.3 'Space Grotesk', sans-serif; }
.hero p { display: -webkit-box; overflow: hidden; margin: 0 0 14px; font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.hero span { display: inline-block; padding: 8px 14px; border-radius: 10px; color: #ecf2ec; background: #19382f; font-size: 13px; font-weight: 600; }
.group { margin: 0 4px 8px; color: var(--muted); font-size: 12px; }
.card { display: block; width: 100%; margin-bottom: 10px; padding: 14px; border: 1px solid transparent; border-radius: 18px; color: var(--text); background: var(--card); font: inherit; text-align: left; cursor: pointer; }
.card.on { border-color: var(--accent); }
.row { display: flex; align-items: center; gap: 12px; }
.kind { display: grid; width: 40px; height: 40px; flex: none; place-items: center; border-radius: 12px; background: var(--raised); }
.body { display: grid; min-width: 0; flex: 1; }
.body strong { font-size: 15px; font-weight: 600; }
.body span { overflow: hidden; color: var(--muted); font-size: 13px; white-space: nowrap; text-overflow: ellipsis; }
.card.unread .body span { color: var(--text); font-weight: 600; }
.row time { align-self: flex-start; flex: none; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.track { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-top: 14px; }
.track b { height: 4px; border-radius: 2px; background: var(--raised); }
.track b.done { background: var(--accent); }
.step { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; color: var(--muted); font-size: 12px; }
.step span:first-child { color: var(--text); font-weight: 500; }

.sanction { margin-bottom: 16px; padding: 14px 16px; border-radius: 16px; background: var(--redbg); }
.sanction-top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; }
.sanction small { color: var(--red); font-size: 12px; font-weight: 600; }
.sanction-top strong { font: 600 18px 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; }
.bar { height: 5px; margin: 10px 0 4px; overflow: hidden; border-radius: 3px; background: var(--card); }
.bar b { display: block; height: 100%; border-radius: 3px; background: var(--red); }
.range { display: flex; justify-content: space-between; color: var(--muted); font-size: 11px; }
.rights { display: grid; gap: 4px; margin: 12px 0 0; padding-top: 10px; border-top: 1px solid var(--line); font-size: 12px; line-height: 1.45; }
.rights div { display: flex; align-items: center; gap: 8px; }
.rights dt { display: flex; width: 76px; flex: none; align-items: center; gap: 4px; font-weight: 600; }
.rights dd { margin: 0; color: var(--soft); }
.rights svg { width: 14px; height: 14px; }
.rights .yes svg { color: var(--accent); }
.rights .no svg { color: var(--red); }
.calm, .empty { display: grid; justify-items: center; gap: 8px; margin: 0; padding: 36px 20px; color: var(--muted); font-size: 14px; text-align: center; }
.calm strong, .empty strong { color: var(--text); font-weight: 600; }
.calm .kind { width: 56px; height: 56px; border-radius: 18px; color: #19382f; background: #c9ef74; }

.stages { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin: 0 16px 12px; padding: 12px; border-radius: 16px; background: var(--card); list-style: none; }
.stages li { display: grid; gap: 6px; color: var(--muted); font-size: 12px; text-align: center; }
.stages li::before { content: ""; height: 4px; border-radius: 2px; background: var(--raised); }
.stages li.done { color: var(--text); }
.stages li.done::before { background: var(--accent); }
.thread { flex: 1; min-height: 0; overflow-y: auto; padding: 0 16px 12px; }
.day { margin: 8px 0 12px; color: var(--muted); font-size: 12px; text-align: center; }
.msg { display: flex; align-items: flex-end; gap: 8px; margin-bottom: 10px; }
.msg.me { justify-content: flex-end; }
.who { display: grid; width: 28px; height: 28px; flex: none; place-items: center; border-radius: 9px; color: #19382f; background: #c9ef74; font: 600 15px 'Space Grotesk', sans-serif; }
.bubble { max-width: min(78%, 520px); padding: 10px 14px; border-radius: 18px 18px 18px 6px; background: var(--card); }
.me .bubble { border-radius: 18px 18px 6px 18px; color: var(--mine-text); background: var(--mine); }
.bubble p { margin: 0; font-size: 15px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.bubble time { display: block; margin-top: 2px; font-size: 11px; opacity: .65; }
.foot { padding: 10px 12px 14px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.chips button { padding: 6px 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: var(--card); font: 500 13px 'DM Sans', sans-serif; cursor: pointer; }
.compose { display: flex; align-items: flex-end; gap: 8px; padding: 6px; border-radius: 18px; background: var(--card); }
.compose textarea { min-width: 0; max-height: 140px; flex: 1; padding: 9px 10px; border: 0; color: var(--text); background: transparent; font: 15px/1.45 'DM Sans', sans-serif; resize: none; field-sizing: content; }
.send { display: grid; width: 40px; height: 40px; flex: none; place-items: center; border: 0; border-radius: 13px; color: #19382f; background: #c9ef74; cursor: pointer; }
.send:disabled { opacity: .45; cursor: not-allowed; }
.hint { margin: 6px 6px 0; color: var(--muted); font-size: 12px; }
.hint.error { color: var(--red); }
.note { display: flex; align-items: center; gap: 10px; margin: 0; padding: 12px 14px; border-radius: 16px; color: var(--muted); background: var(--card); font-size: 13px; line-height: 1.45; }
.empty-detail { align-items: center; justify-content: center; gap: 8px; color: var(--muted); }
.empty-detail svg { width: 32px; height: 32px; }
.empty-detail p { margin: 0; font-size: 14px; }
.enter { animation: enter .35s cubic-bezier(.22, 1, .36, 1); }
@keyframes enter { from { opacity: 0; transform: translateX(12px); } }
@media (prefers-reduced-motion: reduce) { .enter { animation: none; } .tabs i { transition: none; } }

/* Téléphone et tablette : une seule colonne, la liste ou la conversation. */
@media (max-width: 1000px) {
  .inbox { display: block; height: auto; overflow: visible; border: 0; border-radius: 0; background: transparent; }
  .list-pane { border-right: 0; }
  .scroll, .thread { overflow: visible; }
  .inbox.has-open .list-pane, .inbox:not(.has-open) .detail { display: none; }
  .detail { min-height: calc(100svh - 180px); }
  .foot { position: sticky; bottom: 0; background: var(--page); }
  .top, .tabs, .stages { margin-left: 0; margin-right: 0; }
  .top { padding-left: 0; padding-right: 0; }
  .scroll, .thread, .foot { padding-left: 0; padding-right: 0; }
}
/* Au-dessus de la barre du bas de l'application. */
@media (max-width: 760px) {
  .foot { bottom: calc(66px + env(safe-area-inset-bottom)); }
}
@media (min-width: 1001px) {
  .back { display: none; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .hero { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .hero span { background: #8b9bff; }
html[data-theme="dark"] .calm .kind { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .who { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .send { color: #07080d; background: #8b9bff; }
</style>

<style>
/* Mode sombre : mêmes écrans, seules les couleurs changent. */
html[data-theme="dark"] .inbox-page { --page: #07080d; --card: #11131c; --raised: #1a1d29; --line: #2a2e40; --text: #f4f6ff; --soft: #c9cee4; --muted: #9097b5; --mine: #232a55; --mine-text: #f4f6ff; --accent: #8b9bff; --red: #ff8296; --redbg: #3a1620; }
html[data-theme="dark"] .hero span { color: #f4f6ff; background: #07080d; }
</style>
