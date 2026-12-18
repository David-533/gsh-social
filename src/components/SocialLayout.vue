<script setup>
import { adminSession } from "../data/adminSession";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import AnnouncementBar from "./AnnouncementBar.vue";
import EmailVerifyBanner from "./EmailVerifyBanner.vue";
import SanctionBanner from "./SanctionBanner.vue";
import NotificationBell from "./NotificationBell.vue";
import UpdatePill from "./UpdatePill.vue";
import MaintenanceGate from "./MaintenanceGate.vue";
import GuideTour from "./GuideTour.vue";
import AccountSheet from "./AccountSheet.vue";
import { askAccount } from "../services/guest";
import { subscribeMessageNotifications } from "../services/messageService";
import { subscribeUserProfile } from "../services/socialService";
import { unwatchBlocked, watchBlocked } from "../services/blockedMembers";
import { watchAnnouncements } from "../services/announcementService";
import { updateAvailable } from "../services/appUpdate";
import { onboardingOpen } from "../services/prefsService";
import { markAllNotificationsRead, markNotificationRead, subscribeNotifications } from "../services/notificationService";

const route = useRoute();
const router = useRouter();
// Vue « juge un signalement » : l’admin regarde un profil ou une publication depuis l’espace admin (lien avec ?staff=1).
// Partout ailleurs, le compte admin se sert de l’appli comme un membre.
const staff = computed(() => adminSession.value && route.query.staff === "1");
const userStore = useUserStore();
const profile = computed(() => userStore.getProfile());
const displayName = computed(() => profile.value.pseudo || "Utilisateur");
const avatar = computed(() => profile.value.photo || DEFAULT_PROFILE_PHOTO);
// Visiteur : pas de compte. Il voit l'accueil ; le reste ouvre le panneau « Crée ton compte ».
const guest = computed(() => !(userStore.isLoggedIn && userStore.user?.uid));
const LOCK_REASONS = {
  "/communaute": "Crée ton compte pour rejoindre les cercles et discuter avec les fans.",
  "/recherche": "Crée ton compte pour retrouver d'autres fans.",
  "/profil": "Crée ton compte pour avoir ton profil.",
  "/messages": "Crée ton compte pour envoyer des messages.",
  "/parametres": "Crée ton compte pour régler ton espace.",
};
const gate = (event, link) => {
  if (!guest.value || link.to === "/home") return;
  event.preventDefault();
  askAccount(LOCK_REASONS[link.to] || "Crée ton compte pour continuer.", link.to);
};
const loginLink = computed(() => ({ name: "loginPage", query: { next: route.fullPath } }));
const messageNotificationCount = ref(0);
let stopMessageNotifications;
const bellItems = ref([]);
const bellUnread = computed(() => bellItems.value.filter(item => !item.read).length);
let stopBell;
let stopOwnProfile;
let stopAnnouncements;
const links = [
  { to: "/home", label: "Accueil", icon: "home" },
  { to: "/communaute", label: "Communauté", icon: "community" },
  { to: "/recherche", label: "Recherche", icon: "search" },
  { to: "/profil", label: "Profil", icon: "profile" },
  { to: "/messages", label: "Messages", icon: "messages" },
  { to: "/parametres", label: "Paramètres", icon: "settings" },
];

// Les éléments pointés par le guide du premier lancement.
const GUIDE_TARGETS = { "/communaute": "community", "/recherche": "search", "/messages": "messages", "/parametres": "settings" };
const guideKey = () => `sio:${userStore.user?.uid}:guide-done`;
const guideOpen = ref(false);
let guideTimer;
const startGuide = () => { guideOpen.value = true; };
const closeGuide = () => {
  guideOpen.value = false;
  try { localStorage.setItem(guideKey(), "1"); } catch { /* stockage indisponible */ }
};

const isActive = path => route.path === path || (path === "/profil" && route.path === "/modifier-profil");

