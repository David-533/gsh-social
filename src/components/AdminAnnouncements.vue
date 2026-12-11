<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { deleteAnnouncement, publishAnnouncement, setAnnouncementLive, subscribeAnnouncements } from "../services/announcementService";
import { COLORS, TEXT_MAX, TITLE_MAX, adminList, today } from "../utils/announcements";

const docs = ref(null);
const color = ref("vert");
const title = ref("");
const text = ref("");
const endsAt = ref("");
const busy = ref(false);
const error = ref("");
const notice = ref("");
const confirmId = ref("");
let stop;

const example = computed(() => COLORS.find(item => item.id === color.value));
const list = computed(() => docs.value ? adminList(docs.value) : []);
const canPublish = computed(() => docs.value && title.value.trim() && text.value.trim() && !busy.value);

async function run(action, done) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    await action();
    notice.value = done;
  } catch (failure) {
    console.error("Announcement error", failure);
    error.value = failure.code === "permission-denied" ? "Accès refusé : la règle des annonces n’est pas encore en ligne, ou ce compte n’est pas admin." : "Action impossible. Vérifie ta connexion et réessaie.";
  } finally {
    busy.value = false;
  }
}

const publish = () => run(async () => {
  await publishAnnouncement({ title: title.value.trim(), text: text.value.trim(), color: color.value, endsAt: endsAt.value }, list.value);
  title.value = "";
  text.value = "";
  endsAt.value = "";
}, "Annonce publiée : les membres la voient maintenant.");

const toggle = item => run(() => setAnnouncementLive(item, !item.online, list.value), item.online ? "Annonce arrêtée." : "Annonce remise en ligne.");

function remove(item) {
  if (confirmId.value !== item.id) { confirmId.value = item.id; return; }
  confirmId.value = "";
  run(() => deleteAnnouncement(item), "Annonce supprimée.");
}

onMounted(() => {
  stop = subscribeAnnouncements(result => { docs.value = result; }, failure => {
    console.error("Announcements error", failure);
    error.value = "Impossible de lire les annonces : la règle n’est peut-être pas encore en ligne.";
  });
});
onUnmounted(() => stop?.());
</script>

<template>
  <div class="ann">
    <p v-if="error" class="ann-msg ann-msg--error" role="alert">{{ error }}</p>
    <p v-else-if="notice" class="ann-msg" role="status">{{ notice }}</p>

    <form class="ann-card" @submit.prevent="publish">
      <label>Titre (en gras)<input v-model="title" type="text" :maxlength="TITLE_MAX" :placeholder="example.title" /></label>
      <label>Message<textarea v-model="text" rows="2" :maxlength="TEXT_MAX" :placeholder="example.text"></textarea></label>
      <label>Dernier jour d’affichage (facultatif)<input v-model="endsAt" type="date" :min="today()" /></label>

      <fieldset>
        <legend>Couleur du bandeau</legend>
        <button v-for="item in COLORS" :key="item.id" type="button" :class="['ann-color', 'announce', `announce--${item.id}`]" :aria-pressed="color === item.id" @click="color = item.id">{{ item.label }}</button>
      </fieldset>

      <p class="ann-label">Aperçu</p>
      <div :class="['ann-preview', 'announce', `announce--${color}`]">
        <strong>{{ title || example.title }}</strong> <span>{{ text || example.text }}</span>
      </div>
      <button type="submit" class="ann-publish" :disabled="!canPublish">{{ busy ? "Envoi…" : "Publier" }}</button>
    </form>

    <section class="ann-card">
      <p class="ann-label">Annonces</p>
      <p v-if="docs === null" class="ann-empty">Chargement…</p>
      <p v-else-if="!list.length" class="ann-empty">Aucune annonce.</p>
      <div v-for="item in list" :key="item.id" class="ann-item">
        <span :class="['ann-dot', 'announce', `announce--${item.color}`]"></span>
        <div class="ann-copy"><strong>{{ item.title }}</strong><small>{{ item.text }}</small><small v-if="item.endsAt">Jusqu’au {{ item.endsAt.split("-").reverse().join("/") }}</small></div>
        <span :class="['ann-tag', { 'ann-tag--live': item.online }]">{{ item.online ? "En ligne" : "Arrêtée" }}</span>
        <button type="button" :disabled="busy" @click="toggle(item)">{{ item.online ? "Arrêter" : "Remettre" }}</button>
        <button type="button" class="ann-delete" :disabled="busy" @click="remove(item)">{{ confirmId === item.id ? "Confirmer" : "Supprimer" }}</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ann { display: grid; align-content: start; gap: 12px; color: var(--text); }
.ann-card { display: grid; gap: 12px; padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.ann label { display: grid; gap: 5px; color: var(--soft); font-size: 13px; }
.ann input, .ann textarea { width: 100%; padding: 9px 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: var(--bg); font: 400 14px 'DM Sans', sans-serif; resize: vertical; }
.ann input::placeholder, .ann textarea::placeholder { color: var(--muted); }
.ann fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; border: 0; }
.ann legend, .ann-label { margin: 0 0 7px; padding: 0; color: var(--soft); font-size: 13px; }
.ann-color { padding: 7px 12px; border: 1px solid var(--an-bd); border-radius: 999px; color: var(--an-fg); background: var(--an-bg); font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.ann-color[aria-pressed="true"] { outline: 2px solid currentColor; outline-offset: 2px; }
.ann-color[aria-pressed="true"]::before { content: "✓ "; }
.ann-label { margin: 0; }
.ann-preview { padding: 11px 14px; border: 1px solid var(--an-bd); border-radius: 10px; color: var(--an-fg); background: var(--an-bg); font-size: 13px; overflow-wrap: anywhere; }
.ann-preview span { color: var(--an-sub); }
.ann-publish { justify-self: start; height: 38px; padding: 0 18px; border: 0; border-radius: 10px; color: var(--on); background: var(--accent); font: 700 14px 'DM Sans', sans-serif; cursor: pointer; }
.ann-publish:disabled { opacity: .5; cursor: default; }
.ann-item { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding-top: 12px; border-top: 1px solid var(--line); }
.ann-dot { width: 14px; height: 14px; flex: none; border: 1px solid var(--an-bd); border-radius: 50%; background: var(--an-bg); }
.ann-copy { display: grid; flex: 1 1 180px; min-width: 0; gap: 2px; font-size: 13px; overflow-wrap: anywhere; }
.ann-copy small { color: var(--muted); font-size: 12px; }
.ann-tag { padding: 2px 9px; border-radius: 8px; color: var(--muted); background: var(--raised); font-size: 12px; font-weight: 600; }
.ann-tag--live { color: var(--green); background: var(--greenbg); }
.ann-item button { padding: 7px 11px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: none; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.ann-item .ann-delete { color: var(--red); }
.ann-msg { margin: 0; padding: 10px 12px; border-radius: 10px; color: var(--green); background: var(--greenbg); font-size: 13px; }
.ann-msg--error { color: var(--red); background: var(--redbg); }
.ann-empty { margin: 0; color: var(--muted); font-size: 13px; }
</style>
