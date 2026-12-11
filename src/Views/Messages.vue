<template>
  <main class="messages-page">
    <header class="page-heading">
      <p class="page-eyebrow">RESTER EN LIEN</p>
      <h1>Messages</h1>
    </header>

    <section class="messenger" aria-label="Messagerie">
      <aside class="conversation-sidebar" :class="{ 'sidebar-hidden': selectedMember || selectedGroup }">
        <div class="sidebar-heading"><h2>Messages</h2><button type="button" class="new-group" @click="showNewGroup = true">＋ Nouveau groupe</button></div>
        <p v-if="errorMessage && !selectedMember && !selectedGroup" class="chat-error" role="alert">{{ errorMessage }}</p>
        <div class="message-tabs" role="tablist" aria-label="Boîtes de réception">
          <button v-for="tab in tabs" :key="tab.id" type="button" role="tab" :aria-selected="activeTab === tab.id" :class="{ active: activeTab === tab.id }" @click="activeTab = tab.id">{{ tab.label }} <span v-if="tabCount(tab.id)">{{ tabCount(tab.id) }}</span></button>
        </div>
        <p v-if="loading">Chargement…</p>
        <template v-else-if="activeTab === 'groups'">
          <div v-for="invite in groupInvites" :key="invite.id" :data-invite="invite.id" class="group-invite" :class="{ 'group-invite--focus': focusedInviteId === invite.id }">
            <p><strong>{{ members[invite.ownerId]?.pseudo || 'Un membre' }}</strong> t’invite à rejoindre <strong>« {{ invite.name }} »</strong></p>
            <div>
              <button type="button" class="primary" :disabled="busy" @click="answerInvite(invite, true)">Accepter</button>
              <button type="button" :disabled="busy" @click="answerInvite(invite, false)">Refuser</button>
            </div>
          </div>
          <p v-if="!groups.length && !groupInvites.length">Aucun groupe. Crée le premier avec « Nouveau groupe ».</p>
          <button v-for="group in groups" :key="group.id" class="conversation-item" :class="{ 'is-selected': selectedGroupId === group.id }" type="button" @click="openGroup(group)">
            <img v-if="group.photo" class="group-photo-thumb" :src="photoThumbnail(group.photo, 120)" alt="" />
            <span v-else class="group-icon" aria-hidden="true">👥</span>
            <span class="conversation-copy"><strong>{{ group.name }} <em class="group-tag">GROUPE</em><em v-if="group.deleteAt" class="group-tag group-tag--warn">SUPPRESSION PRÉVUE</em></strong><small>{{ groupPreview(group) }}</small></span>
            <span v-if="group.unread && selectedGroupId !== group.id" class="conversation-unread group-dot" aria-label="Nouveaux messages"></span>
          </button>
        </template>
        <p v-else-if="!visibleConversations.length">Aucune conversation ici.</p>
        <button v-for="conversation in visibleConversations" :key="conversation.id" class="conversation-item" type="button" @click="openConversation(conversation)">
          <img :src="members[otherId(conversation)]?.photo || defaultPhoto" alt="" />
          <span class="conversation-copy"><strong>{{ members[otherId(conversation)]?.pseudo || 'Membre' }}</strong><small>{{ conversationPreview(conversation) }}</small></span>
          <span v-if="conversationUnreadCount(conversation)" class="conversation-unread" :aria-label="`${conversationUnreadCount(conversation)} messages non lus`">{{ conversationUnreadCount(conversation) > 99 ? "99+" : conversationUnreadCount(conversation) }}</span>
        </button>
      </aside>
      <GroupChat v-if="selectedGroup" :group="selectedGroup" :members="members" :current-uid="currentUid" :blocked-ids="blockedIds" @close="closeGroup" @left="closeGroup" @zoom="lightboxSrc = $event" />
      <div v-else-if="!selectedMember" class="messages-empty">
        <div class="empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>
        </div>
        <h2>Aucun message</h2>
        <RouterLink to="/recherche">Découvrir les membres</RouterLink>
      </div>
      <section v-else class="chat-panel" aria-label="Conversation">
        <header class="chat-header">
          <button class="back-button" type="button" aria-label="Retour aux conversations" title="Retour aux conversations" @click="closeConversation">←</button>
          <img :src="selectedMember.photo || defaultPhoto" alt="" />
          <RouterLink :to="`/profil/${encodeURIComponent(selectedMember.id)}`">{{ selectedMember.pseudo || 'Membre' }}</RouterLink>
        </header>
        <div class="chat-messages" aria-live="polite">
          <p v-if="loadingMember" class="chat-notice">Chargement…</p>
          <template v-else-if="selectedConversation">
            <article class="message-bubble" :class="{ own: selectedConversation.senderId === currentUid }">{{ selectedConversation.initialText }}</article>
            <article v-for="message in conversationMessages" :key="message.id" class="message-bubble" :class="{ own: message.senderId === currentUid, 'has-image': message.image }">
              <button v-if="message.image" class="bubble-image" type="button" aria-label="Agrandir la photo" @click="lightboxSrc = message.image"><img :src="photoThumbnail(message.image)" alt="Photo envoyée" /></button>
              <span v-if="message.text">{{ message.text }}</span>
            </article>
          </template>
          <p v-else class="chat-notice">Commencer une conversation</p>
        </div>
        <p v-if="errorMessage" class="chat-error" role="alert">{{ errorMessage }}</p>
        <div v-if="blockedIds.includes(selectedMember.id)" class="chat-notice action-notice">Tu as bloqué ce membre. Pour le débloquer, va dans Paramètres, puis Membres bloqués.</div>
        <div v-else-if="selectedConversation?.status === 'declined'" class="chat-notice action-notice">Cette demande a été refusée.</div>
        <div v-else-if="canRespondToRequest(selectedConversation, currentUid)" class="request-actions">
          <button type="button" :disabled="busy" @click="respond('declined')">Refuser</button>
          <button type="button" class="primary" :disabled="busy" @click="respond('accepted')">Accepter</button>
        </div>
        <p v-else-if="selectedConversation?.status === 'pending'" class="chat-notice action-notice">Demande envoyée. Attends son acceptation pour écrire à nouveau.</p>
        <form v-else class="chat-input" @submit.prevent="send">
          <div v-if="imagePreview" class="attach-preview">
            <img :src="imagePreview" alt="Photo à envoyer" />
            <button type="button" aria-label="Retirer la photo" @click="clearImage">×</button>
          </div>
          <label v-if="selectedConversation" class="attach-btn" title="Envoyer une photo" aria-label="Envoyer une photo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>
            <input type="file" accept="image/*" :disabled="busy" @change="pickImage" />
          </label>
          <input v-model="newMessage" type="text" maxlength="2000" aria-label="Écrire un message" placeholder="Écrire un message…" :disabled="busy || loading || loadingMember" />
          <button type="submit" :disabled="busy || loading || loadingMember || (!newMessage.trim() && !pendingImage)">Envoyer</button>
        </form>
      </section>
    </section>

    <NewGroupDialog v-if="showNewGroup" :current-uid="currentUid" @close="showNewGroup = false" @created="onGroupCreated" />

    <div v-if="lightboxSrc" class="lightbox" role="dialog" aria-label="Photo agrandie" @click="lightboxSrc = ''">
      <img :src="lightboxSrc" alt="Photo agrandie" />
      <button type="button" aria-label="Fermer" @click.stop="lightboxSrc = ''">×</button>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { canRespondToRequest, canSendInConversation, conversationPreview, conversationSection } from "../utils/messagePolicy";
