<script setup>
import { computed, ref } from "vue";

// Aperçu de développement : données fictives, aucun appel à Firebase.
const SECTIONS = ["Bug", "Question", "Signalements", "Autre"];
const tab = ref("Bug");
const sectionOf = item => (item.kind === "report" || item.category === "Signalement") ? "Signalements" : item.category;
const filter = ref("new");
const items = ref([
  { id: 1, kind: "staff", category: "Bug", pseudo: "Léa", email: "lea@exemple.fr", date: "Aujourd’hui, 09:12", status: "new", text: "Le bouton « Rester connecté » ne garde pas ma session sur mon téléphone. Je dois me reconnecter à chaque fois." },
  { id: 2, kind: "staff", category: "Question", pseudo: "Malik", email: "malik@exemple.fr", date: "Hier, 21:40", status: "new", text: "Bonjour, est-ce qu’on peut changer son pseudo après l’inscription ? Je ne trouve pas où le faire." },
  { id: 6, kind: "staff", category: "Bug", pseudo: "Sarah", email: "sarah@exemple.fr", date: "Aujourd’hui, 07:48", status: "progress", text: "Impossible d’envoyer une photo dans un groupe depuis mon iPhone, ça tourne dans le vide." },
  { id: 7, kind: "staff", category: "Signalement", pseudo: "Théo", email: "theo@exemple.fr", date: "Hier, 16:22", status: "new", text: "Un membre me suit et m’écrit en boucle alors que je lui ai demandé d’arrêter. Pouvez-vous intervenir ?" },
  { id: 8, kind: "staff", category: "Question", pseudo: "Nina", email: "nina@exemple.fr", date: "Lundi, 11:10", status: "done", text: "Comment supprimer définitivement mon compte ?" },
  { id: 3, kind: "staff", category: "Autre", pseudo: "Amélie", email: "amelie@exemple.fr", date: "Lundi, 18:05", status: "done", reply: "Merci beaucoup Amélie ! Bonne idée, je l’ajoute à ma liste d’améliorations.", replyDate: "Lundi, 19:30", text: "Super application ! Une idée : pouvoir épingler une conversation en haut de la liste." },
  { id: 4, kind: "report", category: "Publication", pseudo: "Signalé : Karim", email: "Signalé par Inès", date: "Aujourd’hui, 08:30", status: "new", text: "Motif : contenu inapproprié. Précisions : « Cette publication contient des insultes envers un autre membre. »", target: "karim", post: "Franchement t’es nul, personne ne veut de toi dans le groupe, dégage." },
  { id: 5, kind: "report", category: "Profil", pseudo: "Signalé : Bot_4521", email: "Signalé par Yanis", date: "Mardi, 14:20", status: "progress", text: "Motif : spam. Précisions : « Ce compte envoie le même lien à tout le monde. »", target: "bot", post: "" },
]);
items.value.push({ id: 9, kind: "report", category: "Profil", pseudo: "Signalé : Moa", email: "Signalé par Lola", date: "Aujourd’hui, 10:05", status: "new", text: "Motif : harcèlement. Précisions : « Elle m’écrit en boucle. »", target: "moa" });
const people = ref({
  moa: { pseudo: "Moa", bio: "", since: "Membre depuis 5 mois", posts: 9, followers: 4, state: "", history: [{ date: "Il y a 3 semaines", text: "Avertissement — Propos blessants" }], reports: [
    { date: "3 déc.", type: "Profil", reason: "harcèlement", status: "done" },
    { date: "28 nov.", type: "Publication", reason: "contenu inapproprié", status: "done" },
    { date: "20 nov.", type: "Profil", reason: "spam", status: "done" },
    { date: "11 nov.", type: "Publication", reason: "insultes", status: "done" },
    { date: "2 nov.", type: "Profil", reason: "autre", status: "progress" },
  ] },
  karim: { pseudo: "Karim", bio: "Fan de foot et de cinéma.", since: "Membre depuis 3 mois", posts: 14, followers: 22, state: "", history: [{ date: "Il y a 2 mois", text: "Signalement classé sans suite (motif : spam)" }], reports: [
    { date: "12 oct.", type: "Publication", reason: "spam", status: "done" },
    { date: "30 sept.", type: "Profil", reason: "autre", status: "done" },
  ] },
  bot: { pseudo: "Bot_4521", bio: "Gagne de l’argent vite : clique ici !", since: "Membre depuis 2 jours", posts: 0, followers: 0, state: "", history: [], reports: [] },
});
// Autres signalements de la personne (le cas ouvert n'est pas compté) : un résumé, les 3 plus récents, et « … et N autres ».
const reportSummary = person => {
  const all = person.reports || [];
  const n = all.length;
  const parts = [["done", "traité"], ["progress", "en cours"], ["new", "nouveau"]].map(([key, label]) => [all.filter(r => r.status === key).length, label]).filter(([c]) => c);
  return { n, level: n === 0 ? "none" : n < 3 ? "some" : "many", text: n === 0 ? "Première fois qu’elle est signalée" : `Déjà signalée ${n} ${n > 1 ? "autres fois" : "autre fois"}`, detail: parts.map(([c, l]) => `${c} ${l}${c > 1 && l !== "en cours" ? "s" : ""}`).join(" · "), recent: all.slice(0, 3), more: Math.max(0, n - 3) };
};
const replyText = ref("");
const selectedId = ref(1);
const modal = ref(null);
const duration = ref("7 jours");
const reason = ref("");
const target = computed(() => selected.value?.target ? people.value[selected.value.target] : null);
const sanctionLabels = { dismiss: "Classer sans suite", warn: "Avertir", suspend: "Suspendre", ban: "Bannir" };
const toast = ref("");
const labels = { new: "Nouveau", progress: "En cours", done: "Traité" };

