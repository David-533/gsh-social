<template>
  <main class="social-page feed-page">
    <header class="page-heading">
      <div>
        <p class="page-eyebrow">TON CERCLE, EN DIRECT</p>
        <h1>Fil d’actualité</h1>
      </div>
    </header>

    <div class="feed-tabs" role="group" aria-label="Choisir un fil">
      <button type="button" :aria-pressed="activeFeed === 'news'" @click="activeFeed = 'news'">Actualité</button>
      <button type="button" :aria-pressed="activeFeed === 'entertainment'" @click="activeFeed = 'entertainment'">Divertissement</button>
    </div>

    <div class="feed-columns">
    <section class="feed-column" :class="{ 'feed-column--inactive': activeFeed !== 'news' }" aria-labelledby="actualite-heading">
      <div class="feed-column-heading"><h2 id="actualite-heading">Actualité</h2><span>Ton cercle</span></div>
      <section class="news-section" aria-labelledby="news-heading">
        <div class="news-heading"><h2 id="news-heading">À la une</h2><span>France 24</span></div>
        <p v-if="newsLoading" class="news-status" role="status">Chargement des actualités…</p>
        <div v-else-if="newsError" class="news-status" role="status">
          <p>Les actualités sont momentanément indisponibles.</p>
          <button type="button" class="news-retry" @click="loadNews">Réessayer</button>
        </div>
        <p v-else-if="!newsItems.length" class="news-status">Aucune actualité disponible pour le moment.</p>
        <div v-else class="news-list">
          <article v-for="item in newsItems" :key="item.url" class="news-item" :class="{ 'news-item--with-image': item.image }">
            <a class="news-link" :href="item.url" target="_blank" rel="noopener noreferrer">
              <span class="news-meta">{{ item.meta }}</span>
              <strong>{{ item.title }}</strong>
              <span v-if="item.isVideo" class="news-video-label">Vidéo sur France 24</span>
            </a>
            <p v-if="item.image" class="news-credit">
              Illustration : <a :href="item.image.pageUrl" target="_blank" rel="noopener noreferrer">{{ item.image.author }}</a>
              · <a v-if="item.image.licenseUrl" :href="item.image.licenseUrl" target="_blank" rel="noopener noreferrer license">{{ item.image.license }}</a><span v-else>{{ item.image.license }}</span>
              · Wikimedia Commons
            </p>
            <a v-if="item.image" class="news-thumb" :href="item.url" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
              <img class="news-image" :src="item.image.src" :alt="item.image.alt" :width="item.image.width" :height="item.image.height" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
            </a>
          </article>
        </div>
      </section>
      <div v-if="isLoading" class="empty-feed"><p>Chargement du fil…</p></div>
      <p v-else-if="feedError" class="feed-error" role="alert">{{ feedError }}</p>

      <PostCard v-for="(post, postIndex) in newsPosts" :key="post.id || postIndex" :ref="component => observePost(post, component?.$el)" :post="post" :user-photo="userPhoto" :user-pseudo="userPseudo" :default-photo="defaultPhoto" @like="toggleLike" @comment="addComment" />
    </section>
    <section class="feed-column entertainment-column" :class="{ 'feed-column--inactive': activeFeed !== 'entertainment' }" aria-labelledby="entertainment-heading">
      <div class="feed-column-heading"><h2 id="entertainment-heading">Divertissement</h2><span>Pour toi</span></div>
      <div class="topic-chips" role="group" aria-label="Choisir une rubrique">
        <button v-for="topic in topicFilters" :key="topic.id" type="button" class="topic-chip" :aria-pressed="entertainmentTopic === topic.id" @click="entertainmentTopic = topic.id">{{ topic.label }}</button>
      </div>
      <PostCard v-for="item in visibleEntertainmentPosts" :key="item.post.id" :ref="component => observePost(item.post, component?.$el)" :post="item.post" :label="`Communauté · ${topicLabel(item.topicId)}`" :user-photo="userPhoto" :user-pseudo="userPseudo" :default-photo="defaultPhoto" @like="toggleLike" @comment="addComment" />
      <p v-if="entertainmentLoading" class="news-status" role="status">Chargement des rubriques…</p>
      <div v-else-if="entertainmentError" class="news-status" role="status">
        <p>Les rubriques sont momentanément indisponibles.</p>
        <button type="button" class="news-retry" @click="loadEntertainment">Réessayer</button>
      </div>
      <p v-else-if="!visibleEntertainmentItems.length" class="entertainment-empty">Aucun sujet disponible pour le moment dans cette rubrique.</p>
      <div v-else class="news-list">
        <article v-for="item in visibleEntertainmentItems" :key="item.url" class="news-item" :class="{ 'news-item--with-image': item.image }">
          <a class="news-link" :href="item.url" target="_blank" rel="noopener noreferrer">
            <span class="news-meta">{{ item.meta }}</span>
            <strong>{{ item.title }}</strong>
            <span v-if="item.isVideo" class="news-video-label">Vidéo sur France 24</span>
          </a>
          <p v-if="item.image" class="news-credit">
            Illustration : <a :href="item.image.pageUrl" target="_blank" rel="noopener noreferrer">{{ item.image.author }}</a>
            · <a v-if="item.image.licenseUrl" :href="item.image.licenseUrl" target="_blank" rel="noopener noreferrer license">{{ item.image.license }}</a><span v-else>{{ item.image.license }}</span>
            · Wikimedia Commons
          </p>
          <a v-if="item.image" class="news-thumb" :href="item.url" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
            <img class="news-image" :src="item.image.src" :alt="item.image.alt" :width="item.image.width" :height="item.image.height" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
          </a>
        </article>
      </div>
      <div v-if="entertainmentFailed.length && !entertainmentLoading && !entertainmentError" class="news-status" role="status">
        <p>Indisponible pour le moment : {{ entertainmentFailed.join(", ") }}.</p>
        <button type="button" class="news-retry" @click="loadEntertainment">Réessayer</button>
      </div>
    </section>
    </div>

    <div v-if="isModalOpen" class="modal-overlay" @click.self="closePostModal">
      <form class="modal" @submit.prevent="submitPost">
        <header class="modal-header"><h2>Créer une publication</h2><button class="modal-close" type="button" aria-label="Fermer" @click="closePostModal">×</button></header>
        <div class="composer-identity"><img :src="userPhoto" :alt="`Photo de ${userPseudo}`" /><strong>{{ userPseudo }}</strong></div>
        <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
        <textarea v-model="postText" aria-label="Texte de la publication" placeholder="Qu’aimerais-tu partager ?"></textarea>
        <div v-if="mediaPreview" class="img-preview">
          <video v-if="selectedFile?.type.startsWith('video/')" :src="mediaPreview" controls></video>
          <img v-else :src="mediaPreview" alt="Aperçu de la photo" />
        </div>
        <div class="composer-tools">
          <label class="upload-label" for="file-input"><span aria-hidden="true">▧</span> Ajouter photo ou vidéo</label>
          <input id="file-input" type="file" accept="image/*,video/*" @change="handleMediaUpload" />
          <button class="publish-btn" type="submit" :disabled="isPublishing">{{ isPublishing ? "Publication…" : "Publier" }}</button>
        </div>
      </form>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import PostCard from "../components/PostCard.vue";
