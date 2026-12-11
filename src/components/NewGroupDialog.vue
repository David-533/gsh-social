<script>
// Nom et photo gardés quand on part « trouver des membres », pour les retrouver en revenant.
let draft = null;
</script>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { GROUP_MAX_MEMBERS, GROUP_NAME_MAX, createGroup, getMutualFollowers } from "../services/groupService";
import { useRouter } from "vue-router";
import FindMembersButton from "./FindMembersButton.vue";

const props = defineProps({ currentUid: { type: String, required: true } });
const emit = defineEmits(["close", "created"]);
const userStore = useUserStore();
const router = useRouter();

const name = ref("");
const search = ref("");
const people = ref([]);
const selected = ref([]);
const loading = ref(true);
const busy = ref(false);
const errorMessage = ref("");
const loadFailed = ref(false);
const photoFile = ref(null);
const photoPreview = ref("");

const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("fr-FR");
  return people.value.filter(person => !term || (person.pseudo || "").toLocaleLowerCase("fr-FR").includes(term));
});
const canCreate = computed(() => name.value.trim().length > 0 && !busy.value);

function toggle(uid) {
  selected.value = selected.value.includes(uid) ? selected.value.filter(id => id !== uid) : [...selected.value, uid];
}

function pickPhoto(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  errorMessage.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) { errorMessage.value = "Choisis une image."; return; }
  if (file.size > 10 * 1024 * 1024) { errorMessage.value = "La photo doit faire 10 Mo maximum."; return; }
  clearPhoto();
  photoFile.value = file;
  photoPreview.value = URL.createObjectURL(file);
}

function clearPhoto() {
  photoFile.value = null;
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  photoPreview.value = "";
}

const onKey = event => { if (event.key === "Escape" && !busy.value) emit("close"); };
function findMembers() {
  draft = { uid: props.currentUid, name: name.value, photo: photoFile.value };
  emit("close");
  router.push("/recherche");
}

onMounted(async () => {
  document.addEventListener("keydown", onKey);
  if (draft?.uid === props.currentUid) {
    name.value = draft.name;
    if (draft.photo) { photoFile.value = draft.photo; photoPreview.value = URL.createObjectURL(draft.photo); }
  }
  draft = null;
  try { people.value = await getMutualFollowers(props.currentUid); }
  catch { loadFailed.value = true; errorMessage.value = "Impossible de charger tes abonnés. Réessaie."; }
  finally { loading.value = false; }
});
onBeforeUnmount(() => { document.removeEventListener("keydown", onKey); clearPhoto(); });

async function submit() {
  if (!canCreate.value) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    const result = await createGroup(props.currentUid, name.value, selected.value.slice(0, GROUP_MAX_MEMBERS - 1), photoFile.value, userStore.getProfile().pseudo);
    emit("created", result);
  } catch (error) {
    errorMessage.value = error?.code === "email-not-confirmed" ? error.message : "Impossible de créer le groupe. Réessaie.";
    busy.value = false;
  }
}
</script>

<template>
  <div class="dialog-backdrop" @click.self="!busy && emit('close')">
    <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="new-group-title" @submit.prevent="submit">
      <header>
        <h2 id="new-group-title">Nouveau groupe</h2>
        <button type="button" aria-label="Fermer" :disabled="busy" @click="emit('close')">×</button>
      </header>
      <div class="dialog-body">
        <div class="photo-pick">
          <label class="photo-circle" :class="{ filled: photoPreview }" title="Choisir une photo">
            <img v-if="photoPreview" :src="photoPreview" alt="Photo du groupe" />
            <span v-else aria-hidden="true">👥</span>
            <input type="file" accept="image/*" :disabled="busy" @change="pickPhoto" />
          </label>
          <div class="photo-text">
            <strong>Photo du groupe</strong>
            <small>Facultatif.</small>
            <button v-if="photoPreview" type="button" class="photo-remove" @click="clearPhoto">Retirer la photo</button>
          </div>
        </div>
        <label>Nom du groupe
          <input v-model="name" type="text" :maxlength="GROUP_NAME_MAX" placeholder="Ex. : Randonnée du dimanche" autofocus />
        </label>
        <p v-if="loading" class="hint">Chargement…</p>
        <FindMembersButton v-else-if="!people.length && !loadFailed" @click="findMembers" />
        <template v-else-if="people.length">
          <div class="people-head">
            <span>Inviter parmi tes abonnés mutuels <b v-if="selected.length">({{ selected.length }})</b></span>
            <input v-if="people.length > 6" v-model="search" type="search" placeholder="Rechercher…" aria-label="Rechercher un abonné" />
          </div>
          <ul class="people">
            <li v-for="person in filtered" :key="person.id">
              <label class="person">
                <img :src="person.photo || DEFAULT_PROFILE_PHOTO" alt="" />
                <span>{{ person.pseudo }}</span>
                <input type="checkbox" :checked="selected.includes(person.id)" :disabled="!selected.includes(person.id) && selected.length >= GROUP_MAX_MEMBERS - 1" @change="toggle(person.id)" />
              </label>
            </li>
          </ul>
          <p class="hint">Chaque personne reçoit une invitation et doit l’accepter. {{ GROUP_MAX_MEMBERS }} membres au maximum.</p>
        </template>
        <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
      </div>
      <footer>
        <button type="button" class="ghost" :disabled="busy" @click="emit('close')">Annuler</button>
        <button type="submit" class="primary" :disabled="!canCreate">{{ busy ? "Création…" : "Créer le groupe" }}</button>
      </footer>
    </form>
  </div>
