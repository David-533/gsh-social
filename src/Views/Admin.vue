<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { auth } from "../firebase";
import { deleteItem, getMemberPseudo, sendReply, setItemStatus, subscribeReports, subscribeSupportMessages } from "../services/adminService";
import { SECTIONS, STATUS_LABELS, countNew, reportItem, supportItem } from "../utils/adminItems";

const tab = ref("Bug");
const filter = ref("new");
const selectedKey = ref(null);
const supportDocs = ref([]);
const reportDocs = ref([]);
const names = reactive({});
const loading = ref(true);
const error = ref("");
const toast = ref("");
const confirming = ref(false);
const replyText = ref("");
const sending = ref(false);
let unsubscribers = [];
let toastTimer = 0;

const items = computed(() => {
  const now = new Date();
  return [
    ...supportDocs.value.map(data => supportItem(data, now)),
    ...reportDocs.value.map(data => reportItem(data, names, now)),
  ].sort((a, b) => b.sortTime - a.sortTime);
});
const list = computed(() => items.value.filter(item => item.section === tab.value && (filter.value === "all" || item.status === filter.value)));
const selected = computed(() => items.value.find(item => item.key === selectedKey.value) || null);
const count = section => countNew(items.value, section);

const flash = text => {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ""; }, 2400);
};
const selectFirst = () => { selectedKey.value = list.value[0]?.key ?? null; confirming.value = false; replyText.value = ""; };
const selectTab = next => { tab.value = next; selectFirst(); };
const selectFilter = next => { filter.value = next; selectFirst(); };
const pick = item => { selectedKey.value = item.key; confirming.value = false; replyText.value = ""; };

const loadNames = docs => {
  docs.forEach(data => [data.targetOwnerId, data.reporterId].forEach(async uid => {
    if (uid && !(uid in names)) {
      names[uid] = "";
      names[uid] = await getMemberPseudo(uid);
    }
  }));
};

const fail = () => { error.value = "Action impossible. Vérifie que ton compte est bien déclaré admin."; };

const setStatus = async status => {
  const item = selected.value;
  if (!item) return;
  try {
    await setItemStatus(item.kind, item.id, status);
    flash(status === "done" ? "Marqué comme traité" : "Marqué comme en cours");
  } catch { fail(); }
};

const reply = async () => {
  const item = selected.value;
  const text = replyText.value.trim();
  if (!item || item.kind !== "staff" || !text || sending.value) return;
  sending.value = true;
  try {
    await sendReply(item.id, text, item.userId, auth.currentUser?.uid);
    replyText.value = "";
    flash(`Réponse envoyée à ${item.pseudo}`);
  } catch { fail(); } finally { sending.value = false; }
};

const remove = async () => {
  const item = selected.value;
  if (!item) return;
  if (!confirming.value) { confirming.value = true; return; }
  try {
    await deleteItem(item.kind, item.id);
    confirming.value = false;
    flash("Message supprimé");
    selectFirst();
  } catch { fail(); }
};

onMounted(() => {
  const onError = () => { loading.value = false; error.value = "Lecture impossible. Ton compte n’est pas déclaré admin."; };
  unsubscribers = [
    subscribeSupportMessages(docs => { supportDocs.value = docs; loading.value = false; if (!selectedKey.value) selectFirst(); }, onError),
    subscribeReports(docs => { reportDocs.value = docs; loadNames(docs); loading.value = false; if (!selectedKey.value) selectFirst(); }, onError),
  ];
});
onBeforeUnmount(() => { unsubscribers.forEach(stop => stop()); clearTimeout(toastTimer); });
</script>