import { classifyPostTopic } from "../utils/postTopic";
import {
  addPostComment,
  createPost,
  recordPostView,
  subscribeFeed,
  subscribePostComments,
  subscribePostLikes,
  togglePostLike,
} from "../services/socialService";

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const defaultPhoto = DEFAULT_PROFILE_PHOTO;
const profile = userStore.getProfile();
const userPseudo = ref(profile.pseudo || "Utilisateur");
const userPhoto = ref(profile.photo || defaultPhoto);
const posts = ref([]);
const activeFeed = ref('news');
const newsItems = ref([]);
const newsLoading = ref(true);
const newsError = ref(false);
let newsController = null;
const entertainmentItems = ref([]);
const entertainmentLoading = ref(true);
const entertainmentError = ref(false);
const entertainmentFailed = ref([]);
const ENTERTAINMENT_TOPICS = [
  { id: 'culture', label: 'Culture' },
  { id: 'sports', label: 'Sport' },
  { id: 'tech', label: 'Tech' },
  { id: 'jeux', label: 'Jeux vidéo' },
  { id: 'cuisine', label: 'Cuisine' },
  { id: 'sciences', label: 'Sciences' },
];
const topicFilters = [{ id: 'all', label: 'Tout' }, ...ENTERTAINMENT_TOPICS];
const entertainmentTopic = ref('all');
const SOURCE_NAMES = {
  'france24.com': 'France 24',
  '01net.com': '01net',
  'lesnumeriques.com': 'Les Numériques',
  'jeuxvideo.com': 'Jeuxvideo.com',
  'ign.com': 'IGN France',
  'lefigaro.fr': 'Le Figaro',
  'lemonde.fr': 'Le Monde',
};
const topicLabel = topicId => ENTERTAINMENT_TOPICS.find(topic => topic.id === topicId)?.label || '';
// Publications de la communauté classées automatiquement d'après leur texte :
// sujets de divertissement → colonne Divertissement, le reste → colonne Actualité.
const classifiedPosts = computed(() => posts.value.map(post => ({ post, topicId: classifyPostTopic(post.text) })));
const newsPosts = computed(() => classifiedPosts.value.filter(item => item.topicId === 'news').map(item => item.post));
const visibleEntertainmentPosts = computed(() => classifiedPosts.value.filter(item => item.topicId !== 'news'
  && (entertainmentTopic.value === 'all' || item.topicId === entertainmentTopic.value)));
