<script setup>
// Page « il faut un compte » : remplace Profil, Messages, Recherche de membres et Paramètres pour un visiteur.
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { setTheme, theme } from "../utils/theme";

const route = useRoute();
const router = useRouter();

const PAGES = {
  "/profil": { title: "Ton profil", text: "Ta photo, ton pseudo, tes cercles : tout ça apparaît ici une fois ton compte créé." },
  "/messages": { title: "Tes messages", text: "Discute en privé avec les autres fans, ou en petit groupe." },
  "/recherche": { title: "Retrouve d'autres fans", text: "Cherche des membres par pseudo et suis ceux qui regardent les mêmes séries que toi." },
  "/parametres": { title: "Réglages", text: "Le compte, les notifications et tes données se règlent ici une fois connecté." },
};
const page = computed(() => PAGES[route.path] || PAGES["/profil"]);
const isSettings = computed(() => route.path === "/parametres");
const signUp = () => router.push({ name: "Inscription", query: { next: route.path } });
</script>

<template>
  <main class="social-page cz gw">
    <div class="cz-aura" aria-hidden="true"><i></i><i></i><i></i></div>
    <section class="gw-card">
      <span class="gw-logo" aria-hidden="true"></span>
      <h1>{{ page.title }}</h1>
      <p>{{ page.text }}</p>
      <button type="button" class="cz-btn cz-btn--go gw-main" @click="signUp">Créer mon compte</button>

      <div v-if="isSettings" class="gw-extra">
        <div class="gw-row">
          <span>Thème</span>
          <div class="gw-theme" role="group" aria-label="Thème de l’application">
            <button type="button" :aria-pressed="theme === 'light'" @click="setTheme('light')">Clair</button>
            <button type="button" :aria-pressed="theme === 'dark'" @click="setTheme('dark')">Sombre</button>
          </div>
        </div>
        <nav class="gw-links" aria-label="Informations légales">
          <RouterLink to="/confidentialite">Confidentialité</RouterLink>
          <RouterLink to="/conditions">Conditions</RouterLink>
          <RouterLink to="/mentions-legales">Mentions légales</RouterLink>
        </nav>
      </div>
    </section>
  </main>
</template>

<style scoped>
.gw { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 60svh; justify-items: center; align-content: center; padding-bottom: 40px; }
.gw-card { display: grid; justify-items: center; gap: 12px; width: 100%; max-width: 440px; margin: 0 auto; padding: 34px 24px 28px; border-radius: 28px; text-align: center; background: var(--cz-panel); color: var(--cz-text); box-shadow: 0 24px 60px rgba(40, 20, 90, .14); animation: gw-rise .45s cubic-bezier(.22, .8, .3, 1) both; }
.gw-logo { width: 58px; height: 58px; border-radius: 15px; background: url("/icon-192.png") center / cover no-repeat; box-shadow: 0 8px 26px rgba(255, 61, 129, .25); }
.gw-card h1 { margin: 6px 0 0; font: 700 24px/1.2 'Space Grotesk', sans-serif; }
.gw-card p { max-width: 330px; margin: 0; color: var(--cz-soft); font-size: 14px; line-height: 1.55; }
.gw-main { width: 100%; justify-content: center; margin-top: 6px; }
.gw-extra { display: grid; gap: 14px; width: 100%; margin-top: 12px; padding-top: 16px; border-top: 1px solid var(--cz-line, rgba(120, 100, 180, .2)); }
.gw-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; font-weight: 700; }
.gw-theme { display: flex; gap: 4px; padding: 3px; border-radius: 99px; background: rgba(120, 100, 180, .12); }
.gw-theme button { padding: 7px 14px; border: 0; border-radius: 99px; color: inherit; background: none; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.gw-theme button[aria-pressed="true"] { color: #fff; background: linear-gradient(90deg, #ff3d81, #ff9a3d); }
.gw-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 16px; font-size: 12px; }
.gw-links a { color: var(--cz-soft); text-decoration: underline; }
@keyframes gw-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .gw-card { animation: none; } }
</style>
