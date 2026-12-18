<script setup>
// Un cercle : on rejoint, on discute entre fans. Un message peut être marqué « spoiler » :
// il reste caché pour les autres tant qu'ils ne touchent pas pour le lire.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import ReportDialog from "../components/ReportDialog.vue";
import { fetchMedia, resolveRootId } from "../services/animeService";
import { blockedIds } from "../services/blockedMembers";
import {
  MESSAGE_MAX, circleIdFor, countMembers, deleteCircleMessage, getCircle, isMember,
  joinCircle, leaveCircle, sendCircleMessage, subscribeCircleMessages,
} from "../services/circleService";
import { useUserStore } from "../stores/userStore";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const uid = computed(() => userStore.user?.uid || "");
const pseudo = computed(() => userStore.getProfile().pseudo || "Membre");

const kind = computed(() => (route.params.kind === "manga" ? "manga" : "anime"));
// Un seul cercle par série : on ouvre celui de la première saison, même si on arrive par la saison 2 ou 3.
const mediaId = ref(Number(route.params.mediaId));
const circleId = computed(() => circleIdFor(kind.value, mediaId.value));

const media = ref(null);
const member = ref(false);
const members = ref(null);
const messages = ref([]);
const loading = ref(true);
const busy = ref(false);
const error = ref("");
const text = ref("");
const spoiler = ref(false);
const revealed = ref(new Set());
const feed = ref(null);
const reportTarget = ref(null);
const openMenu = ref("");
let stopMessages;

const COLORS = ["#ff3d81", "#ff9a3d", "#17c3d9", "#8f6bd0", "#2ec27e", "#e0559b"];
const colorOf = value => COLORS[[...String(value)].reduce((total, char) => total + char.charCodeAt(0), 0) % COLORS.length];
const shown = computed(() => messages.value.filter(message => !blockedIds.value.includes(message.authorId)));
const left = computed(() => MESSAGE_MAX - text.value.length);

const explain = failure => {
  if (failure?.code === "permission-denied") {
    return "Action refusée. Les cercles demandent une adresse e-mail confirmée, et ils ne sont peut-être pas encore ouverts sur ce site.";
  }
  if (failure?.code === "unavailable") return "Connexion impossible pour le moment. Réessaie dans un instant.";
  return "Quelque chose n’a pas marché. Réessaie.";
};

const scrollDown = async () => { await nextTick(); if (feed.value) feed.value.scrollTop = feed.value.scrollHeight; };

const listen = () => {
  stopMessages?.();
  stopMessages = subscribeCircleMessages(circleId.value, list => { messages.value = list; scrollDown(); }, failure => {
    console.error("Circle messages error", failure);
    error.value = explain(failure);
  });
};

const refreshCount = async () => {
  try { members.value = await countMembers(circleId.value); } catch { members.value = null; }
};

const load = async () => {
  loading.value = true;
  error.value = "";
  try {
    mediaId.value = await resolveRootId(kind.value, Number(route.params.mediaId));
    const existing = await getCircle(circleId.value);
    if (existing) media.value = { title: existing.title, cover: existing.cover, id: existing.mediaId, kind: existing.kind };
    else {
      const found = await fetchMedia(kind.value, mediaId.value);
      if (!found) { error.value = "Ce cercle n’existe pas."; return; }
      media.value = { title: found.title.romaji, cover: found.coverImage.large, id: found.id, kind: found.kind };
    }
    member.value = await isMember(uid.value, circleId.value);
    await refreshCount();
    if (member.value) listen();
  } catch (failure) {
    console.error("Circle load error", failure);
    error.value = explain(failure);
  } finally {
    loading.value = false;
  }
};

const join = async () => {
  if (busy.value || !media.value) return;
  busy.value = true;
  error.value = "";
  try {
    await joinCircle(uid.value, { kind: kind.value, id: mediaId.value, title: media.value.title, cover: media.value.cover });
    member.value = true;
    listen();
    refreshCount();
  } catch (failure) {
    console.error("Circle join error", failure);
    error.value = explain(failure);
  } finally {
    busy.value = false;
  }
};

const leave = async () => {
  if (busy.value || !window.confirm("Quitter ce cercle ? Tes messages restent visibles par les membres.")) return;
  busy.value = true;
  try {
    stopMessages?.();
    await leaveCircle(uid.value, circleId.value);
    member.value = false;
    messages.value = [];
    refreshCount();
  } catch (failure) {
    console.error("Circle leave error", failure);
    error.value = explain(failure);
  } finally {
    busy.value = false;
  }
};

const send = async () => {
  const value = text.value.trim();
  if (!value || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await sendCircleMessage({ circleId: circleId.value, uid: uid.value, name: pseudo.value, text: value, spoiler: spoiler.value });
    text.value = "";
    spoiler.value = false;
  } catch (failure) {
    console.error("Circle send error", failure);
    error.value = explain(failure);
  } finally {
    busy.value = false;
  }
};