const list = computed(() => items.value.filter(i => sectionOf(i) === tab.value && (filter.value === "all" || i.status === filter.value)));
const selected = computed(() => items.value.find(i => i.id === selectedId.value));
const count = section => items.value.filter(i => sectionOf(i) === section && i.status === "new").length;

function setStatus(status) {
  selected.value.status = status;
  flash(status === "done" ? "Marqué comme traité" : "Marqué comme en cours");
}
function remove() {
  const id = selected.value.id;
  items.value = items.value.filter(i => i.id !== id);
  selectedId.value = list.value[0]?.id ?? null;
  flash("Message supprimé");
}
function flash(text) {
  toast.value = text;
  setTimeout(() => { toast.value = ""; }, 2200);
}
function openModal(kind) {
  modal.value = kind;
  reason.value = "";
}
function confirmSanction() {
  const kind = modal.value;
  const person = target.value;
  const label = kind === "suspend" ? `Suspendu ${duration.value}` : kind === "ban" ? "Banni définitivement" : kind === "warn" ? "Avertissement envoyé" : "Classé sans suite";
  person.history.unshift({ date: "À l’instant", text: `${label} — ${reason.value.trim() || "sans précision"}` });
  if (kind === "suspend") person.state = `Suspendu ${duration.value}`;
  if (kind === "ban") person.state = "Banni";
  selected.value.status = "done";
  modal.value = null;
  flash(label);
}
function sendReply() {
  const item = selected.value;
  item.reply = replyText.value.trim();
  item.replyDate = "À l’instant";
  item.status = "done";
  replyText.value = "";
  flash(`Réponse envoyée à ${item.pseudo}`);
}
function selectTab(next) {
  replyText.value = "";
  tab.value = next;
  selectedId.value = list.value[0]?.id ?? null;
}
function selectFilter(next) {
  filter.value = next;
  selectedId.value = list.value[0]?.id ?? null;
}
</script>

