<template>
  <main class="social-page profile-page">
    <header class="pf-cover">
      <div class="pf-banner" aria-hidden="true"></div>
      <section class="pf-head">
        <div class="pf-avatar-frame"><img class="pf-avatar" :src="profile.photo || defaultPhoto" :alt="`Photo de ${profile.pseudo}`" /></div>
        <div class="pf-actions">
          <RouterLink v-if="isOwnProfile" class="pf-btn edit-profile-action" to="/modifier-profil">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>Modifier le profil
          </RouterLink>
          <template v-else>
            <button class="pf-btn pf-btn--go add-media-action" type="button" :class="{ following: isFollowing(displayedAccountId) }" @click="toggleFollow(displayedAccountId)">
              {{ isFollowing(displayedAccountId) ? "Abonné" : "Suivre" }}
            </button>
            <RouterLink class="pf-btn edit-profile-action" :to="{ path: '/messages', query: { to: displayedAccountId } }">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>Message
            </RouterLink>
            <div class="pf-more report-profile">
              <button class="pf-btn pf-btn--icon" type="button" aria-label="Plus d’actions" aria-haspopup="menu" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>
              </button>
              <div v-if="menuOpen" class="pf-menu" role="menu">
                <button type="button" role="menuitem" @click="menuOpen = false; reportProfile()">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>Signaler
                </button>
                <button v-if="!isBlockedMember" type="button" role="menuitem" class="pf-menu-red" @click="menuOpen = false; blockOpen = true">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/></svg>Bloquer
                </button>
              </div>
            </div>
          </template>
        </div>
        <div class="pf-identity">
          <h1>{{ profile.pseudo }}</h1>
          <p class="pf-bio" :class="{ 'pf-bio--empty': !profile.bio }">{{ profile.bio || (isOwnProfile ? "Ajoute une bio pour te présenter à ta communauté." : "") }}</p>
          <div class="pf-stats">
            <span><strong>{{ mediaItems.length }}</strong>publications</span>
            <span><strong>{{ followCounts.followers }}</strong>abonnés</span>
            <span><strong>{{ followCounts.following }}</strong>suivis</span>
          </div>
        </div>
      </section>
    </header>

    <section class="pf-section">
      <header class="pf-sec">
        <h2>Photos et vidéos <span>{{ mediaItems.length }}</span></h2>
        <button v-if="isOwnProfile && (mediaItems.length || mediaLoading)" class="pf-btn pf-btn--go add-media-action" type="button" :disabled="isUploading" @click="fileInput?.click()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          <template v-if="isUploading">Envoi…</template>
          <template v-else><span class="pf-long">Ajouter une publication</span><span class="pf-short">Ajouter</span></template>
        </button>
      </header>

      <input v-if="isOwnProfile" ref="fileInput" class="media-input" type="file" accept="image/*,video/*" @change="handleMediaUpload" />
      <p v-if="mediaError" class="pf-error" role="alert">{{ mediaError }}</p>
      <div v-if="isBlockedMember" class="pf-state">
        <span class="pf-state-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/></svg></span>
        <h3>Membre bloqué</h3>
        <p>Tu ne vois plus ses publications. Pour le débloquer, va dans Paramètres, puis Membres bloqués.</p>
      </div>
      <div v-else-if="mediaLoading" class="pf-state pf-state--plain"><p>Chargement des publications…</p></div>

      <div v-else-if="!mediaItems.length" class="pf-state">
        <span class="pf-state-ic" aria-hidden="true">
          <svg v-if="!isOwnProfile && profile.profilePublic === false && !following" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
          <svg v-else viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>
        </span>
        <h3>{{ !isOwnProfile && profile.profilePublic === false && !following ? "Profil privé" : "Aucune publication pour le moment" }}</h3>
        <p>{{ !isOwnProfile && profile.profilePublic === false && !following ? "Suis ce membre pour voir ses publications." : isOwnProfile ? "Ajoute ici tes photos et vidéos préférées." : "Ce membre n’a pas encore publié de photo ou de vidéo." }}</p>
        <button v-if="isOwnProfile" class="pf-btn pf-btn--go add-media-action" type="button" :disabled="isUploading" @click="fileInput?.click()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>{{ isUploading ? "Envoi…" : "Ajouter une publication" }}
        </button>
      </div>

      <div v-else class="pf-grid">
        <button v-for="item in mediaItems" :key="item.id" class="pf-tile" type="button" :aria-label="`Ouvrir le ${item.type === 'video' ? 'vidéo' : 'photo'} du ${formatMediaDate(item.createdAt)}`" @click="selectMedia(item)">
          <img v-if="item.type === 'image'" :src="item.mediaUrl" alt="Photo de la galerie" />
          <video v-else :src="item.mediaUrl" muted playsinline preload="metadata"></video>
          <span v-if="item.type === 'video'" class="pf-play" aria-label="Vidéo">▶</span>
          <span v-if="isOwnProfile" class="pf-views" :aria-label="`${item.viewCount || 0} vues`" title="Vues">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
            {{ item.viewCount || 0 }}
          </span>
        </button>
      </div>
    </section>

    <div v-if="selectedMedia" class="pf-viewer" role="dialog" aria-modal="true" aria-label="Aperçu de la publication" @click.self="selectedMedia = null">
      <div class="pf-panel">
        <div class="pf-media">
          <img v-if="selectedMedia.type === 'image'" :src="selectedMedia.mediaUrl" alt="Photo agrandie" />
          <video v-else :src="selectedMedia.mediaUrl" controls autoplay playsinline></video>
          <button class="pf-back" type="button" aria-label="Retour au profil" @click="selectedMedia = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span>Profil</span></button>
        </div>
        <aside class="pf-side">
          <header class="pf-author">
            <img :src="selectedMedia.authorPhoto || defaultPhoto" :alt="`Photo de ${selectedMedia.authorName}`" />
            <div><strong>{{ selectedMedia.authorName || profile.pseudo }}</strong><span>{{ formatMediaDate(selectedMedia.createdAt) }}</span></div>
            <button class="pf-close" type="button" aria-label="Fermer l’aperçu" @click="selectedMedia = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
          </header>
          <div class="pf-comments">
            <p v-if="!visibleComments.length" class="pf-nocomment">Pas encore de commentaire. Lance la conversation.</p>
            <article v-for="comment in visibleComments" :key="comment.id" class="pf-comment">
              <img :src="comment.authorPhoto || defaultPhoto" :alt="`Photo de ${comment.authorName}`" />
              <p><strong>{{ comment.authorName }}</strong> {{ comment.text }}</p>
            </article>
          </div>
          <div class="pf-actions-bar">
            <button type="button" class="pf-like media-like" :class="{ liked: selectedMedia.liked }" :aria-pressed="selectedMedia.liked" @click="toggleMediaLike(selectedMedia)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>
              {{ selectedMedia.likeCount || 0 }} J’aime
            </button>
            <form class="pf-form media-comment-form" @submit.prevent="submitMediaComment">
              <input v-model="newMediaComment" type="text" aria-label="Écrire un commentaire" placeholder="Ajouter un commentaire…" maxlength="300" />
              <button type="submit" aria-label="Envoyer" :disabled="!newMediaComment.trim()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
            </form>
            <button v-if="selectedMedia.authorId !== currentUid" class="pf-link" type="button" @click="reportMedia(selectedMedia)">Signaler cette publication</button>
            <button v-if="isOwnProfile && selectedMedia.authorId === currentUid" class="pf-link" type="button" @click="removeMedia(selectedMedia)">Supprimer cette publication</button>
          </div>
        </aside>
      </div>
    </div>
    <ReportDialog :target="reportTarget" @close="reportTarget = null" />
    <BlockDialog v-if="blockOpen" :pseudo="profile.pseudo" :busy="blockBusy" @cancel="blockOpen = false" @confirm="blockProfile" />
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { canViewProfilePosts } from "../utils/profileVisibility";
import { VIDEO_TOO_LONG_MESSAGE, checkVideoFile } from "../utils/videoPolicy";
import ReportDialog from "../components/ReportDialog.vue";
import BlockDialog from "../components/BlockDialog.vue";
import { blockMember, blockedIds } from "../services/blockedMembers";
import {
  addPostComment,
  createPost,
  deletePost,
  subscribeFollowCounts,
  subscribeFollowState,
  subscribePostComments,
  subscribePostLikes,
  subscribePostViews,
  recordPostView,
  subscribeUserPosts,
  subscribeUserProfile,
  toggleFollow as toggleRemoteFollow,
  togglePostLike,
} from "../services/socialService";

