<script setup>
// Panneau « Crée ton compte » : s'ouvre par-dessus la page quand un visiteur touche quelque chose qui demande un compte.
import { onBeforeUnmount, onMounted } from "vue";
import { useRouter } from "vue-router";
import { accountAsk, closeAccountAsk } from "../services/guest";

const router = useRouter();
const go = name => {
  const next = accountAsk.value?.next || "/home";
  closeAccountAsk();
  router.push({ name, query: { next } });
};
const onKey = event => { if (event.key === "Escape") closeAccountAsk(); };
onMounted(() => document.addEventListener("keydown", onKey));
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));
</script>

<template>
  <div v-if="accountAsk" class="cz cz-sheet acs" role="dialog" aria-modal="true" aria-labelledby="acs-title" @click.self="closeAccountAsk">
    <div class="cz-sheet-card acs-card">
      <button type="button" class="cz-x" aria-label="Fermer" @click="closeAccountAsk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      <div class="acs-body">
        <span class="acs-logo" aria-hidden="true"></span>
        <h2 id="acs-title">Rejoins Animecle</h2>
        <p class="acs-reason">{{ accountAsk.reason }}</p>
        <ul class="acs-list">
          <li>Un cercle par animé ou manga</li>
          <li>Spoilers cachés jusqu'à ce que tu touches</li>
          <li>Gratuit, sans pub</li>
        </ul>
        <button type="button" class="cz-btn cz-btn--go acs-main" @click="go('Inscription')">Créer mon compte</button>
        <button type="button" class="cz-btn acs-alt" @click="go('loginPage')">J'ai déjà un compte</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.acs { z-index: 200; }
.acs-card { max-width: 460px; }
.acs-body { display: grid; justify-items: center; gap: 10px; padding: 30px 22px 22px; text-align: center; }
.acs-logo { width: 54px; height: 54px; border-radius: 14px; background: url("/icon-192.png") center / cover no-repeat; box-shadow: 0 8px 26px rgba(255, 61, 129, .25); animation: acs-pop .5s cubic-bezier(.3, 1.5, .5, 1) both; }
.acs-body h2 { margin: 4px 0 0; font: 700 22px/1.2 'Space Grotesk', sans-serif; }
.acs-reason { max-width: 340px; margin: 0; color: var(--cz-soft, #8b86a8); font-size: 14px; line-height: 1.5; }
.acs-list { display: grid; gap: 6px; margin: 6px 0 8px; padding: 0; list-style: none; color: var(--cz-soft, #8b86a8); font-size: 13px; }
.acs-list li::before { content: "✓"; margin-right: 8px; color: #ff6a6a; font-weight: 700; }
.acs-main, .acs-alt { width: 100%; justify-content: center; }
@keyframes acs-pop { from { transform: scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .acs-logo { animation: none; } }
</style>
