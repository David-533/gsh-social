// Goûts du membre (genres, façon de regarder, lecture) : gardés sur l'appareil, par compte.
// Rien n'est envoyé à un serveur : ils servent seulement à choisir ce qu'on propose sur l'accueil.
import { ref } from "vue";

const EMPTY = { genres: [], how: [], reads: [], done: false };
// Vrai tant que les questions du début sont affichées : le menu reste caché.
export const onboardingOpen = ref(false);

export const prefs = ref({ ...EMPTY });
let currentUid = "";

const storageKey = uid => `sio:${uid}:prefs`;

const clean = value => ({
  genres: Array.isArray(value?.genres) ? value.genres.filter(item => typeof item === "string").slice(0, 30) : [],
  how: Array.isArray(value?.how) ? value.how.filter(item => typeof item === "string").slice(0, 8) : [],
  reads: Array.isArray(value?.reads) ? value.reads.filter(item => typeof item === "string").slice(0, 8) : [],
  done: value?.done === true,
});

export const loadPrefs = uid => {
  currentUid = uid || "";
  if (!currentUid) { prefs.value = { ...EMPTY }; return prefs.value; }
  try { prefs.value = clean(JSON.parse(localStorage.getItem(storageKey(currentUid)) || "null")); }
  catch { prefs.value = { ...EMPTY }; }
  return prefs.value;
};

export const savePrefs = next => {
  prefs.value = clean({ ...prefs.value, ...next });
  if (!currentUid) return;
  try { localStorage.setItem(storageKey(currentUid), JSON.stringify(prefs.value)); } catch { /* stockage plein ou bloqué */ }
};

export const clearPrefs = uid => {
  try { localStorage.removeItem(storageKey(uid)); } catch { /* rien à effacer */ }
  if (uid === currentUid) prefs.value = { ...EMPTY };
};