<template>
  <div class="adm">
    <aside class="adm-side">
      <div class="adm-brand"><span>S</span> SIO/SOCIAL <em>Admin</em></div>
      <nav>
        <button v-for="section in SECTIONS" :key="section" type="button" :class="['sec-' + section, { on: tab === section }]" @click="selectTab(section)"><span class="dot"></span>{{ section }} <b v-if="count(section)">{{ count(section) }}</b></button>
        <button type="button" disabled>Annonces du bandeau <small>bientôt</small></button>
        <button type="button" disabled>Utilisateurs <small>bientôt</small></button>
      </nav>
      <a class="adm-back">← Retour à l’appli</a>
    </aside>

    <main class="adm-main">
      <header>
        <h1>{{ tab }}</h1>
        <div class="adm-filters">
          <button v-for="f in ['new', 'progress', 'done', 'all']" :key="f" type="button" :class="{ on: filter === f }" @click="selectFilter(f)">{{ f === "all" ? "Tous" : labels[f] }}</button>
        </div>
      </header>

      <div class="adm-grid">
        <ul class="adm-list">
          <li v-for="item in list" :key="item.id">
            <button type="button" :class="{ on: item.id === selectedId }" @click="selectedId = item.id">
              <span class="row1"><strong>{{ item.pseudo }}</strong><span class="chip" :class="item.status">{{ labels[item.status] }}</span></span>
              <span class="row2"><i>{{ item.category }}</i> · {{ item.date }}</span>
              <span class="row3">{{ item.text }}</span>
            </button>
          </li>
          <li v-if="!list.length" class="adm-empty">Rien ici. Tout est à jour ✓</li>
        </ul>

        <section v-if="selected" class="adm-detail">
          <div class="d-head">
            <div><h2>{{ selected.pseudo }}</h2><p>{{ selected.email }}</p></div>
            <span class="chip" :class="selected.status">{{ labels[selected.status] }}</span>
          </div>
          <p class="d-meta"><i>{{ selected.category }}</i> · {{ selected.date }}<template v-if="selected.kind === 'staff'"> · via le formulaire</template><template v-else> · signalement d’un membre</template></p>
          <p class="d-text">{{ selected.text }}</p>
          <div v-if="selected.kind === 'staff'" class="d-reply">
            <div v-if="selected.reply" class="r-bubble">
              <small>Ta réponse · {{ selected.replyDate }} · visible dans « Mes échanges avec le staff » de {{ selected.pseudo }}</small>
              <p>{{ selected.reply }}</p>
            </div>
            <template v-else>
              <label class="m-field">Répondre à {{ selected.pseudo }}
                <textarea v-model="replyText" rows="3" placeholder="Écris ta réponse… elle apparaîtra dans l’appli de la personne."></textarea>
              </label>
              <div class="r-actions">
                <a class="r-mail" :href="'mailto:' + selected.email">Répondre par e-mail</a>
                <button type="button" class="primary" :disabled="replyText.trim().length < 3" @click="sendReply">Envoyer la réponse</button>
              </div>
              <p class="m-note">La personne verra une pastille rouge sur « Aide » dans ses paramètres.</p>
            </template>
          </div>
          <div v-if="target" class="d-target">
            <div class="t-head">
              <span class="t-avatar">{{ target.pseudo[0] }}</span>
              <div><strong>{{ target.pseudo }}</strong><small>{{ target.since }} · {{ target.posts }} publications</small></div>
              <span v-if="target.state" class="chip banned">{{ target.state }}</span>
            </div>
            <div class="t-rep" :class="'t-rep--' + reportSummary(target).level">
              <strong>{{ reportSummary(target).text }}</strong><small v-if="reportSummary(target).detail">{{ reportSummary(target).detail }}</small>
              <ul v-if="reportSummary(target).recent.length">
                <li v-for="(r, i) in reportSummary(target).recent" :key="i"><span>{{ r.date }}</span>{{ r.type }} · motif : {{ r.reason }} · <em>{{ labels[r.status] }}</em></li>
                <li v-if="reportSummary(target).more" class="more">… et {{ reportSummary(target).more }} autre{{ reportSummary(target).more > 1 ? "s" : "" }}</li>
              </ul>
            </div>
            <div class="t-links">
              <button type="button" @click="modal = 'profile'">Voir le profil</button>
              <button v-if="selected.post" type="button" @click="modal = 'post'">Voir la publication</button>
            </div>
            <div v-if="target.history.length" class="t-history">
              <h3>Historique</h3>
              <ul><li v-for="(h, i) in target.history" :key="i"><span>{{ h.date }}</span>{{ h.text }}</li></ul>
            </div>
            <div class="t-actions">
              <button type="button" class="ghost" @click="openModal('dismiss')">Classer sans suite</button>
              <button type="button" class="ghost" @click="openModal('warn')">Avertir</button>
              <button type="button" class="warn" @click="openModal('suspend')">Suspendre</button>
              <button type="button" class="danger" @click="openModal('ban')">Bannir</button>
            </div>
          </div>
          <div class="d-actions">
            <button type="button" class="ghost" @click="setStatus('progress')">En cours</button>
            <button type="button" class="primary" @click="setStatus('done')">Marquer comme traité</button>
            <button type="button" class="danger" @click="remove">Supprimer</button>
          </div>
        </section>
        <section v-else class="adm-detail adm-empty">Sélectionne un message à gauche.</section>
      </div>
    </main>
    <div v-if="modal" class="adm-backdrop" @click.self="modal = null">
      <div v-if="modal === 'profile'" class="adm-modal">
        <header><h2>Profil de {{ target.pseudo }}</h2><button type="button" @click="modal = null">×</button></header>
        <div class="m-profile"><span class="t-avatar big">{{ target.pseudo[0] }}</span><div><strong>{{ target.pseudo }}</strong><p>{{ target.bio }}</p><small>{{ target.since }} · {{ target.posts }} publications · {{ target.followers }} abonnés</small></div></div>
        <p class="m-note">Aperçu du profil tel que les autres le voient (la vraie page sera ouverte ici).</p>
      </div>
      <div v-else-if="modal === 'post'" class="adm-modal">
        <header><h2>Publication signalée</h2><button type="button" @click="modal = null">×</button></header>
        <p class="d-text">{{ selected.post }}</p>
        <div class="m-actions"><button type="button" class="ghost" @click="modal = null">Fermer</button><button type="button" class="danger" @click="modal = null; flash('Publication masquée')">Masquer la publication</button></div>
      </div>
      <form v-else class="adm-modal" @submit.prevent="confirmSanction">
        <header><h2>{{ sanctionLabels[modal] }} {{ target.pseudo }}</h2><button type="button" @click="modal = null">×</button></header>
        <div v-if="modal === 'suspend'" class="m-durations"><button v-for="d in ['24 heures', '7 jours', '30 jours']" :key="d" type="button" :class="{ on: duration === d }" @click="duration = d">{{ d }}</button></div>
        <p v-if="modal === 'ban'" class="m-alert">Le bannissement est définitif : la personne ne pourra plus publier ni écrire.</p>
        <p v-if="modal === 'suspend'" class="m-note">Pendant la suspension, la personne peut consulter l’appli mais ne peut plus publier ni écrire.</p>
        <label class="m-field">{{ modal === 'warn' ? 'Message envoyé à la personne' : 'Motif (obligatoire)' }}<textarea v-model="reason" rows="3" placeholder="Ex. : propos insultants envers un autre membre"></textarea></label>
        <div class="m-actions"><button type="button" class="ghost" @click="modal = null">Annuler</button><button type="submit" :class="modal === 'ban' ? 'danger-solid' : 'primary'" :disabled="reason.trim().length < 5">Confirmer</button></div>
      </form>
    </div>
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
.adm-side nav button { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border: 0; border-radius: 6px; color: #cfe0d4; background: transparent; font: 600 13px 'DM Sans', sans-serif; text-align: left; cursor: pointer; }
.adm-side nav button.on { color: #19382f; background: #c9ef74; }
.adm-side nav button:disabled { opacity: .45; cursor: default; }
.adm-side nav small { font-size: 10px; font-weight: 500; }
.adm-side nav b { min-width: 20px; padding: 1px 6px; border-radius: 10px; color: #fff; background: #d0594a; font-size: 11px; text-align: center; }
.adm-back { margin-top: auto; color: #9fb8a8; font-size: 12px; cursor: pointer; }
.adm-main { padding: 26px 30px; }
.adm-main header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.adm-filters { display: flex; gap: 4px; padding: 3px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; }
.adm-filters button { padding: 7px 12px; border: 0; border-radius: 4px; color: #617267; background: transparent; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.adm-filters button.on { color: #19382f; background: #c9ef74; }
.adm-side nav .dot { display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%; }
.adm-side nav .sec-Bug .dot { background: #e5776a; }
.adm-side nav .sec-Question .dot { background: #6fa3e0; }
.adm-side nav .sec-Signalements .dot { background: #f0bd4f; }
.adm-side nav .sec-Autre .dot { background: #9fd07a; }
.adm-side nav .dot + * , .adm-side nav button { justify-content: flex-start; }
.adm-side nav b { margin-left: auto; }
.adm-side nav small { margin-left: auto; padding-left: 8px; }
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
.d-text { margin: 10px 0 0; padding: 14px; border-radius: 6px; background: #f6f9f3; font-size: 14px; line-height: 1.6; }
.d-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.d-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.ghost { color: #4f5f56; background: #edf1ec; }
.primary { color: #19382f; background: #c9ef74; }
.danger { margin-left: auto; color: #a64e43; background: #fdeeea; }
.adm-empty { padding: 28px; color: #7d8b81; font-size: 13px; text-align: center; }
.d-reply { display: grid; gap: 10px; margin-top: 16px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.r-bubble { padding: 12px 14px; border-radius: 8px; background: #eaf5dc; }
.r-bubble small { color: #5d7a56; font-size: 11px; }
.r-bubble p { margin: 6px 0 0; color: #23332d; font-size: 14px; line-height: 1.55; }
.r-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.r-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.r-actions button:disabled { opacity: .5; cursor: not-allowed; }
.r-mail { color: #2f6b4a; font-size: 12px; font-weight: 700; text-decoration: none; }
.r-mail:hover { text-decoration: underline; }
.d-target { margin-top: 16px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.t-head { display: flex; align-items: center; gap: 12px; }
.t-head div { display: grid; flex: 1; }
.t-head small { color: #7d8b81; font-size: 11px; }
.t-avatar { display: grid; width: 38px; height: 38px; place-items: center; border-radius: 50%; color: #19382f; background: #c9ef74; font: 700 16px 'Space Grotesk', sans-serif; }
.t-avatar.big { width: 64px; height: 64px; font-size: 26px; }
.chip.banned { color: #8a3a2e; background: #fde7e2; }
.t-links { display: flex; gap: 8px; margin-top: 12px; }
.t-links button { padding: 8px 12px; border: 1px solid #cfdccb; border-radius: 5px; color: #2f6b4a; background: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.t-rep { display: grid; gap: 3px; margin-top: 12px; padding: 9px 11px; border-radius: 6px; font-size: 12px; }
.t-rep strong { font-size: 13px; }
.t-rep small { font-size: 11px; opacity: .85; }
.t-rep ul { display: grid; gap: 2px; margin: 5px 0 0; padding: 0; list-style: none; }
.t-rep li span { margin-right: 8px; opacity: .7; }
.t-rep li.more { opacity: .75; }
.t-rep--none { color: #66776c; background: #f1f4ef; }
.t-rep--some { color: #7a5a12; background: #fdf3d6; }
.t-rep--many { color: #8a3a2e; background: #fde7e2; }
.t-history { margin-top: 14px; }
.t-history h3 { margin: 0 0 6px; color: #66776c; font-size: 12px; }
.t-history ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; font-size: 12px; color: #4f5f56; }
.t-history li span { margin-right: 8px; color: #8a978e; }
.t-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid #e6ebe5; }
.t-actions button { padding: 9px 13px; border: 0; border-radius: 5px; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.warn { color: #7a5a12; background: #fff1c9; }
.adm-backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.adm-modal { display: grid; gap: 14px; width: min(100%, 440px); padding: 18px; border-radius: 8px; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.3); }
.adm-modal header { display: flex; align-items: center; justify-content: space-between; }
.adm-modal h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.adm-modal header button { border: 0; background: none; color: #68766f; font-size: 22px; cursor: pointer; }
.m-profile { display: flex; align-items: center; gap: 14px; }
.m-profile p { margin: 3px 0; color: #5d6d64; font-size: 13px; }
.m-profile small { color: #7d8b81; font-size: 11px; }
.m-note { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.m-alert { margin: 0; padding: 10px 12px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 12px; line-height: 1.5; }
.m-durations { display: flex; gap: 8px; }
.m-durations button { flex: 1; padding: 10px; border: 1px solid #dfe6dc; border-radius: 6px; color: #4f5f56; background: #f8faf7; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.m-durations button.on { border-color: #7fae5a; color: #19382f; background: #f1f9e4; box-shadow: 0 0 0 3px rgba(127,174,90,.16); }
.m-field { display: grid; gap: 6px; color: #66776c; font-size: 12px; font-weight: 700; }
.m-field textarea { padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 6px; background: #f8faf7; font: 14px/1.5 'DM Sans', sans-serif; resize: vertical; }
.m-actions { display: flex; justify-content: flex-end; gap: 8px; }
.m-actions button { padding: 10px 16px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.m-actions button:disabled { opacity: .5; cursor: not-allowed; }
.danger-solid { color: #fff; background: #c0493a; }
.adm-toast { position: fixed; right: 22px; bottom: 22px; padding: 12px 16px; border-radius: 6px; color: #fff; background: #19382f; font-size: 13px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
@media (max-width: 860px) { .adm { grid-template-columns: 1fr; } .adm-grid { grid-template-columns: 1fr; } .adm-side { flex-direction: row; flex-wrap: wrap; align-items: center; } .adm-back { margin: 0 0 0 auto; } }
</style>
