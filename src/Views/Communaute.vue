<template>
  <main class="social-page community-page cz">
    <div class="cz-aura" aria-hidden="true"><i></i><i></i><i></i></div>
    <header class="cz-title">
      <div>
        <p>TON CERCLE, EN DIRECT</p>
        <h1>Communauté</h1>
      </div>
    </header>

    <div class="cz-tabs" role="group" aria-label="Choisir une section">
      <button type="button" :aria-pressed="tab === 'mine'" @click="tab = 'mine'">Mes cercles</button>
      <button type="button" :aria-pressed="tab === 'anime'" @click="tab = 'anime'">Animés</button>
      <button type="button" :aria-pressed="tab === 'manga'" @click="tab = 'manga'">Mangas</button>
    </div>

    <CirclesTab v-if="tab !== 'posts'" :mode="tab" @discover="tab = 'anime'" />

    <div v-show="tab === 'posts'" class="posts-tab">
    <form class="composer" @submit.prevent="submitPost">
      <img :src="userPhoto" :alt="`Photo de ${userPseudo}`" class="composer-pic" />
      <div class="composer-body">
        <textarea v-model="postText" :aria-label="`Texte de la publication`" :placeholder="`Quoi de neuf, ${userPseudo} ?`" rows="2"></textarea>
        <div v-if="mediaPreview" class="img-preview">
          <video v-if="selectedFile?.type.startsWith('video/')" :src="mediaPreview" controls></video>
          <img v-else :src="mediaPreview" alt="Aperçu de la photo" />
          <button class="preview-remove" type="button" aria-label="Retirer le fichier" @click="clearMedia">×</button>
        </div>
        <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
        <div class="composer-tools">
          <label class="upload-label" for="community-file"><span aria-hidden="true">▧</span> Photo ou vidéo</label>
          <input id="community-file" type="file" accept="image/*,video/*" @change="handleMediaUpload" />
          <button class="publish-btn" type="submit" :disabled="isPublishing">{{ isPublishing ? "Publication…" : "Publier" }}</button>
        </div>
      </div>
    </form>

    <p v-if="publishedNotice" class="publish-notice" role="status"><span aria-hidden="true">✓</span> Publié. Ta publication est en haut de la page.</p>

    <section class="community-feed" aria-label="Publications des membres">
      <div v-if="isLoading" class="empty-feed"><p>Chargement…</p></div>
      <p v-else-if="feedError" class="feed-error" role="alert">{{ feedError }}</p>
      <div v-else-if="!shownPosts.length" class="empty-feed">
        <h2>Aucune publication pour l’instant</h2>
        <p>Sois le premier à partager quelque chose avec la communauté.</p>
      </div>

      <article v-for="post in shownPosts" :key="post.id" :data-post="post.id" :ref="element => observePost(post, element)" class="post-card" :class="{ 'post-card--media': post.mediaUrl, 'post-card--mine': isMine(post), 'post-card--focus': focusedPostId === post.id }">
        <header class="post-header">
          <img :src="post.authorPhoto || defaultPhoto" :alt="`Photo de ${post.authorName}`" class="post-pic" />
          <div class="post-author">
            <RouterLink :to="`/profil/${encodeURIComponent(post.authorId)}`">{{ post.authorName }}</RouterLink>
            <time :datetime="toIso(post.createdAt)">{{ formatPostDate(post.createdAt) }}</time>
          </div>
          <div class="post-menu">
            <button class="menu-btn" type="button" aria-label="Options de la publication" aria-haspopup="menu" :aria-expanded="openMenuId === post.id" @click.stop="toggleMenu(post.id)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
            </button>
            <div v-if="openMenuId === post.id" class="menu-popover" role="menu">
              <button v-if="isMine(post)" class="menu-item menu-item--danger" type="button" role="menuitem" @click="removePost(post)">Supprimer la publication</button>
              <button v-else class="menu-item" type="button" role="menuitem" @click="openReport(post)">Signaler</button>
            </div>
          </div>
        </header>

        <div v-if="post.mediaUrl" class="post-image-wrapper" :class="{ 'post-image-wrapper--blur': canBlur(post) }" :style="blurStyle(post)">
          <video v-if="post.mediaType === 'video'" :src="post.mediaUrl" class="post-image" controls playsinline preload="metadata"></video>
          <img v-else :src="post.mediaUrl" :alt="`Publication de ${post.authorName}`" class="post-image post-image--open" @click="openPost(post)" />
        </div>
        <p v-if="post.text" class="post-text">{{ post.text }}</p>

        <div class="post-actions">
          <button class="like-btn" :class="{ liked: post.liked }" type="button" :aria-pressed="post.liked" @click="toggleLike(post)">
            <span aria-hidden="true">{{ post.liked ? "♥" : "♡" }}</span>
            <span>{{ post.likeCount || 0 }} J’aime</span>
          </button>
          <button class="comment-count" type="button" @click="openPost(post)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>
            {{ commentsOf(post).length ? `${commentsOf(post).length} commentaire${commentsOf(post).length === 1 ? '' : 's'}` : 'Commenter' }}
          </button>
        </div>
      </article>

      <div ref="sentinel" class="feed-sentinel" aria-hidden="true"></div>
      <p v-if="loadingMore" class="loading-more">Chargement…</p>
    </section>
    </div>

    <div v-if="openedPost" class="post-viewer" role="dialog" aria-modal="true" aria-label="Publication et commentaires" @click.self="closePost">
      <div class="viewer-panel" :class="{ 'viewer-panel--media': openedPost.mediaUrl }">
        <button class="viewer-close" type="button" aria-label="Fermer" @click="closePost">×</button>
        <div v-if="openedPost.mediaUrl" class="viewer-media" :class="{ 'viewer-media--blur': canBlur(openedPost) }" :style="blurStyle(openedPost)">
          <video v-if="openedPost.mediaType === 'video'" :src="openedPost.mediaUrl" controls playsinline></video>
          <img v-else :src="openedPost.mediaUrl" :alt="`Publication de ${openedPost.authorName}`" />
        </div>
        <aside class="viewer-details">
          <header class="viewer-author">
            <img :src="openedPost.authorPhoto || defaultPhoto" :alt="`Photo de ${openedPost.authorName}`" />
            <div><strong>{{ openedPost.authorName }}</strong><time>{{ formatPostDate(openedPost.createdAt) }}</time></div>
          </header>
          <p v-if="openedPost.text" class="viewer-text">{{ openedPost.text }}</p>
          <div class="viewer-comments">
            <p v-if="!commentsOf(openedPost).length" class="no-comments">Pas encore de commentaire. Lance la conversation.</p>
            <article v-for="(comment, index) in commentsOf(openedPost)" :key="comment.id || index" class="viewer-comment">
              <img :src="comment.authorPhoto || defaultPhoto" :alt="`Photo de ${comment.authorName}`" />
              <p><strong>{{ comment.authorName }}</strong> {{ comment.text }}</p>
            </article>
          </div>
          <div class="viewer-actions">
            <button class="like-btn" :class="{ liked: openedPost.liked }" type="button" :aria-pressed="openedPost.liked" @click="toggleLike(openedPost)">
              <span aria-hidden="true">{{ openedPost.liked ? "♥" : "♡" }}</span>
              <span>{{ openedPost.likeCount || 0 }} J’aime</span>
            </button>
            <form class="viewer-form" @submit.prevent="addComment(openedPost)">
              <input v-model="openedPost.newComment" type="text" maxlength="300" aria-label="Écrire un commentaire" placeholder="Ajouter un commentaire…" />
              <button type="submit" :disabled="!openedPost.newComment?.trim()">Envoyer</button>
            </form>
          </div>
        </aside>
      </div>
    </div>

    <ReportDialog :target="reportTarget" @close="reportTarget = null" />
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import CirclesTab from "../components/CirclesTab.vue";
import ReportDialog from "../components/ReportDialog.vue";
import { photoThumbnail } from "../services/cloudinary";
import { VIDEO_TOO_LONG_MESSAGE, checkVideoFile } from "../utils/videoPolicy";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { blockedIds } from "../services/blockedMembers";
import {
  addPostComment,
  createPost,
  deletePost,
  recordPostView,
  subscribeCommunity,
  subscribePostComments,
  subscribePostLikes,
  togglePostLike,
} from "../services/socialService";

