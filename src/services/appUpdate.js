import { ref } from "vue";
import { reloadUrl } from "../utils/reloadUrl.js";

// L'appli compare son numéro de version (le commit envoyé sur GitHub) à celui publié dans version.json.
// Ce numéro ne change pas quand le site est reconstruit seulement pour rafraîchir les actualités.
const CURRENT = __APP_VERSION__;
const CHECK_EVERY = 15 * 60 * 1000;
const DONE_KEY = "sio:updated-to";

export const updateAvailable = ref(false);
export const updateDismissed = ref(false);
let latest = "";
let timer = null;

async function check() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const { version } = await response.json();
    if (!version) return;
    latest = version;
    updateAvailable.value = version !== CURRENT;
  } catch { /* hors ligne : on réessaiera plus tard */ }
}

const onVisible = () => {
  if (document.visibilityState !== "visible") return;
  updateDismissed.value = false;
  check();
};

export function watchForUpdate() {
  if (import.meta.env.DEV || timer) return;
  check();
  timer = setInterval(check, CHECK_EVERY);
  document.addEventListener("visibilitychange", onVisible);
  // Sur ordinateur, revenir sur la fenêtre ne change pas toujours la visibilité de l’onglet.
  window.addEventListener("focus", check);
}

export async function applyUpdate() {
  try { sessionStorage.setItem(DONE_KEY, latest); } catch { /* stockage indisponible */ }
  // Rafraîchit la page d'accueil gardée en mémoire, pour que la prochaine ouverture soit aussi à jour.
  try { await fetch(import.meta.env.BASE_URL, { cache: "reload" }); } catch { /* hors ligne */ }
  window.location.replace(reloadUrl(window.location, import.meta.env.BASE_URL, latest));
}

// Vrai une seule fois, juste après une mise à jour réussie.
export function consumeUpdatedNotice() {
  try {
    const target = sessionStorage.getItem(DONE_KEY);
    if (!target) return false;
    sessionStorage.removeItem(DONE_KEY);
    return target === CURRENT;
  } catch {
    return false;
  }
}