onMounted(() => {
  // Compte admin : pas de côté membre, donc ni cloche, ni messages, ni guide.
  if (!userStore.user?.uid || staff.value) return;
  watchBlocked(userStore.user.uid);
  stopAnnouncements = watchAnnouncements();
  // La vignette « Mon compte » lit une copie gardée sur l'appareil : on la rafraîchit depuis la base,
  // pour voir les changements faits ailleurs (autre appareil, autre adresse).
  stopOwnProfile = subscribeUserProfile(userStore.user.uid, remote => {
    if (!remote) return;
    const local = userStore.getProfile();
    const changes = {};
    for (const key of ["pseudo", "photo", "bio"]) if (remote[key] && remote[key] !== local[key]) changes[key] = remote[key];
    if (Object.keys(changes).length) userStore.updateProfile(changes);
  }, error => console.error("Own profile error", error));
  stopMessageNotifications = subscribeMessageNotifications(userStore.user.uid, state => {
    messageNotificationCount.value = state.total;
  }, error => console.error("Message notifications error", error));
  window.addEventListener("guide:start", startGuide);
  let seen = true;
  try { seen = Boolean(localStorage.getItem(guideKey())); } catch { /* ne pas gêner si le stockage est bloqué */ }
  if (!seen) guideTimer = setTimeout(startGuide, 900);
  stopBell = subscribeNotifications(userStore.user.uid, items => { bellItems.value = items; },
    error => console.error("Notifications error", error));
});

onUnmounted(() => {
  unwatchBlocked();
  stopOwnProfile?.();
  stopAnnouncements?.();
  stopMessageNotifications?.();
  stopBell?.();
  clearTimeout(guideTimer);
  window.removeEventListener("guide:start", startGuide);
});

const readNotification = id => {
  const item = bellItems.value.find(entry => entry.id === id);
  if (item) item.read = true;
  markNotificationRead(userStore.user.uid, id).catch(error => console.error("Notification read error", error));
};

const readAllNotifications = () => {
  const ids = bellItems.value.filter(item => !item.read).map(item => item.id);
  bellItems.value = bellItems.value.map(item => ({ ...item, read: true }));
  markAllNotificationsRead(userStore.user.uid, ids).catch(error => console.error("Notifications read error", error));
};

</script>

<template>
  <div :class="['social-shell', { 'social-shell--staff': staff, 'social-shell--focus': onboardingOpen }]">
    <RouterLink v-if="staff" class="staff-back" to="/admin">← Retour à l’admin</RouterLink>

    <template v-else>
    <aside class="desktop-sidebar">
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <span class="brand-symbol">a</span>
          <span>Animecle<span class="brand-dot">.</span></span>
        </div>
        <RouterLink v-if="guest" class="guest-pill" :to="loginLink">Se connecter</RouterLink>
        <NotificationBell v-else data-guide="bell" variant="desktop" :items="bellItems" :unread-count="bellUnread" @read="readNotification" @read-all="readAllNotifications" @open="router.push" />
      </div>

      <p class="sidebar-label">TON ESPACE</p>
      <nav class="primary-nav" aria-label="Navigation principale">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="nav-link"
          :data-guide="GUIDE_TARGETS[link.to]"
          :class="{ 'nav-link--active': isActive(link.to) }"
          :aria-current="isActive(link.to) ? 'page' : undefined"
          @click="gate($event, link)"
        >
          <svg v-if="link.icon === 'home'" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>
          <svg v-else-if="link.icon === 'community'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2a5 5 0 0 1 4.5 5.3"/></svg>
          <svg v-else-if="link.icon === 'profile'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0" /></svg>
          <svg v-else-if="link.icon === 'messages'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5" /></svg>
          <svg v-else-if="link.icon === 'settings'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2"/></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5" /></svg>
          <span>{{ link.label }}</span>
          <svg v-if="guest && link.to !== '/home'" class="nav-lock" viewBox="0 0 24 24" aria-label="Compte requis"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
          <span v-if="link.to === '/messages' && messageNotificationCount" class="notification-badge" aria-label="Messages non lus">{{ messageNotificationCount > 99 ? "99+" : messageNotificationCount }}</span>
          <span v-if="link.to === '/parametres' && updateAvailable" class="notification-badge notification-dot" aria-label="Mise à jour disponible"></span>
        </RouterLink>
      </nav>

      <div v-if="guest" class="sidebar-guest">
        <p>Crée ton compte pour rejoindre les cercles.</p>
        <RouterLink class="guest-cta" :to="{ name: 'Inscription', query: { next: route.fullPath } }">Créer mon compte</RouterLink>
      </div>
      <div v-else class="sidebar-account">
        <img :src="avatar" :alt="`Photo de ${displayName}`" />
        <div class="account-copy">
          <strong>{{ displayName }}</strong>
          <span>Mon compte</span>
        </div>
      </div>
    </aside>

    <header class="mobile-header">
      <div class="sidebar-brand">
        <span class="brand-symbol">a</span>
        <span>Animecle<span class="brand-dot">.</span></span>
      </div>
      <div class="mobile-account">
        <RouterLink v-if="guest" class="guest-pill" :to="loginLink">Se connecter</RouterLink>
        <span v-if="!guest">{{ displayName }}</span>
        <NotificationBell v-if="!guest" data-guide="bell" variant="mobile" :items="bellItems" :unread-count="bellUnread" @read="readNotification" @read-all="readAllNotifications" @open="router.push" />
      </div>
    </header>
    </template>

    <main class="social-workspace">
      <AnnouncementBar v-if="!staff" />
      <div class="workspace-inner">
        <EmailVerifyBanner v-if="!staff" />
        <SanctionBanner v-if="!staff" />
        <slot />
      </div>
    </main>

    <nav v-if="!staff" class="mobile-nav" aria-label="Navigation principale">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="mobile-nav-link"
        :data-guide="GUIDE_TARGETS[link.to]"
        :class="{ 'mobile-nav-link--active': isActive(link.to) }"
        :aria-current="isActive(link.to) ? 'page' : undefined"
        @click="gate($event, link)"
      >
        <svg v-if="link.icon === 'home'" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>
        <svg v-else-if="link.icon === 'community'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2a5 5 0 0 1 4.5 5.3"/></svg>
        <svg v-else-if="link.icon === 'profile'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0" /></svg>
        <svg v-else-if="link.icon === 'messages'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5" /></svg>
        <svg v-else-if="link.icon === 'settings'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2"/></svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5" /></svg>
        <span>{{ link.label }}</span>
        <svg v-if="guest && link.to !== '/home'" class="nav-lock" viewBox="0 0 24 24" aria-label="Compte requis"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
        <span v-if="link.to === '/messages' && messageNotificationCount" class="notification-badge" aria-label="Messages non lus">{{ messageNotificationCount > 99 ? "99+" : messageNotificationCount }}</span>
        <span v-if="link.to === '/parametres' && updateAvailable" class="notification-badge notification-dot" aria-label="Mise à jour disponible"></span>
      </RouterLink>
    </nav>

    <GuideTour v-if="guideOpen && !onboardingOpen" @close="closeGuide" />
    <AccountSheet />
    <UpdatePill />
    <MaintenanceGate />
  </div>