// Défilement continu : on écoute les N publications les plus récentes et N grandit de PAGE_SIZE
// quand on approche du bas de la page. Les publications déjà affichées restent à l'écran
// pendant le rechargement, et les nouvelles (dont les tiennes) arrivent en direct en haut.
const PAGE_SIZE = 12;
const MAX_POSTS = 120;

const userStore = useUserStore();
const defaultPhoto = DEFAULT_PROFILE_PHOTO;
const profile = userStore.getProfile();
const userPseudo = ref(profile.pseudo || "Utilisateur");
const userPhoto = ref(profile.photo || defaultPhoto);
const myUid = userStore.user?.uid || ""; // vide pour un visiteur sans compte

const posts = ref([]);
const isLoading = ref(true);
const loadingMore = ref(false);
const hasMore = ref(true);
const feedError = ref("");
const sentinel = ref(null);
const reportTarget = ref(null);
const openMenuId = ref("");

// Les commentaires s'ouvrent dans un panneau (comme sur le profil) : la carte ne s'allonge jamais.
const openedPostId = ref("");
const openedPost = computed(() => posts.value.find(post => post.id === openedPostId.value) || null);
const openPost = post => { closeMenu(); openedPostId.value = post.id; };
const closePost = () => { openedPostId.value = ""; };
watch(openedPost, post => { document.body.style.overflow = post ? "hidden" : ""; });

