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

// Un visiteur sans compte garde ses goûts sous « guest » ; à sa première connexion ils sont repris par son compte.
export const GUEST = "guest";

export const loadPrefs = uid => {
  currentUid = uid || GUEST;
  try {
    let stored = localStorage.getItem(storageKey(currentUid));
    if (!stored && currentUid !== GUEST) {
      const fromGuest = localStorage.getItem(storageKey(GUEST));
      if (fromGuest) { stored = fromGuest; localStorage.setItem(storageKey(currentUid), fromGuest); }
    }
    prefs.value = clean(JSON.parse(stored || "null"));
  } catch { prefs.value = { ...EMPTY }; }
  return prefs.value;
};

export const savePrefs = next => {
  prefs.value = clean({ ...prefs.value, ...next });
  try { localStorage.setItem(storageKey(currentUid), JSON.stringify(prefs.value)); } catch { /* stockage plein ou bloqué */ }
};

export const clearPrefs = uid => {
  try { localStorage.removeItem(storageKey(uid)); } catch { /* rien à effacer */ }
  if (uid === currentUid) prefs.value = { ...EMPTY };
};
