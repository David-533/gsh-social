<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { photoThumbnail } from "../services/cloudinary";
import DeletionCalendar from "./DeletionCalendar.vue";
import FindMembersButton from "./FindMembersButton.vue";
import { useRouter } from "vue-router";
import { withDays } from "../utils/messageTime";
import { GROUP_MAX_MEMBERS, getMutualFollowers, inviteToGroup, GROUP_DELETE_MAX_DAYS, GROUP_DELETE_MIN_HOURS, GROUP_NAME_MAX, cancelGroupDeletion, deleteGroup, leaveGroup, markGroupRead, removeFromGroup, removeGroupPhoto, renameGroup, scheduleGroupDeletion, updateGroupPhoto, sendGroupMessage, subscribeGroupMessages } from "../services/groupService";

const props = defineProps({
  group: { type: Object, required: true },
  members: { type: Object, required: true },
  currentUid: { type: String, required: true },
  blockedIds: { type: Array, default: () => [] },
});
const emit = defineEmits(["close", "left", "zoom"]);
const userStore = useUserStore();
const router = useRouter();

const messages = ref([]);
const text = ref("");
const pendingImage = ref(null);
const imagePreview = ref("");
const busy = ref(false);
const errorMessage = ref("");
const showInfo = ref(false);
const candidates = ref([]);
const loadingCandidates = ref(false);
const candidatesLoaded = ref(false);
const confirmLeave = ref(false);
const confirmDelete = ref(false);
const editingName = ref(false);
const nameDraft = ref("");
const deleteChoice = ref(1);
const deleteCustom = ref(0);
const changingDate = ref(false);
const DELETE_CHOICES = [[1, "Dans 24 h"], [3, "3 jours"], [7, "7 jours"], [30, "30 jours"], [0, "Choisir une date"]];
let stopMessages;
let lastMarked = "";

const deleteAtMs = computed(() => props.group.deleteAt?.toMillis?.() || 0);
const now = ref(Date.now());
const clock = setInterval(() => { now.value = Date.now(); }, 30000);
const deletionScheduled = computed(() => deleteAtMs.value > 0);
const deletionReady = computed(() => deletionScheduled.value && deleteAtMs.value <= now.value);
const deleteDate = computed(() => deleteAtMs.value ? new Date(deleteAtMs.value).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "");
const isOwner = computed(() => props.group.ownerId === props.currentUid);
const memberIds = computed(() => props.group.memberIds || []);
const invitedIds = computed(() => props.group.invitedIds || []);
const total = computed(() => memberIds.value.length + invitedIds.value.length);
const canInvite = computed(() => isOwner.value && total.value < GROUP_MAX_MEMBERS);
const available = computed(() => candidates.value.filter(person => !memberIds.value.includes(person.id) && !invitedIds.value.includes(person.id)));
const visibleMessages = computed(() => messages.value.filter(message => !props.blockedIds.includes(message.senderId)));
const threadMessages = computed(() => withDays(visibleMessages.value));
const thread = ref(null);
const initial = computed(() => props.group.name.charAt(0).toUpperCase());
const person = uid => props.members[uid] || { id: uid, pseudo: "Membre", photo: DEFAULT_PROFILE_PHOTO };
const photoOf = uid => person(uid).photo || DEFAULT_PROFILE_PHOTO;
const subtitle = computed(() => memberIds.value.map(uid => uid === props.currentUid ? "toi" : person(uid).pseudo).join(", "));
const colorOf = uid => `name-c${[...uid].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5}`;
const showAuthor = index => visibleMessages.value[index].senderId !== props.currentUid
  && (Boolean(threadMessages.value[index].day) || visibleMessages.value[index - 1]?.senderId !== visibleMessages.value[index].senderId);