// « Tout » alterne les rubriques (2 sujets chacune) ; une rubrique choisie affiche ses 6 derniers sujets.
const visibleEntertainmentItems = computed(() => {
  if (entertainmentTopic.value !== 'all') return entertainmentItems.value.filter(item => item.topicId === entertainmentTopic.value).slice(0, 6);
  const groups = ENTERTAINMENT_TOPICS.map(topic => entertainmentItems.value.filter(item => item.topicId === topic.id));
  return Array.from({ length: 2 }, (_, index) => groups.map(group => group[index]).filter(Boolean)).flat();
});
let entertainmentController = null;
const isLoading = ref(true);
const feedError = ref("");
const isModalOpen = ref(false);
const isPublishing = ref(false);
const postText = ref("");
const selectedFile = ref(null);
const mediaPreview = ref("");
const errorMessage = ref("");
const postSubscriptions = new Map();
let stopFeed = null;
let postViewObserver = null;
const viewedPostIds = new Set();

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

onMounted(() => {
  loadNews();
  loadEntertainment();
  if ("IntersectionObserver" in window) {
    postViewObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const postId = entry.target.dataset.postId;
        if (!entry.isIntersecting || entry.intersectionRatio < 0.15 || viewedPostIds.has(postId)) return;
        const post = posts.value.find(item => item.id === postId);
        if (!post) return;
        viewedPostIds.add(postId);
        postViewObserver.unobserve(entry.target);
        recordPostView(post.id, userStore.user.uid, post.authorId).catch(error => {
          console.warn("Post view could not be recorded", error);
        });
      });
    }, { threshold: 0.15 });
  }

  if (route.query.compose === "1") {
    openPostModal();
    router.replace({ path: "/home" });
  }

  stopFeed = subscribeFeed(userStore.user.uid, feedPosts => {
    isLoading.value = false;
    feedError.value = "";
    const activeIds = new Set(feedPosts.map(post => post.id));
    for (const postId of postSubscriptions.keys()) if (!activeIds.has(postId)) stopPostSubscriptions(postId);
    posts.value = feedPosts.map(post => ({
      ...post,
      comments: posts.value.find(current => current.id === post.id)?.comments || [],
      likeCount: posts.value.find(current => current.id === post.id)?.likeCount || 0,
      liked: posts.value.find(current => current.id === post.id)?.liked || false,
      newComment: posts.value.find(current => current.id === post.id)?.newComment || "",
    }));

    feedPosts.forEach(post => {
      if (postSubscriptions.has(post.id)) return;
      const stopLikes = subscribePostLikes(post.id, userStore.user.uid, state => updatePost(post.id, {
        likeCount: state.count,
        liked: state.liked,
      }), handleFeedError);
      const stopComments = subscribePostComments(post.id, comments => updatePost(post.id, { comments }), handleFeedError);
      postSubscriptions.set(post.id, [stopLikes, stopComments]);
    });
  }, handleFeedError);
});