const userStore = useUserStore();
const route = useRoute();
const router = useRouter();
const currentUser = userStore.user;
const currentUid = currentUser.uid;
const defaultPhoto = DEFAULT_PROFILE_PHOTO;
const fileInput = ref(null);
const profile = ref(userStore.getProfile());
const mediaItems = ref([]);
const selectedMedia = ref(null);
const mediaError = ref("");
const newMediaComment = ref("");
const followCounts = ref({ followers: 0, following: 0 });
const following = ref(false);
const mediaLoading = ref(true);
const isUploading = ref(false);
const reportTarget = ref(null);
const reportProfile = () => {
  reportTarget.value = { type: "profile", id: displayedAccountId.value, ownerId: displayedAccountId.value, label: `le profil de ${profile.value.pseudo}` };
};
const reportMedia = media => {
  reportTarget.value = { type: "post", id: media.id, ownerId: media.authorId, label: "cette publication" };
};
const displayedAccountId = computed(() => String(route.params.memberId || currentUid));
const isOwnProfile = computed(() => displayedAccountId.value === currentUid);

// Blocage : on masque les publications de la personne, elle n'est pas prévenue.
const isBlockedMember = computed(() => !isOwnProfile.value && blockedIds.value.includes(displayedAccountId.value));
const visibleComments = computed(() => (selectedMedia.value?.comments || []).filter(comment => !blockedIds.value.includes(comment.authorId)));
const blockOpen = ref(false);
// Menu « ⋯ » (Signaler, Bloquer) : se ferme en cliquant ailleurs ou avec Échap.
const menuOpen = ref(false);
const closeMenu = event => {
  if (event.type === "keydown" ? event.key === "Escape" : !event.target.closest?.(".pf-more")) menuOpen.value = false;
};
onMounted(() => { document.addEventListener("click", closeMenu); document.addEventListener("keydown", closeMenu); });
onUnmounted(() => { document.removeEventListener("click", closeMenu); document.removeEventListener("keydown", closeMenu); });
const blockBusy = ref(false);
async function blockProfile() {
  if (blockBusy.value) return;
  blockBusy.value = true;
  try {
    await blockMember(currentUid, displayedAccountId.value);
    selectedMedia.value = null;
    blockOpen.value = false;
  } catch (error) {
    handleCloudError(error);
    blockOpen.value = false;
  } finally {
    blockBusy.value = false;
  }
}