<template>
  <div class="adm">
    <aside class="adm-side">
      <div class="adm-brand"><span>S</span> SIO/SOCIAL <em>Admin</em></div>
      <router-link class="adm-back" to="/parametres">← Retour à l’appli</router-link>
      <nav>
        <button v-for="section in SECTIONS" :key="section" type="button" :class="['sec-' + section, { on: tab === section }]" @click="selectTab(section)"><span class="dot"></span>{{ section }} <b v-if="count(section)">{{ count(section) }}</b></button>
      </nav>
    </aside>

    <main class="adm-main">
      <header>
        <h1>{{ tab }}</h1>
        <div class="adm-filters">
          <button v-for="f in ['new', 'progress', 'done', 'all']" :key="f" type="button" :class="{ on: filter === f }" @click="selectFilter(f)">{{ f === "all" ? "Tous" : STATUS_LABELS[f] }}</button>
        </div>
      </header>

      <p v-if="error" class="adm-error" role="alert">{{ error }}</p>

      <div class="adm-grid">
        <ul class="adm-list">
          <li v-for="item in list" :key="item.key">
            <button type="button" :class="{ on: item.key === selectedKey }" @click="pick(item)">
              <span class="row1"><strong>{{ item.pseudo }}</strong><span class="chip" :class="item.status">{{ STATUS_LABELS[item.status] }}</span></span>
              <span class="row2"><i>{{ item.category }}</i> · {{ item.date }}</span>
              <span class="row3">{{ item.text }}</span>
            </button>
          </li>
          <li v-if="loading" class="adm-empty">Chargement…</li>
          <li v-else-if="!list.length" class="adm-empty">Rien ici. Tout est à jour ✓</li>
        </ul>

        <section v-if="selected" class="adm-detail">
          <div class="d-head">
            <div><h2>{{ selected.pseudo }}</h2><p>{{ selected.email }}</p></div>
            <span class="chip" :class="selected.status">{{ STATUS_LABELS[selected.status] }}</span>
          </div>
          <p class="d-meta"><i>{{ selected.category }}</i> · {{ selected.date }}<template v-if="selected.kind === 'staff'"> · via le formulaire</template><template v-else> · signalement d’un membre</template></p>
          <p class="d-text">{{ selected.text }}</p>
          <div v-if="selected.kind === 'staff'" class="d-reply">
            <div v-if="selected.reply" class="r-bubble">
              <small>Ta réponse · {{ selected.replyDate }} · visible dans « Mes demandes » de {{ selected.pseudo }}</small>
              <p>{{ selected.reply }}</p>
            </div>
            <template v-else>
              <label class="m-field">Répondre à {{ selected.pseudo }}
                <textarea v-model="replyText" rows="3" maxlength="1000" placeholder="Écris ta réponse… elle apparaîtra dans l’appli de la personne."></textarea>
              </label>
              <div class="r-actions">
                <button type="button" class="primary" :disabled="replyText.trim().length < 3 || sending" @click="reply">{{ sending ? "Envoi…" : "Envoyer la réponse" }}</button>
              </div>
              <p class="m-note">La personne verra une pastille rouge sur « Mes demandes » dans ses paramètres. Le message passe en « Traité ».</p>
            </template>
          </div>
          <div class="d-links">
            <router-link v-if="selected.userId" class="r-mail" :to="'/profil/' + selected.userId">Voir le profil</router-link>
          </div>
          <div class="d-actions">
            <button type="button" class="ghost" @click="setStatus('progress')">En cours</button>
            <button type="button" class="primary" @click="setStatus('done')">Marquer comme traité</button>
            <button type="button" class="danger" @click="remove">{{ confirming ? "Confirmer la suppression" : "Supprimer" }}</button>
          </div>
        </section>
        <section v-else class="adm-detail adm-empty">Sélectionne un message dans la liste.</section>
      </div>
    </main>
    <div v-if="toast" class="adm-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.adm { display: grid; min-height: 100svh; grid-template-columns: 236px 1fr; color: #23332d; background: #f3f6f1; font-family: 'DM Sans', sans-serif; }
