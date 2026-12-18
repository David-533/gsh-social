// Configuration du routeur Vue Router pour la navigation entre pages
import { createRouter, createWebHistory } from 'vue-router';
import Login from '../Views/Login.vue';
import Inscription from '../Views/Inscription.vue';
import Home from '../Views/Home.vue';
import Communaute from '../Views/Communaute.vue';
import Profil from '../Views/Profil.vue';
import Messages from '../Views/Messages.vue';
import Search from '../Views/Search.vue';
import Settings from '../Views/Settings.vue';
import StaffInbox from '../Views/StaffInbox.vue';
import ModifierProfil from '../Views/ModifierProfil.vue';
import Privacy from '../Views/Privacy.vue';
import Legal from '../Views/Legal.vue';
import ChoosePseudo from '../Views/ChoosePseudo.vue';
import Terms from '../Views/Terms.vue';
import NewsPreview from '../Views/NewsPreview.vue';
import VerifyPreview from '../Views/VerifyPreview.vue';
import ContactPreview from '../Views/ContactPreview.vue';
import AdminPreview from '../Views/AdminPreview.vue';
import MenuPreview from '../Views/MenuPreview.vue';
import DataExportPreview from '../Views/DataExportPreview.vue';
import NotificationsPreview from '../Views/NotificationsPreview.vue';
import BellPreview from '../Views/BellPreview.vue';
import GuidePreview from '../Views/GuidePreview.vue';
import MyData from '../Views/MyData.vue';
import BlockedMembers from '../Views/BlockedMembers.vue';
import MobilePreview from '../Views/MobilePreview.vue';
import { useUserStore } from "../stores/userStore";
import { auth } from "../firebase";
import { checkIsAdmin } from "../services/adminService";
import { adminSession } from "../data/adminSession";

/**
 * Définit les routes de l'application
 * Chaque route relie un chemin URL à un composant Vue
 */
const routes = [
  { path: '/', redirect: '/home' },            // Route par défaut : l'accueil (visiteur ou connecté)
  { path: '/login', name: 'loginPage', component: Login },   // Route explicite pour la connexion
  { path: '/inscription', name: 'Inscription', component: Inscription }, // Page d'inscription
  { path: '/confidentialite', name: 'Privacy', component: Privacy },
  { path: '/choisir-pseudo', name: 'ChoosePseudo', component: ChoosePseudo, meta: { setup: true } },
  { path: '/mentions-legales', name: 'Legal', component: Legal },
  { path: '/conditions', name: 'Terms', component: Terms },
  { path: '/home', name: 'Home', component: Home, meta: { social: true, guest: true } }, // visible sans compte
  { path: '/communaute', name: 'Communaute', component: Communaute, meta: { social: true, guest: true } },
  { path: '/cercle/:kind/:mediaId', name: 'Cercle', component: () => import('../Views/CircleRoom.vue'), meta: { social: true } },
  { path: '/profil', name: 'Profil', component: Profil, meta: { social: true, guest: true } },
  { path: '/profil/:memberId', name: 'MemberProfile', component: Profil, meta: { social: true } },
  { path: '/messages', name: 'Messages', component: Messages, meta: { social: true, guest: true } },
  { path: '/contacts', name: 'Contacts', component: Search, meta: { social: true, guest: true } },
  { path: '/recherche', redirect: '/contacts' },
  { path: '/parametres', name: 'Parametres', component: Settings, meta: { social: true, guest: true } },
  { path: '/staff', name: 'StaffInbox', component: StaffInbox, meta: { social: true } },
  { path: '/modifier-profil', name: 'ModifierProfil', component: ModifierProfil, meta: { social: true } },
  { path: '/mes-donnees', name: 'MesDonnees', component: MyData, meta: { social: true } },
  { path: '/membres-bloques', name: 'MembresBloques', component: BlockedMembers, meta: { social: true } },
  { path: '/admin', name: 'Admin', component: () => import('../Views/Admin.vue'), meta: { admin: true } },
  ...(import.meta.env.DEV ? [{ path: '/apercu-actualites', name: 'NewsPreview', component: NewsPreview }, { path: '/apercu-mobile', name: 'MobilePreview', component: MobilePreview }, { path: '/apercu-confirmation', name: 'VerifyPreview', component: VerifyPreview }, { path: '/apercu-contact', name: 'ContactPreview', component: ContactPreview }, { path: '/apercu-admin', name: 'AdminPreview', component: AdminPreview }, { path: '/apercu-menu', name: 'MenuPreview', component: MenuPreview }, { path: '/apercu-donnees', name: 'DataExportPreview', component: DataExportPreview }, { path: '/apercu-notifications', name: 'NotificationsPreview', component: NotificationsPreview }, { path: '/apercu-cloche', name: 'BellPreview', component: BellPreview }, { path: '/apercu-guide', name: 'GuidePreview', component: GuidePreview }] : []),
  { path: '/:pathMatch(.*)*', redirect: '/' }               // Redirige vers la page de connexion si la route n'existe pas
];

/**
 * Crée l'instance du routeur
 * - createWebHistory : utilise l'historique du navigateur (URLs propres)
 * - routes : les chemins définis au-dessus
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // Chaque page s'ouvre en haut (sauf retour arrière) ; un simple changement de paramètre (?post=…) ne fait pas remonter.
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.path === from.path) return false;
    return { top: 0 };
  },
});

router.beforeEach(async to => {
  const userStore = useUserStore();
  const isPublicRoute = ["loginPage", "Inscription"].includes(to.name);
  await auth.authStateReady();
  const hasSession = userStore.isLoggedIn && Boolean(userStore.user?.uid) && auth.currentUser?.uid === userStore.user.uid;

  if (!hasSession && userStore.isLoggedIn) userStore.logout();
  // Un visiteur peut voir l'accueil ; le reste demande un compte (on le ramène ensuite où il allait).
  if ((to.meta.social || to.meta.admin) && !to.meta.guest && !hasSession) return { name: "loginPage", query: { next: to.fullPath } };
  adminSession.value = hasSession && await checkIsAdmin(auth.currentUser.uid);
  // Choix du pseudo (première connexion Google) : il faut être connecté à Google, mais pas encore avoir de profil.
  if (to.meta.setup) return auth.currentUser ? (hasSession ? { name: "Home" } : undefined) : { name: "loginPage" };
  if (to.meta.admin && !(await checkIsAdmin(auth.currentUser.uid))) return { name: "Home" };
  if (isPublicRoute && hasSession) return { name: "Home" };
  return undefined;
});

export default router;

