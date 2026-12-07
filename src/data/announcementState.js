import { computed, ref } from "vue";
import { announcements } from "./announcements";

const STORAGE_KEY = "cercle-announcements-closed";
export const announcementSignature = announcements.map(item => `${item.id}:${item.title}:${item.text}`).join("|");

const closed = ref(false);
try { closed.value = localStorage.getItem(STORAGE_KEY) === announcementSignature; } catch { /* stockage indisponible */ }

export const announcementVisible = computed(() => announcements.length > 0 && !closed.value);

export function closeAnnouncements() {
  closed.value = true;
  try { localStorage.setItem(STORAGE_KEY, announcementSignature); } catch { /* ignore */ }
}
