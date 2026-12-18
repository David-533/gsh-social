// Visiteur sans compte : il peut parcourir l'accueil, mais rejoindre un cercle, écrire, le profil et les messages
// demandent un compte. On ouvre alors un petit panneau (AccountSheet) qui explique pourquoi.
import { ref } from "vue";

// { reason: texte affiché, next: page où revenir après la connexion } ou null (fermé).
export const accountAsk = ref(null);

export const askAccount = (reason, next = "/home") => { accountAsk.value = { reason, next }; };
export const closeAccountAsk = () => { accountAsk.value = null; };

// Page où revenir après connexion : seulement un chemin interne (jamais un autre site).
export const safeNext = value => {
  const text = Array.isArray(value) ? value[0] : value;
  if (typeof text !== "string" || !text.startsWith("/") || text.startsWith("//") || /^\/(login|inscription)(\/|\?|$)/.test(text)) return "/home";
  return text;
};
