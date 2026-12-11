import { ref } from "vue";
import { reloadUrl } from "../utils/reloadUrl.js";

// L'appli compare son numéro de version (le commit envoyé sur GitHub) à celui publié dans version.json.
// Ce numéro ne change pas quand le site est reconstruit seulement pour rafraîchir les actualités.
const CURRENT = __APP_VERSION__;
// Appli ouverte à l’écran : on regarde toutes les 30 secondes, pour que la pastille arrive sans fermer l’appli.
const CHECK_EVERY = 30 * 1000;
const SEEN_KEY = "sio:app-version";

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
    // Une version encore plus récente réaffiche la pastille, même si la précédente avait été laissée de côté.
    if (latest && version !== latest) updateDismissed.value = false;
    latest = version;
    updateAvailable.value = version !== CURRENT;
  } catch { /* hors ligne : on réessaiera plus tard */ }
}

// Vérification demandée tout de suite, sans attendre le prochain passage.
export const checkForUpdate = () => { if (!import.meta.env.DEV) check(); };

const onVisible = () => {
  if (document.visibilityState !== "visible") return;
  updateDismissed.value = false;
  check();
};

export function watchForUpdate() {
  if (import.meta.env.DEV || timer) return;
  check();
  timer = setInterval(() => { if (document.visibilityState === "visible") check(); }, CHECK_EVERY);
  document.addEventListener("visibilitychange", onVisible);
  // Sur ordinateur, revenir sur la fenêtre ne change pas toujours la visibilité de l’onglet.
  window.addEventListener("focus", check);
  // Sur téléphone, l’appli remise au premier plan ou le réseau retrouvé ne passent pas toujours par les deux précédents.
  window.addEventListener("pageshow", check);
  window.addEventListener("online", check);
}

export async function applyUpdate() {
  // Rafraîchit la page d'accueil gardée en mémoire, pour que la prochaine ouverture soit aussi à jour.
  try { await fetch(import.meta.env.BASE_URL, { cache: "reload" }); } catch { /* hors ligne */ }
  window.location.replace(reloadUrl(window.location, import.meta.env.BASE_URL, latest));
}

// Vrai une seule fois quand l'appli tourne sur une version plus récente que la dernière vue sur cet appareil :
// après le bouton, après une actualisation à la main ou à la réouverture.
export function consumeUpdatedNotice() {
  if (import.meta.env.DEV) return false;
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    localStorage.setItem(SEEN_KEY, CURRENT);
    return Boolean(seen) && seen !== CURRENT;
  } catch {
    return false;
  }
}