const postText = ref("");
const selectedFile = ref(null);
const mediaPreview = ref("");
const errorMessage = ref("");
const isPublishing = ref(false);
const publishedNotice = ref(false);

const postSubscriptions = new Map();
const viewedPostIds = new Set();
let limitCount = PAGE_SIZE;
let stopFeed = null;
let scrollObserver = null;
let postViewObserver = null;
let noticeTimer = null;

const isMine = post => post.authorId === myUid;

// Membres bloqués : leurs publications et leurs commentaires disparaissent, sans rien afficher à la place.
const shownPosts = computed(() => posts.value.filter(post => !blockedIds.value.includes(post.authorId)));
const commentsOf = post => (post?.comments || []).filter(comment => !blockedIds.value.includes(comment.authorId));

// Fond flou : la photo elle-même, agrandie et floutée, remplit les bandes autour d'une photo qui ne
// couvre pas toute la zone. Pour les vidéos (et les anciennes photos stockées en data URL), le fond reste uni.
const canBlur = post => post?.mediaType !== "video" && /^https?:/.test(post?.mediaUrl || "");
const blurStyle = post => canBlur(post) ? { "--media": `url("${photoThumbnail(post.mediaUrl, 240)}")` } : null;
const toggleMenu = postId => { openMenuId.value = openMenuId.value === postId ? "" : postId; };
const closeMenu = () => { openMenuId.value = ""; };
const onEscape = event => { if (event.key === "Escape") { closeMenu(); closePost(); } };
const openReport = post => {
  closeMenu();
  reportTarget.value = { type: "post", id: post.id, ownerId: post.authorId, label: `la publication de ${post.authorName || "ce membre"}` };
};

const observePost = (post, element) => {
  if (!element || !postViewObserver || viewedPostIds.has(post.id) || element.dataset.postId === post.id) return;
  element.dataset.postId = post.id;
  postViewObserver.observe(element);
};

const updatePost = (postId, changes) => {
  posts.value = posts.value.map(post => post.id === postId ? { ...post, ...changes } : post);
};

const stopPostSubscriptions = postId => {
  postSubscriptions.get(postId)?.forEach(unsubscribe => unsubscribe());
  postSubscriptions.delete(postId);
};

function handleFeedError(error) {
  console.error("Feed Firebase error", error);
  isLoading.value = false;
  loadingMore.value = false;
  feedError.value = error.code === "permission-denied"
    ? "Active Firestore et déploie firestore.rules pour voir le fil."
    : "Le fil n’a pas pu être chargé. Vérifie la configuration Firestore.";
}

