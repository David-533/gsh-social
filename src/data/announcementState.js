import { computed, ref } from "vue";
import { activeAnnouncements } from "../utils/announcements.js";
import { phase } from "./maintenanceState.js";

// La croix masque le bandeau le temps de la visite. Il revient à chaque connexion, à chaque ouverture de l'appli
// et dès qu'une nouvelle annonce est publiée.
const STORAGE_KEY = "cercle-announcements-closed";

export const announcementDocs = ref(null);
export const announcements = computed(() => activeAnnouncements(announcementDocs.value));
const signature = computed(() => announcements.value.map(item => `${item.id}:${item.title}:${item.text}`).join("|"));

const closedSignature = ref("");
try {
  localStorage.removeItem(STORAGE_KEY); // ancien stockage permanent
  closedSignature.value = sessionStorage.getItem(STORAGE_KEY) || "";
} catch { /* stockage indisponible */ }

// Pendant le compte à rebours de maintenance, le bandeau se cache : un seul message à la fois.
export const announcementVisible = computed(() => phase.value !== "countdown" && announcements.value.length > 0 && closedSignature.value !== signature.value);

export function closeAnnouncements() {
  closedSignature.value = signature.value;
  try { sessionStorage.setItem(STORAGE_KEY, signature.value); } catch { /* ignore */ }
}

// Appelé à la connexion et à la déconnexion : le bandeau réapparaît.
export function resetAnnouncements() {
  closedSignature.value = "";
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