import { photoThumbnail } from "../services/cloudinary";
import GroupChat from "../components/GroupChat.vue";
import NewGroupDialog from "../components/NewGroupDialog.vue";
import { respondToGroupInvite, subscribeGroups } from "../services/groupService";
import { getMessageMember, markConversationRead, respondToMessageRequest, sendConversationMessage, sendMessageRequest, setActiveMessageConversation, subscribeBlockedUsers, subscribeConversationMessages, subscribeConversations, subscribeMessageNotifications } from "../services/messageService";

const route = useRoute();
const router = useRouter();
const currentUid = useUserStore().user.uid;
const defaultPhoto = DEFAULT_PROFILE_PHOTO;
const tabs = [{ id: "conversations", label: "Conversations" }, { id: "groups", label: "Groupes" }, { id: "requests", label: "Demandes" }, { id: "sent", label: "Envoyées" }];
const activeTab = ref("conversations");
const conversations = ref([]);
const unreadByConversation = ref({});
const groups = ref([]);
const groupInvites = ref([]);
const selectedGroupId = ref("");
const showNewGroup = ref(false);
const members = ref({});
const blockedIds = ref([]);
const selectedMember = ref(null);
const selectedId = ref("");
const conversationMessages = ref([]);
const newMessage = ref("");
const pendingImage = ref(null);
const imagePreview = ref("");
const lightboxSrc = ref("");
const errorMessage = ref("");
const loading = ref(true);
const loadingMember = ref(false);
const busy = ref(false);
let stopConversations;
let stopBlocked;
let stopMessages;
let stopNotifications;
let stopGroups;
let memberRequest = 0;
let lastMarkedMessageId = "";