const startFeed = () => {
  const previousStop = stopFeed;
  stopFeed = subscribeCommunity(limitCount, (feedPosts, canLoadMore) => {
    previousStop?.();
    isLoading.value = false;
    loadingMore.value = false;
    feedError.value = "";
    hasMore.value = canLoadMore && limitCount < MAX_POSTS;

    const previous = new Map(posts.value.map(post => [post.id, post]));
    const activeIds = new Set(feedPosts.map(post => post.id));
    for (const postId of postSubscriptions.keys()) if (!activeIds.has(postId)) stopPostSubscriptions(postId);
    posts.value = feedPosts.map(post => ({
      ...post,
      comments: previous.get(post.id)?.comments || [],
      likeCount: previous.get(post.id)?.likeCount || 0,
      liked: previous.get(post.id)?.liked || false,
      newComment: previous.get(post.id)?.newComment || "",
    }));

    feedPosts.forEach(post => {
      if (postSubscriptions.has(post.id)) return;
      const stopLikes = subscribePostLikes(post.id, myUid, state => updatePost(post.id, { likeCount: state.count, liked: state.liked }), handleFeedError);
      const stopComments = subscribePostComments(post.id, comments => updatePost(post.id, { comments }), handleFeedError);
      postSubscriptions.set(post.id, [stopLikes, stopComments]);
    });

    checkFill();
  }, handleFeedError);
};

// Venu de la cloche (?post=…) : on fait défiler jusqu'à la publication et on la met en avant quelques secondes.
// Si elle est plus bas dans le fil, on charge la suite jusqu'à la trouver.
const route = useRoute();
const router = useRouter();
// Sections : mes cercles, animés, mangas. Les publications n'ont plus d'onglet : on n'y arrive que par la cloche (?post=…).
const tab = ref(route.query.post && myUid ? "posts" : route.query.tab === "manga" ? "manga" : ["anime", "discover"].includes(route.query.tab) || !myUid ? "anime" : "mine");
watch(() => route.query.post, value => { if (value) tab.value = "posts"; });
const focusedPostId = ref("");
let focusTimer;
const clearPostQuery = () => {
  if (route.query.post) router.replace({ path: route.path, query: { ...route.query, post: undefined } });
};
const focusRequestedPost = async () => {
  const postId = String(route.query.post || "");
  if (!postId || isLoading.value) return;
  if (!posts.value.some(post => post.id === postId)) {
    if (hasMore.value) loadMore();
    else clearPostQuery();
    return;
  }
  await nextTick();
  const element = document.querySelector(`[data-post="${CSS.escape(postId)}"]`);
  if (!element) return;
  element.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  focusedPostId.value = postId;
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => { focusedPostId.value = ""; }, 3500);
  clearPostQuery();
};
watch([posts, () => route.query.post, isLoading], focusRequestedPost);

const loadMore = () => {
  if (!hasMore.value || loadingMore.value || isLoading.value || limitCount >= MAX_POSTS) return;
  loadingMore.value = true;
  limitCount += PAGE_SIZE;
  startFeed();
};

// Si la liste est trop courte pour remplir l'écran, l'observateur ne se redéclencherait pas :
// on vérifie donc après chaque mise à jour s'il faut charger la suite.
const checkFill = async () => {
  await nextTick();
  const top = sentinel.value?.getBoundingClientRect().top;
  if (top !== undefined && top < window.innerHeight + 700) loadMore();
};

onMounted(() => {
  document.addEventListener("click", closeMenu);
  document.addEventListener("keydown", onEscape);
  if ("IntersectionObserver" in window) {
    scrollObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore();
    }, { rootMargin: "700px 0px" });
    if (sentinel.value) scrollObserver.observe(sentinel.value);

    postViewObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const postId = entry.target.dataset.postId;
        if (!entry.isIntersecting || entry.intersectionRatio < 0.15 || viewedPostIds.has(postId)) return;
        const post = posts.value.find(item => item.id === postId);
        if (!post) return;
        viewedPostIds.add(postId);
        postViewObserver.unobserve(entry.target);
        recordPostView(post.id, myUid, post.authorId).catch(error => console.warn("Post view could not be recorded", error));
      });
    }, { threshold: 0.15 });
  }
  if (myUid) startFeed(); // le fil demande un compte
  else isLoading.value = false;
});