</template>

<style scoped>
.social-shell {
  --ink: #19382f;
  --muted: #788780;
  --line: #e2e8e2;
  --paper: #f5f7f3;
  --accent: #c9ef74;
  min-height: 100svh;
  color: #23332d;
  background: var(--paper);
  font-family: 'DM Sans', sans-serif;
}

.desktop-sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 20;
  display: flex;
  width: 248px;
  flex-direction: column;
  padding: 27px 19px 18px;
  border-right: 1px solid var(--line);
  background: #fff;
}

.sidebar-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.sidebar-brand { display: flex; align-items: center; gap: 10px; color: var(--ink); font: 700 22px/1 'Space Grotesk', sans-serif; }
.brand-symbol { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 9px; color: transparent; background: url("/icon-192.png") center / cover no-repeat; font-size: 0; }
.brand-dot { color: #e77b5d; }
.staff-back { position: fixed; inset: 0 0 auto; z-index: 30; padding: 15px 18px; color: #c9ef74; background: #19382f; font: 700 14px 'DM Sans', sans-serif; text-decoration: none; }
.social-shell--focus .desktop-sidebar, .social-shell--focus .mobile-header, .social-shell--focus .mobile-nav { display: none !important; }
.social-shell--focus .social-workspace { margin-left: 0 !important; padding-top: 0 !important; }
.social-shell--staff .social-workspace { margin-left: 0 !important; padding-top: 70px; padding-bottom: 30px; }
/* Pour juger un signalement, l'admin regarde : il ne publie pas, ne suit pas, n'écrit pas. */
.social-shell--staff :deep(.composer), .social-shell--staff :deep(.add-media-action), .social-shell--staff :deep(.edit-profile-action), .social-shell--staff :deep(.report-profile), .social-shell--staff :deep(.media-like), .social-shell--staff :deep(.media-comment-form), .social-shell--staff :deep(.viewer-form) { display: none !important; }
.sidebar-label { margin: 45px 0 10px 12px; color: #9aa59f; font-size: 10px; font-weight: 700; }
.primary-nav { display: grid; gap: 5px; }
.nav-link { display: flex; min-height: 46px; align-items: center; gap: 13px; padding: 0 13px; border-radius: 6px; color: #53625b; font-size: 14px; font-weight: 600; text-decoration: none; transition: background .16s ease, color .16s ease; }
.nav-link svg, .mobile-nav-link svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.nav-link:hover { background: #f2f5ef; color: var(--ink); }
.nav-link--active { color: var(--ink); background: #edf4e5; }
.sidebar-account { display: flex; align-items: center; gap: 10px; margin-top: auto; padding: 13px 3px 0; border-top: 1px solid var(--line); }
.sidebar-account img { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; }
.account-copy { display: grid; min-width: 0; flex: 1; gap: 3px; }
.account-copy strong { overflow: hidden; color: var(--ink); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.account-copy span { color: var(--muted); font-size: 10px; }
.sidebar-top { flex-wrap: wrap; }
.sidebar-top .guest-pill { order: 3; width: 100%; margin-top: 14px; text-align: center; }
.mobile-account .guest-pill { width: auto; margin: 0; }
.guest-pill { padding: 8px 16px; border-radius: 99px; color: #fff; background: linear-gradient(90deg, #ff3d81, #ff9a3d); font: 700 12.5px 'DM Sans', sans-serif; text-decoration: none; white-space: nowrap; }
.sidebar-guest { display: grid; gap: 10px; margin-top: auto; padding: 14px 3px 0; border-top: 1px solid var(--line); }
.sidebar-guest p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.5; }
.guest-cta { padding: 11px 14px; border-radius: 99px; color: #fff; background: linear-gradient(90deg, #ff3d81, #ff9a3d); font: 700 13px 'DM Sans', sans-serif; text-align: center; text-decoration: none; }
.nav-lock { width: 13px !important; height: 13px !important; margin-left: auto; opacity: .55; }
.mobile-nav-link .nav-lock { position: absolute; top: 5px; right: calc(50% - 20px); margin: 0; }
.notification-dot { min-width: 10px; height: 10px; padding: 0; margin-left: auto; }
.notification-badge { display: inline-grid; min-width: 18px; height: 18px; flex: 0 0 auto; place-items: center; padding: 0 5px; border-radius: 9px; color: #fff; background: #d65b54; font-size: 9px; font-weight: 700; }

.social-workspace { min-height: 100svh; margin-left: 248px; padding: 36px 34px 60px; }
.workspace-inner { width: min(100%, 1120px); margin: 0 auto; }
.mobile-header, .mobile-nav { display: none; }

@media (max-width: 760px) {
  .desktop-sidebar { display: none; }
  .mobile-header { position: fixed; inset: 0 0 auto; z-index: 30; display: flex; height: 62px; align-items: center; justify-content: space-between; padding: 0 16px; border-bottom: 1px solid var(--line); background: #fff; }
  .mobile-header .sidebar-brand { font-size: 18px; }
  .mobile-header .brand-symbol { width: 30px; height: 30px; }
  .mobile-account { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: 12px; }
  .social-workspace { width: 100%; min-height: 100svh; margin: 0 !important; padding: 78px 14px 92px; }
  .mobile-nav { position: fixed; inset: auto 0 0; z-index: 30; display: flex; justify-content: space-between; gap: 6px; min-height: 66px; padding: 6px 10px max(6px, env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: #fff; }
  .mobile-nav-link { display: flex; min-width: 0; flex-direction: column; align-items: center; justify-content: center; gap: 4px; overflow: hidden; color: #738078; font-size: 8.5px; font-weight: 600; letter-spacing: -.01em; text-decoration: none; }
  .mobile-nav-link--active { color: var(--ink); }
  .mobile-nav-link--active svg { color: #5b7d44; }
  .mobile-nav-link { position: relative; }
  .mobile-nav-link .notification-badge { position: absolute; top: 3px; right: calc(50% - 18px); min-width: 16px; height: 16px; padding: 0 4px; font-size: 8px; }
  .mobile-nav-link .notification-dot { top: 7px; right: calc(50% - 14px); min-width: 10px; height: 10px; padding: 0; margin: 0; }
}
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .staff-back { color: #07080d; background: #8b9bff; }
html[data-theme="dark"] .sidebar-label { color: #9097b5; }
html[data-theme="dark"] .nav-link { color: #c9cee4; }
html[data-theme="dark"] .nav-link--active { background: #1a1d29; }
@media (max-width: 760px) { html[data-theme="dark"] .mobile-nav-link { color: #c9cee4; } }
@media (max-width: 760px) { html[data-theme="dark"] .mobile-nav-link--active svg { color: #aab5ff; } }
html[data-theme="dark"] .staff-back { color: #aab5ff; background: #11131c; }
html[data-theme="dark"] .nav-link { color: #a9b0cc; }
html[data-theme="dark"] .nav-link:hover { color: #fff; background: #ffffff14; }
html[data-theme="dark"] .nav-link.nav-link--active { color: #0c0f1d; background: #fff; }
</style>

