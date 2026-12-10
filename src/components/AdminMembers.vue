<script setup>
// Les comptes inscrits (hors staff). Aucun suivi : on ne montre ni présence ni dernière visite.
import { computed, onMounted, ref } from "vue";
import { collection, getDocs, limit, query } from "firebase/firestore";
import { db } from "../firebase";
import { getStaffIds } from "../services/adminService";
import { joinedText, memberRows } from "../utils/members";

const data = ref(null);
const search = ref("");
const error = ref("");

const rows = computed(() => data.value ? memberRows(data.value.users, data.value.staff, data.value.sanctions, search.value) : []);
const total = computed(() => data.value ? memberRows(data.value.users, data.value.staff, data.value.sanctions).length : 0);
const docs = snapshot => snapshot.docs.map(item => ({ id: item.id, ...item.data() }));

onMounted(async () => {
  try {
    const [users, sanctions, staff] = await Promise.all([
      getDocs(query(collection(db, "users"), limit(500))),
      getDocs(collection(db, "sanctions")),
      getStaffIds(),
    ]);
    data.value = { users: docs(users), sanctions: new Map(docs(sanctions).map(item => [item.id, item])), staff };
  } catch (failure) {
    console.error("Members error", failure);
    error.value = "Impossible de lire les comptes. Vérifie ta connexion et réessaie.";
  }
});
</script>

<template>
  <div class="mbr">
    <p v-if="error" class="mbr-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="mbr-count">Chargement…</p>
    <template v-else>
      <p class="mbr-count">{{ total }} compte{{ total > 1 ? "s" : "" }}</p>
      <input v-model="search" type="search" class="mbr-search" placeholder="Chercher un pseudo…" aria-label="Chercher un pseudo" />
      <ul>
        <li v-for="member in rows" :key="member.id">
          <img v-if="member.photo" :src="member.photo" alt="" />
          <span v-else class="mbr-initial" aria-hidden="true">{{ member.pseudo[0].toUpperCase() }}</span>
          <div><strong>{{ member.pseudo }}</strong><small>{{ joinedText(member.joined) }}</small></div>
          <span v-if="member.sanction" class="mbr-tag">{{ member.sanction }}</span>
        </li>
      </ul>
      <p v-if="!rows.length" class="mbr-count">{{ search ? "Aucun compte avec ce pseudo." : "Aucun membre pour l’instant." }}</p>
    </template>
  </div>
</template>

<style scoped>
.mbr { display: grid; align-content: start; gap: 10px; min-height: 0; overflow-y: auto; color: #233b30; }
.mbr > * { width: 100%; max-width: 720px; }
.mbr ul { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.mbr li { display: flex; align-items: center; gap: 11px; padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; }
.mbr img, .mbr-initial { width: 36px; height: 36px; flex: none; border-radius: 50%; object-fit: cover; }
.mbr-initial { display: grid; place-items: center; background: #cfe0d4; font-weight: 700; }
.mbr li div { display: grid; flex: 1; min-width: 0; font-size: 13px; overflow-wrap: anywhere; }
.mbr li small { color: #7d8b81; font-size: 11px; }
.mbr-tag { padding: 3px 9px; border-radius: 10px; color: #8a3328; background: #fbe3e0; font-size: 11px; font-weight: 700; }
.mbr-count { margin: 0; color: #7d8b81; font-size: 13px; }
.mbr-search { box-sizing: border-box; padding: 9px 11px; border: 1px solid #dfe6dc; border-radius: 6px; color: #233b30; background: #fff; font: 400 13px 'DM Sans', sans-serif; }
.mbr-error { margin: 0; padding: 10px 12px; border-radius: 6px; color: #8a3328; background: #fbe3e0; font-size: 13px; }
html[data-theme="dark"] .mbr { color: #e6efe9; }
html[data-theme="dark"] .mbr li, html[data-theme="dark"] .mbr-search { border-color: #33423a; color: #e6efe9; background: #1b2420; }
html[data-theme="dark"] .mbr-initial { color: #19382f; }
</style>
