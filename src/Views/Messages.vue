<template>
  <main class="messages-page">
    <section class="mc-list" :class="{ hidden: selectedMember || selectedGroup }" aria-label="Liste des messages">
      <div class="mc-lhead">
        <h1>Messages</h1>
        <button type="button" class="mc-pill" @click="showNewGroup = true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          <span class="mc-long">Nouveau groupe</span><span class="mc-short">Groupe</span>
        </button>
      </div>
      <p v-if="errorMessage && !selectedMember && !selectedGroup" class="mc-error" role="alert">{{ errorMessage }}</p>
      <div class="mc-tabs" role="tablist" aria-label="Boîtes de réception">
        <button v-for="tab in tabs" :key="tab.id" type="button" role="tab" :aria-selected="activeTab === tab.id" :class="{ on: activeTab === tab.id }" @click="activeTab = tab.id">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon"/></svg>
          <span>{{ tab.label }}</span>
          <em v-if="tabBadge(tab.id)" :class="{ quiet: tab.id === 'sent' }">{{ tabBadge(tab.id) > 99 ? "99+" : tabBadge(tab.id) }}</em>
        </button>
      </div>
      <div class="mc-scroll">
        <p v-if="loading" class="mc-note">Chargement…</p>
        <template v-else-if="activeTab === 'groups'">
          <div v-for="invite in groupInvites" :key="invite.id" :data-invite="invite.id" class="mc-invite" :class="{ 'mc-invite--focus': focusedInviteId === invite.id }">
            <p><strong>{{ members[invite.ownerId]?.pseudo || 'Un membre' }}</strong> t’invite à rejoindre <strong>« {{ invite.name }} »</strong></p>
            <div class="mc-btns">
              <button type="button" class="mc-btn" :disabled="busy" @click="answerInvite(invite, false)">Refuser</button>
              <button type="button" class="mc-btn mc-btn--go" :disabled="busy" @click="answerInvite(invite, true)">Accepter</button>
            </div>
          </div>
          <div v-if="!groups.length && !groupInvites.length" class="mc-empty">
            <strong>Aucun groupe</strong>
            <p>Crée le premier avec « Nouveau groupe ».</p>
          </div>
          <button v-for="group in groups" :key="group.id" type="button" class="mc-row" :class="{ sel: selectedGroupId === group.id, unread: group.unread && selectedGroupId !== group.id }" @click="openGroup(group)">
            <img v-if="group.photo" class="mc-av mc-av--sq" :src="photoThumbnail(group.photo, 120)" alt="" />
            <span v-else class="mc-av mc-av--sq" aria-hidden="true">{{ group.name.charAt(0).toUpperCase() }}</span>
            <span class="mc-copy">
              <span class="mc-line"><strong>{{ group.name }}</strong><time>{{ listTime(group.lastMessageAt || group.createdAt) }}</time></span>
              <span class="mc-line"><small>{{ groupPreview(group) }}</small><span v-if="group.unread && selectedGroupId !== group.id" class="mc-count mc-count--dot" aria-label="Nouveaux messages"></span></span>
              <span v-if="group.deleteAt" class="mc-warn">SUPPRESSION PRÉVUE</span>
            </span>
          </button>
        </template>
        <div v-else-if="!visibleConversations.length" class="mc-empty">
          <span class="mc-empty-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg></span>
          <strong>Aucune conversation ici</strong>
          <RouterLink class="mc-pill" to="/recherche">Découvrir les membres</RouterLink>
        </div>
        <template v-else>
          <button v-for="conversation in visibleConversations" :key="conversation.id" type="button" class="mc-row" :class="{ sel: selectedId === conversation.id, unread: conversationUnreadCount(conversation) }" @click="openConversation(conversation)">
            <img class="mc-av" :src="members[otherId(conversation)]?.photo || defaultPhoto" alt="" />
            <span class="mc-copy">
              <span class="mc-line"><strong>{{ members[otherId(conversation)]?.pseudo || 'Membre' }}</strong><time>{{ listTime(conversation.lastMessageAt || conversation.createdAt) }}</time></span>
              <span class="mc-line"><small>{{ conversationPreview(conversation) }}</small><span v-if="conversationUnreadCount(conversation)" class="mc-count" :aria-label="`${conversationUnreadCount(conversation)} messages non lus`">{{ conversationUnreadCount(conversation) > 99 ? "99+" : conversationUnreadCount(conversation) }}</span></span>
            </span>
          </button>
        </template>
      </div>
    </section>

    <GroupChat v-if="selectedGroup" :group="selectedGroup" :members="members" :current-uid="currentUid" :blocked-ids="blockedIds" @close="closeGroup" @left="closeGroup" @zoom="lightboxSrc = $event" />
    <div v-else-if="!selectedMember" class="mc-nothing">
      <div class="mc-empty">
        <span class="mc-empty-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg></span>
        <strong>{{ conversations.length || groups.length ? "Tes messages" : "Aucun message" }}</strong>
        <p v-if="conversations.length || groups.length">Choisis une conversation dans la liste.</p>
        <RouterLink class="mc-pill" to="/recherche">Découvrir les membres</RouterLink>
      </div>
    </div>
    <section v-else class="mc-chat" aria-label="Conversation">
      <div class="mc-main">
        <header class="mc-head">
          <button class="mc-round" type="button" aria-label="Retour aux conversations" title="Retour aux conversations" @click="closeConversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
          <img class="mc-av mc-av--sm" :src="selectedMember.photo || defaultPhoto" alt="" />
          <RouterLink class="mc-who" :to="`/profil/${encodeURIComponent(selectedMember.id)}`"><strong>{{ selectedMember.pseudo || 'Membre' }}</strong><small>Voir le profil</small></RouterLink>
          <button v-if="!blockedIds.includes(selectedMember.id)" type="button" class="mc-block" :aria-label="`Bloquer ${selectedMember.pseudo || 'ce membre'}`" @click="blockOpen = true">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/></svg><span>Bloquer</span>
          </button>
        </header>
        <div ref="thread" :key="selectedId || selectedMember.id" class="mc-msgs" aria-live="polite">
          <div class="mc-thread">
            <p v-if="loadingMember" class="mc-note">Chargement…</p>
            <template v-else-if="selectedConversation">
              <template v-for="message in threadMessages" :key="message.id">
                <span v-if="message.day" class="mc-day">{{ message.day }}</span>
                <article class="mc-bubble" :class="{ own: message.senderId === currentUid, 'has-image': message.image }">
                  <button v-if="message.image" class="mc-image" type="button" aria-label="Agrandir la photo" @click="lightboxSrc = message.image"><img :src="photoThumbnail(message.image)" alt="Photo envoyée" /></button>
                  <span v-if="message.text" class="mc-text" :class="{ 'mc-caption': message.image }">{{ message.text }}</span>
                  <time>{{ message.time }}</time>
                </article>
              </template>
            </template>
            <div v-else class="mc-empty">
              <span class="mc-empty-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg></span>
              <strong>Commencer une conversation</strong>
              <p>Écris ton premier message à {{ selectedMember.pseudo || 'ce membre' }}.</p>
            </div>
          </div>
        </div>
        <p v-if="errorMessage" class="mc-error" role="alert">{{ errorMessage }}</p>
        <div v-if="blockedIds.includes(selectedMember.id)" class="mc-notice">Tu as bloqué ce membre. Pour le débloquer, va dans Paramètres, puis Membres bloqués.</div>
        <div v-else-if="selectedConversation?.status === 'declined'" class="mc-notice">Cette demande a été refusée.</div>
        <div v-else-if="canRespondToRequest(selectedConversation, currentUid)" class="mc-ask">
          <p><strong>{{ selectedMember.pseudo || 'Ce membre' }}</strong> veut discuter avec toi.</p>
          <div class="mc-btns">
            <button type="button" class="mc-btn" :disabled="busy" @click="respond('declined')">Refuser</button>
            <button type="button" class="mc-btn mc-btn--go" :disabled="busy" @click="respond('accepted')">Accepter</button>
          </div>
        </div>
        <p v-else-if="selectedConversation?.status === 'pending'" class="mc-notice">Demande envoyée. Attends son acceptation pour écrire à nouveau.</p>
        <form v-else class="mc-compose" @submit.prevent="send">
          <div v-if="imagePreview" class="mc-preview">
            <img :src="imagePreview" alt="Photo à envoyer" />
            1 photo prête à envoyer
            <button type="button" aria-label="Retirer la photo" @click="clearImage">×</button>
          </div>
          <label v-if="selectedConversation" class="mc-attach" title="Envoyer une photo" aria-label="Envoyer une photo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>
            <input type="file" accept="image/*" :disabled="busy" @change="pickImage" />
          </label>
          <input v-model="newMessage" type="text" maxlength="2000" aria-label="Écrire un message" placeholder="Écrire un message…" :disabled="busy || loading || loadingMember" />
          <button type="submit" class="mc-send" aria-label="Envoyer" :disabled="busy || loading || loadingMember || (!newMessage.trim() && !pendingImage)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
        </form>
      </div>
    </section>

    <NewGroupDialog v-if="showNewGroup" :current-uid="currentUid" @close="showNewGroup = false" @created="onGroupCreated" />
    <BlockDialog v-if="blockOpen && selectedMember" :pseudo="selectedMember.pseudo || 'ce membre'" :busy="blockBusy" @cancel="blockOpen = false" @confirm="blockSelected" />

    <div v-if="lightboxSrc" class="mc-lightbox" role="dialog" aria-label="Photo agrandie" @click="lightboxSrc = ''">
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
import "../styles/messages.css";
import GroupChat from "../components/GroupChat.vue";
import BlockDialog from "../components/BlockDialog.vue";
import { blockMember } from "../services/blockedMembers";
import { listTime, withDays } from "../utils/messageTime";
import NewGroupDialog from "../components/NewGroupDialog.vue";
import { respondToGroupInvite, subscribeGroups } from "../services/groupService";
import { getMessageMember, markConversationRead, respondToMessageRequest, sendConversationMessage, sendMessageRequest, setActiveMessageConversation, subscribeBlockedUsers, subscribeConversationMessages, subscribeConversations, subscribeMessageNotifications } from "../services/messageService";

