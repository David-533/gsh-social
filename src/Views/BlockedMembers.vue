<script setup>
import { computed, ref, watch } from "vue";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { blockedIds, unblockMember } from "../services/blockedMembers";
import { getMessageMember } from "../services/messageService";

const userStore = useUserStore();
const errorMessage = ref("");
const busyId = ref("");
const members = ref({});

// La liste des bloqués vient de la mise en page ; ici on retrouve leur pseudo et leur photo.
watch(blockedIds, ids => {
  ids.filter(id => !(id in members.value)).forEach(id => {
    members.value = { ...members.value, [id]: null };
    getMessageMember(id).then(member => { members.value = { ...members.value, [id]: member }; }).catch(() => {});
  });
}, { immediate: true });

const list = computed(() => blockedIds.value.map(id => ({
  id,
  pseudo: members.value[id]?.pseudo || "Membre",
  photo: members.value[id]?.photo || DEFAULT_PROFILE_PHOTO,
})));

async function unblock(id) {
  if (busyId.value) return;
  busyId.value = id;
  errorMessage.value = "";
  try {
    await unblockMember(userStore.user.uid, id);
  } catch (error) {
    console.error("Unblock error", error);
    errorMessage.value = "Impossible de débloquer ce membre. Réessaie.";
  } finally {
    busyId.value = "";
  }
}
</script>

<template>
  <main class="blocked-page">
    <RouterLink class="back" to="/parametres">← Paramètres</RouterLink>
    <header class="blocked-head">
      <h1>Membres bloqués</h1>
      <p>Un membre bloqué ne peut plus t’écrire et tu ne vois plus ses publications ni ses commentaires. Il n’est pas prévenu.</p>
    </header>

    <p v-if="errorMessage" class="blocked-error" role="alert">{{ errorMessage }}</p>

    <p v-if="!list.length" class="blocked-empty">Tu n’as bloqué personne.</p>
    <ul v-else class="blocked-list">
      <li v-for="member in list" :key="member.id">
        <img :src="member.photo" :alt="`Photo de ${member.pseudo}`" />
        <RouterLink class="blocked-name" :to="`/profil/${encodeURIComponent(member.id)}`">{{ member.pseudo }}</RouterLink>
        <button type="button" :disabled="busyId === member.id" @click="unblock(member.id)">{{ busyId === member.id ? "…" : "Débloquer" }}</button>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.blocked-page { max-width: 640px; margin: 0 auto; color: #23332d; font-family: 'DM Sans', sans-serif; }
.back { display: inline-block; margin-bottom: 10px; color: #2f6b4a; font-size: 12px; font-weight: 700; text-decoration: none; }
.blocked-head h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.blocked-head p { margin: 6px 0 18px; color: #68756e; font-size: 13px; line-height: 1.5; }
.blocked-error { margin: 0 0 14px; color: #a64e43; font-size: 13px; }
.blocked-empty { padding: 28px 18px; border: 1px solid #e1e9e1; border-radius: 8px; color: #6a7a72; background: #fff; font-size: 13px; text-align: center; }
.blocked-list { display: grid; margin: 0; padding: 0; border: 1px solid #e1e9e1; border-radius: 8px; overflow: hidden; background: #fff; list-style: none; }
.blocked-list li { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-top: 1px solid #e1e9e1; }
.blocked-list li:first-child { border-top: 0; }
.blocked-list img { width: 38px; height: 38px; flex: none; border-radius: 50%; object-fit: cover; }
.blocked-name { min-width: 0; flex: 1; overflow: hidden; color: #263c31; font-size: 14px; font-weight: 700; text-decoration: none; text-overflow: ellipsis; white-space: nowrap; }
.blocked-list button { flex: none; padding: 8px 14px; border: 1px solid #dfe6dc; border-radius: 6px; color: #2f503c; background: #eaf2e4; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.blocked-list button:disabled { opacity: .6; cursor: wait; }
html[data-theme="dark"] .blocked-head h1, html[data-theme="dark"] .blocked-name { color: #f4f6ff; }
html[data-theme="dark"] .blocked-head p, html[data-theme="dark"] .blocked-empty { color: #c9cee4; }
html[data-theme="dark"] .back { color: #8b9bff; }
html[data-theme="dark"] .blocked-empty, html[data-theme="dark"] .blocked-list { border-color: #2a2e40; background: #11131c; }
html[data-theme="dark"] .blocked-list li { border-color: #2a2e40; }
html[data-theme="dark"] .blocked-list button { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .blocked-page { color: #f4f6ff; }
html[data-theme="dark"] .back { color: #aab5ff; }
html[data-theme="dark"] .blocked-head h1 { color: #f4f6ff; }
html[data-theme="dark"] .blocked-head p { color: #c9cee4; }
html[data-theme="dark"] .blocked-empty { border: 1px solid #2a2e40; color: #c9cee4; }
html[data-theme="dark"] .blocked-list { border: 1px solid #2a2e40; }
html[data-theme="dark"] .blocked-name { color: #f4f6ff; }
</style>