let profileUnsubscribe;
let postsUnsubscribe;
let countsUnsubscribe;
let followUnsubscribe;
let selectedLikesUnsubscribe;
let selectedCommentsUnsubscribe;
const viewSubscriptions = new Map();

const stopViewSubscriptions = () => {
  viewSubscriptions.forEach(unsubscribe => unsubscribe());
  viewSubscriptions.clear();
};

function handleCloudError(error) {
  console.error("Firebase profil error", error);
  mediaError.value = error.code === "email-not-confirmed" ? error.message : error.message === "cloudinary-not-configured"
    ? "Les vidéos demandent Cloudinary (voir .env.local). Les photos fonctionnent sans."
    : error.code === "permission-denied"
    ? "Accès refusé par Firestore. Vérifie ta connexion et les règles de sécurité."
    : "Les données du profil n’ont pas pu être chargées. Vérifie la configuration Firebase.";
}

const updateMedia = (mediaId, changes) => {
  mediaItems.value = mediaItems.value.map(item => item.id === mediaId ? { ...item, ...changes } : item);
  if (selectedMedia.value?.id === mediaId) selectedMedia.value = { ...selectedMedia.value, ...changes };
};

watch(displayedAccountId, (uid, previousUid, onCleanup) => {
  profileUnsubscribe?.();
  postsUnsubscribe?.();
  countsUnsubscribe?.();
  followUnsubscribe?.();
  selectedLikesUnsubscribe?.();
  selectedCommentsUnsubscribe?.();
  stopViewSubscriptions();
  selectedMedia.value = null;
  mediaItems.value = [];
  mediaLoading.value = true;
  mediaError.value = "";
  following.value = false;
  let profileReady = false;
  let followReady = uid === currentUid;

  profileUnsubscribe = subscribeUserProfile(uid, result => {
    if (result) {
      profile.value = result;
      profileReady = true;
      loadPosts();
    } else {
      mediaError.value = "Ce profil est introuvable.";
      mediaLoading.value = false;
    }
  }, error => {
    mediaLoading.value = false;
    handleCloudError(error);
  });

  // Vues d'une publication (profil perso). Juste après un envoi, la publication n'existe pas encore côté serveur : la lecture est alors refusée
  // un instant. On réessaie quelques fois sans afficher d'erreur.
  const watchViews = (postId, attempt = 0) => {
    if (viewSubscriptions.has(postId)) return;
    viewSubscriptions.set(postId, subscribePostViews(postId, viewCount => {
      updateMedia(postId, { viewCount });
    }, error => {
      viewSubscriptions.get(postId)?.();
      viewSubscriptions.delete(postId);
      if (error?.code === "permission-denied" && attempt < 4) {
        setTimeout(() => { if (mediaItems.value.some(item => item.id === postId)) watchViews(postId, attempt + 1); }, 1500 * (attempt + 1));
        return;
      }
      handleCloudError(error);
    }));
  };

  const loadPosts = () => {
    if (!profileReady || !followReady) return;
    postsUnsubscribe?.();
    postsUnsubscribe = null;
    mediaItems.value = [];
    if (!canViewProfilePosts({ isOwnProfile: uid === currentUid, profilePublic: profile.value.profilePublic, following: following.value })) {
      selectedMedia.value = null;
      selectedLikesUnsubscribe?.();
      selectedCommentsUnsubscribe?.();
      mediaLoading.value = false;
      return;
    }
    mediaLoading.value = true;
    postsUnsubscribe = subscribeUserPosts(uid, posts => {
      mediaItems.value = posts.filter(post => post.mediaUrl && post.surface !== "feed").map(post => ({
        ...post,
        type: post.mediaType || "image",
        viewCount: mediaItems.value.find(item => item.id === post.id)?.viewCount || 0,
        likeCount: 0,
        liked: false,
        comments: [],
      }));
      const activePostIds = new Set(mediaItems.value.map(item => item.id));
      for (const [postId, unsubscribe] of viewSubscriptions) {
        if (activePostIds.has(postId)) continue;
        unsubscribe();
        viewSubscriptions.delete(postId);
      }
      if (isOwnProfile.value) {
        mediaItems.value.forEach(item => watchViews(item.id));
      }
      mediaLoading.value = false;
    }, error => {
      mediaLoading.value = false;
      handleCloudError(error);
    });
  };

  countsUnsubscribe = subscribeFollowCounts(uid, (kind, count) => {
    followCounts.value = { ...followCounts.value, [kind]: count };
  }, handleCloudError);

  if (!isOwnProfile.value) {
    followUnsubscribe = subscribeFollowState(currentUid, uid, value => {
      following.value = value;
      followReady = true;
      loadPosts();
    }, error => {
      mediaLoading.value = false;
      handleCloudError(error);
    });
  } else {
    followReady = true;
  }

  onCleanup(() => {
    profileUnsubscribe?.();
    postsUnsubscribe?.();
    countsUnsubscribe?.();
    followUnsubscribe?.();
    selectedLikesUnsubscribe?.();
    selectedCommentsUnsubscribe?.();
  });
}, { immediate: true });

