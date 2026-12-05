<template>
  <article class="post-card" :class="{ 'post-card--media': post.mediaUrl }">
    <header class="post-header">
      <img :src="post.userPhoto || defaultPhoto" :alt="`Photo de ${post.user || userPseudo}`" class="post-pic" />
      <div class="post-author">
        <RouterLink :to="`/profil/${encodeURIComponent(post.authorId)}`">{{ post.authorName }}</RouterLink>
        <time :datetime="post.createdAt || undefined">{{ formatPostDate(post.createdAt) }}</time>
      </div>
      <span class="post-community-label">{{ label }}</span>
    </header>

    <div v-if="post.mediaUrl" class="post-image-wrapper">
      <video v-if="post.mediaType === 'video'" :src="post.mediaUrl" class="post-image" controls playsinline preload="metadata"></video>
      <img v-else :src="post.mediaUrl" :alt="`Publication de ${post.authorName}`" class="post-image" />
    </div>
    <p v-if="post.text" class="post-text">{{ post.text }}</p>

    <div class="post-actions">
      <button class="like-btn" :class="{ liked: post.liked }" type="button" :aria-pressed="post.liked" @click="emit('like', post)">
        <span aria-hidden="true">{{ post.liked ? "♥" : "♡" }}</span>
        <span>{{ post.likeCount || 0 }} J’aime</span>
      </button>
      <span class="comment-count">{{ post.comments?.length || 0 }} commentaire{{ post.comments?.length === 1 ? '' : 's' }}</span>
    </div>

    <div class="comments-section">
      <div v-for="(comment, index) in post.comments || []" :key="comment.id || index" class="comment">
        <img :src="comment.authorPhoto || defaultPhoto" :alt="`Photo de ${comment.authorName}`" class="comment-pic" />
        <p><strong>{{ comment.authorName }}</strong> {{ comment.text }}</p>
      </div>
      <form class="add-comment" @submit.prevent="emit('comment', post)">
        <img :src="userPhoto" :alt="`Photo de ${userPseudo}`" class="comment-pic" />
        <input v-model="post.newComment" :aria-label="`Commenter la publication de ${post.user || userPseudo}`" type="text" placeholder="Écrire un commentaire…" />
        <button class="comment-btn" type="submit" :disabled="!post.newComment?.trim()">Envoyer</button>
      </form>
    </div>
  </article>
</template>

<script setup>
// Carte d'une publication de la communauté (utilisée dans les colonnes Actualité et Divertissement).
defineProps({
  post: { type: Object, required: true },
  label: { type: String, default: "Communauté" },
  userPhoto: { type: String, required: true },
  userPseudo: { type: String, required: true },
  defaultPhoto: { type: String, required: true },
});
const emit = defineEmits(["like", "comment"]);

const formatPostDate = value => {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime())
    ? "À l’instant"
    : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
};
</script>

<style scoped>
.post-card {
  background: #fff;
  padding: 15px;
  border-radius: 10px;
  width: 100%;
  box-shadow: 0 2px 5px rgba(0,0,0,0.2);
}

.post-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.post-pic {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  object-fit: cover;
}

.post-user {
  font-weight: bold;
}

.post-text {
  margin-top: 10px;
  font-size: 1.1rem;
}

.post-image-wrapper {
  width: 100%;
  max-height: 400px;
  overflow: hidden;
  border-radius: 10px;
  margin-top: 10px;
}

.post-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.post-actions {
  margin-top: 10px;
}

.like-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1rem;
}

.liked {
  color: #e0245e;
}

.comments-section {
  margin-top: 10px;
}

.comment {
  font-size: 0.9rem;
  margin-bottom: 5px;
  display: flex;
  align-items: center;
  gap: 5px;
}

.comment-pic {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
}

.add-comment {
  display: flex;
  gap: 5px;
  margin-top: 5px;
}

.add-comment input {
  flex: 1;
  padding: 8px 10px;
  font-size: 1rem;
  border-radius: 6px;
  border: 1px solid #ccc;
}

.comment-btn {
  background: linear-gradient(135deg, #ff6ec7, #ff8e53);
  color: #fff;
  border: none;
  cursor: pointer;
  border-radius: 6px;
  padding: 5px 12px;
  font-weight: bold;
  transition: all 0.3s ease;
}

.comment-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0,0,0,0.25);
}

.post-card { width: 100%; padding: 17px; border: 1px solid #e4e9e3; border-radius: 7px; background: #fff; box-shadow: none; }
.post-card--media { overflow: hidden; padding: 0; }
.post-card--media .post-header { padding: 14px 16px; }
.post-header { gap: 11px; }
.post-pic { width: 42px; height: 42px; flex: 0 0 42px; }
.post-author { display: grid; min-width: 0; flex: 1; gap: 4px; }
.post-author strong { overflow: hidden; color: #243a30; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.post-author time { color: #849087; font-size: 10px; }
.post-community-label { padding: 5px 8px; border-radius: 4px; color: #617267; background: #f1f5ef; font-size: 9px; }
.post-text { margin: 15px 0 12px; color: #34423a; font-size: 14px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.post-image-wrapper { display: grid; max-height: 78svh; place-items: center; overflow: hidden; margin-top: 10px; border-radius: 5px; background: #f0f3ef; }
.post-card--media .post-image-wrapper { max-height: 78svh; margin: 0; border-radius: 0; background: #111713; }
.post-image { display: block; width: 100%; height: auto; max-height: min(78svh, 720px); object-fit: contain; }
.post-card--media .post-text { margin: 0; padding: 14px 16px 0; }
.post-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding: 11px 0 4px; border-top: 1px solid #edf0ec; }
.post-card--media .post-actions { margin: 0 16px; }
.like-btn { display: inline-flex; align-items: center; gap: 7px; padding: 5px 0; color: #64736a; font-size: 11px; }
.like-btn span:first-child { font-size: 19px; line-height: 1; }
.like-btn.liked { color: #bd5b54; }
.comment-count { color: #849087; font-size: 10px; }
.comments-section { display: grid; gap: 10px; }
.post-card--media .comments-section { padding: 0 16px 14px; }
.comment { align-items: flex-start; margin: 0; }
.comment-pic { flex: 0 0 30px; }
.comment p { margin: 0; color: #536159; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.comment p strong { margin-right: 4px; color: #2f4538; }
.add-comment { align-items: center; gap: 9px; margin-top: 3px; }
.add-comment input { min-width: 0; height: 38px; border-color: #e4e9e3; background: #fafbf9; font-size: 11px; }
.comment-btn { flex: 0 0 auto; padding: 8px 11px; background: #edf4e5; color: #466348; font-size: 10px; }

@media (max-width: 700px) {
  .post-card { padding: 13px; }
  .post-card--media { padding: 0; }
  .post-card--media .post-header { padding: 12px; }
  .post-card--media .post-text { padding: 12px 12px 0; }
  .post-card--media .post-actions { margin-inline: 12px; }
  .post-card--media .comments-section { padding: 0 12px 12px; }
  .post-image-wrapper, .post-card--media .post-image-wrapper { max-height: 72svh; }
  .post-image { max-height: 72svh; }
  .post-community-label { display: none; }
  .add-comment { flex-wrap: wrap; }
  .add-comment input { flex: 1 1 180px; }
}
</style>
