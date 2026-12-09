import { computed, ref } from "vue";
import { announcements } from "./announcements";

// La croix masque le bandeau le temps de la visite. Il revient à chaque connexion et à chaque nouvelle ouverture de l'appli.
const STORAGE_KEY = "cercle-announcements-closed";
export const announcementSignature = announcements.map(item => `${item.id}:${item.title}:${item.text}`).join("|");

const closed = ref(false);
try {
  localStorage.removeItem(STORAGE_KEY); // ancien stockage permanent
  closed.value = sessionStorage.getItem(STORAGE_KEY) === announcementSignature;
} catch { /* stockage indisponible */ }

export const announcementVisible = computed(() => announcements.length > 0 && !closed.value);

export function closeAnnouncements() {
  closed.value = true;
  try { sessionStorage.setItem(STORAGE_KEY, announcementSignature); } catch { /* ignore */ }
}

// Appelé à la connexion et à la déconnexion : le bandeau réapparaît.
export function resetAnnouncements() {
  closed.value = false;
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