onUnmounted(() => {
  newsController?.abort();
  entertainmentController?.abort();
  postViewObserver?.disconnect();
  stopFeed?.();
  postSubscriptions.forEach(unsubscribers => unsubscribers.forEach(unsubscribe => unsubscribe()));
  if (mediaPreview.value) URL.revokeObjectURL(mediaPreview.value);
});

function handleFeedError(error) {
  console.error("Feed Firebase error", error);
  isLoading.value = false;
  feedError.value = error.code === "permission-denied"
    ? "Active Firestore et déploie firestore.rules pour voir le fil."
    : "Le fil n’a pas pu être chargé. Vérifie la configuration Firestore.";
}

async function loadNews() {
  newsController?.abort();
  const controller = new AbortController();
  newsController = controller;
  newsLoading.value = true;
  newsError.value = false;
  try {
    const items = await fetchNewsItems('general', controller.signal);
    if (!controller.signal.aborted) {
      newsItems.value = items.slice(0, 8);
      attachCommonsImages(newsItems.value, controller.signal);
    }
  } catch (error) {
    if (!controller.signal.aborted) newsError.value = true;
  } finally {
    if (!controller.signal.aborted) newsLoading.value = false;
  }
}

function sourceName(hostname, fallback) {
  const host = hostname.replace(/^www\./, '');
  const domain = Object.keys(SOURCE_NAMES).find(name => host === name || host.endsWith(`.${name}`));
  return domain ? SOURCE_NAMES[domain] : (fallback || host);
}

// Lit un flux RSS ou Atom renvoyé par le serveur (sources fixées côté serveur dans newsFeed.js).
async function fetchNewsItems(topic, signal) {
  const response = await fetch(`/api/news.xml?topic=${encodeURIComponent(topic)}`, { signal });
  if (!response.ok) throw new Error('News feed unavailable');
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Invalid news feed');
  const channelTitle = xml.querySelector('channel > title, feed > title')?.textContent?.trim();
  const seen = new Set();
  return [...xml.querySelectorAll('item, entry')].flatMap(item => {
    const title = item.querySelector('title')?.textContent?.replace(/\s+/g, ' ').trim();
    const published = item.querySelector('pubDate, published, updated')?.textContent?.trim();
    const linkElement = item.querySelector('link[rel="alternate"]') || item.querySelector('link');
    try {
      const url = new URL(linkElement?.getAttribute('href') || linkElement?.textContent?.trim());
      if (!['https:', 'http:'].includes(url.protocol) || !title || seen.has(url.href)) return [];
      seen.add(url.href);
      const source = sourceName(url.hostname, channelTitle);
      const date = new Date(published);
      const meta = Number.isNaN(date.getTime()) ? source : `${source} · ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)}`;
      const isVideo = source === 'France 24' && decodeURIComponent(url.pathname).split('/').includes('vidéo');
      return [{ title, url: url.href, meta, isVideo }];
    } catch {
      return [];
    }
  });
}

// Ajoute une illustration Wikimedia Commons (licence libre, en rapport avec l'article) quand il y en a une.
// Sans image fiable, l'article reste affiché sans illustration.
function attachCommonsImages(items, signal) {
  items.forEach(async item => {
    if (item.imageChecked) return;
    item.imageChecked = true;
    try {
      const response = await fetch(`/api/commons-image?title=${encodeURIComponent(item.title)}`, { signal });
      if (!response.ok) return;
      const { image } = await response.json();
      if (!signal.aborted && image?.src?.startsWith('https://upload.wikimedia.org/')) item.image = image;
    } catch {
      // Illustration facultative : on ignore les erreurs.
    }
  });
}