</template>

<style scoped>
/* Mêmes couleurs que la messagerie : le thème passe par des variables. */
.dialog-backdrop { --card: #fff; --field: #f4f6f1; --raised: #e9ede5; --line: #e2e7dd; --text: #15251e; --soft: #4b5a52; --muted: #6d7b73; --mine: #c9ef74; --on-mine: #19382f; --red: #a3402f; position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(0,0,0,.55); }
.dialog { display: flex; width: min(100%, 440px); max-height: 90svh; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: 22px; color: var(--text); background: var(--card); box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.dialog header { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 1px solid var(--line); }
.dialog h2 { margin: 0; color: var(--text); font: 700 17px 'Space Grotesk', sans-serif; }
.dialog header button { width: 32px; height: 32px; border: 0; border-radius: 10px; color: var(--soft); background: var(--raised); font-size: 20px; line-height: 1; cursor: pointer; }
.dialog-body { display: grid; gap: 12px; padding: 16px 18px; overflow-y: auto; }
.dialog-body > label { display: grid; gap: 5px; color: var(--soft); font-size: 12px; font-weight: 700; }
.dialog-body input[type="text"], .dialog-body input[type="search"] { min-width: 0; padding: 11px 14px; border: 1px solid var(--line); border-radius: 14px; color: var(--text); background: var(--field); font: 16px 'DM Sans', sans-serif; }
.people-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--soft); font-size: 12px; font-weight: 700; }
.people-head input { width: 130px; padding: 6px 10px !important; }
.people { display: grid; max-height: 240px; margin: 0; padding: 0; overflow-y: auto; list-style: none; border: 1px solid var(--line); border-radius: 14px; }
.person { display: flex; align-items: center; gap: 10px; padding: 8px 10px; cursor: pointer; }
.person:hover { background: var(--field); }
.person img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
.person span { flex: 1; font-size: 13px; font-weight: 600; }
.person input { width: 18px; height: 18px; accent-color: var(--on-mine); }
.photo-pick { display: flex; align-items: center; gap: 14px; }
.photo-circle { position: relative; display: grid; width: 68px; height: 68px; flex: 0 0 68px; place-items: center; overflow: hidden; border-radius: 22px; background: var(--mine); font-size: 28px; cursor: pointer; }
.photo-circle img { width: 100%; height: 100%; object-fit: cover; }
.photo-circle input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.photo-text { display: grid; gap: 2px; }
.photo-text strong { color: var(--text); font-size: 13px; }
.photo-text small { color: var(--muted); font-size: 11.5px; }
.photo-remove { width: fit-content; padding: 0; border: 0; color: var(--red); background: none; font-size: 11px; font-weight: 700; cursor: pointer; }
.hint { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.5; }
.error { margin: 0; color: var(--red); font-size: 12px; }
.dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 18px; border-top: 1px solid var(--line); }
.dialog footer button { padding: 10px 16px; border: 0; border-radius: 12px; font-size: 13px; font-weight: 700; cursor: pointer; }
.ghost { color: var(--text); background: var(--raised); }
.primary { color: var(--on-mine); background: var(--mine); }
.dialog footer button:disabled { opacity: .5; cursor: not-allowed; }
</style>

<style>
/* Hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur. */
html[data-theme="dark"] .dialog-backdrop { --card: #11131c; --field: #07080d; --raised: #1a1d29; --line: #2a2e40; --text: #f4f6ff; --soft: #c9cee4; --muted: #9097b5; --mine: #8b9bff; --on-mine: #07080d; --red: #ff8296; }
html[data-theme="dark"] .person input { accent-color: #8b9bff; }
</style>
