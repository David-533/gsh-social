<script setup>
import { computed, ref } from "vue";

// Aperçu de développement : données fictives, aucun appel à Firebase.
const tab = ref("staff");
const filter = ref("new");
const items = ref([
  { id: 1, kind: "staff", category: "Bug", pseudo: "Léa", email: "lea@exemple.fr", date: "Aujourd’hui, 09:12", status: "new", text: "Le bouton « Rester connecté » ne garde pas ma session sur mon téléphone. Je dois me reconnecter à chaque fois." },
  { id: 2, kind: "staff", category: "Question", pseudo: "Malik", email: "malik@exemple.fr", date: "Hier, 21:40", status: "new", text: "Bonjour, est-ce qu’on peut changer son pseudo après l’inscription ? Je ne trouve pas où le faire." },
  { id: 3, kind: "staff", category: "Autre", pseudo: "Amélie", email: "amelie@exemple.fr", date: "Lundi, 18:05", status: "done", text: "Super application ! Une idée : pouvoir épingler une conversation en haut de la liste." },
  { id: 4, kind: "report", category: "Publication", pseudo: "Signalé : Karim", email: "Signalé par Inès", date: "Aujourd’hui, 08:30", status: "new", text: "Motif : contenu inapproprié. Précisions : « Cette publication contient des insultes envers un autre membre. »" },
  { id: 5, kind: "report", category: "Profil", pseudo: "Signalé : Bot_4521", email: "Signalé par Yanis", date: "Mardi, 14:20", status: "progress", text: "Motif : spam. Précisions : « Ce compte envoie le même lien à tout le monde. »" },
]);
const selectedId = ref(1);
const toast = ref("");
const labels = { new: "Nouveau", progress: "En cours", done: "Traité" };

const list = computed(() => items.value.filter(i => i.kind === tab.value && (filter.value === "all" || i.status === filter.value)));
const selected = computed(() => items.value.find(i => i.id === selectedId.value));
const count = kind => items.value.filter(i => i.kind === kind && i.status === "new").length;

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
function selectTab(next) {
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
        <button type="button" :class="{ on: tab === 'staff' }" @click="selectTab('staff')">Messages du staff <b v-if="count('staff')">{{ count("staff") }}</b></button>
        <button type="button" :class="{ on: tab === 'report' }" @click="selectTab('report')">Signalements <b v-if="count('report')">{{ count("report") }}</b></button>
        <button type="button" disabled>Annonces du bandeau <small>bientôt</small></button>
        <button type="button" disabled>Utilisateurs <small>bientôt</small></button>
      </nav>
      <a class="adm-back">← Retour à l’appli</a>
    </aside>

    <main class="adm-main">
      <header>
        <h1>{{ tab === "staff" ? "Messages du staff" : "Signalements" }}</h1>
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
          <p class="d-meta"><i>{{ selected.category }}</i> · {{ selected.date }}</p>
          <p class="d-text">{{ selected.text }}</p>
          <div class="d-actions">
            <button type="button" class="ghost" @click="setStatus('progress')">En cours</button>
            <button type="button" class="primary" @click="setStatus('done')">Marquer comme traité</button>
            <button type="button" class="danger" @click="remove">Supprimer</button>
          </div>
        </section>
        <section v-else class="adm-detail adm-empty">Sélectionne un message à gauche.</section>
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
.adm-toast { position: fixed; right: 22px; bottom: 22px; padding: 12px 16px; border-radius: 6px; color: #fff; background: #19382f; font-size: 13px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
@media (max-width: 860px) { .adm { grid-template-columns: 1fr; } .adm-grid { grid-template-columns: 1fr; } .adm-side { flex-direction: row; flex-wrap: wrap; align-items: center; } .adm-back { margin: 0 0 0 auto; } }
</style>
