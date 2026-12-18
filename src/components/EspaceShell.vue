<script setup>
// « Mon espace » : Profil, Messages, Contacts, Paramètres. Menu à gauche sur ordinateur, onglets en haut sur téléphone.
import { computed } from "vue";
import { useRoute } from "vue-router";

const props = defineProps({ messagesBadge: { type: Number, default: 0 }, updateDot: { type: Boolean, default: false } });
const route = useRoute();

const ITEMS = [
  { to: "/profil", label: "Profil", icon: "profile", match: ["/profil", "/modifier-profil"] },
  { to: "/messages", label: "Messages", icon: "messages", match: ["/messages"] },
  { to: "/contacts", label: "Contacts", icon: "contacts", match: ["/contacts"] },
  { to: "/parametres", label: "Paramètres", icon: "settings", match: ["/parametres", "/mes-donnees", "/membres-bloques"] },
];
const isOn = item => item.match.includes(route.path);
const badgeOf = item => (item.to === "/messages" ? props.messagesBadge : 0);
const dotOf = item => item.to === "/parametres" && props.updateDot;
const label = computed(() => ITEMS.find(isOn)?.label || "Mon espace");
</script>

<template>
  <div class="espace">
    <nav class="espace-nav" aria-label="Mon espace">
      <p class="espace-title">MON ESPACE</p>
      <RouterLink v-for="item in ITEMS" :key="item.to" :to="item.to" class="espace-link" :class="{ 'espace-link--on': isOn(item) }" :aria-current="isOn(item) ? 'page' : undefined">
        <svg v-if="item.icon === 'profile'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
        <svg v-else-if="item.icon === 'messages'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>
        <svg v-else-if="item.icon === 'contacts'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.2a5 5 0 0 1 4.5 5.3" /></svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="2" /></svg>
        <span>{{ item.label }}</span>
        <b v-if="badgeOf(item)" class="espace-badge" aria-label="Messages non lus">{{ badgeOf(item) > 99 ? "99+" : badgeOf(item) }}</b>
        <i v-if="dotOf(item)" class="espace-dot" aria-label="Mise à jour disponible"></i>
      </RouterLink>
    </nav>
    <div class="espace-body" :aria-label="label"><slot /></div>
  </div>
</template>

<style scoped>
.espace { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 26px; width: 100%; align-items: start; }
.espace-body { min-width: 0; }
.espace-nav { position: sticky; top: 88px; display: grid; gap: 4px; align-content: start; }
.espace-title { margin: 2px 14px 8px; color: #8b86a8; font: 700 11px 'DM Sans', sans-serif; letter-spacing: 1.4px; }
.espace-link { display: flex; align-items: center; gap: 11px; min-height: 46px; padding: 0 14px; border-radius: 16px; color: #55507a; font: 600 14px 'DM Sans', sans-serif; text-decoration: none; transition: background .16s ease, color .16s ease, box-shadow .16s ease; }
.espace-link svg { width: 19px; height: 19px; flex: none; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.espace-link:hover { background: rgba(255, 255, 255, .7); color: #1a1530; }
.espace-link--on, .espace-link--on:hover { color: #1a1530; background: #fff; box-shadow: 0 6px 20px rgba(60, 30, 120, .1); }
.espace-link--on svg { color: #ff3d81; }
.espace-badge { margin-left: auto; min-width: 20px; padding: 1px 7px; border-radius: 99px; color: #fff; background: #ff3d81; font-size: 11px; text-align: center; }
.espace-dot { width: 9px; height: 9px; margin-left: auto; border-radius: 50%; background: #d65b54; }
html[data-theme="dark"] .espace-title { color: #9097b5; }
html[data-theme="dark"] .espace-link { color: #c9cee4; }
html[data-theme="dark"] .espace-link:hover { color: #fff; background: #ffffff12; }
html[data-theme="dark"] .espace-link--on, html[data-theme="dark"] .espace-link--on:hover { color: #fff; background: #1a1530; box-shadow: 0 6px 20px rgba(0, 0, 0, .4); }

/* Téléphone : les quatre parties deviennent des onglets collés sous l'en-tête. */
@media (max-width: 760px) {
  .espace { display: block; }
  .espace-nav { position: sticky; top: 62px; z-index: 12; display: flex; gap: 6px; margin: -14px -14px 12px; padding: 10px 14px; overflow-x: auto; background: var(--paper, #f6f4fb); scrollbar-width: none; }
  .espace-nav::-webkit-scrollbar { display: none; }
  .espace-title { display: none; }
  .espace-link { flex: 0 0 auto; min-height: 38px; gap: 7px; padding: 0 14px; border-radius: 99px; background: rgba(120, 100, 180, .1); font-size: 13px; }
  .espace-link svg { display: none; }
  .espace-link--on, .espace-link--on:hover { color: #fff; background: linear-gradient(90deg, #ff3d81, #ff9a3d); box-shadow: none; }
  html[data-theme="dark"] .espace-link { background: #ffffff12; }
  html[data-theme="dark"] .espace-link--on, html[data-theme="dark"] .espace-link--on:hover { background: linear-gradient(90deg, #ff3d81, #ff9a3d); }
  .espace-badge, .espace-dot { margin-left: 2px; }
}
</style>
