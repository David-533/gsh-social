<script setup>
// Aperçu de développement : la VRAIE cloche (NotificationBell) avec de fausses notifications.
// Rien n'est enregistré. Un clic « ouvre » la page de destination dans la zone de droite.
import { computed, ref } from "vue";
import NotificationBell from "../components/NotificationBell.vue";

const ago = minutes => new Date(Date.now() - minutes * 60000);
const seed = () => [
  { id: "1", type: "follow", actorId: "lea", actorName: "Léa", createdAt: ago(2), read: false },
  { id: "2", type: "comment", actorId: "tom", actorName: "Tom", postId: "p1", surface: "feed", preview: "Superbe vue !", createdAt: ago(14), read: false },
  { id: "3", type: "like", actorId: "ines", actorName: "Inès", postId: "p2", surface: "profile", createdAt: ago(65), read: false },
  { id: "4", type: "group", actorId: "max", actorName: "Maxime", groupId: "g1", groupName: "Les copains", createdAt: ago(60 * 5), read: true },
  { id: "5", type: "like", actorId: "hugo", actorName: "Hugo", postId: "p3", surface: "feed", createdAt: ago(60 * 30), read: true },
];

const items = ref(seed());
const unread = computed(() => items.value.filter(item => !item.read).length);
const page = ref({ path: "/home", title: "Accueil", text: "Tu n'as encore rien ouvert. Clique sur une notification !" });
const history = ref([]);

const PAGES = {
  "/communaute": { title: "Communauté", text: "Le fil de la communauté s'ouvre." },
  "/profil": { title: "Mon profil", text: "Ton profil s'ouvre et la photo ou la vidéo concernée s'ouvre directement, avec ses commentaires." },
  "/messages": { title: "Messages — Groupes", text: "La page Messages s'ouvre, là où tu acceptes ou refuses l'invitation au groupe." },
};

const open = path => {
  history.value.unshift(path);
  if (path.startsWith("/profil/")) {
    const who = items.value.find(item => `/profil/${item.actorId}` === path)?.actorName || "ce membre";
    page.value = { path, title: `Profil de ${who}`, text: `Le profil de ${who} s'ouvre : tu peux lui rendre son abonnement.` };
  } else {
    const [base, query] = path.split("?");
    const target = query ? " La page défile jusqu'à la publication concernée et l'entoure en vert quelques secondes." : "";
    page.value = { path, title: PAGES[base]?.title || base, text: (PAGES[base]?.text || "") + target };
  }
};

const read = id => { const item = items.value.find(entry => entry.id === id); if (item) item.read = true; };
const readAll = () => { items.value = items.value.map(item => ({ ...item, read: true })); };
const empty = ref(false);
const shown = computed(() => (empty.value ? [] : items.value));
const reset = () => { items.value = seed(); empty.value = false; page.value = { path: "/home", title: "Accueil", text: "Tu n'as encore rien ouvert. Clique sur une notification !" }; history.value = []; };
</script>

<template>
  <div class="bp">
    <aside class="bp-side">
      <div class="bp-top">
        <div class="bp-brand"><span>s</span><b>cercle<i>.</i></b></div>
        <NotificationBell variant="desktop" :items="shown" :unread-count="empty ? 0 : unread" @read="read" @read-all="readAll" @open="open" />
      </div>
      <p class="bp-label">TON ESPACE</p>
      <nav><span>Accueil</span><span>Communauté</span><span>Recherche</span><span>Profil</span><span>Messages</span><span>Paramètres</span></nav>
    </aside>

    <header class="bp-mobile">
      <div class="bp-brand"><span>s</span><b>cercle<i>.</i></b></div>
      <div class="bp-acc">David <NotificationBell variant="mobile" :items="shown" :unread-count="empty ? 0 : unread" @read="read" @read-all="readAll" @open="open" /></div>
    </header>

    <main class="bp-main">
      <div class="bp-tools">
        <button type="button" @click="reset">Recommencer</button>
        <button type="button" @click="empty = !empty">{{ empty ? "Remettre les notifications" : "Voir quand c'est vide" }}</button>
      </div>
      <p class="bp-help">Clique sur la cloche, puis sur une notification : tu verras ici la page où elle t'envoie.</p>

      <section class="bp-page">
        <small>Page ouverte : <code>{{ page.path }}</code></small>
        <h1>{{ page.title }}</h1>
        <p>{{ page.text }}</p>
      </section>

      <section v-if="history.length" class="bp-log">
        <strong>Pages ouvertes</strong>
        <ul><li v-for="(path, index) in history" :key="index"><code>{{ path }}</code></li></ul>
      </section>
    </main>
  </div>
</template>

<style scoped>
.bp { min-height: 100svh; color: #23332d; background: #f5f7f3; font-family: 'DM Sans', sans-serif; }
.bp-side { position: fixed; inset: 0 auto 0 0; z-index: 20; width: 248px; padding: 27px 19px 18px; border-right: 1px solid #e2e8e2; background: #fff; }
.bp-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.bp-brand { display: flex; align-items: center; gap: 10px; color: #19382f; font: 700 22px/1 'Space Grotesk', sans-serif; }
.bp-brand span { display: grid; width: 34px; height: 34px; place-items: center; background: #c9ef74; font-size: 24px; }
.bp-brand i { color: #e77b5d; font-style: normal; }
.bp-label { margin: 45px 0 10px 12px; color: #9aa59f; font-size: 10px; font-weight: 700; }
.bp-side nav { display: grid; gap: 5px; }
.bp-side nav span { padding: 13px; border-radius: 6px; color: #53625b; font-size: 14px; font-weight: 600; }
.bp-mobile { display: none; }
.bp-main { margin-left: 248px; padding: 36px 34px 60px; }
.bp-tools { display: flex; flex-wrap: wrap; gap: 8px; }
.bp-tools button { padding: 8px 12px; border: 1px solid #cfd9cc; border-radius: 5px; color: #19382f; background: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.bp-help { margin: 12px 0 18px; color: #68756e; font-size: 13px; }
.bp-page { max-width: 640px; padding: 26px; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; }
.bp-page small { color: #7d8b81; font-size: 12px; }
.bp-page h1 { margin: 8px 0; color: #19382f; font: 600 24px 'Space Grotesk', sans-serif; }
.bp-page p { margin: 0; font-size: 14px; line-height: 1.6; }
.bp-log { max-width: 640px; margin-top: 16px; font-size: 13px; }
.bp-log ul { margin: 6px 0 0; padding-left: 18px; }
code { padding: 1px 6px; border-radius: 4px; background: #e8f1dc; font-size: 12px; }

@media (max-width: 760px) {
  .bp-side { display: none; }
  .bp-mobile { position: fixed; inset: 0 0 auto; z-index: 30; display: flex; height: 62px; align-items: center; justify-content: space-between; padding: 0 16px; border-bottom: 1px solid #e2e8e2; background: rgba(255,255,255,.96); }
  .bp-mobile .bp-brand { font-size: 18px; }
  .bp-mobile .bp-brand span { width: 30px; height: 30px; font-size: 21px; }
  .bp-acc { display: flex; align-items: center; gap: 7px; color: #788780; font-size: 12px; }
  .bp-main { margin: 0; padding: 78px 14px 30px; }
}
</style>