.adm-side { display: flex; flex-direction: column; gap: 22px; padding: 22px 16px; color: #dfe8e1; background: #19382f; }
.adm-brand { font: 700 16px 'Space Grotesk', sans-serif; letter-spacing: .02em; }
.adm-brand span { display: inline-grid; width: 26px; height: 26px; margin-right: 6px; place-items: center; border-radius: 4px; color: #19382f; background: #c9ef74; }
.adm-brand em { margin-left: 4px; padding: 2px 7px; border-radius: 10px; color: #19382f; background: #c9ef74; font: 700 10px 'DM Sans', sans-serif; text-transform: uppercase; font-style: normal; }
.adm-side nav { display: grid; gap: 4px; }
.adm-side nav button { display: flex; align-items: center; justify-content: flex-start; padding: 10px 12px; border: 0; border-radius: 6px; color: #cfe0d4; background: transparent; font: 600 13px 'DM Sans', sans-serif; text-align: left; cursor: pointer; }
.adm-side nav button.on { color: #19382f; background: #c9ef74; }
.adm-side nav b { min-width: 20px; margin-left: auto; padding: 1px 6px; border-radius: 10px; color: #fff; background: #d0594a; font-size: 11px; text-align: center; }
.adm-side nav .dot { display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%; }
.adm-side nav .sec-Bug .dot { background: #e5776a; }
.adm-side nav .sec-Question .dot { background: #6fa3e0; }
.adm-side nav .sec-Signalements .dot { background: #f0bd4f; }
.adm-side nav .sec-Autre .dot { background: #9fd07a; }
.adm-back { order: 3; margin-top: auto; color: #9fb8a8; font-size: 12px; text-decoration: none; }
.adm-main { padding: 26px 30px; }
.adm-main header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.adm-filters { display: flex; gap: 4px; padding: 3px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; }
.adm-filters button { padding: 7px 12px; border: 0; border-radius: 4px; color: #617267; background: transparent; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.adm-filters button.on { color: #19382f; background: #c9ef74; }
.adm-error { margin: 0 0 14px; padding: 10px 12px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 13px; }
.adm-grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 18px; align-items: start; }
.adm-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.adm-list button { display: grid; width: 100%; gap: 4px; padding: 12px 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; text-align: left; cursor: pointer; transition: border-color .15s, box-shadow .15s; font-family: inherit; }
.adm-list button:hover { border-color: #b7c9b3; }
.adm-list button.on { border-color: #7fae5a; box-shadow: 0 0 0 3px rgba(127,174,90,.16); }
.row1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
.row2 { color: #7d8b81; font-size: 11px; }
.row2 i { color: #4f7a5a; font-style: normal; font-weight: 700; }
.row3 { display: -webkit-box; overflow: hidden; color: #5d6d64; font-size: 12px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.chip { padding: 2px 8px; border-radius: 10px; font-size: 10px; font-weight: 700; }
.chip.new { color: #8a3a2e; background: #fde7e2; }
.chip.progress { color: #7a5a12; background: #fff1c9; }
.chip.done { color: #1f5a45; background: #dff1e7; }
.adm-detail { padding: 22px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; }
.d-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.d-head h2 { margin: 0; color: #19382f; font: 600 18px 'Space Grotesk', sans-serif; }
.d-head p { margin: 3px 0 0; color: #7d8b81; font-size: 12px; }
.d-meta { margin: 14px 0 0; color: #7d8b81; font-size: 12px; }
.d-meta i { color: #4f7a5a; font-style: normal; font-weight: 700; }
.d-text { margin: 10px 0 0; padding: 14px; border-radius: 6px; background: #f6f9f3; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.d-reply { display: grid; gap: 10px; margin-top: 16px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.r-bubble { padding: 12px 14px; border-radius: 8px; background: #eaf5dc; }
.r-bubble small { color: #5d7a56; font-size: 11px; }
.r-bubble p { margin: 6px 0 0; color: #23332d; font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.m-field { display: grid; gap: 6px; color: #66776c; font-size: 12px; font-weight: 700; }
.m-field textarea { padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 6px; background: #f8faf7; font: 14px/1.5 'DM Sans', sans-serif; resize: vertical; }
.m-note { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.r-actions { display: flex; justify-content: flex-end; }
.r-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.r-actions button:disabled { opacity: .5; cursor: not-allowed; }
.d-links { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 14px; }
.r-mail { color: #2f6b4a; font-size: 12px; font-weight: 700; text-decoration: none; }
.r-mail:hover { text-decoration: underline; }
.d-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.d-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.ghost { color: #4f5f56; background: #edf1ec; }
.primary { color: #19382f; background: #c9ef74; }
.danger { margin-left: auto; color: #a64e43; background: #fdeeea; }
.adm-empty { padding: 28px; color: #7d8b81; font-size: 13px; text-align: center; }
.adm-toast { position: fixed; right: 22px; bottom: 22px; padding: 12px 16px; border-radius: 6px; color: #fff; background: #19382f; font-size: 13px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
@media (max-width: 860px) {
  .adm { grid-template-columns: 1fr; align-content: start; }
  .adm-grid { grid-template-columns: 1fr; }
  .adm-side { display: grid; grid-template-columns: 1fr auto; align-content: start; align-items: center; gap: 12px 10px; padding: 14px; }
  .adm-back { order: 0; grid-column: 2; grid-row: 1; margin: 0; padding: 7px 10px; border: 1px solid #3b5b4e; border-radius: 6px; color: #dfe8e1; font-size: 12px; white-space: nowrap; }
  .adm-side nav { grid-column: 1 / -1; grid-row: 2; display: flex; gap: 4px; }
  .adm-side nav button { flex: 1 1 auto; min-width: 0; justify-content: center; padding: 9px 4px; font-size: 12px; white-space: nowrap; }
  .adm-side nav .dot { width: 7px; height: 7px; margin-right: 5px; }
  .adm-side nav b { min-width: 16px; margin-left: 4px; padding: 0 4px; font-size: 10px; }
  .adm-main { padding: 18px 14px; }
}
</style>