const route = useRoute();
const router = useRouter();
const currentUid = useUserStore().user.uid;
const defaultPhoto = DEFAULT_PROFILE_PHOTO;
const tabs = [
  { id: "conversations", label: "Discussions", icon: "M4 5h16v11H9l-5 4z" },
  { id: "groups", label: "Groupes", icon: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M17.5 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17 14.2a5 5 0 0 1 4.5 5.3" },
  { id: "requests", label: "Demandes", icon: "M4 13l2-8h12l2 8v6H4zM4 13h5l1.5 2.5h3L15 13h5" },
  { id: "sent", label: "Envoyées", icon: "M21 3 3 10l7 3 3 7zM10 13l5-5" },
];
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
const conversationUnreadCount = conversation => selectedId.value === conversation.id ? 0 : (unreadByConversation.value[conversation.id] || 0);
const sectionItems = section => conversations.value.filter(item => conversationSection(item, currentUid) === section);
// Rouge = quelque chose à regarder. « Envoyées » donne seulement le nombre, en gris.
const tabBadge = tab => {
  if (tab === "conversations") return sectionItems(tab).reduce((total, item) => total + conversationUnreadCount(item), 0);
  if (tab === "groups") return groupInvites.value.length + groups.value.filter(group => group.unread && group.id !== selectedGroupId.value).length;
  return sectionItems(tab).length;
};
// Le premier message (celui de la demande) vit dans la conversation, les suivants à part.
const threadMessages = computed(() => {
  const conversation = selectedConversation.value;
  if (!conversation) return [];
  return withDays([
    { id: "initial", senderId: conversation.senderId, text: conversation.initialText, createdAt: conversation.createdAt },
    ...conversationMessages.value,
  ]);
});
const thread = ref(null);
const blockOpen = ref(false);
const blockBusy = ref(false);
async function blockSelected() {
  if (blockBusy.value || !selectedMember.value) return;
  blockBusy.value = true;
  errorMessage.value = "";
  try {
    await blockMember(currentUid, selectedMember.value.id);
    clearImage();
    newMessage.value = "";
  } catch (error) { showError(error); }
  finally { blockBusy.value = false; blockOpen.value = false; }
}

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

// Page à la hauteur de l'écran ; sur téléphone, une conversation ouverte prend tout (voir messages.css).
const root = document.documentElement;
const followKeyboard = () => root.style.setProperty("--mc-height", `${window.visualViewport.height}px`);
watch(() => Boolean(selectedMember.value || selectedGroup.value), open => {
  root.classList.toggle("chat-open", open);
  blockOpen.value = false;
}, { immediate: true });

const closeLightbox = event => { if (event.key === "Escape") lightboxSrc.value = ""; };

onMounted(() => {
  root.classList.add("chat-locked");
  window.scrollTo(0, 0);
  window.visualViewport?.addEventListener("resize", followKeyboard);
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
    if (thread.value) thread.value.scrollTop = 0;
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

onUnmounted(() => { root.classList.remove("chat-locked", "chat-open"); root.style.removeProperty("--mc-height"); window.visualViewport?.removeEventListener("resize", followKeyboard); document.removeEventListener("keydown", closeLightbox); clearImage(); memberRequest += 1; setActiveMessageConversation(""); stopConversations?.(); stopBlocked?.(); stopGroups?.(); stopMessages?.(); stopNotifications?.(); });
</script>
