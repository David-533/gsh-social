<script setup>
// Les comptes inscrits (hors staff). Aucun suivi : on ne montre ni présence ni dernière visite.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { getMembers, getStaffIds, subscribeSanctions } from "../services/adminService";
import { memberRows } from "../utils/members";

const props = defineProps({
  // Personnes signalées ou sanctionnées ({ uid, name, count }).
  people: { type: Array, default: () => [] },
  selected: { type: String, default: "" },
});
const emit = defineEmits(["pick", "first"]);

const users = ref(null);
const staff = ref(new Set());
const sanctions = ref(new Map());
const search = ref("");
const sort = ref("reports");
const error = ref("");
let stop = null;

const reportCount = computed(() => new Map(props.people.map(person => [person.uid, person.count])));
const accounts = computed(() => users.value ? memberRows(users.value, staff.value, sanctions.value) : []);
const rows = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("fr-FR");
  const known = new Set(accounts.value.map(member => member.id));
  // Un compte supprimé garde sa fiche : ses signalements et sanctions restent consultables.
  const gone = users.value ? props.people.filter(person => !known.has(person.uid) && !staff.value.has(person.uid)).map(person => ({ id: person.uid, pseudo: person.name, photo: "", joined: 0, sanction: "" })) : [];
  const list = [...accounts.value, ...gone]
    .map(member => ({ ...member, reports: reportCount.value.get(member.id) || 0 }))
    .filter(member => member.pseudo.toLocaleLowerCase("fr-FR").includes(term));
  if (sort.value === "name") return list.sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr"));
  if (sort.value === "joined") return list.sort((a, b) => b.joined - a.joined);
  return list.sort((a, b) => b.reports - a.reports || Number(Boolean(b.sanction)) - Number(Boolean(a.sanction)) || b.joined - a.joined);
});
const joined = time => time ? new Date(time).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "Inconnue";
const pick = member => emit("pick", { uid: member.id, name: member.pseudo, joined: member.joined, photo: member.photo });
// À l'arrivée, la première fiche s'ouvre toute seule (sur ordinateur, elle est à côté du tableau).
watch(rows, list => { if (!props.selected && list.length) emit("first", { uid: list[0].id, name: list[0].pseudo, joined: list[0].joined, photo: list[0].photo }); }, { immediate: true });

onMounted(async () => {
  const fail = failure => {
    console.error("Members error", failure);
    error.value = "Impossible de lire les comptes. Vérifie ta connexion et réessaie.";
  };
  stop = subscribeSanctions(list => { sanctions.value = new Map(list.map(item => [item.id, item])); }, fail);
  try {
    const [list, ids] = await Promise.all([getMembers(), getStaffIds()]);
    staff.value = ids;
    users.value = list;
  } catch (failure) { fail(failure); }
});
onBeforeUnmount(() => stop?.());
</script>

