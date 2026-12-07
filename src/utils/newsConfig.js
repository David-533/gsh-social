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
