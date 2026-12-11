<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { photoThumbnail } from "../services/cloudinary";
import DeletionCalendar from "./DeletionCalendar.vue";
import { GROUP_MAX_MEMBERS, getMutualFollowers, inviteToGroup, GROUP_DELETE_MAX_DAYS, GROUP_DELETE_MIN_HOURS, GROUP_NAME_MAX, cancelGroupDeletion, deleteGroup, leaveGroup, markGroupRead, removeFromGroup, removeGroupPhoto, renameGroup, scheduleGroupDeletion, updateGroupPhoto, sendGroupMessage, subscribeGroupMessages } from "../services/groupService";

const props = defineProps({
  group: { type: Object, required: true },
  members: { type: Object, required: true },
  currentUid: { type: String, required: true },
  blockedIds: { type: Array, default: () => [] },
});
const emit = defineEmits(["close", "left", "zoom"]);
const userStore = useUserStore();

const messages = ref([]);
const text = ref("");
const pendingImage = ref(null);
const imagePreview = ref("");
const busy = ref(false);
const errorMessage = ref("");
const showInfo = ref(false);
const candidates = ref([]);
const loadingCandidates = ref(false);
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
const person = uid => props.members[uid] || { id: uid, pseudo: "Membre", photo: DEFAULT_PROFILE_PHOTO };
const photoOf = uid => person(uid).photo || DEFAULT_PROFILE_PHOTO;
const subtitle = computed(() => memberIds.value.map(uid => uid === props.currentUid ? "toi" : person(uid).pseudo).join(", "));
const colorOf = uid => `name-c${[...uid].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5}`;
const showAuthor = index => visibleMessages.value[index].senderId !== props.currentUid
  && visibleMessages.value[index - 1]?.senderId !== visibleMessages.value[index].senderId;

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
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function openInfo() {
  showInfo.value = !showInfo.value;
  if (showInfo.value && isOwner.value && !candidates.value.length && !loadingCandidates.value) {
    loadingCandidates.value = true;
    try { candidates.value = await getMutualFollowers(props.currentUid); }
    catch (error) { showError(error); }
    finally { loadingCandidates.value = false; }
  }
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
  <section class="chat-panel group-chat" aria-label="Groupe">
    <header class="chat-header">
      <button class="back-button" type="button" aria-label="Retour aux conversations" @click="emit('close')">←</button>
      <img v-if="group.photo" class="group-avatar group-avatar--photo" :src="photoThumbnail(group.photo, 120)" alt="" />
      <span v-else class="group-avatar" aria-hidden="true">👥</span>
      <div class="group-title"><strong>{{ group.name }}</strong><small>{{ subtitle }}</small></div>
      <button class="info-button" type="button" :aria-expanded="showInfo" @click="openInfo">{{ showInfo ? "Fermer" : "Infos" }}</button>
    </header>

    <div v-if="deletionScheduled && isOwner && deletionReady" class="deletion-banner deletion-banner--remind" role="status">
      <p><strong>⏰ La date prévue est passée.</strong> Souhaites-tu supprimer le groupe ou annuler la suppression ? Rien n’est supprimé tant que tu n’as pas décidé.</p>
      <div>
        <button type="button" class="danger" :disabled="busy" @click="removeGroup">Supprimer le groupe</button>
        <button type="button" :disabled="busy" @click="cancelDeletion">Annuler la suppression</button>
        <button type="button" :disabled="busy" @click="startChangingDate">Changer la date</button>
      </div>
    </div>
    <div v-else-if="deletionScheduled" class="deletion-banner" role="status">
      <p v-if="isOwner">Tu as programmé la suppression de ce groupe pour le {{ deleteDate }}. Tu peux l’annuler ou changer la date d’ici là.</p>
      <p v-else-if="deletionReady">Le créateur doit encore confirmer la suppression de ce groupe. Il reste actif en attendant.</p>
      <p v-else>⚠️ Le créateur va supprimer ce groupe le {{ deleteDate }}. Tous les messages seront effacés.</p>
      <div v-if="isOwner">
        <button type="button" :disabled="busy" @click="startChangingDate">Changer la date</button>
        <button type="button" :disabled="busy" @click="cancelDeletion">Annuler la suppression</button>
      </div>
    </div>

    <div class="group-body">
      <div class="group-main">
        <div class="chat-messages" aria-live="polite">
          <p v-if="!visibleMessages.length" class="chat-notice">Aucun message. Écris le premier !</p>
          <div v-for="(message, index) in visibleMessages" :key="message.id" class="group-row" :class="{ own: message.senderId === currentUid }">
            <img v-if="message.senderId !== currentUid" class="group-photo" :src="showAuthor(index) ? photoOf(message.senderId) : ''" alt="" :class="{ ghost: !showAuthor(index) }" />
            <article class="message-bubble" :class="{ own: message.senderId === currentUid, 'has-image': message.image }">
              <strong v-if="showAuthor(index)" class="group-author" :class="colorOf(message.senderId)">{{ person(message.senderId).pseudo }}</strong>
              <button v-if="message.image" class="bubble-image" type="button" aria-label="Agrandir la photo" @click="emit('zoom', message.image)"><img :src="photoThumbnail(message.image)" alt="Photo envoyée" /></button>
              <span v-if="message.text">{{ message.text }}</span>
            </article>
          </div>
        </div>
        <p v-if="errorMessage" class="chat-error" role="alert">{{ errorMessage }}</p>
        <form class="chat-input" @submit.prevent="send">
          <div v-if="imagePreview" class="attach-preview">
            <img :src="imagePreview" alt="Photo à envoyer" />
            <button type="button" aria-label="Retirer la photo" @click="clearImage">×</button>
          </div>
          <label class="attach-btn" title="Envoyer une photo" aria-label="Envoyer une photo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>
            <input type="file" accept="image/*" :disabled="busy" @change="pickImage" />
          </label>
          <input v-model="text" type="text" maxlength="2000" aria-label="Écrire au groupe" placeholder="Écrire au groupe…" :disabled="busy" />
          <button type="submit" :disabled="busy || (!text.trim() && !pendingImage)">Envoyer</button>
        </form>
      </div>

      <aside v-if="showInfo" class="group-info" aria-label="Infos du groupe">
        <div class="info-photo">
          <img v-if="group.photo" :src="photoThumbnail(group.photo, 240)" alt="Photo du groupe" />
          <span v-else aria-hidden="true">👥</span>
        </div>
        <div v-if="isOwner && !editingName" class="info-photo-actions">
          <label :class="{ disabled: busy }">{{ group.photo ? "Changer la photo" : "Ajouter une photo" }}<input type="file" accept="image/*" :disabled="busy" @change="changePhoto" /></label>
          <button type="button" class="link-btn" :disabled="busy" @click="startRename">Modifier le nom</button>
          <button v-if="group.photo" type="button" class="link-btn danger" :disabled="busy" @click="deletePhoto">Retirer la photo</button>
        </div>
        <form v-if="editingName" class="rename-form" @submit.prevent="saveName">
          <input v-model="nameDraft" type="text" :maxlength="GROUP_NAME_MAX" aria-label="Nom du groupe" autofocus />
          <div><button type="submit" class="ok" :disabled="busy">Enregistrer</button><button type="button" :disabled="busy" @click="editingName = false">Annuler</button></div>
        </form>
        <h3 v-else>{{ group.name }}</h3>
        <p class="group-count">{{ memberIds.length }} membre{{ memberIds.length > 1 ? "s" : "" }} sur {{ GROUP_MAX_MEMBERS }}</p>

        <h4>Membres</h4>
        <div v-for="uid in memberIds" :key="uid" class="group-member">
          <img :src="photoOf(uid)" alt="" />
          <span>{{ uid === currentUid ? "Toi" : person(uid).pseudo }}</span>
          <em v-if="uid === group.ownerId">Créateur</em>
          <button v-else-if="isOwner" type="button" class="icon-x" :aria-label="`Retirer ${person(uid).pseudo}`" :disabled="busy" @click="remove(uid, false)">×</button>
        </div>

        <template v-if="invitedIds.length">
          <h4>Invitations en attente</h4>
          <div v-for="uid in invitedIds" :key="uid" class="group-member">
            <img :src="photoOf(uid)" alt="" />
            <span>{{ person(uid).pseudo }}</span>
            <button v-if="isOwner" type="button" class="icon-x" :aria-label="`Annuler l’invitation de ${person(uid).pseudo}`" :disabled="busy" @click="remove(uid, true)">×</button>
          </div>
        </template>

        <template v-if="isOwner">
          <h4>Inviter</h4>
          <p v-if="!canInvite" class="group-note">Le groupe est complet.</p>
          <p v-else-if="loadingCandidates" class="group-note">Chargement…</p>
          <p v-else-if="!available.length" class="group-note">Personne à inviter. Seuls tes abonnés mutuels peuvent l’être.</p>
          <div v-else v-for="item in available" :key="item.id" class="group-member">
            <img :src="item.photo || DEFAULT_PROFILE_PHOTO" alt="" />
            <span>{{ item.pseudo }}</span>
            <button type="button" class="invite-btn" :disabled="busy" @click="invite(item.id)">Inviter</button>
          </div>
        </template>

        <button v-if="!isOwner" type="button" class="leave-btn" :disabled="busy" @click="leave">{{ confirmLeave ? "Confirmer : quitter" : "Quitter le groupe" }}</button>
        <template v-else>
          <p class="group-note group-note--end">Le créateur ne peut pas quitter le groupe, mais il peut le supprimer.</p>
          <p v-if="deletionScheduled && !changingDate" class="group-warning">Suppression programmée pour le {{ deleteDate }}. Les membres sont prévenus.</p>
          <template v-else>
            <template v-if="showDatePicker">
              <h4>Supprimer le groupe le…</h4>
              <div class="delete-choices">
                <button v-for="[days, label] in DELETE_CHOICES" :key="days" type="button" :class="{ on: deleteChoice === days }" @click="deleteChoice = days">{{ label }}</button>
              </div>
              <template v-if="deleteChoice === 0">
                <DeletionCalendar v-model="deleteCustom" :min="customMin" :max="customMax" />
                <p class="group-note">Entre {{ GROUP_DELETE_MIN_HOURS }} h et {{ GROUP_DELETE_MAX_DAYS }} jours à partir de maintenant.</p>
              </template>
              <p class="group-warning">Les membres seront prévenus par un avertissement dans le groupe. Rien ne sera supprimé avant la date, et tu pourras annuler ou changer la date d’ici là.</p>
            </template>
            <button type="button" class="leave-btn delete-btn" :disabled="busy" @click="planDeletion">{{ showDatePicker ? "Prévenir les membres" : "Supprimer le groupe" }}</button>
            <button v-if="showDatePicker" type="button" class="cancel-btn" :disabled="busy" @click="confirmDelete = false; changingDate = false">Annuler</button>
          </template>
        </template>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.chat-panel { display: flex; min-width: 0; min-height: 480px; flex-direction: column; }
.chat-header { display: flex; align-items: center; gap: 10px; padding: 14px; border-bottom: 1px solid #e6ebe5; }
.back-button, .info-button { padding: 8px; border: 0; color: #64736a; background: transparent; font-size: 11px; cursor: pointer; }
.back-button { font-size: 20px; }
.info-button { font-weight: 700; }
.group-avatar--photo { display: block; object-fit: cover; }
.group-avatar { display: grid; width: 38px; height: 38px; flex: 0 0 38px; place-items: center; border-radius: 50%; background: #c9ef74; font-size: 18px; }
.group-title { display: grid; min-width: 0; flex: 1; gap: 2px; }
.group-title strong { overflow: hidden; color: #263c31; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.group-title small { overflow: hidden; color: #7d8b81; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.group-body { display: flex; min-height: 0; flex: 1; }
.group-main { display: flex; min-width: 0; flex: 1; flex-direction: column; }
.chat-messages { display: flex; flex: 1; flex-direction: column; gap: 8px; padding: 18px; }
.group-row { display: flex; max-width: 82%; align-items: flex-end; gap: 8px; }
.group-row.own { align-self: flex-end; }
.group-photo { width: 28px; height: 28px; flex: 0 0 28px; border-radius: 50%; object-fit: cover; }
.group-photo.ghost { visibility: hidden; }
.message-bubble { min-width: 0; padding: 10px 12px; border-radius: 6px; color: #263c31; background: #f0f3ef; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-wrap; }
.message-bubble.own { background: #e7f2d5; }
.message-bubble.has-image { display: grid; gap: 5px; padding: 0; background: transparent; }
.message-bubble.has-image > span { padding: 10px 12px; border-radius: 6px; background: #f0f3ef; }
.message-bubble.has-image.own > span { background: #e7f2d5; }
.group-author { display: block; margin-bottom: 2px; font-size: 11px; font-weight: 700; }
.has-image .group-author { padding: 0 2px; }
.name-c0 { color: #2f6b4a; } .name-c1 { color: #a8641f; } .name-c2 { color: #3d4fa0; } .name-c3 { color: #a03d55; } .name-c4 { color: #6a3fa0; }
.bubble-image { display: block; padding: 0; border: 0; border-radius: 4px; background: none; cursor: zoom-in; overflow: hidden; }
.bubble-image img { display: block; width: 100%; max-width: 320px; max-height: 360px; border-radius: 4px; object-fit: cover; }
.chat-notice { margin: 0; color: #718078; font-size: 12px; line-height: 1.5; }
.chat-error { margin: 0; padding: 10px 14px; color: #a64e43; font-size: 12px; }
.chat-input { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px; border-top: 1px solid #e6ebe5; }
.chat-input > input[type="text"] { min-width: 0; flex: 1 1 140px; padding: 9px 12px; border: 1px solid #dfe6dc; border-radius: 4px; font: 13px 'DM Sans', sans-serif; }
.chat-input > button { padding: 9px 12px; border: 0; border-radius: 4px; color: #19382f; background: #c9ef74; font-size: 11px; font-weight: 700; cursor: pointer; }
.chat-input button:disabled { opacity: .5; cursor: not-allowed; }
.attach-btn { display: grid; width: 38px; height: 38px; flex: 0 0 38px; place-items: center; border-radius: 4px; color: #4f7658; cursor: pointer; }
.attach-btn:hover { background: #edf4e5; }
.attach-btn svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.attach-btn input { display: none; }
.attach-preview { position: relative; flex: 0 0 100%; }
.attach-preview img { display: block; max-width: 140px; max-height: 140px; border-radius: 6px; object-fit: cover; }
.chat-input .attach-preview button { position: absolute; top: -7px; left: 126px; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(20,35,27,.8); font-size: 15px; line-height: 1; cursor: pointer; }
.group-info { width: 260px; flex: 0 0 260px; padding: 18px 16px; overflow-y: auto; border-left: 1px solid #e6ebe5; }
.info-photo { display: grid; width: 76px; height: 76px; margin: 0 auto 10px; place-items: center; overflow: hidden; border-radius: 50%; background: #c9ef74; font-size: 32px; }
.info-photo img { width: 100%; height: 100%; object-fit: cover; }
.info-photo-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; margin-bottom: 12px; }
.info-photo-actions label, .info-photo-actions button { padding: 0; border: 0; color: #2f6b4a; background: none; font-size: 11px; font-weight: 700; text-decoration: underline; cursor: pointer; }
.info-photo-actions .link-btn { color: #2f6b4a; }
.info-photo-actions .link-btn.danger { color: #a64e43; }
.info-photo-actions label.disabled { opacity: .5; pointer-events: none; }
.info-photo-actions input { display: none; }
.rename-form { display: grid; gap: 6px; margin-bottom: 4px; }
.rename-form input { min-width: 0; padding: 8px 10px; border: 1px solid #dfe6dc; border-radius: 5px; color: inherit; background: #f8faf7; font: 600 14px 'DM Sans', sans-serif; text-align: center; }
.rename-form div { display: flex; justify-content: center; gap: 6px; }
.rename-form button { padding: 5px 10px; border: 0; border-radius: 4px; color: #4f5f56; background: #edf1ec; font-size: 11px; font-weight: 700; cursor: pointer; }
.rename-form button.ok { color: #19382f; background: #c9ef74; }
.group-info h3 { overflow-wrap: anywhere; text-align: center; margin: 0; color: #19382f; font: 600 16px 'Space Grotesk', sans-serif; }
.group-count { margin: 3px 0 0; text-align: center; color: #7d8b81; font-size: 12px; }
.group-info h4 { margin: 18px 0 8px; color: #7d8b81; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.group-member { display: flex; align-items: center; gap: 10px; padding: 5px 0; }
.group-member img { width: 30px; height: 30px; flex: 0 0 30px; border-radius: 50%; object-fit: cover; }
.group-member span { min-width: 0; flex: 1; overflow: hidden; color: #263c31; font-size: 13px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.group-member em { padding: 1px 7px; border-radius: 4px; color: #19382f; background: #c9ef74; font-size: 10px; font-style: normal; font-weight: 700; }
.icon-x { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; color: #8a968f; background: transparent; font-size: 17px; line-height: 1; cursor: pointer; }
.icon-x:hover { color: #a64e43; background: rgba(166,78,67,.1); }
.invite-btn { padding: 5px 10px; border: 0; border-radius: 4px; color: #19382f; background: #edf4e5; font-size: 11px; font-weight: 700; cursor: pointer; }
.invite-btn:disabled { opacity: .5; }
.group-note { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.leave-btn { width: 100%; margin-top: 20px; padding: 9px; border: 0; border-radius: 4px; color: #b04437; background: transparent; font-size: 12px; font-weight: 700; cursor: pointer; }
.leave-btn:hover { background: rgba(176,68,55,.1); }
.group-note--end { margin-top: 20px; }
.deletion-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 10px 14px; border-bottom: 1px solid #f0cfca; color: #8a2f25; background: #fdeceb; font-size: 12px; line-height: 1.5; }
.deletion-banner p { margin: 0; min-width: 0; flex: 1 1 220px; }
.deletion-banner div { display: flex; gap: 6px; }
.deletion-banner button { padding: 6px 10px; border: 1px solid #e3b2ab; border-radius: 4px; color: #8a2f25; background: #fff; font-size: 11px; font-weight: 700; cursor: pointer; }
.deletion-banner button.danger { color: #fff; border-color: #b04437; background: #b04437; }
.delete-choices { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.delete-choices button { padding: 6px 10px; border: 1px solid #dfe6dc; border-radius: 99px; color: #263c31; background: transparent; font-size: 11px; font-weight: 600; cursor: pointer; }
.delete-choices button.on { color: #fff; border-color: #19382f; background: #19382f; }
.deletion-banner--remind { border-bottom-color: #e8c9a8; color: #7a4a12; background: #fff2e0; }
.deletion-banner--remind button { color: #7a4a12; border-color: #e0c08f; }
.deletion-banner--remind button.danger { color: #fff; border-color: #b04437; background: #b04437; }
.group-warning { margin: 10px 0 0; padding: 9px 10px; border-radius: 5px; color: #8a2f25; background: #fdeceb; font-size: 12px; line-height: 1.5; }
.delete-btn { margin-top: 8px; border: 1px solid rgba(176,68,55,.35); }
.cancel-btn { width: 100%; margin-top: 6px; padding: 8px; border: 0; border-radius: 4px; color: #64736a; background: transparent; font-size: 12px; font-weight: 700; cursor: pointer; }
/* Tablette et petits écrans : le panneau « Infos » recouvre la discussion au lieu de l'écraser. */
@media (max-width: 1100px) {
  .group-info { position: absolute; inset: 0; z-index: 5; width: auto; flex: none; background: #fff; border-left: 0; }
  .group-body { position: relative; }
}
@media (max-width: 760px) {
  .chat-panel { min-height: 380px; }
  .group-row { max-width: 92%; }
}

/* Mode sombre */
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .back-button { color: #c9cee4; }
html[data-theme="dark"] .info-button { color: #c9cee4; }
html[data-theme="dark"] .group-avatar { background: #8b9bff; }
html[data-theme="dark"] .group-title strong { color: #f4f6ff; }
html[data-theme="dark"] .group-title small { color: #9097b5; }
html[data-theme="dark"] .name-c0 { color: #aab5ff; }
html[data-theme="dark"] .chat-notice { color: #c9cee4; }
html[data-theme="dark"] .chat-input > input[type="text"] { border: 1px solid #2a2e40; }
html[data-theme="dark"] .chat-input > button { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .attach-btn { color: #c9cee4; }
html[data-theme="dark"] .attach-btn:hover { background: #1a1d29; }
html[data-theme="dark"] .chat-input .attach-preview button { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .info-photo { background: #8b9bff; }
html[data-theme="dark"] .rename-form input { border: 1px solid #2a2e40; }
html[data-theme="dark"] .rename-form button { color: #c9cee4; }
html[data-theme="dark"] .rename-form button.ok { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .group-info h3 { color: #f4f6ff; }
html[data-theme="dark"] .group-count { color: #9097b5; }
html[data-theme="dark"] .group-info h4 { color: #9097b5; }
html[data-theme="dark"] .group-member span { color: #f4f6ff; }
html[data-theme="dark"] .group-member em { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .icon-x { color: #9097b5; }
html[data-theme="dark"] .invite-btn { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .group-note { color: #9097b5; }
html[data-theme="dark"] .cancel-btn { color: #c9cee4; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .group-title strong,
html[data-theme="dark"] .group-info h3,
html[data-theme="dark"] .group-member span { color: #f4f6ff; }
html[data-theme="dark"] .group-avatar { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .rename-form input { border-color: #2a2e40; color: #f4f6ff; background: #11131c; }
html[data-theme="dark"] .rename-form button { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .rename-form button.ok { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .info-photo { background: #232a55; }
html[data-theme="dark"] .info-photo-actions label, html[data-theme="dark"] .info-photo-actions .link-btn { color: #5fdca3; }
html[data-theme="dark"] .info-photo-actions .link-btn.danger { color: #ff8296; }
html[data-theme="dark"] .group-info { border-color: #2a2e40; background: #000000; }
html[data-theme="dark"] .group-info h4,
html[data-theme="dark"] .group-count,
html[data-theme="dark"] .group-note,
html[data-theme="dark"] .group-title small { color: #9097b5; }
html[data-theme="dark"] .group-member em { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .invite-btn { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .info-button,
html[data-theme="dark"] .attach-btn { color: #9097b5; }
html[data-theme="dark"] .attach-btn:hover { background: #1a1d29; }
html[data-theme="dark"] .name-c0 { color: #5fdca3; }
html[data-theme="dark"] .name-c1 { color: #ffc561; }
html[data-theme="dark"] .name-c2 { color: #8fa4ee; }
html[data-theme="dark"] .name-c3 { color: #ee8fa6; }
html[data-theme="dark"] .name-c4 { color: #bb97ee; }
html[data-theme="dark"] .deletion-banner { border-color: #6b2b39; color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .deletion-banner button { border-color: #6b2b39; color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .delete-choices button { border-color: #2a2e40; color: #f4f6ff; }
html[data-theme="dark"] .delete-choices button.on { color: #000000; border-color: #8b9bff; background: #8b9bff; }
html[data-theme="dark"] .deletion-banner--remind { border-color: #5c4415; color: #ffc561; background: #36270c; }
html[data-theme="dark"] .deletion-banner--remind button { border-color: #5c4415; color: #ffc561; background: #36270c; }
html[data-theme="dark"] .deletion-banner--remind button.danger { color: #fff; border-color: #b04437; background: #b04437; }
html[data-theme="dark"] .group-warning { color: #ff8296; background: #3a1620; }
html[data-theme="dark"] .cancel-btn { color: #9097b5; }
html[data-theme="dark"] .chat-input > button { color: #f4f6ff; background: #232a55; }
</style>