onUnmounted(() => {
  document.body.style.overflow = "";
  document.removeEventListener("click", closeMenu);
  document.removeEventListener("keydown", onEscape);
  scrollObserver?.disconnect();
  postViewObserver?.disconnect();
  stopFeed?.();
  clearTimeout(noticeTimer);
  postSubscriptions.forEach(unsubscribers => unsubscribers.forEach(unsubscribe => unsubscribe()));
  if (mediaPreview.value) URL.revokeObjectURL(mediaPreview.value);
});

const clearMedia = () => {
  selectedFile.value = null;
  if (mediaPreview.value) URL.revokeObjectURL(mediaPreview.value);
  mediaPreview.value = "";
};

const handleMediaUpload = async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  errorMessage.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    errorMessage.value = "Choisis une image ou une vidéo.";
    return;
  }
  const maxSize = file.type.startsWith("video/") ? 25 : 10;
  if (file.size > maxSize * 1024 * 1024) {
    errorMessage.value = `Le fichier doit faire ${maxSize} Mo maximum.`;
    return;
  }
  if (file.type.startsWith("video/") && !(await checkVideoFile(file))) {
    errorMessage.value = VIDEO_TOO_LONG_MESSAGE;
    return;
  }
  clearMedia();
  selectedFile.value = file;
  mediaPreview.value = URL.createObjectURL(file);
};

const submitPost = async () => {
  if (isPublishing.value) return;
  if (!postText.value.trim() && !selectedFile.value) {
    errorMessage.value = "Ajoute un texte, une photo ou une vidéo.";
    return;
  }
  isPublishing.value = true;
  errorMessage.value = "";
  try {
    await createPost({ user: { ...userStore.user, ...userStore.getProfile() }, text: postText.value, file: selectedFile.value });
    postText.value = "";
    clearMedia();
    publishedNotice.value = true;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { publishedNotice.value = false; }, 5000);
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
    console.error("Publish Firebase error", error);
    errorMessage.value = error.code === "email-not-confirmed" ? error.message : error.message === "cloudinary-not-configured"
      ? "Les vidéos demandent Cloudinary (voir .env.local). Les photos fonctionnent sans."
      : error.code === "permission-denied"
        ? "Publie les règles de firestore.rules dans Firebase."
        : "Impossible de publier. Vérifie Firestore et Cloudinary puis réessaie.";
  } finally {
    isPublishing.value = false;
  }
};

const removePost = async post => {
  closeMenu();
  if (!window.confirm("Supprimer cette publication ?")) return;
  try {
    await deletePost(post);
  } catch (error) {
    console.error("Delete post error", error);
    feedError.value = "Impossible de supprimer la publication. Réessaie.";
  }
};

const toggleLike = async post => {
  try {
    await togglePostLike(post.id, myUid, {
      post: { id: post.id, authorId: post.authorId, surface: "feed" },
      actor: { uid: myUid, pseudo: userStore.getProfile().pseudo },
    });
  } catch (error) {
    console.error("Like Firebase error", error);
    feedError.value = "Impossible d’enregistrer le J’aime. Vérifie les règles Firestore.";
  }
};

const addComment = async post => {
  const text = post.newComment?.trim();
  if (!text) return;
  updatePost(post.id, { newComment: "" });
  try {
    await addPostComment(post.id, { ...userStore.user, ...userStore.getProfile() }, text, { id: post.id, authorId: post.authorId, surface: "feed" });
  } catch (error) {
    console.error("Comment Firebase error", error);
    updatePost(post.id, { newComment: text });
    feedError.value = error.code === "email-not-confirmed" ? error.message : "Impossible d’ajouter le commentaire. Vérifie les règles Firestore.";
  }
};

