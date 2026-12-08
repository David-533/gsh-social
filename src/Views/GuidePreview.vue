<script setup>
// Aperçu de développement : le VRAI guide (GuideTour) sur un faux décor. Rien n’est enregistré.
import { ref } from "vue";
import NotificationBell from "../components/NotificationBell.vue";
import GuideTour from "../components/GuideTour.vue";

const open = ref(true);
const bellItems = [
  { id: "1", type: "follow", actorId: "lea", actorName: "Léa", createdAt: new Date(Date.now() - 120000), read: false },
  { id: "2", type: "like", actorId: "tom", actorName: "Tom", postId: "p", surface: "feed", createdAt: new Date(Date.now() - 900000), read: false },
];
</script>

<template>
  <div class="gp">
    <aside class="gp-side">
      <div class="gp-top">
        <div class="gp-brand"><span>s</span><b>cercle<i>.</i></b></div>
        <div data-guide="bell" class="gp-bell"><NotificationBell variant="desktop" :items="bellItems" :unread-count="2" /></div>
      </div>
      <p class="gp-label">TON ESPACE</p>
      <nav>
        <span>Accueil</span>
        <span data-guide="community">Communauté</span>
        <span data-guide="search">Recherche</span>
        <span>Profil</span>
        <span data-guide="messages">Messages <em>1</em></span>
        <span>Paramètres</span>
      </nav>
    </aside>

    <header class="gp-mobile">
      <div class="gp-brand"><span>s</span><b>cercle<i>.</i></b></div>
      <div class="gp-acc">David <div data-guide="bell" class="gp-bell"><NotificationBell variant="mobile" :items="bellItems" :unread-count="2" /></div></div>
    </header>

    <main class="gp-main">
      <button type="button" class="gp-restart" @click="open = true">▶ Lancer le guide</button>
      <article v-for="n in 3" :key="n" class="gp-card"><div class="gp-avatar" /><div><b>Membre {{ n }}</b><p>Une publication du fil, juste pour le décor.</p><div class="gp-img" /></div></article>
    </main>

    <nav class="gp-bottom" aria-hidden="true">
      <span>Accueil</span>
      <span data-guide="community">Communauté</span>
      <span data-guide="search">Recherche</span>
      <span>Profil</span>
      <span data-guide="messages">Messages <em>1</em></span>
      <span>Réglages</span>
    </nav>

    <GuideTour v-if="open" @close="open = false" />
  </div>
</template>

<style scoped>
.gp { min-height: 100svh; color: #23332d; background: #f5f7f3; font-family: 'DM Sans', sans-serif; }
.gp-side { position: fixed; inset: 0 auto 0 0; width: 248px; padding: 27px 19px 18px; border-right: 1px solid #e2e8e2; background: #fff; }
.gp-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.gp-brand { display: flex; align-items: center; gap: 10px; color: #19382f; font: 700 22px/1 'Space Grotesk', sans-serif; }
.gp-brand span { display: grid; width: 34px; height: 34px; place-items: center; background: #c9ef74; font-size: 24px; }
.gp-brand i { color: #e77b5d; font-style: normal; }
.gp-bell { display: inline-flex; border-radius: 50%; }
.gp-label { margin: 45px 0 10px 12px; color: #9aa59f; font-size: 10px; font-weight: 700; }
.gp-side nav { display: grid; gap: 5px; }
.gp-side nav span { display: flex; align-items: center; justify-content: space-between; min-height: 46px; padding: 0 13px; border-radius: 6px; color: #53625b; font-size: 14px; font-weight: 600; }
.gp em { display: inline-grid; min-width: 18px; height: 18px; place-items: center; padding: 0 5px; border-radius: 9px; color: #fff; background: #d65b54; font-size: 9px; font-style: normal; font-weight: 700; }
.gp-mobile, .gp-bottom { display: none; }
.gp-main { margin-left: 248px; padding: 36px 34px 60px; }
.gp-restart { margin-bottom: 18px; padding: 9px 14px; border: 1px solid #cfd9cc; border-radius: 5px; color: #19382f; background: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.gp-card { display: flex; gap: 12px; max-width: 560px; margin-bottom: 14px; padding: 16px; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; }
.gp-avatar { flex: 0 0 40px; height: 40px; border-radius: 50%; background: #e8f1dc; }
.gp-card p { margin: 3px 0 10px; font-size: 13px; color: #68756e; }
.gp-img { width: 100%; max-width: 440px; height: 150px; border-radius: 6px; background: linear-gradient(135deg, #dcebc6, #b9d8c6); }

@media (max-width: 760px) {
  .gp-side { display: none; }
  .gp-mobile { position: fixed; inset: 0 0 auto; z-index: 30; display: flex; height: 62px; align-items: center; justify-content: space-between; padding: 0 16px; border-bottom: 1px solid #e2e8e2; background: rgba(255,255,255,.96); }
  .gp-mobile .gp-brand { font-size: 18px; }
  .gp-mobile .gp-brand span { width: 30px; height: 30px; font-size: 21px; }
  .gp-acc { display: flex; align-items: center; gap: 7px; color: #788780; font-size: 12px; }
  .gp-main { margin: 0; padding: 78px 14px 92px; }
  .gp-bottom { position: fixed; inset: auto 0 0; z-index: 30; display: flex; justify-content: space-between; gap: 6px; min-height: 66px; padding: 6px 10px; border-top: 1px solid #e2e8e2; background: rgba(255,255,255,.97); }
  .gp-bottom span { position: relative; display: flex; flex: 1; align-items: center; justify-content: center; color: #738078; font-size: 8.5px; font-weight: 600; }
  .gp-bottom em { position: absolute; top: 4px; right: calc(50% - 22px); min-width: 16px; height: 16px; font-size: 8px; }
}
</style>
