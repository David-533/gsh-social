// Chaque thème regroupe un ou plusieurs flux (ids = clés de src/Server/newsFeed.js).
export const feedSources = Object.freeze({
  general: "France 24", france: "France 24", europe: "France 24", eco: "France 24", culture: "France 24",
  "lm-international": "Le Monde", "lm-politique": "Le Monde", "lm-economie": "Le Monde", "lm-societe": "Le Monde",
  "lm-planete": "Le Monde", "lm-sante": "Le Monde", "lm-sciences": "Le Monde", "lm-pixels": "Le Monde",
  "lm-arts": "Le Monde", "lm-musiques": "Le Monde", "lm-livres": "Le Monde", "lm-cinema": "Le Monde",
  "lm-sport": "Le Monde", "lm-jeux": "Le Monde", "lm-gastronomie": "Le Monde", "lm-styles": "Le Monde",
  "lm-voyage": "Le Monde",
  tech: "Numerama", frandroid: "Frandroid", "01net": "01net", jeux: "jeuxvideo.com", gamekult: "Gamekult",
  jdg: "Journal du Geek", cinema: "AlloCiné", ecranlarge: "Écran Large", sciav: "Sciences et Avenir",
});

export const newsThemes = [
  { id: "une", label: "À la une", feeds: ["general"] },
  { id: "france", label: "France", feeds: ["france"] },
  { id: "monde", label: "Monde", feeds: ["lm-international", "europe"] },
  { id: "politique", label: "Politique", feeds: ["lm-politique"] },
  { id: "economie", label: "Économie", feeds: ["lm-economie", "eco"] },
  { id: "societe", label: "Société", feeds: ["lm-societe"] },
  { id: "planete", label: "Planète", feeds: ["lm-planete"] },
  { id: "sante", label: "Santé", feeds: ["lm-sante"] },
  { id: "sciences", label: "Sciences", feeds: ["lm-sciences", "sciav"] },
  { id: "tech", label: "Tech", feeds: ["tech", "frandroid", "01net", "lm-pixels"] },
];

export const entertainmentThemes = [
  { id: "jeux", label: "Jeux vidéo", feeds: ["jeux", "gamekult", "jdg", "lm-jeux"] },
  { id: "cinema", label: "Cinéma", feeds: ["cinema", "ecranlarge", "lm-cinema"] },
  { id: "culture", label: "Culture", feeds: ["culture", "lm-arts"] },
  { id: "musique", label: "Musique", feeds: ["lm-musiques"] },
  { id: "livres", label: "Livres", feeds: ["lm-livres"] },
  { id: "sport", label: "Sport", feeds: ["lm-sport"] },
  { id: "cuisine", label: "Cuisine", feeds: ["lm-gastronomie"] },
  { id: "mode", label: "Mode", feeds: ["lm-styles"] },
  { id: "voyage", label: "Voyage", feeds: ["lm-voyage"] },
];

// Vignette dessinée de chaque thème (à la place des photos des articles : aucun droit d'image à vérifier).
// `icon` : tracés d'une icône 24 x 24 (trait blanc), `from` / `to` : dégradé de fond.
const visual = (from, to, icon) => ({ from, to, icon });
export const themeVisuals = {
  une: visual("#d08a2e", "#7a4310", '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  france: visual("#3d63b0", "#1c2f66", '<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>'),
  monde: visual("#2f6b8a", "#1d3f57", '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  politique: visual("#7a5a9e", "#3f2a63", '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'),
  economie: visual("#3d8f6d", "#1b4a38", '<path d="M3 17l6-6 4 4 7-8M15 7h5v5"/>'),
  societe: visual("#b0618a", "#5f2547", '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.4"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5M15 15.2c3 0 6 1.2 6 4.8"/>'),
  planete: visual("#4f9a3f", "#235019", '<path d="M5 19C5 10 11 5 20 4c0 9-5 15-14 15zM5 19c3-5 6-8 10-10"/>'),
  sante: visual("#3aa59a", "#1b5d57", '<path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>'),
  sciences: visual("#4a7fc4", "#1f3e75", '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M8 15h8"/>'),
  tech: visual("#5b63c9", "#2d3280", '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 18h2"/>'),
  jeux: visual("#3f8f5b", "#1c4a30", '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5M16 11h.01M18.5 13.5h.01"/>'),
  cinema: visual("#a8465a", "#5a1f33", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M8 5l2 4M14 5l2 4"/>'),
  culture: visual("#c46a3a", "#6b3014", '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.5-1.5-1.7-1.5-3.2 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4c0-4.2-4-7.4-9-7.4z"/><path d="M7.5 11h.01M10 7.5h.01M15 8h.01"/>'),
  musique: visual("#9a4fc4", "#4a1f6b", '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
  livres: visual("#8a6a3f", "#4a3516", '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6"/>'),
  sport: visual("#d08a2e", "#8a4d10", '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>'),
  cuisine: visual("#c4553a", "#661f10", '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 3c-2 2-3 5-3 8h3v10"/>'),
  mode: visual("#c44f8a", "#661f45", '<path d="M12 6a2 2 0 1 0-2-2M12 6v2l9 6a1.5 1.5 0 0 1-.8 2.7H3.8A1.5 1.5 0 0 1 3 14l9-6"/>'),
  voyage: visual("#2f8fa8", "#14475a", '<path d="M3 13l18-9-4 17-5-6-4 3 1-5z"/>'),
};
export const defaultVisual = themeVisuals.monde;