async function loadEntertainment() {
  entertainmentController?.abort();
  const controller = new AbortController();
  entertainmentController = controller;
  entertainmentLoading.value = true;
  entertainmentError.value = false;
  entertainmentFailed.value = [];
  try {
    const results = await Promise.allSettled(ENTERTAINMENT_TOPICS.map(topic => fetchNewsItems(topic.id, controller.signal)));
    if (controller.signal.aborted) return;
    if (!results.some(result => result.status === 'fulfilled')) {
      entertainmentError.value = true;
      return;
    }
    const seen = new Set();
    entertainmentItems.value = results.flatMap((result, index) => result.status === 'fulfilled'
      ? result.value.slice(0, 6).map(item => ({ ...item, topicId: ENTERTAINMENT_TOPICS[index].id, meta: `${ENTERTAINMENT_TOPICS[index].label} · ${item.meta}` }))
      : []).filter(item => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
    entertainmentFailed.value = ENTERTAINMENT_TOPICS.filter((_, index) => results[index].status === 'rejected').map(topic => topic.label);
  } finally {
    if (!controller.signal.aborted) entertainmentLoading.value = false;
  }
}

// Illustrations chargées seulement pour les sujets affichés.
watch(visibleEntertainmentItems, items => {
  if (entertainmentController && !entertainmentController.signal.aborted) attachCommonsImages(items, entertainmentController.signal);
});

const openPostModal = () => { isModalOpen.value = true; errorMessage.value = ""; };

const closePostModal = () => {
  isModalOpen.value = false;
  postText.value = "";
  selectedFile.value = null;
  if (mediaPreview.value) URL.revokeObjectURL(mediaPreview.value);
  mediaPreview.value = "";
  errorMessage.value = "";
};

const handleMediaUpload = event => {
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
  if (mediaPreview.value) URL.revokeObjectURL(mediaPreview.value);
  selectedFile.value = file;
  mediaPreview.value = URL.createObjectURL(file);
};

const submitPost = async () => {
  if ((!postText.value.trim() && !selectedFile.value) || isPublishing.value) {
    if (!postText.value.trim() && !selectedFile.value) errorMessage.value = "Ajoute un texte, une photo ou une vidéo.";
    return;
  }
  isPublishing.value = true;
  errorMessage.value = "";
  try {
    await createPost({ user: { ...userStore.user, ...userStore.getProfile() }, text: postText.value, file: selectedFile.value });
    closePostModal();
  } catch (error) {
    console.error("Publish Firebase error", error);
    errorMessage.value = error.message === "cloudinary-not-configured"
      ? "Les vidéos demandent Cloudinary (voir .env.local). Les photos fonctionnent sans."
      : error.code === "permission-denied"
        ? "Publie les règles de firestore.rules dans Firebase."
        : "Impossible de publier. Vérifie Firestore et Cloudinary puis réessaie.";
  } finally {
    isPublishing.value = false;
  }
};

const toggleLike = async post => {
  try {
    await togglePostLike(post.id, userStore.user.uid);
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
    await addPostComment(post.id, { ...userStore.user, ...userStore.getProfile() }, text);
  } catch (error) {
    console.error("Comment Firebase error", error);
    updatePost(post.id, { newComment: text });
    feedError.value = "Impossible d’ajouter le commentaire. Vérifie les règles Firestore.";
  }
};

</script>




<style scoped>
.page-container {
  display: flex;
  font-family: 'Roboto', sans-serif;
}

.navbar {
  width: 200px;
  height: 100vh;
  background-color: #000;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0;
  position: fixed;
  top: 0;
  left: 0;
}

.title {
  font-size: 1.5rem;
  color: #fff;
  margin-bottom: 40px;
}

.nav-links {
  display: flex;
  flex-direction: column;
  width: 100%;
  align-items: center;
  gap: 20px;
}

.nav-item {
  color: #fff;
  font-size: 1.5rem;
  text-align: center;
  width: 100%;
  padding: 5px 0;
  text-decoration: none;
}

.logout-btn {
  background: none;
  border: none;
  margin-top: 600px;
  cursor: pointer;
  padding: 15px;
}

.logout-btn svg {
  fill: white;
  width: 30px;
  height: 30px;
}

.content {
  margin-left: 200px;
  padding: 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: calc(100% - 200px);
  box-sizing: border-box;
}

.posts-container {
  width: 500px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}


.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  width: 400px;
  max-height: 90vh;
  background: white;
  padding: 20px;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

textarea {
  width: 100%;
  height: 200px;
  padding: 10px;
  font-size: 1rem;
  border-radius: 6px;
  border: 1px solid #ccc;
  resize: none;
  box-sizing: border-box;
}

.img-preview img {
  width: 100%;
  object-fit: cover;
  border-radius: 8px;
  margin-top: 5px;
}


.publish-btn {
  background: linear-gradient(135deg, #ff6ec7, #ff8e53);
  color: #fff;
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.3s ease;
}

.publish-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 5px 15px rgba(0,0,0,0.3);
}

.cancel-btn { 
  background: linear-gradient(135deg, #ccc, #999); 
  color: #000; 
  padding: 8px 16px; 
  border-radius: 8px; 
  border: none; 
  font-weight: bold; 
  cursor: pointer; 
  transition: all 0.3s ease; } 

.cancel-btn:hover { 
  transform: scale(1.05); 
  box-shadow: 0 5px 15px rgba(0,0,0,0.2); }

.error-message {
  color: red;
}

.floating-btn {
  position: fixed;
  bottom: 30px;
  right: 30px;
  width: 55px;
  height: 55px;
  border-radius: 50%;
  background: black;
  color: white;
  border: none;
  font-size: 2.2rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 5px 15px rgba(0,0,0,0.3);
  transition: all 0.3s ease;
}

.floating-btn:hover {
  transform: scale(1.15);
  box-shadow: 0 8px 20px rgba(0,0,0,0.35);
}

.social-page { width: 100%; color: #23332d; }
.page-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-bottom: 25px; }
.page-eyebrow { margin: 0 0 7px; color: #66836f; font-size: 10px; font-weight: 700; }
.page-heading h1 { margin: 0; color: #19382f; font: 600 30px/1.15 'Space Grotesk', sans-serif; }
.page-description { margin: 8px 0 0; color: #77847d; font-size: 13px; }
.primary-action { display: flex; min-height: 42px; align-items: center; gap: 8px; padding: 0 14px; border: 0; border-radius: 5px; color: #19382f; background: #c9ef74; font-size: 12px; font-weight: 700; cursor: pointer; }
.primary-action:hover { background: #bce55e; }
.feed-tabs { display: none; }
.feed-columns { display: grid; width: min(100%, 1120px); grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 34px; align-items: start; margin: 0 auto; }
.feed-column { display: grid; min-width: 0; gap: 14px; align-content: start; }
.feed-column-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #dfe7df; }
.feed-column-heading h2 { margin: 0; color: #263c31; font: 600 17px 'Space Grotesk', sans-serif; }
.feed-column-heading span { color: #718078; font-size: 11px; }
.entertainment-empty { margin: 0; color: #718078; font-size: 12px; line-height: 1.5; }
:global(html[data-theme="dark"]) .feed-column-heading { border-color: #34423a; }
:global(html[data-theme="dark"]) .feed-column-heading h2 { color: #e7eee8; }
:global(html[data-theme="dark"]) .feed-column-heading span, :global(html[data-theme="dark"]) .entertainment-empty { color: #a4b0a7; }
.news-section { min-width: 0; }
.news-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #dfe7df; }
.news-heading h2 { margin: 0; color: #263c31; font: 600 17px 'Space Grotesk', sans-serif; }
.news-heading span, .news-meta { color: #718078; font-size: 11px; }
.news-list { display: grid; }
.news-item { padding: 14px 0; border-bottom: 1px solid #e1e9e1; color: #233b30; }
.news-link { display: grid; gap: 5px; color: inherit; text-decoration: none; }
/* Vignette à droite du titre et du crédit : petite, recadrée vers le haut pour garder les visages. */
.news-item--with-image { display: grid; grid-template-columns: minmax(0, 1fr) 112px; column-gap: 14px; align-items: start; }
.news-item--with-image > .news-link, .news-item--with-image > .news-credit { grid-column: 1; }
.news-thumb { grid-column: 2; grid-row: 1 / span 2; display: block; }
.news-image { display: block; width: 112px; height: 84px; border-radius: 6px; object-fit: cover; object-position: center 30%; background: #f0f3ef; }
@media (max-width: 700px) {
  .news-item--with-image { grid-template-columns: minmax(0, 1fr) 88px; column-gap: 12px; }
  .news-image { width: 88px; height: 66px; }
}
.news-credit { margin: 6px 0 0; color: #718078; font-size: 10px; line-height: 1.4; overflow-wrap: anywhere; }
.news-credit a { color: inherit; }
.topic-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 0 4px; }
.topic-chip { padding: 5px 10px; border: 1px solid #dfe6dc; border-radius: 14px; color: #405c47; background: #fff; font: inherit; font-size: 12px; cursor: pointer; }
.topic-chip[aria-pressed="true"] { border-color: #527d5a; color: #fff; background: #527d5a; }
.topic-chip:focus-visible { outline: 2px solid #527d5a; outline-offset: 2px; }
.news-item strong { font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
.news-video-label { color: #527d5a; font-size: 11px; font-weight: 600; }
.news-link:hover strong { text-decoration: underline; }
.news-link:focus-visible { outline: 2px solid #527d5a; outline-offset: 3px; }
.news-status { margin: 14px 0; color: #718078; font-size: 12px; line-height: 1.5; }
.news-status p { margin: 0 0 8px; }
.news-retry { padding: 7px 10px; border: 1px solid #dfe6dc; border-radius: 4px; color: #405c47; background: #fff; font: inherit; cursor: pointer; }
:global(html[data-theme="dark"]) .news-heading { border-color: #34423a; }
:global(html[data-theme="dark"]) .news-heading h2, :global(html[data-theme="dark"]) .news-item { color: #e7eee8; }
:global(html[data-theme="dark"]) .news-item { border-color: #34423a; }
:global(html[data-theme="dark"]) .news-heading span, :global(html[data-theme="dark"]) .news-meta, :global(html[data-theme="dark"]) .news-status { color: #a4b0a7; }
:global(html[data-theme="dark"]) .news-video-label { color: #b7d8b8; }
:global(html[data-theme="dark"]) .news-credit { color: #a4b0a7; }
:global(html[data-theme="dark"]) .topic-chip { border-color: #34423a; color: #e7eee8; background: #222d27; }
:global(html[data-theme="dark"]) .topic-chip[aria-pressed="true"] { border-color: #b7d8b8; color: #17201b; background: #b7d8b8; }
:global(html[data-theme="dark"]) .news-image { background: #222d27; }
:global(html[data-theme="dark"]) .news-retry { border-color: #34423a; color: #e7eee8; background: #222d27; }
.feed-column > .post-card, .feed-column > .empty-feed, .feed-column > .feed-error { width: min(100%, 660px); margin-inline: auto; }
.quick-composer { display: flex; min-height: 68px; align-items: center; gap: 12px; padding: 12px 15px; border: 1px solid #e4e9e3; border-radius: 7px; color: #78857e; background: #fff; text-align: left; cursor: pointer; }
.quick-composer img, .composer-identity img { width: 40px; height: 40px; flex: 0 0 40px; border-radius: 50%; object-fit: cover; }
.quick-composer > span:nth-child(2) { flex: 1; font-size: 13px; }
.composer-photo { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 50%; color: #4f7658; background: #edf4e5; font-size: 19px; }
.feed-section-heading { display: flex; align-items: center; gap: 9px; margin: 7px 2px 0; }
.feed-section-heading h2 { margin: 0; color: #34443c; font-size: 14px; }
.feed-section-heading span { display: grid; min-width: 22px; height: 22px; place-items: center; border-radius: 50%; color: #617267; background: #e8eee7; font-size: 10px; }
.empty-feed { display: grid; justify-items: center; padding: 42px 22px; border: 0; border-radius: 0; background: transparent; text-align: center; }
.empty-mark { display: grid; width: 43px; height: 43px; place-items: center; border-radius: 50%; color: #45694d; background: #e8f2d9; font-size: 23px; }
.empty-feed h2 { margin: 15px 0 6px; color: #233b30; font: 600 17px 'Space Grotesk', sans-serif; }
.empty-feed p { max-width: 330px; margin: 0; color: #77847d; font-size: 12px; line-height: 1.6; }
.text-action { margin-top: 15px; padding: 8px 0; border: 0; color: #416247; background: none; font-size: 12px; font-weight: 700; cursor: pointer; }
.modal-overlay { z-index: 100; padding: 16px; }
.modal { width: min(100%, 540px); max-height: min(90svh, 720px); padding: 21px; border: 1px solid #e1e8df; border-radius: 8px; box-shadow: 0 22px 70px rgba(24,45,34,.2); }
.modal-header { display: flex; align-items: center; justify-content: space-between; }
.modal-header h2 { margin: 0; color: #19382f; font: 600 19px 'Space Grotesk', sans-serif; }
.modal-close { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; color: #637168; background: #f0f3ef; font-size: 21px; cursor: pointer; }
.composer-identity { display: flex; align-items: center; gap: 10px; color: #34463a; font-size: 12px; }
.modal textarea { height: 145px; border-color: #e3e8e2; font-size: 14px; }
.composer-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 14px; border-top: 1px solid #edf0ec; }
.composer-tools input[type="file"] { display: none; }
.upload-label { color: #4f7658; font-size: 12px; font-weight: 600; cursor: pointer; }
.publish-btn { padding: 10px 18px; border-radius: 5px; color: #19382f; background: #c9ef74; font-size: 12px; }
.error-message { margin: 0; color: #a9463b; font-size: 12px; }

@media (max-width: 700px) {
  .page-container { display: block; min-width: 0; }
  .navbar {
    width: 100%;
    height: auto;
    min-height: 62px;
    flex-direction: row;
    justify-content: space-between;
    padding: 8px 10px;
    z-index: 1000;
  }
  .title { margin: 0; font-size: 1rem; }
  .nav-links { width: auto; flex: 1; flex-direction: row; justify-content: center; gap: 2px; }
  .nav-item { width: auto; padding: 8px 6px; font-size: .78rem; white-space: nowrap; }
  .logout-btn { width: auto; margin: 0; padding: 8px; }
  .logout-btn svg { width: 24px; height: 24px; }
  .content { width: 100%; min-width: 0; margin: 0; padding: 82px 12px 90px; box-sizing: border-box; }
  .posts-container { width: 100%; max-width: 500px; }
  .modal { width: calc(100vw - 24px); box-sizing: border-box; }
  .page-heading { align-items: flex-start; margin-bottom: 18px; }
  .page-heading h1 { font-size: 25px; }
  .page-description { max-width: 260px; font-size: 11px; line-height: 1.5; }
  .primary-action { width: 40px; min-width: 40px; justify-content: center; padding: 0; font-size: 20px; }
  .primary-action span { display: none; }
  .quick-composer { min-height: 60px; padding: 10px; }
  .quick-composer img { width: 36px; height: 36px; flex-basis: 36px; }
  .feed-column { gap: 11px; }
}

@media (max-width: 760px) {
  .feed-tabs { display: flex; gap: 4px; padding: 3px; margin-bottom: 18px; border: 1px solid #dfe6dc; border-radius: 5px; background: #eaf0e9; }
  .feed-tabs button { min-width: 0; min-height: 38px; flex: 1; border: 0; border-radius: 3px; color: #617267; background: transparent; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
  .feed-tabs button[aria-pressed="true"] { color: #19382f; background: #fff; box-shadow: 0 1px 3px rgba(20,40,28,.12); }
  .feed-columns { display: block; }
  .feed-column--inactive { display: none; }
  .feed-column-heading h2 { font-size: 15px; }
  :global(html[data-theme="dark"]) .feed-tabs { border-color: #34423a; background: #141b17; }
  :global(html[data-theme="dark"]) .feed-tabs button { color: #a4b0a7; }
  :global(html[data-theme="dark"]) .feed-tabs button[aria-pressed="true"] { color: #e7eee8; background: #34423a; box-shadow: none; }
}

@media (min-width: 701px) and (max-width: 900px) {
  .content { padding: 32px 24px; }
  .posts-container { width: min(100%, 500px); }
}
</style>


