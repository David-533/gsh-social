import { welcome } from "../data/announcements.js";

// Couleurs proposées dans l'espace admin, avec l'exemple affiché en gris dans les champs.
export const COLORS = [
  { id: "vert", label: "Vert · Bienvenue", title: "Bienvenue sur Animecle !", text: "Ravi de te voir ici. Un souci ou une idée ? Écris au staff depuis les Paramètres." },
  { id: "bleu", label: "Bleu · Info", title: "Bon à savoir", text: "Pense à confirmer ton adresse e-mail pour pouvoir publier et écrire aux autres." },
  { id: "violet", label: "Violet · Nouveauté", title: "Nouveauté", text: "Tu peux maintenant bloquer un membre depuis son profil. Dis-nous ce que tu en penses !" },
  { id: "orange", label: "Orange · Maintenance", title: "Maintenance ce soir", text: "L’appli sera indisponible de 22 h à 23 h. Pense à envoyer tes messages avant." },
  { id: "rouge", label: "Rouge · Important", title: "Important", text: "Ne partage jamais ton mot de passe : le staff ne te le demandera pas." },
];

export const TITLE_MAX = 60;
export const TEXT_MAX = 200;

const pad = number => String(number).padStart(2, "0");
export const today = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// « live » : mise en ligne. « endsAt » (facultatif) : dernier jour d'affichage, inclus.
export const isOnline = (item, day = today()) => Boolean(item.live) && (!item.endsAt || item.endsAt >= day);

// Ce que voient les membres. docs = null tant que la base n'a pas répondu (on n'affiche rien).
// Aucune annonce enregistrée : le message de bienvenue reste affiché.
export function activeAnnouncements(docs, day = today()) {
  if (docs === null) return [];
  if (!docs.length) return [welcome];
  return docs.filter(item => isOnline(item, day)).slice(0, 1);
}

const time = item => item.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;

// Le message de bienvenue est dans le code : l'effacer de la base le ferait réapparaître. Quand l'admin le
// supprime, on l'enregistre donc arrêté, avec cette marque à la place de la date de fin.
export const DELETED = "supprime";

// Liste de l'espace admin : le message de bienvenue y reste (pour pouvoir le remettre) tant qu'il n'est pas supprimé.
export function adminList(docs, day = today()) {
  const saved = docs.find(item => item.id === welcome.id);
  const first = { ...welcome, ...saved, live: saved ? saved.live : !docs.length, builtIn: true };
  const others = docs.filter(item => item.id !== welcome.id).sort((left, right) => time(right) - time(left));
  const rows = saved?.endsAt === DELETED ? others : [...others, first];
  return rows.map(item => ({ ...item, online: isOnline(item, day) }));
}