<template>
  <div class="mbr">
    <div class="mbr-tools">
      <span v-if="users">{{ accounts.length }} compte{{ accounts.length > 1 ? "s" : "" }}</span>
      <input v-model="search" type="search" placeholder="Chercher un pseudo" aria-label="Chercher un pseudo" />
    </div>
    <p v-if="error" class="mbr-error" role="alert">{{ error }}</p>
    <p v-else-if="!users" class="mbr-empty">Chargement…</p>
    <p v-else-if="!rows.length" class="mbr-empty">{{ search ? "Aucun compte avec ce pseudo." : "Aucun membre pour l’instant." }}</p>
    <div v-else class="mbr-table">
      <table>
        <thead>
          <tr>
            <th><button type="button" :class="{ on: sort === 'name' }" @click="sort = 'name'">Pseudo</button></th>
            <th class="mbr-joined"><button type="button" :class="{ on: sort === 'joined' }" @click="sort = 'joined'">Inscription</button></th>
            <th><button type="button" :class="{ on: sort === 'reports' }" @click="sort = 'reports'">Signalements</button></th>
            <th>Compte</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in rows" :key="member.id" :class="{ on: member.id === selected }" @click="pick(member)">
            <td>
              <button type="button" class="mbr-name">
                <img v-if="member.photo" :src="member.photo" alt="" />
                <span v-else aria-hidden="true">{{ member.pseudo[0].toUpperCase() }}</span>
                <strong>{{ member.pseudo }}</strong>
              </button>
            </td>
            <td class="mbr-joined">{{ joined(member.joined) }}</td>
            <td :class="{ 'mbr-many': member.reports >= 3 }">{{ member.reports || "Aucun" }}<span class="mbr-unit"> signalement{{ member.reports > 1 ? "s" : "" }}</span></td>
            <td><span :class="['badge', member.sanction ? 'bad' : 'ok']">{{ member.sanction || "Actif" }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.mbr { display: flex; min-width: 0; min-height: 0; flex-direction: column; gap: 10px; }
.mbr-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; color: var(--muted); font-size: 13px; }
.mbr-tools input { width: min(280px, 100%); height: 38px; margin-left: auto; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: var(--card); font: inherit; }
.mbr-table { min-height: 0; overflow: auto; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 11px 14px; border-bottom: 1px solid var(--line); text-align: left; }
th { position: sticky; top: 0; background: var(--card); color: var(--muted); font-size: 12px; }
th button { padding: 0; border: 0; color: inherit; background: none; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
th button.on { color: var(--text); }
th button.on::after { content: " ↓"; }
tbody tr { cursor: pointer; }
tbody tr:hover { background: var(--raised); }
tbody tr.on { background: var(--tint); }
.mbr-name { display: flex; align-items: center; gap: 10px; padding: 0; border: 0; color: var(--text); background: none; font: inherit; cursor: pointer; overflow-wrap: anywhere; text-align: left; }
.mbr-name img, .mbr-name span { width: 32px; height: 32px; flex: none; border-radius: 10px; object-fit: cover; }
.mbr-name span { display: grid; place-items: center; color: var(--on); background: var(--accent); font-weight: 700; }
.mbr-many { color: var(--red); font-weight: 700; }
.badge { padding: 2px 9px; border-radius: 8px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.badge.ok { color: var(--green); background: var(--greenbg); }
.badge.bad { color: var(--red); background: var(--redbg); }
.mbr-empty, .mbr-error { margin: 0; padding: 28px; border-radius: 16px; color: var(--muted); background: var(--card); text-align: center; }
.mbr-error { color: var(--red); background: var(--redbg); }
.mbr-unit { display: none; }
@media (max-width: 860px) {
  /* Sur téléphone : une carte par membre, les titres de colonnes deviennent des boutons de tri. */
  .mbr-tools input { width: 100%; height: 42px; margin: 0; border-color: transparent; border-radius: 13px; }
  .mbr-table { overflow: visible; border: 0; background: none; }
  table, thead, tbody { display: block; }
  thead tr { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  th { position: static; padding: 0; border: 0; background: none; }
  th:last-child { display: none; }
  th button { min-height: 34px; padding: 0 12px; border: 1px solid var(--line); border-radius: 20px; }
  th button.on { border-color: var(--accent); background: var(--tint); }
  th button.on::after { content: ""; }
  tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; margin-bottom: 8px; padding: 12px; border-radius: 16px; background: var(--card); }
  tbody tr.on, tbody tr:hover { background: var(--card); }
  td { display: block; padding: 0; border: 0; }
  td:first-child { grid-column: 1; grid-row: 1; }
  td:last-child { grid-column: 2; grid-row: 1; }
  td:nth-child(3) { grid-column: 1 / -1; padding-left: 42px; color: var(--muted); font-size: 12px; }
  td.mbr-many { color: var(--red); }
  td.mbr-joined { display: none; }
  .mbr-unit { display: inline; }
}
</style>