const reveal = id => { revealed.value = new Set([...revealed.value, id]); };
const isHidden = message => message.spoiler && message.authorId !== uid.value && !revealed.value.has(message.id);
const remove = async message => {
  openMenu.value = "";
  try { await deleteCircleMessage(circleId.value, message.id); } catch (failure) { error.value = explain(failure); }
};
const report = message => {
  openMenu.value = "";
  reportTarget.value = { type: "circle", id: `${circleId.value}_${message.id}`, ownerId: message.authorId, label: "ce message" };
};
const back = () => { if (window.history.length > 1) router.back(); else router.push("/communaute"); };

onMounted(load);
onBeforeUnmount(() => stopMessages?.());
</script>

<template>
  <main class="social-page cz cz-roompage">
    <div class="cz-aura" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="cz-room">
      <header class="cz-room-head">
        <button type="button" class="cz-back" aria-label="Retour" @click="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <img v-if="media?.cover" :src="media.cover" alt="" width="46" height="46" />
        <div>
          <strong>{{ media?.title || "Cercle" }}</strong>
          <small v-if="members !== null">{{ members }} membre{{ members > 1 ? "s" : "" }} · {{ kind === "manga" ? "Manga" : "Animé" }}</small>
        </div>
        <button v-if="member" type="button" class="cz-btn cz-btn--sm" :disabled="busy" @click="leave">Quitter</button>
        <button v-else-if="media" type="button" class="cz-btn cz-btn--go cz-btn--sm" :disabled="busy" @click="join">{{ busy ? "…" : "Rejoindre" }}</button>
      </header>

      <p v-if="error" class="cz-error" role="alert" style="margin: 10px 14px 0">{{ error }}</p>

      <div v-if="loading" class="cz-feed" aria-busy="true"><div class="cz-sk" style="height: 54px; width: 60%"></div><div class="cz-sk" style="height: 54px; width: 45%"></div></div>

      <div v-else-if="!member" class="cz-feed">
        <p class="cz-msg" style="margin: auto">Rejoins ce cercle pour lire les messages et parler avec les autres fans.<br />Tu peux le quitter quand tu veux.</p>
      </div>

      <template v-else>
        <div ref="feed" class="cz-feed" aria-live="polite">
          <p v-if="!shown.length" class="cz-msg" style="margin: auto">Personne n’a encore écrit ici. Lance la conversation !</p>
          <div v-for="message in shown" :key="message.id" class="cz-msgrow" :class="{ 'cz-msgrow--me': message.authorId === uid }">
            <span v-if="message.authorId !== uid" class="cz-av" :style="{ background: colorOf(message.authorId) }" aria-hidden="true">{{ (message.authorName || "?")[0] }}</span>
            <button v-if="isHidden(message)" type="button" class="cz-hidden" @click="reveal(message.id)">
              <svg viewBox="0 0 24 24" aria-hidden="true" style="width: 16px; height: 16px"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              Spoiler — touche pour voir
            </button>
            <div v-else class="cz-bubble">
              <b>{{ message.authorId === uid ? "Moi" : message.authorName }}<span v-if="message.spoiler" class="cz-spoil-tag">Spoiler</span>
                <button type="button" class="cz-more" :aria-expanded="openMenu === message.id" @click="openMenu = openMenu === message.id ? '' : message.id">⋯</button>
              </b>
              {{ message.text }}
              <span v-if="openMenu === message.id" style="display: flex; gap: 10px; margin-top: 6px">
                <button v-if="message.authorId === uid" type="button" class="cz-more" @click="remove(message)">Supprimer</button>
                <button v-else type="button" class="cz-more" @click="report(message)">Signaler</button>
              </span>
            </div>
          </div>
        </div>
        <p class="cz-note">Pas de photos ni de liens vers des scans piratés. Sois sympa : on est là pour partager sa passion.</p>
        <form class="cz-compose" @submit.prevent="send">
          <button type="button" class="cz-spoil-btn" :aria-pressed="spoiler" aria-label="Marquer le message comme spoiler" @click="spoiler = !spoiler">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>Spoiler
          </button>
          <input v-model="text" type="text" :maxlength="MESSAGE_MAX" placeholder="Écris un message…" autocomplete="off" aria-label="Ton message" :aria-describedby="left < 60 ? 'cz-left' : undefined" />
          <button type="submit" class="cz-send" aria-label="Envoyer" :disabled="busy || !text.trim()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 17-3-7z" /></svg></button>
        </form>
        <p v-if="left < 60" id="cz-left" class="cz-note" style="padding-top: 0">{{ left }} caractères restants</p>
      </template>
    </div>
    <ReportDialog :target="reportTarget" @close="reportTarget = null" />
  </main>
</template>

<style scoped>
.cz-roompage { width: min(100%, 860px); margin: 0 auto; padding-bottom: 30px; }
</style>