onUnmounted(() => {
  profileUnsubscribe?.();
  postsUnsubscribe?.();
  countsUnsubscribe?.();
  followUnsubscribe?.();
  selectedLikesUnsubscribe?.();
  selectedCommentsUnsubscribe?.();
  stopViewSubscriptions();
});

const formatMediaDate = value => {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "À l’instant" : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
};

const handleMediaUpload = async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  mediaError.value = "";
  if (!file || !isOwnProfile.value) return;
  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  if (!isImage && !isVideo) {
    mediaError.value = "Choisis une image ou une vidéo.";
    return;
  }
  if (file.size > 25 * 1024 * 1024) {
    mediaError.value = "La photo ou vidéo doit faire 25 Mo maximum.";
    return;
  }
  if (isVideo && !(await checkVideoFile(file))) {
    mediaError.value = VIDEO_TOO_LONG_MESSAGE;
    return;
  }
  isUploading.value = true;
  try {
    await createPost({ user: { ...currentUser, ...profile.value }, text: "", file, surface: "profile" });
  } catch (error) {
    handleCloudError(error);
  } finally {
    isUploading.value = false;
  }
};

const isMediaLiked = media => Boolean(media.liked);

// Venu de la cloche (?post=…) : on ouvre directement la photo ou la vidéo concernée.
const openRequestedPost = () => {
  const postId = String(route.query.post || "");
  if (!postId || mediaLoading.value) return;
  const media = mediaItems.value.find(item => item.id === postId);
  if (media && selectedMedia.value?.id !== postId) selectMedia(media);
  router.replace({ path: route.path, query: { ...route.query, post: undefined } });
};
watch([mediaItems, () => route.query.post, mediaLoading], openRequestedPost);