function showError(error) {
  console.error("Group error", error);
  errorMessage.value = error.code === "email-not-confirmed" ? error.message
    : error.code === "permission-denied"
    ? "Action refusée. Tu n’es peut-être plus membre de ce groupe."
    : error.message === "image-too-large" || error.message === "image-invalid" ? "Cette photo ne peut pas être envoyée. Essaie une autre image."
      : "Impossible de charger ou d’envoyer le message. Réessaie.";
}

function clearImage() {
  pendingImage.value = null;
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value);
  imagePreview.value = "";
}

function pickImage(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  errorMessage.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) { errorMessage.value = "Choisis une image."; return; }
  if (file.size > 10 * 1024 * 1024) { errorMessage.value = "La photo doit faire 10 Mo maximum."; return; }
  clearImage();
  pendingImage.value = file;
  imagePreview.value = URL.createObjectURL(file);
}

watch(() => props.group.id, groupId => {
  stopMessages?.();
  messages.value = [];
  lastMarked = "";
  showInfo.value = false;
  confirmLeave.value = false;
  confirmDelete.value = false;
  changingDate.value = false;
  editingName.value = false;
  errorMessage.value = "";
  clearImage();
  markGroupRead(groupId, props.currentUid).catch(showError);
  stopMessages = subscribeGroupMessages(groupId, items => {
    messages.value = items;
    const latest = items.at(-1);
    if (latest && latest.senderId !== props.currentUid && latest.id !== lastMarked) {
      lastMarked = latest.id;
      markGroupRead(groupId, props.currentUid).catch(showError);
    }
  }, showError);
}, { immediate: true });

onBeforeUnmount(() => { stopMessages?.(); clearImage(); clearInterval(clock); });

