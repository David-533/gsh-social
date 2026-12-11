<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { GROUP_MAX_MEMBERS, GROUP_NAME_MAX, createGroup, getMutualFollowers } from "../services/groupService";

const props = defineProps({ currentUid: { type: String, required: true } });
const emit = defineEmits(["close", "created"]);
const userStore = useUserStore();

const name = ref("");
const search = ref("");
const people = ref([]);
const selected = ref([]);
const loading = ref(true);
const busy = ref(false);
const errorMessage = ref("");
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
onMounted(async () => {
  document.addEventListener("keydown", onKey);
  try { people.value = await getMutualFollowers(props.currentUid); }
  catch { errorMessage.value = "Impossible de charger tes abonnés. Réessaie."; }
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
            <small>Facultatif. Sans photo, une icône par défaut est utilisée.</small>
            <button v-if="photoPreview" type="button" class="photo-remove" @click="clearPhoto">Retirer la photo</button>
          </div>
        </div>
        <label>Nom du groupe
          <input v-model="name" type="text" :maxlength="GROUP_NAME_MAX" placeholder="Ex. : Projet SIO" autofocus />
        </label>
        <div class="people-head">
          <span>Inviter parmi tes abonnés mutuels <b v-if="selected.length">({{ selected.length }})</b></span>
          <input v-if="people.length > 6" v-model="search" type="search" placeholder="Rechercher…" aria-label="Rechercher un abonné" />
        </div>
        <p v-if="loading" class="hint">Chargement…</p>
        <p v-else-if="!people.length" class="hint">Tu n’as pas encore d’abonné mutuel. Tu peux créer le groupe seul et inviter plus tard.</p>
        <ul v-else class="people">
          <li v-for="person in filtered" :key="person.id">
            <label class="person">
              <img :src="person.photo || DEFAULT_PROFILE_PHOTO" alt="" />
              <span>{{ person.pseudo }}</span>
              <input type="checkbox" :checked="selected.includes(person.id)" :disabled="!selected.includes(person.id) && selected.length >= GROUP_MAX_MEMBERS - 1" @change="toggle(person.id)" />
            </label>
          </li>
        </ul>
        <p class="hint">Chaque personne reçoit une invitation et doit l’accepter. {{ GROUP_MAX_MEMBERS }} membres au maximum.</p>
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
.dialog-backdrop { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.dialog { display: flex; width: min(100%, 440px); max-height: 90svh; flex-direction: column; overflow: hidden; border-radius: 8px; color: #23332d; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.dialog header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-bottom: 1px solid #e6ebe5; }
.dialog h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.dialog header button { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #68766f; background: transparent; font-size: 22px; line-height: 1; cursor: pointer; }
.dialog-body { display: grid; gap: 12px; padding: 16px 18px; overflow-y: auto; }
.dialog-body > label { display: grid; gap: 5px; color: #66776c; font-size: 12px; font-weight: 700; }
.dialog-body input[type="text"], .dialog-body input[type="search"] { min-width: 0; padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 6px; color: inherit; background: #f8faf7; font: 14px 'DM Sans', sans-serif; }
.people-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #66776c; font-size: 12px; font-weight: 700; }
.people-head input { width: 130px; padding: 6px 10px !important; font-size: 12px !important; }
.people { display: grid; max-height: 240px; margin: 0; padding: 0; overflow-y: auto; list-style: none; border: 1px solid #e6ebe5; border-radius: 6px; }
.person { display: flex; align-items: center; gap: 10px; padding: 8px 10px; cursor: pointer; }
.person:hover { background: #f2f5ef; }
.person img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
.person span { flex: 1; font-size: 13px; font-weight: 600; }
.person input { width: 18px; height: 18px; accent-color: #2f6b4a; }
.photo-pick { display: flex; align-items: center; gap: 14px; }
.photo-circle { position: relative; display: grid; width: 68px; height: 68px; flex: 0 0 68px; place-items: center; overflow: hidden; border: 2px dashed #9bc24a; border-radius: 50%; background: #c9ef74; font-size: 28px; cursor: pointer; }
.photo-circle.filled { border: 2px solid #c9ef74; }
.photo-circle img { width: 100%; height: 100%; object-fit: cover; }
.photo-circle input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.photo-text { display: grid; gap: 2px; }
.photo-text strong { color: #263c31; font-size: 13px; }
.photo-text small { color: #7d8b81; font-size: 11px; line-height: 1.4; }
.photo-remove { width: fit-content; padding: 0; border: 0; color: #a64e43; background: none; font-size: 11px; font-weight: 700; cursor: pointer; }
.hint { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.error { margin: 0; color: #a64e43; font-size: 12px; }
.dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 18px; border-top: 1px solid #e6ebe5; }
.dialog footer button { padding: 10px 16px; border: 0; border-radius: 5px; font-size: 13px; font-weight: 700; cursor: pointer; }
.ghost { color: #4f5f56; background: #edf1ec; }
.primary { color: #19382f; background: #c9ef74; }
.dialog footer button:disabled { opacity: .5; cursor: not-allowed; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .dialog-backdrop { background: rgba(0,0,0,0.70); }
html[data-theme="dark"] .dialog { color: #f4f6ff; }
html[data-theme="dark"] .dialog h2 { color: #f4f6ff; }
html[data-theme="dark"] .dialog header button { color: #c9cee4; }
html[data-theme="dark"] .dialog-body > label { color: #c9cee4; }
html[data-theme="dark"] .dialog-body input[type="text"] { border: 1px solid #2a2e40; }
html[data-theme="dark"] .people-head { color: #c9cee4; }
html[data-theme="dark"] .person input { accent-color: #8b9bff; }
html[data-theme="dark"] .photo-circle { border: 2px dashed #8b9bff; background: #8b9bff; }
html[data-theme="dark"] .photo-circle.filled { border: 2px solid #8b9bff; }
html[data-theme="dark"] .photo-text strong { color: #f4f6ff; }
html[data-theme="dark"] .photo-text small { color: #9097b5; }
html[data-theme="dark"] .hint { color: #9097b5; }
html[data-theme="dark"] .ghost { color: #c9cee4; }
html[data-theme="dark"] .primary { color: #07080d; background: #8b9bff; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .dialog { color: #f4f6ff; background: #000000; }
html[data-theme="dark"] .dialog h2 { color: #f4f6ff; }
html[data-theme="dark"] .dialog header, html[data-theme="dark"] .dialog footer, html[data-theme="dark"] .people { border-color: #2a2e40; }
html[data-theme="dark"] .dialog-body input[type="text"], html[data-theme="dark"] .dialog-body input[type="search"] { border-color: #2a2e40; color: #f4f6ff; background: #11131c; }
html[data-theme="dark"] .photo-circle { border-color: #46519a; background: #232a55; }
html[data-theme="dark"] .photo-text strong { color: #f4f6ff; }
html[data-theme="dark"] .person:hover { background: #11131c; }
html[data-theme="dark"] .ghost { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .primary { color: #f4f6ff; background: #232a55; }
</style>