const selectedGroup = computed(() => groups.value.find(item => item.id === selectedGroupId.value) || null);
const groupPreview = group => {
  if (!group.lastMessage) return "Aucun message";
  const author = group.lastSenderId === currentUid ? "Toi" : members.value[group.lastSenderId]?.pseudo;
  return author ? `${author} : ${group.lastMessage}` : group.lastMessage;
};
const selectedConversation = computed(() => conversations.value.find(item => item.id === selectedId.value) || null);
const visibleConversations = computed(() => conversations.value.filter(item => conversationSection(item, currentUid) === activeTab.value));
const otherId = conversation => conversation.senderId === currentUid ? conversation.recipientId : conversation.senderId;
const tabCount = tab => tab === "groups" ? groupInvites.value.length : conversations.value.filter(item => conversationSection(item, currentUid) === tab).length;
const conversationUnreadCount = conversation => selectedId.value === conversation.id ? 0 : (unreadByConversation.value[conversation.id] || 0);

async function loadMember(uid) {
  if (!members.value[uid]) {
    const member = await getMessageMember(uid);
    members.value = { ...members.value, [uid]: member };
  }
  return members.value[uid];
}

function showError(error) {
  console.error("Messaging error", error);
  errorMessage.value = error.code === "email-not-confirmed" ? error.message : error.code === "permission-denied"
    ? "Envoi ou accès refusé. Vérifie les règles Firestore ou le blocage de ce membre."
    : error.message === "member-not-found" ? "Ce membre est introuvable."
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

const closeLightbox = event => { if (event.key === "Escape") lightboxSrc.value = ""; };

onMounted(() => {
  document.addEventListener("keydown", closeLightbox);
  stopConversations = subscribeConversations(currentUid, items => {
    conversations.value = items;
    loading.value = false;
    items.forEach(item => loadMember(otherId(item)).catch(showError));
    if (selectedMember.value && !selectedId.value) {
      const existing = items.find(item => otherId(item) === selectedMember.value.id);
      if (existing) selectedId.value = existing.id;
    }
  }, error => { loading.value = false; showError(error); }, { includeLegacyPreviews: true });
  stopGroups = subscribeGroups(currentUid, state => {
    groups.value = state.groups;
    groupInvites.value = state.invites;
    groupsReady.value = true;
    [...state.groups, ...state.invites].forEach(group => [...(group.memberIds || []), ...(group.invitedIds || []), group.ownerId].forEach(uid => uid && loadMember(uid).catch(() => {})));
    if (selectedGroupId.value && !state.groups.some(group => group.id === selectedGroupId.value)) selectedGroupId.value = "";
  }, error => console.error("Groups error", error));
  stopBlocked = subscribeBlockedUsers(currentUid, ids => { blockedIds.value = ids; }, showError);
  stopNotifications = subscribeMessageNotifications(currentUid, state => { unreadByConversation.value = state.unreadByConversation; }, showError);
});

watch(() => route.query.to, async value => {
  const uid = typeof value === "string" ? value : "";
  if (!uid || uid === currentUid) return;
  const request = ++memberRequest;
  loadingMember.value = true;
  errorMessage.value = "";
  try {
    const member = await loadMember(uid);
    if (request !== memberRequest) return;
    selectedMember.value = member;
    selectedId.value = conversations.value.find(item => otherId(item) === uid)?.id || "";
  } catch (error) { if (request === memberRequest) showError(error); }
  finally { if (request === memberRequest) loadingMember.value = false; }
}, { immediate: true });

watch(selectedId, value => {
  clearImage();
  stopMessages?.();
  conversationMessages.value = [];
  lastMarkedMessageId = "";
  setActiveMessageConversation(selectedConversation.value?.status === "accepted" ? value : "");
  if (value && selectedConversation.value?.status === "accepted") {
    lastMarkedMessageId = "pending-read";
    markConversationRead(value, currentUid).catch(showError);
  }
  if (value) stopMessages = subscribeConversationMessages(value, messages => {
    conversationMessages.value = messages;
    const latestMessage = messages.at(-1);
    if (selectedConversation.value?.status === "accepted"
      && latestMessage?.senderId !== currentUid
      && latestMessage?.id !== lastMarkedMessageId) {
      lastMarkedMessageId = latestMessage?.id || "";
      markConversationRead(value, currentUid).catch(showError);
    }
  }, showError);
});

// Venu de la cloche (?group=…) : on ouvre l'onglet Groupes, puis le groupe, ou on met l'invitation en avant.
const groupsReady = ref(false);
const focusedInviteId = ref("");
let focusTimer;
watch([groupsReady, loading, () => route.query.group, groups, groupInvites], async () => {
  const groupId = String(route.query.group || "");
  if (!groupId || !groupsReady.value || loading.value) return;
  activeTab.value = "groups";
  const group = groups.value.find(item => item.id === groupId);
  if (group) openGroup(group);
  else if (groupInvites.value.some(invite => invite.id === groupId)) {
    await nextTick();
    document.querySelector(`[data-invite="${CSS.escape(groupId)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    focusedInviteId.value = groupId;
    clearTimeout(focusTimer);
    focusTimer = setTimeout(() => { focusedInviteId.value = ""; }, 3500);
  }
  router.replace({ path: route.path, query: { ...route.query, group: undefined } });
});

function openGroup(group) {
  errorMessage.value = "";
  closeConversation();
  selectedGroupId.value = group.id;
}

function closeGroup() {
  selectedGroupId.value = "";
}

async function answerInvite(invite, accept) {
  busy.value = true;
  errorMessage.value = "";
  try {
    await respondToGroupInvite(invite.id, currentUid, accept);
    if (accept) selectedGroupId.value = invite.id;
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

function onGroupCreated(result) {
  showNewGroup.value = false;
  activeTab.value = "groups";
  closeConversation();
  selectedGroupId.value = result.id;
  if (result.failed) errorMessage.value = `${result.failed} invitation(s) n’ont pas pu être envoyées.`;
}

function openConversation(conversation) {
  errorMessage.value = "";
  selectedGroupId.value = "";
  selectedId.value = conversation.id;
  selectedMember.value = members.value[otherId(conversation)] || { id: otherId(conversation), pseudo: "Membre" };
}

function closeConversation() {
  memberRequest += 1;
  setActiveMessageConversation("");
  selectedMember.value = null;
  selectedId.value = "";
  errorMessage.value = "";
  if (route.query.to) router.replace({ path: "/messages" });
}

async function send() {
  const text = newMessage.value.trim();
  const image = selectedConversation.value ? pendingImage.value : null;
  if ((!text && !image) || busy.value || loading.value || !selectedMember.value) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    if (selectedConversation.value) {
      if (!canSendInConversation(selectedConversation.value, currentUid)) return;
      await sendConversationMessage(selectedConversation.value.id, currentUid, text, image);
    } else {
      selectedId.value = await sendMessageRequest(currentUid, selectedMember.value.id, text);
      activeTab.value = "sent";
    }
    newMessage.value = "";
    clearImage();
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

async function respond(status) {
  if (!canRespondToRequest(selectedConversation.value, currentUid)) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    await respondToMessageRequest(selectedConversation.value.id, currentUid, status);
    activeTab.value = status === "accepted" ? "conversations" : "requests";
  } catch (error) { showError(error); }
  finally { busy.value = false; }
}

onUnmounted(() => { document.removeEventListener("keydown", closeLightbox); clearImage(); memberRequest += 1; setActiveMessageConversation(""); stopConversations?.(); stopBlocked?.(); stopGroups?.(); stopMessages?.(); stopNotifications?.(); });
</script>

<style scoped>
.messages-page { width: 100%; color: #23332d; }
.page-heading { margin-bottom: 25px; }
.page-eyebrow { margin: 0 0 7px; color: #66836f; font-size: 10px; font-weight: 700; }
.page-heading h1 { margin: 0; color: #19382f; font: 600 30px/1.15 'Space Grotesk', sans-serif; }
.messenger { display: grid; min-height: 480px; grid-template-columns: minmax(200px, 280px) minmax(0, 1fr); overflow: hidden; border: 1px solid #e1e8e0; border-radius: 6px; background: #fff; }
.conversation-sidebar { padding: 20px; border-right: 1px solid #e6ebe5; }
.sidebar-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sidebar-heading h2 { margin: 0; color: #263c31; font: 600 15px 'Space Grotesk', sans-serif; }
.sidebar-heading span { color: #7d8b81; font-size: 11px; }
.new-group { padding: 6px 9px; border: 1px dashed #9bc24a; border-radius: 4px; color: #19382f; background: #f3f8ea; font-size: 10px; font-weight: 700; cursor: pointer; }
.new-group:hover { background: #e7f2d5; }
.conversation-item img.group-photo-thumb { width: 38px; height: 38px; flex: 0 0 38px; border-radius: 50%; object-fit: cover; }
.group-icon { display: grid !important; width: 38px; height: 38px; flex: 0 0 38px; place-items: center; border-radius: 50%; background: #c9ef74; font-size: 17px; }
.group-tag { padding: 1px 5px; border-radius: 3px; color: #19382f; background: #c9ef74; font-size: 8px; font-style: normal; font-weight: 700; letter-spacing: .04em; vertical-align: 1px; }
.group-dot { width: 10px !important; height: 10px !important; flex: 0 0 10px !important; }
.group-tag--warn { margin-left: 4px; color: #8a2f25; background: #fdeceb; }
.conversation-item.is-selected { background: #edf4e5; }
.group-invite { margin-top: 14px; padding: 11px; border: 1px solid #e2d9a8; border-radius: 6px; color: #5a4a12; background: #fff8dc; font-size: 11px; }
.conversation-sidebar .group-invite p { margin: 0; line-height: 1.5; }
.group-invite--focus { border-color: #3f9b5f; box-shadow: 0 0 0 3px rgba(63,155,95,.35); transition: box-shadow .3s ease; }
.group-invite div { display: flex; gap: 6px; margin-top: 8px; }
.group-invite button { padding: 6px 10px; border: 1px solid #dccd8e; border-radius: 4px; color: #5a4a12; background: #fff; font-size: 11px; font-weight: 700; cursor: pointer; }
.group-invite button.primary { color: #fff; border-color: #19382f; background: #19382f; }
.conversation-sidebar p { margin: 22px 0 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.message-tabs { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 20px; }
.message-tabs button { padding: 7px; border: 0; border-radius: 4px; background: transparent; color: #66776c; font-size: 10px; cursor: pointer; }
.message-tabs button.active { color: #19382f; background: #edf4e5; font-weight: 700; }
.conversation-item { display: flex; width: 100%; align-items: center; gap: 10px; padding: 12px 0; border: 0; border-bottom: 1px solid #edf0ec; color: #263c31; background: transparent; text-align: left; cursor: pointer; }
.conversation-item img, .chat-header img { width: 38px; height: 38px; flex: 0 0 38px; border-radius: 50%; object-fit: cover; }
.conversation-item span { display: grid; min-width: 0; gap: 4px; }
.conversation-item strong, .conversation-item small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.conversation-item .conversation-copy { flex: 1; }
.conversation-item strong { font-size: 12px; }
.conversation-item small { color: #7d8b81; font-size: 10px; }
.conversation-unread { display: inline-grid !important; width: 20px; height: 20px; flex: 0 0 20px; place-items: center; padding: 0; border-radius: 50%; color: #fff; background: #d65b54; font-size: 9px; font-weight: 700; }
.chat-panel { display: flex; min-width: 0; min-height: 480px; flex-direction: column; }
.chat-header { display: flex; align-items: center; gap: 10px; padding: 14px; border-bottom: 1px solid #e6ebe5; }
.chat-header a { min-width: 0; flex: 1; overflow: hidden; color: #263c31; font-size: 13px; font-weight: 700; text-decoration: none; text-overflow: ellipsis; white-space: nowrap; }
.back-button { padding: 8px; border: 0; color: #64736a; background: transparent; font-size: 11px; cursor: pointer; }
.back-button { font-size: 20px; }
.chat-messages { display: flex; flex: 1; flex-direction: column; align-items: flex-start; gap: 10px; padding: 18px; }
.message-bubble { max-width: 80%; padding: 10px 12px; border-radius: 6px; color: #263c31; background: #f0f3ef; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; white-space: pre-wrap; }
.message-bubble.own { align-self: flex-end; background: #e7f2d5; }
/* Message avec photo : pas de cadre autour de la photo ; seul le texte éventuel garde sa bulle. */
.message-bubble.has-image { display: grid; gap: 5px; padding: 0; background: transparent; }
.message-bubble.has-image > span { padding: 10px 12px; border-radius: 6px; background: #f0f3ef; }
.message-bubble.has-image.own > span { background: #e7f2d5; }
.bubble-image { display: block; padding: 0; border: 0; border-radius: 4px; background: none; cursor: zoom-in; overflow: hidden; }
.bubble-image img { display: block; width: 100%; max-width: 320px; max-height: 360px; border-radius: 4px; object-fit: cover; }
.chat-notice { color: #718078; font-size: 12px; line-height: 1.5; }
.chat-error { margin: 0; padding: 10px 14px; color: #a64e43; font-size: 12px; }
.action-notice { margin: 0; padding: 14px; border-top: 1px solid #e6ebe5; }
.request-actions, .chat-input { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e6ebe5; }
.chat-input { flex-wrap: wrap; align-items: center; }
.chat-input > input[type="text"] { flex: 1 1 140px; }
.attach-btn { display: grid; width: 38px; height: 38px; flex: 0 0 38px; place-items: center; border-radius: 4px; color: #4f7658; cursor: pointer; }
.attach-btn:hover { background: #edf4e5; }
.attach-btn svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.attach-btn input { display: none; }
.attach-preview { position: relative; flex: 0 0 100%; }
.attach-preview img { display: block; max-width: 140px; max-height: 140px; border-radius: 6px; object-fit: cover; }
.chat-input .attach-preview button { position: absolute; top: -7px; left: 126px; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(20,35,27,.8); font-size: 15px; line-height: 1; cursor: pointer; }
.lightbox { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 20px; background: rgba(10,18,13,.88); cursor: zoom-out; }
.lightbox img { max-width: 100%; max-height: 92svh; border-radius: 6px; object-fit: contain; }
.lightbox button { position: absolute; top: 14px; right: 16px; width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(255,255,255,.16); font-size: 24px; cursor: pointer; }
.request-actions { justify-content: flex-end; }
.request-actions button, .chat-input button { padding: 9px 12px; border: 0; border-radius: 4px; color: #19382f; background: #edf4e5; font-size: 11px; font-weight: 700; cursor: pointer; }
.request-actions .primary, .chat-input button { background: #c9ef74; }
.chat-input input { min-width: 0; flex: 1; padding: 9px 12px; border: 1px solid #dfe6dc; border-radius: 4px; font: 13px 'DM Sans', sans-serif; }
.chat-input button:disabled, .request-actions button:disabled { opacity: .5; cursor: not-allowed; }
.messages-empty { display: grid; align-content: center; justify-items: center; gap: 12px; padding: 40px 20px; text-align: center; }
.empty-icon { display: grid; width: 52px; height: 52px; place-items: center; border-radius: 50%; color: #436e50; background: #edf4e5; }
.empty-icon svg { width: 25px; height: 25px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.messages-empty h2 { margin: 0; color: #294033; font: 600 16px 'Space Grotesk', sans-serif; }
.messages-empty a { padding: 9px 13px; border-radius: 4px; color: #19382f; background: #c9ef74; font-size: 11px; font-weight: 700; text-decoration: none; }
.messages-empty a:hover { background: #bce55e; }
@media (max-width: 760px) {
  .page-heading h1 { font-size: 25px; }
  .messenger { min-height: 380px; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; }
  .conversation-sidebar { padding: 16px; border-right: 0; border-bottom: 1px solid #e6ebe5; }
  .conversation-sidebar p { margin-top: 12px; }
  .messenger:has(.chat-panel) { display: block; }
  .sidebar-hidden { display: none; }
  .chat-panel { min-height: 380px; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .page-eyebrow { color: #c9cee4; }
html[data-theme="dark"] .page-heading h1 { color: #f4f6ff; }
html[data-theme="dark"] .messenger { border: 1px solid #2a2e40; }
html[data-theme="dark"] .sidebar-heading span { color: #9097b5; }
html[data-theme="dark"] .new-group { border: 1px dashed #8b9bff; color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .new-group:hover { background: #232a55; }
html[data-theme="dark"] .group-icon { background: #8b9bff; }
html[data-theme="dark"] .group-tag { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .group-invite button.primary { color: #07080d; border-color: #8b9bff; background: #8b9bff; }
html[data-theme="dark"] .chat-header a { color: #f4f6ff; }
html[data-theme="dark"] .back-button { color: #c9cee4; }
html[data-theme="dark"] .chat-notice { color: #c9cee4; }
html[data-theme="dark"] .attach-btn { color: #c9cee4; }
html[data-theme="dark"] .attach-btn:hover { background: #1a1d29; }
html[data-theme="dark"] .chat-input .attach-preview button { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .lightbox { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .chat-input button { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .request-actions .primary { background: #8b9bff; }
html[data-theme="dark"] .chat-input button { background: #8b9bff; }
html[data-theme="dark"] .chat-input input { border: 1px solid #2a2e40; }
html[data-theme="dark"] .empty-icon { color: #c9cee4; background: #1a1d29; }
html[data-theme="dark"] .messages-empty a { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .messages-empty a:hover { background: #8b9bff; }
html[data-theme="dark"] .message-tabs button:not(.on):not(.active) { color: #9097b5; }
</style>