async function send() {
  const value = text.value.trim();
  const image = pendingImage.value;
  if ((!value && !image) || busy.value) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    await sendGroupMessage(props.group.id, props.currentUid, value, image);
    text.value = "";
    clearImage();
    if (thread.value) thread.value.scrollTop = 0;
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function openInfo() {
  showInfo.value = !showInfo.value;
  if (showInfo.value) await loadCandidates();
}

// On ne dit « personne à inviter » qu'une fois la liste vraiment chargée.
async function loadCandidates() {
  if (!isOwner.value || candidates.value.length || loadingCandidates.value) return;
  loadingCandidates.value = true;
  try { candidates.value = await getMutualFollowers(props.currentUid); candidatesLoaded.value = true; }
  catch (error) { showError(error); }
  finally { loadingCandidates.value = false; }
}

async function invite(uid) {
  busy.value = true;
  errorMessage.value = "";
  try {
    await inviteToGroup(props.group.id, uid, {
      actor: { uid: props.currentUid, pseudo: userStore.getProfile().pseudo },
      group: { id: props.group.id, name: props.group.name },
    });
  }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function remove(uid, pending) {
  const name = person(uid).pseudo;
  if (!window.confirm(pending ? `Annuler l’invitation de ${name} ?` : `Retirer ${name} du groupe ?`)) return;
  busy.value = true;
  errorMessage.value = "";
  try { await removeFromGroup(props.group.id, uid, pending); }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

const customMin = computed(() => now.value + GROUP_DELETE_MIN_HOURS * 3600e3);
const customMax = computed(() => now.value + GROUP_DELETE_MAX_DAYS * 86400e3 - 3600e3);
const showDatePicker = computed(() => isOwner.value && (confirmDelete.value || changingDate.value));

function startChangingDate() {
  changingDate.value = true;
  deleteChoice.value = 1;
  showInfo.value = true;
  loadCandidates();
}

function startRename() {
  nameDraft.value = props.group.name;
  editingName.value = true;
}

async function saveName() {
  const value = nameDraft.value.trim();
  if (!value) { errorMessage.value = "Le nom du groupe ne peut pas être vide."; return; }
  if (value === props.group.name) { editingName.value = false; return; }
  busy.value = true;
  errorMessage.value = "";
  try { await renameGroup(props.group.id, value); editingName.value = false; }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function changePhoto(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  errorMessage.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) { errorMessage.value = "Choisis une image."; return; }
  if (file.size > 10 * 1024 * 1024) { errorMessage.value = "La photo doit faire 10 Mo maximum."; return; }
  busy.value = true;
  try { await updateGroupPhoto(props.group.id, file); }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function deletePhoto() {
  busy.value = true;
  errorMessage.value = "";
  try { await removeGroupPhoto(props.group.id); }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function planDeletion() {
  if (!isOwner.value) return;
  if (!confirmDelete.value && !changingDate.value) { confirmDelete.value = true; return; }
  const target = deleteChoice.value === 0
    ? deleteCustom.value
    : Date.now() + deleteChoice.value * 86400e3 + 60e3;
  if (!target || target < Date.now() + GROUP_DELETE_MIN_HOURS * 3600e3 - 60e3 || target > Date.now() + GROUP_DELETE_MAX_DAYS * 86400e3) {
    errorMessage.value = `Choisis une date entre ${GROUP_DELETE_MIN_HOURS} h et ${GROUP_DELETE_MAX_DAYS} jours à partir de maintenant.`;
    return;
  }
  busy.value = true;
  errorMessage.value = "";
  try { await scheduleGroupDeletion(props.group.id, target); confirmDelete.value = false; changingDate.value = false; }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function cancelDeletion() {
  busy.value = true;
  errorMessage.value = "";
  try { await cancelGroupDeletion(props.group.id); changingDate.value = false; }
  catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function removeGroup() {
  if (!isOwner.value || !deletionReady.value) return;
  if (!window.confirm("Supprimer définitivement ce groupe et tous ses messages ?")) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    await deleteGroup(props.group.id);
    emit("left");
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function leave() {
  if (!confirmLeave.value) { confirmLeave.value = true; return; }
  busy.value = true;
  try {
    await leaveGroup(props.group.id, props.currentUid);
    emit("left");
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}
</script>

<template>
  <section class="mc-chat" aria-label="Groupe">
    <div class="mc-main">
      <header class="mc-head">
        <button class="mc-round" type="button" aria-label="Retour aux conversations" @click="emit('close')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
        <img v-if="group.photo" class="mc-av mc-av--sq mc-av--sm" :src="photoThumbnail(group.photo, 120)" alt="" />
        <span v-else class="mc-av mc-av--sq mc-av--sm" aria-hidden="true">{{ initial }}</span>
        <button type="button" class="mc-who" @click="openInfo"><strong>{{ group.name }}</strong><small>{{ subtitle }}</small></button>
        <button class="mc-round" type="button" aria-label="Infos du groupe" title="Infos du groupe" :aria-expanded="showInfo" @click="openInfo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg></button>
      </header>

      <div v-if="deletionScheduled && isOwner && deletionReady" class="mc-banner mc-banner--remind" role="status">
        <p><strong>⏰ La date prévue est passée.</strong> Souhaites-tu supprimer le groupe ou annuler la suppression ? Rien n’est supprimé tant que tu n’as pas décidé.</p>
        <div class="mc-btns">
          <button type="button" class="mc-btn mc-btn--danger" :disabled="busy" @click="removeGroup">Supprimer le groupe</button>
          <button type="button" class="mc-btn" :disabled="busy" @click="cancelDeletion">Annuler la suppression</button>
          <button type="button" class="mc-btn" :disabled="busy" @click="startChangingDate">Changer la date</button>
        </div>
      </div>
      <div v-else-if="deletionScheduled" class="mc-banner" role="status">
        <p v-if="isOwner">Tu as programmé la suppression de ce groupe pour le {{ deleteDate }}. Tu peux l’annuler ou changer la date d’ici là.</p>
        <p v-else-if="deletionReady">Le créateur doit encore confirmer la suppression de ce groupe. Il reste actif en attendant.</p>
        <p v-else>⚠️ Le créateur va supprimer ce groupe le {{ deleteDate }}. Tous les messages seront effacés.</p>
        <div v-if="isOwner" class="mc-btns">
          <button type="button" class="mc-btn" :disabled="busy" @click="startChangingDate">Changer la date</button>
          <button type="button" class="mc-btn" :disabled="busy" @click="cancelDeletion">Annuler la suppression</button>
        </div>
      </div>

      <div ref="thread" :key="group.id" class="mc-msgs" aria-live="polite">
        <div class="mc-thread">
          <p v-if="!visibleMessages.length" class="mc-note">Aucun message. Écris le premier !</p>
          <template v-for="(message, index) in threadMessages" :key="message.id">
            <span v-if="message.day" class="mc-day">{{ message.day }}</span>
            <div class="mc-g" :class="{ own: message.senderId === currentUid }">
              <img v-if="message.senderId !== currentUid" :src="photoOf(message.senderId)" alt="" :class="{ ghost: !showAuthor(index) }" />
              <article class="mc-bubble" :class="{ own: message.senderId === currentUid, 'has-image': message.image }">
                <strong v-if="showAuthor(index)" class="mc-author" :class="colorOf(message.senderId)">{{ person(message.senderId).pseudo }}</strong>
                <button v-if="message.image" class="mc-image" type="button" aria-label="Agrandir la photo" @click="emit('zoom', message.image)"><img :src="photoThumbnail(message.image)" alt="Photo envoyée" /></button>
                <span v-if="message.text" class="mc-text" :class="{ 'mc-caption': message.image }">{{ message.text }}</span>
                <time>{{ message.time }}</time>
              </article>
            </div>
          </template>
        </div>
      </div>
      <p v-if="errorMessage" class="mc-error" role="alert">{{ errorMessage }}</p>
      <form class="mc-compose" @submit.prevent="send">
        <div v-if="imagePreview" class="mc-preview">
          <img :src="imagePreview" alt="Photo à envoyer" />
          1 photo prête à envoyer
          <button type="button" aria-label="Retirer la photo" @click="clearImage">×</button>
        </div>
        <label class="mc-attach" title="Envoyer une photo" aria-label="Envoyer une photo">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>
          <input type="file" accept="image/*" :disabled="busy" @change="pickImage" />
        </label>
        <input v-model="text" type="text" maxlength="2000" aria-label="Écrire au groupe" placeholder="Écrire au groupe…" :disabled="busy" />
        <button type="submit" class="mc-send" aria-label="Envoyer" :disabled="busy || (!text.trim() && !pendingImage)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      </form>
    </div>

    <aside v-if="showInfo" class="mc-info" aria-label="Infos du groupe">
      <div class="mc-itop">
        <button type="button" class="mc-round" aria-label="Fermer les infos" @click="showInfo = false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
        Infos du groupe
      </div>
      <p v-if="errorMessage" class="mc-error" role="alert">{{ errorMessage }}</p>
      <div class="mc-hero">
        <img v-if="group.photo" class="mc-av mc-av--sq" :src="photoThumbnail(group.photo, 240)" alt="Photo du groupe" />
        <span v-else class="mc-av mc-av--sq" aria-hidden="true">{{ initial }}</span>
        <form v-if="editingName" class="mc-rename" @submit.prevent="saveName">
          <input v-model="nameDraft" type="text" :maxlength="GROUP_NAME_MAX" aria-label="Nom du groupe" autofocus />
          <div class="mc-btns"><button type="button" class="mc-btn" :disabled="busy" @click="editingName = false">Annuler</button><button type="submit" class="mc-btn mc-btn--go" :disabled="busy">Enregistrer</button></div>
        </form>
        <h3 v-else>{{ group.name }}</h3>
        <small>{{ memberIds.length }} membre{{ memberIds.length > 1 ? "s" : "" }} sur {{ GROUP_MAX_MEMBERS }}</small>
        <div v-if="isOwner && !editingName" class="mc-links">
          <label :class="{ disabled: busy }">{{ group.photo ? "Changer la photo" : "Ajouter une photo" }}<input type="file" accept="image/*" :disabled="busy" @change="changePhoto" /></label>
          <button type="button" :disabled="busy" @click="startRename">Modifier le nom</button>
          <button v-if="group.photo" type="button" class="danger" :disabled="busy" @click="deletePhoto">Retirer la photo</button>
        </div>
      </div>

      <h4>Membres</h4>
      <div class="mc-card">
        <div v-for="uid in memberIds" :key="uid" class="mc-member">
          <img :src="photoOf(uid)" alt="" />
          <span>{{ uid === currentUid ? "Toi" : person(uid).pseudo }}</span>
          <em v-if="uid === group.ownerId">Créateur</em>
          <button v-else-if="isOwner" type="button" :aria-label="`Retirer ${person(uid).pseudo}`" :disabled="busy" @click="remove(uid, false)">×</button>
        </div>
      </div>

      <template v-if="invitedIds.length">
        <h4>Invitations en attente</h4>
        <div class="mc-card">
          <div v-for="uid in invitedIds" :key="uid" class="mc-member">
            <img :src="photoOf(uid)" alt="" />
            <span>{{ person(uid).pseudo }}</span>
            <button v-if="isOwner" type="button" :aria-label="`Annuler l’invitation de ${person(uid).pseudo}`" :disabled="busy" @click="remove(uid, true)">×</button>
          </div>
        </div>
      </template>

      <template v-if="isOwner">
        <h4>Inviter</h4>
        <p v-if="!canInvite" class="mc-note">Le groupe est complet.</p>
        <p v-else-if="loadingCandidates" class="mc-note">Chargement…</p>
        <FindMembersButton v-else-if="candidatesLoaded && !available.length" @click="router.push('/recherche')" />
        <div v-else-if="available.length" class="mc-card">
          <div v-for="item in available" :key="item.id" class="mc-member">
            <img :src="item.photo || DEFAULT_PROFILE_PHOTO" alt="" />
            <span>{{ item.pseudo }}</span>
            <button type="button" :disabled="busy" @click="invite(item.id)">Inviter</button>
          </div>
        </div>
      </template>

      <button v-if="!isOwner" type="button" class="mc-btn mc-btn--red" :disabled="busy" @click="leave">{{ confirmLeave ? "Confirmer : quitter" : "Quitter le groupe" }}</button>
      <template v-else>
        <p class="mc-note">Le créateur ne peut pas quitter le groupe, mais il peut le supprimer.</p>
        <p v-if="deletionScheduled && !changingDate" class="mc-warning">Suppression programmée pour le {{ deleteDate }}. Les membres sont prévenus.</p>
        <template v-else>
          <template v-if="showDatePicker">
            <h4>Supprimer le groupe le…</h4>
            <div class="mc-choices">
              <button v-for="[days, label] in DELETE_CHOICES" :key="days" type="button" :class="{ on: deleteChoice === days }" @click="deleteChoice = days">{{ label }}</button>
            </div>
            <template v-if="deleteChoice === 0">
              <DeletionCalendar v-model="deleteCustom" :min="customMin" :max="customMax" />
              <p class="mc-note">Entre {{ GROUP_DELETE_MIN_HOURS }} h et {{ GROUP_DELETE_MAX_DAYS }} jours à partir de maintenant.</p>
            </template>
            <p class="mc-warning">Les membres seront prévenus par un avertissement dans le groupe. Rien ne sera supprimé avant la date, et tu pourras annuler ou changer la date d’ici là.</p>
          </template>
          <button type="button" class="mc-btn mc-btn--red" :disabled="busy" @click="planDeletion">{{ showDatePicker ? "Prévenir les membres" : "Supprimer le groupe" }}</button>
          <button v-if="showDatePicker" type="button" class="mc-btn" :disabled="busy" @click="confirmDelete = false; changingDate = false">Annuler</button>
        </template>
      </template>
    </aside>
  </section>
</template>