const toDate = value => value?.toDate ? value.toDate() : value ? new Date(value) : null;
const toIso = value => toDate(value)?.toISOString();
const formatPostDate = value => {
  const date = toDate(value);
  return !date || Number.isNaN(date.getTime())
    ? "À l’instant"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
};
</script>

<style scoped>
.social-page { width: 100%; color: #23332d; }
.community-page { max-width: 860px; margin: 0; }
.page-heading { margin-bottom: 22px; }
.page-eyebrow { margin: 0 0 7px; color: #66836f; font-size: 10px; font-weight: 700; }
.page-heading h1 { margin: 0; color: #19382f; font: 600 30px/1.15 'Space Grotesk', sans-serif; }

.composer { display: flex; gap: 12px; margin-bottom: 16px; padding: 16px; border: 1px solid #e4e9e3; border-radius: 7px; background: #fff; }
.composer-pic { width: 42px; height: 42px; flex: 0 0 42px; border-radius: 50%; object-fit: cover; }
.composer-body { display: grid; min-width: 0; flex: 1; gap: 10px; }
.composer textarea { width: 100%; min-height: 64px; padding: 11px 13px; border: 1px solid #e3e8e2; border-radius: 6px; background: #fafbf9; font: inherit; font-size: 14px; resize: vertical; box-sizing: border-box; }
.img-preview { position: relative; }
.img-preview img, .img-preview video { display: block; width: 100%; max-height: 320px; border-radius: 6px; object-fit: cover; }
.preview-remove { position: absolute; top: 8px; right: 8px; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(20,35,27,.7); font-size: 18px; cursor: pointer; }
.composer-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 10px; border-top: 1px solid #edf0ec; }
.composer-tools input[type="file"] { display: none; }
.upload-label { color: #111; font-size: 12px; font-weight: 600; cursor: pointer; }
.publish-btn { padding: 10px 20px; border: 0; border-radius: 5px; color: #19382f; background: #c9ef74; font-size: 12px; font-weight: 700; cursor: pointer; }
.publish-btn:disabled { opacity: .6; cursor: default; }
.error-message { margin: 0; color: #a9463b; font-size: 12px; }
.publish-notice { display: flex; align-items: center; gap: 9px; margin: 0 0 16px; padding: 11px 14px; border-radius: 6px; color: #1f5238; background: #e4efe6; font-size: 13px; font-weight: 600; }

.community-feed { display: grid; gap: 14px; }
.empty-feed { display: grid; justify-items: center; padding: 42px 22px; text-align: center; }
.empty-feed h2 { margin: 0 0 6px; color: #233b30; font: 600 17px 'Space Grotesk', sans-serif; }
.empty-feed p { max-width: 330px; margin: 0; color: #77847d; font-size: 12px; line-height: 1.6; }
.feed-error { padding: 12px 14px; border-radius: 6px; color: #a9463b; background: #fdf0ed; font-size: 12px; }
.feed-sentinel { height: 1px; }
.loading-more { margin: 0; padding: 10px 0 24px; color: #849087; font-size: 11px; text-align: center; }

.post-card { width: 100%; padding: 17px; border: 1px solid #e4e9e3; border-radius: 7px; background: #fff; box-sizing: border-box; }
.post-card--mine { border-color: #b7d3bf; }
.post-card--focus { border-color: #3f9b5f; box-shadow: 0 0 0 3px rgba(63,155,95,.35); transition: box-shadow .3s ease; }
.post-card--media { overflow: hidden; padding: 0; }
.post-header { display: flex; align-items: center; gap: 11px; }
.post-card--media .post-header { padding: 14px 16px; }
.post-pic { width: 42px; height: 42px; flex: 0 0 42px; border-radius: 50%; object-fit: cover; }
.post-author { display: grid; min-width: 0; flex: 1; gap: 4px; }
.post-author a { overflow: hidden; color: #243a30; font-size: 12px; font-weight: 700; text-decoration: none; text-overflow: ellipsis; white-space: nowrap; }
.post-author time { color: #849087; font-size: 10px; }
.post-text { margin: 15px 0 12px; color: #34423a; font-size: 14px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.post-card--media .post-text { margin: 0; padding: 14px 16px 0; }
.post-image-wrapper { display: grid; max-height: 78svh; place-items: center; overflow: hidden; margin-top: 10px; border-radius: 5px; background: #f0f3ef; }
.post-card--media .post-image-wrapper { margin: 0; border-radius: 0; background: #111713; }
/* Une photo n'est jamais agrandie au-delà de sa taille réelle (sinon elle devient floue sur grand écran). */
.post-image { display: block; width: auto; max-width: 100%; height: auto; max-height: min(78svh, 720px); object-fit: contain; }
video.post-image { width: 100%; }
.post-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 12px; padding: 11px 0 4px; border-top: 1px solid #edf0ec; }
.post-card--media .post-actions { margin: 0 16px; padding-top: 8px; border-top: 0; }
.like-btn { display: inline-flex; align-items: center; gap: 9px; padding: 5px 0; border: 0; color: #64736a; background: none; font-size: 13px; font-weight: 600; cursor: pointer; }
.like-btn span:first-child { font-size: 30px; line-height: 1; transition: transform .15s; }
.like-btn:active span:first-child { transform: scale(1.25); }
.like-btn.liked { color: #bd5b54; }
.post-menu { position: relative; flex: 0 0 auto; }
.menu-btn { display: grid; width: 32px; height: 32px; place-items: center; padding: 0; border: 0; border-radius: 50%; color: #849087; background: none; cursor: pointer; }
.menu-btn svg { width: 20px; height: 20px; fill: currentColor; }
.menu-btn:hover, .menu-btn[aria-expanded="true"] { color: #34423a; background: #f0f3ef; }
.menu-popover { position: absolute; top: 36px; right: 0; z-index: 5; min-width: 200px; padding: 5px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; box-shadow: 0 10px 30px rgba(24,45,34,.16); }
.menu-item { display: block; width: 100%; padding: 10px 12px; border: 0; border-radius: 5px; color: #34423a; background: none; font: 500 13px 'DM Sans', sans-serif; text-align: left; cursor: pointer; }
.menu-item:hover { background: #f0f3ef; }
.menu-item--danger { color: #a64e43; }
.menu-item--danger:hover { background: #fdf0ed; }
.comment-count { display: inline-flex; align-items: center; gap: 6px; padding: 5px 0; border: 0; color: #64736a; background: none; font-size: 11px; cursor: pointer; }
.comment-count svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.comment-count:hover { color: #2f6b4a; }
.post-image--open { cursor: pointer; }
.post-image-wrapper--blur, .viewer-media--blur { position: relative; overflow: hidden; }
.post-image-wrapper--blur::before, .viewer-media--blur::before { content: ""; position: absolute; inset: -30px; background: var(--media) center / cover no-repeat; filter: blur(30px) brightness(.62) saturate(.8); }
.post-image-wrapper--blur .post-image, .viewer-media--blur > img { position: relative; z-index: 1; }

.post-viewer { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 20px; background: rgba(10,18,13,.78); }
.viewer-panel { position: relative; display: grid; width: min(100%, 520px); max-height: 92svh; overflow: hidden; border-radius: 10px; background: #fff; }
.viewer-panel--media { width: min(100%, 1080px); grid-template-columns: minmax(0, 1fr) 360px; }
.viewer-close { position: absolute; top: 10px; right: 10px; z-index: 2; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; color: #fff; background: rgba(20,35,27,.7); font-size: 20px; cursor: pointer; }
.viewer-media { display: grid; min-width: 0; min-height: 0; place-items: center; background: #101411; }
.viewer-media img, .viewer-media video { display: block; width: auto; max-width: 100%; height: auto; max-height: 92svh; object-fit: contain; }
.viewer-media video { width: 100%; }
.viewer-details { display: flex; min-width: 0; min-height: 0; max-height: 92svh; flex-direction: column; }
.viewer-author { display: flex; align-items: center; gap: 10px; padding: 16px 52px 12px 16px; }
.viewer-author img { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; }
.viewer-author div { display: grid; gap: 2px; }
.viewer-author strong { font-size: 13px; }
.viewer-author time { color: #849087; font-size: 10px; }
.viewer-text { margin: 0; padding: 0 16px 12px; color: #34423a; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.viewer-comments { display: grid; flex: 1; min-height: 120px; align-content: start; gap: 8px; overflow-y: auto; padding: 12px 16px; border-top: 1px solid #edf0ec; }
.no-comments { margin: 0; color: #849087; font-size: 12px; }
.viewer-comment { display: flex; align-items: flex-start; gap: 8px; }
.viewer-comment img { width: 30px; height: 30px; flex: 0 0 30px; border-radius: 50%; object-fit: cover; }
.viewer-comment p { min-width: 0; margin: 0; padding: 7px 11px; border-radius: 10px; color: #536159; background: #f3f6f1; font-size: 12px; line-height: 1.45; overflow-wrap: anywhere; }
.viewer-comment p strong { margin-right: 4px; color: #2f4538; }
.viewer-actions { display: grid; gap: 10px; padding: 10px 16px 14px; border-top: 1px solid #edf0ec; }
.viewer-form { display: flex; gap: 8px; }
.viewer-form input { flex: 1; min-width: 0; height: 38px; padding: 0 10px; border: 1px solid #e4e9e3; border-radius: 6px; background: #fafbf9; font-size: 12px; }
.viewer-form button { flex: 0 0 auto; padding: 8px 12px; border: 0; border-radius: 6px; color: #19382f; background: #c9ef74; font-size: 11px; font-weight: 700; cursor: pointer; }
.viewer-form button:disabled { opacity: .55; cursor: default; }

@media (max-width: 700px) {
  .page-heading h1 { font-size: 25px; }
  .composer { padding: 12px; }
  .composer-pic { width: 36px; height: 36px; flex-basis: 36px; }
  .post-card { padding: 13px; }
  .post-card--media { padding: 0; }
  .post-card--media .post-header { padding: 12px; }
  .post-card--media .post-text { padding: 12px 12px 0; }
  .post-card--media .post-actions { margin-inline: 12px; }
  .post-image-wrapper, .post-card--media .post-image-wrapper, .post-image { max-height: 72svh; }
  .post-viewer { padding: 0; }
  .viewer-panel, .viewer-panel--media { width: 100%; height: 100svh; max-height: 100svh; border-radius: 0; grid-template-columns: minmax(0, 1fr); overflow-y: auto; align-content: start; }
  .viewer-media img, .viewer-media video { max-height: 50svh; }
  .viewer-details { max-height: none; }
  .viewer-comments { overflow: visible; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .page-eyebrow { color: #c9cee4; }
html[data-theme="dark"] .page-heading h1 { color: #f4f6ff; }
html[data-theme="dark"] .preview-remove { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .publish-btn { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .empty-feed h2 { color: #f4f6ff; }
html[data-theme="dark"] .empty-feed p { color: #c9cee4; }
html[data-theme="dark"] .loading-more { color: #9097b5; }
html[data-theme="dark"] .like-btn { color: #c9cee4; }
html[data-theme="dark"] .menu-btn { color: #9097b5; }
html[data-theme="dark"] .menu-btn:hover { color: #f4f6ff; }
html[data-theme="dark"] .menu-btn[aria-expanded="true"] { color: #f4f6ff; }
html[data-theme="dark"] .menu-popover { border: 1px solid #2a2e40; box-shadow: 0 10px 30px rgba(0,0,0,0.32); }
html[data-theme="dark"] .menu-item { color: #f4f6ff; }
html[data-theme="dark"] .comment-count { color: #c9cee4; }
html[data-theme="dark"] .comment-count:hover { color: #aab5ff; }
html[data-theme="dark"] .post-viewer { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .viewer-close { background: rgba(0,0,0,0.75); }
html[data-theme="dark"] .viewer-author time { color: #9097b5; }
html[data-theme="dark"] .viewer-text { color: #f4f6ff; }
html[data-theme="dark"] .viewer-comment p { color: #c9cee4; }
html[data-theme="dark"] .viewer-comment p strong { color: #f4f6ff; }
html[data-theme="dark"] .viewer-form button { color: #07080d; background: #8b9bff; }
</style>