const selectMedia = media => {
  selectedLikesUnsubscribe?.();
  selectedCommentsUnsubscribe?.();
  selectedMedia.value = media;
  recordPostView(media.id, currentUid, media.authorId).catch(handleCloudError);
  selectedLikesUnsubscribe = subscribePostLikes(media.id, currentUid, ({ count, liked }) => updateMedia(media.id, { likeCount: count, liked }), handleCloudError);
  selectedCommentsUnsubscribe = subscribePostComments(media.id, comments => updateMedia(media.id, { comments }), handleCloudError);
};

const toggleMediaLike = async media => {
  try {
    await togglePostLike(media.id, currentUid, {
      post: { id: media.id, authorId: media.authorId, surface: media.surface },
      actor: { uid: currentUid, pseudo: userStore.getProfile().pseudo },
    });
  } catch (error) {
    handleCloudError(error);
  }
};

const submitMediaComment = async () => {
  const text = newMediaComment.value.trim();
  if (!text || !selectedMedia.value) return;
  newMediaComment.value = "";
  try {
    const media = selectedMedia.value;
    await addPostComment(media.id, { ...currentUser, ...userStore.getProfile() }, text, { id: media.id, authorId: media.authorId, surface: media.surface });
  } catch (error) {
    newMediaComment.value = text;
    handleCloudError(error);
  }
};

const isFollowing = memberId => memberId === displayedAccountId.value && following.value;

const toggleFollow = async memberId => {
  try {
    await toggleRemoteFollow(currentUid, memberId, { uid: currentUid, pseudo: userStore.getProfile().pseudo });
  } catch (error) {
    handleCloudError(error);
  }
};

const removeMedia = async item => {
  if (!isOwnProfile.value || item.authorId !== currentUid) return;
  try {
    await deletePost(item);
    selectedMedia.value = null;
  } catch (error) {
    handleCloudError(error);
  }
};
</script>

