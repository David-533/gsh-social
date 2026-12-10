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
.ann { display: grid; align-content: start; gap: 14px; min-height: 0; overflow-y: auto; color: #233b30; }
.ann-card { display: grid; gap: 12px; max-width: 720px; padding: 16px; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; }
.ann label { display: grid; gap: 5px; color: #53625b; font-size: 12px; font-weight: 700; }
.ann input, .ann textarea { width: 100%; box-sizing: border-box; padding: 9px 10px; border: 1px solid #dfe6dc; border-radius: 6px; color: #233b30; background: #fff; font: 400 13px 'DM Sans', sans-serif; resize: vertical; }
.ann input::placeholder, .ann textarea::placeholder { color: #9aa79f; }
.ann fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; border: 0; }
.ann legend, .ann-label { margin: 0 0 7px; padding: 0; color: #53625b; font-size: 12px; font-weight: 700; }
.ann-color { padding: 7px 12px; border: 1px solid var(--an-bd); border-radius: 999px; color: var(--an-fg); background: var(--an-bg); font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.ann-color[aria-pressed="true"] { outline: 2px solid currentColor; outline-offset: 2px; }
.ann-color[aria-pressed="true"]::before { content: "✓ "; }
.ann-label { margin: 0; }
.ann-preview { padding: 11px 14px; border: 1px solid var(--an-bd); border-radius: 6px; color: var(--an-fg); background: var(--an-bg); font-size: 13px; overflow-wrap: anywhere; }
.ann-preview span { color: var(--an-sub); }
.ann-publish { justify-self: start; padding: 10px 18px; border: 0; border-radius: 6px; color: #19382f; background: #c9ef74; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.ann-publish:disabled { opacity: .55; cursor: default; }
.ann-item { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding-top: 12px; border-top: 1px solid #e8ede6; }
.ann-dot { width: 14px; height: 14px; flex: none; border: 1px solid var(--an-bd); border-radius: 50%; background: var(--an-bg); }
.ann-copy { display: grid; flex: 1 1 200px; min-width: 0; gap: 2px; font-size: 13px; overflow-wrap: anywhere; }
.ann-copy small { color: #7d8b81; font-size: 11px; }
.ann-tag { padding: 3px 9px; border-radius: 10px; color: #6a7a72; background: #eceeeb; font-size: 11px; font-weight: 700; }
.ann-tag--live { color: #1f5a45; background: #dff1e7; }
.ann-item button { padding: 7px 11px; border: 1px solid #dfe6dc; border-radius: 6px; color: #34423a; background: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.ann-item .ann-delete { color: #a64e43; }
.ann-msg { max-width: 720px; margin: 0; padding: 10px 12px; border-radius: 6px; color: #1f5a45; background: #dff1e7; font-size: 13px; }
.ann-msg--error { color: #8a3328; background: #fbe3e0; }
.ann-empty { margin: 0; color: #7d8b81; font-size: 13px; }
html[data-theme="dark"] .ann { color: #e6efe9; }
html[data-theme="dark"] .ann-card { border-color: #33423a; background: #1b2420; }
html[data-theme="dark"] .ann label, html[data-theme="dark"] .ann legend, html[data-theme="dark"] .ann-label { color: #a9b8b0; }
html[data-theme="dark"] .ann input, html[data-theme="dark"] .ann textarea, html[data-theme="dark"] .ann-item button { border-color: #33423a; color: #e6efe9; background: #222d27; }
html[data-theme="dark"] .ann-item { border-color: #33423a; }
html[data-theme="dark"] .ann-item .ann-delete { color: #f0a399; }
</style>