<style scoped>
/* Le thème passe par des variables (clair par défaut, sombre plus bas). */
.profile-page { --pf-page: #f4f6f1; --pf-card: #fff; --pf-raised: #e9ede5; --pf-line: #e2e7dd; --pf-text: #15251e; --pf-soft: #4b5a52; --pf-muted: #6d7b73; --pf-mine: #c9ef74; --pf-on-mine: #19382f; --pf-accent: #5f9420; --pf-red: #a3402f; --pf-red-bg: #fbe9e4; --pf-cover: #315d49; color: var(--pf-text); }
html[data-theme="dark"] .profile-page { --pf-page: #07080d; --pf-card: #11131c; --pf-raised: #1a1d29; --pf-line: #2a2e40; --pf-text: #f4f6ff; --pf-soft: #c9cee4; --pf-muted: #9097b5; --pf-mine: #8b9bff; --pf-on-mine: #07080d; --pf-accent: #8b9bff; --pf-red: #ff8296; --pf-red-bg: #3a1620; --pf-cover: #232a55; }
.profile-page svg { width: 18px; height: 18px; flex: 0 0 auto; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.profile-page button { font-family: inherit; }

.pf-cover { border: 1px solid var(--pf-line); border-radius: 22px; background: var(--pf-card); }
.pf-banner { height: 92px; border-radius: 21px 21px 0 0; background-color: var(--pf-cover); background-image: linear-gradient(135deg, transparent 49.5%, rgba(255,255,255,.07) 50%, transparent 50.5%), linear-gradient(45deg, transparent 49.5%, rgba(255,255,255,.05) 50%, transparent 50.5%); background-size: 30px 30px; }
.pf-head { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: "avatar actions" "identity identity"; align-items: end; column-gap: 18px; padding: 0 22px 20px; }
.pf-avatar-frame { grid-area: avatar; width: 96px; height: 96px; margin-top: -48px; overflow: hidden; border: 4px solid var(--pf-card); border-radius: 50%; background: var(--pf-raised); }
.pf-avatar { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; transform: scale(1.16); }
.pf-actions { grid-area: actions; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding-bottom: 4px; }
.pf-identity { grid-area: identity; min-width: 0; padding-top: 12px; }
.pf-identity h1 { margin: 0; font: 700 24px/1.2 'Space Grotesk', sans-serif; letter-spacing: -.01em; overflow-wrap: anywhere; }
.pf-bio { max-width: 560px; margin: 7px 0 0; color: var(--pf-soft); font-size: 13.5px; line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; }
.pf-bio--empty { color: var(--pf-muted); }
.pf-bio:empty { display: none; }
.pf-stats { display: flex; gap: 26px; margin-top: 14px; }
.pf-stats span { display: grid; color: var(--pf-muted); font-size: 12px; }
.pf-stats strong { color: var(--pf-text); font: 700 17px 'Space Grotesk', sans-serif; }

.pf-btn { display: inline-flex; min-height: 38px; align-items: center; justify-content: center; gap: 6px; padding: 0 16px; border: 1px solid var(--pf-line); border-radius: 12px; color: var(--pf-text); background: var(--pf-card); font-size: 13px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; transition: transform .12s ease, filter .12s ease; }
.pf-btn svg { width: 16px; height: 16px; }
.pf-btn:hover:not(:disabled) { filter: brightness(1.06); }
.pf-btn:active:not(:disabled) { transform: scale(.97); }
.pf-btn:disabled { opacity: .55; cursor: default; }
.pf-btn--go { border-color: var(--pf-mine); color: var(--pf-on-mine); background: var(--pf-mine); }
.pf-btn--go.following { border-color: var(--pf-line); color: var(--pf-text); background: var(--pf-card); }
.pf-btn--icon { width: 38px; padding: 0; }
.pf-btn--icon svg { width: 20px; height: 20px; }
.pf-more { position: relative; }
.pf-menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 10; min-width: 170px; padding: 6px; border: 1px solid var(--pf-line); border-radius: 16px; background: var(--pf-card); box-shadow: 0 10px 30px rgba(0,0,0,.3); }
.pf-menu button { display: flex; width: 100%; align-items: center; gap: 9px; padding: 10px 12px; border: 0; border-radius: 10px; color: var(--pf-text); background: none; font-size: 13px; font-weight: 600; text-align: left; cursor: pointer; }
.pf-menu button:hover { background: var(--pf-raised); }
.pf-menu .pf-menu-red { color: var(--pf-red); }

.pf-section { margin-top: 22px; }
.pf-sec { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 2px 12px; }
.pf-sec h2 { margin: 0; font: 700 18px 'Space Grotesk', sans-serif; }
.pf-sec h2 span { margin-left: 4px; color: var(--pf-muted); font: 500 13px 'DM Sans', sans-serif; }
.pf-sec .pf-btn { min-height: 36px; font-size: 12px; }
.pf-short { display: none; }
.media-input { display: none; }
.pf-error { margin: 0 0 12px; color: var(--pf-red); font-size: 12px; }
.pf-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.pf-tile { position: relative; display: block; min-width: 0; aspect-ratio: 3 / 4; overflow: hidden; padding: 0; border: 0; border-radius: 12px; background: var(--pf-raised); cursor: pointer; }
.pf-tile img, .pf-tile video { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform .2s ease; }
.pf-tile:hover img, .pf-tile:hover video { transform: scale(1.03); }
.pf-views { position: absolute; bottom: 8px; left: 8px; display: inline-flex; align-items: center; gap: 4px; color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 1px 4px rgba(0,0,0,.9); }
.pf-views svg { width: 14px; height: 14px; filter: drop-shadow(0 1px 2px rgba(0,0,0,.9)); }
.pf-play { position: absolute; right: 8px; bottom: 8px; display: grid; width: 26px; height: 26px; place-items: center; border: 1px solid rgba(255,255,255,.7); border-radius: 50%; color: #fff; background: rgba(0,0,0,.55); font-size: 9px; }
.pf-state { display: grid; justify-items: center; gap: 8px; padding: 44px 24px; border: 1px dashed var(--pf-line); border-radius: 22px; text-align: center; }
.pf-state--plain { padding: 30px; border-style: solid; }
.pf-state-ic { display: grid; width: 58px; height: 58px; place-items: center; border-radius: 19px; color: var(--pf-accent); background: var(--pf-raised); }
.pf-state-ic svg { width: 26px; height: 26px; }
.pf-state h3 { margin: 6px 0 0; font: 700 17px 'Space Grotesk', sans-serif; }
.pf-state p { max-width: 340px; margin: 0; color: var(--pf-muted); font-size: 13px; line-height: 1.5; }
.pf-state .pf-btn { margin-top: 8px; }

.pf-viewer { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 18px; background: rgba(0,0,0,.8); }
.pf-panel { display: flex; width: auto; max-width: 100%; min-height: 420px; overflow: hidden; border-radius: 22px; color: var(--pf-text); background: var(--pf-card); }
.pf-media { display: flex; min-width: 0; flex: 0 1 auto; align-items: center; justify-content: center; background: #000; }
.pf-media > img, .pf-media > video { display: block; width: auto; height: auto; max-width: min(calc(100vw - 420px), 780px); max-height: min(86svh, 800px); min-width: 320px; object-fit: contain; }
.pf-side { width: 340px; flex: 0 0 340px; display: flex; min-width: 0; min-height: 0; flex-direction: column; }
.pf-author { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--pf-line); }
.pf-author img { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 50%; object-fit: cover; }
.pf-author div { display: grid; min-width: 0; flex: 1; }
.pf-author strong { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.pf-author span { color: var(--pf-muted); font-size: 11px; }
.pf-back { display: none; }
.pf-close { position: fixed; top: 14px; right: 18px; z-index: 5; display: grid; width: 40px; height: 40px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(0,0,0,.45); cursor: pointer; }
.pf-close svg { width: 22px; height: 22px; }
.pf-comments { display: grid; flex: 1; align-content: start; gap: 10px; min-height: 0; overflow-y: auto; padding: 12px 14px; }
.pf-nocomment { margin: 0; color: var(--pf-muted); font-size: 12px; line-height: 1.6; }
.pf-comment { display: flex; align-items: flex-start; gap: 8px; }
.pf-comment img { width: 28px; height: 28px; flex: 0 0 28px; border-radius: 50%; object-fit: cover; }
.pf-comment p { margin: 2px 0 0; min-width: 0; color: var(--pf-soft); font-size: 12.5px; line-height: 1.5; overflow-wrap: anywhere; }
.pf-comment strong { margin-right: 3px; color: var(--pf-text); }
.pf-actions-bar { display: grid; gap: 8px; padding: 8px 12px 12px; border-top: 1px solid var(--pf-line); }
.pf-like { display: flex; width: fit-content; align-items: center; gap: 8px; padding: 2px 2px; border: 0; color: var(--pf-text); background: none; font-size: 13px; font-weight: 700; cursor: pointer; }
.pf-like svg { width: 26px; height: 26px; transition: transform .15s ease; }
.pf-like:active svg { transform: scale(1.25); }
.pf-like.liked { color: #e0566b; }
.pf-like.liked svg { fill: currentColor; }
.pf-form { display: flex; gap: 8px; }
.pf-form input { width: 0; min-width: 0; height: 40px; flex: 1; padding: 0 14px; border: 1px solid var(--pf-line); border-radius: 20px; outline: 0; color: var(--pf-text); background: var(--pf-page); font: 16px 'DM Sans', sans-serif; }
.pf-form input:focus { border-color: var(--pf-accent); }
.pf-form button { display: grid; width: 40px; height: 40px; flex: 0 0 40px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: var(--pf-on-mine); background: var(--pf-mine); cursor: pointer; }
.pf-form button:disabled { opacity: .5; cursor: not-allowed; }
.pf-link { width: fit-content; padding: 0; border: 0; color: var(--pf-red); background: none; font-size: 12px; font-weight: 600; cursor: pointer; }

@media (max-width: 700px) {
  .pf-banner { height: 76px; }
  .pf-head { grid-template-areas: "avatar ." "identity identity" "actions actions"; padding: 0 16px 16px; }
  .pf-avatar-frame { width: 80px; height: 80px; margin-top: -40px; }
  .pf-identity { padding-top: 10px; }
  .pf-identity h1 { font-size: 22px; }
  .pf-stats { justify-content: space-between; gap: 0; margin-top: 14px; padding: 12px 6px 0; border-top: 1px solid var(--pf-line); text-align: center; }
  .pf-stats span { flex: 1; }
  .pf-actions { justify-content: stretch; margin-top: 14px; padding: 0; }
  .pf-actions > .pf-btn { flex: 1; min-height: 42px; }
  .pf-actions > .pf-more { flex: 0 0 42px; }
  .pf-actions > .pf-more .pf-btn { width: 42px; min-height: 42px; }
  .pf-long { display: none; }
  .pf-short { display: inline; }
  .pf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .pf-tile { border-radius: 12px; }
  .pf-viewer { padding: 0; }
  .pf-media { display: grid; grid-template-rows: auto auto; align-items: start; justify-content: stretch; }
  .pf-media > img, .pf-media > video { width: 100%; height: auto; max-width: none; max-height: none; min-width: 0; object-fit: contain; }
  .pf-media > img, .pf-media > video { grid-row: 2; }
  .pf-side { width: auto; flex: 0 0 auto; overflow: visible; }
  .pf-comments { flex: 0 0 auto; overflow: visible; min-height: 90px; }
  .pf-panel { display: block; width: 100%; height: 100%; min-height: 0; max-height: none; overflow-y: auto; border-radius: 0; }
  .pf-close { display: none; }
  .pf-back { grid-row: 1; position: sticky; top: 0; z-index: 3; justify-self: stretch; width: 100%; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin: 0; padding: env(safe-area-inset-top) 14px 0 8px; min-height: calc(46px + env(safe-area-inset-top)); border: 0; border-radius: 0; color: #fff; background: #000; font: 700 14px 'DM Sans', sans-serif; cursor: pointer; }
  .pf-back svg { width: 20px; height: 20px; }
  .pf-comments { padding: 10px 12px; }
}
@media (min-width: 701px) and (max-width: 1100px) {
  .pf-head { padding-inline: 18px; }
}
@media (min-width: 701px) and (max-width: 900px) {
  .pf-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
