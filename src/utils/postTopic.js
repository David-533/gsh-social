// Classe automatiquement une publication de la communauté d'après son texte.
// Renvoie l'id d'une rubrique Divertissement (culture, sports, tech, jeux, cuisine, sciences)
// ou "news" (colonne Actualité) quand aucun sujet de divertissement n'est reconnu.

export const ENTERTAINMENT_TOPIC_IDS = ["culture", "sports", "tech", "jeux", "cuisine", "sciences"];

// Mots et expressions sans accents, en minuscules. Le pluriel en s/x est reconnu automatiquement.
// Les mots trop ambigus en français (« son », « vue », « mars », « chef »…) sont volontairement absents.
const TOPIC_KEYWORDS = {
  jeux: [
    "jeu video", "jeux video", "jeu", "game", "gaming", "gamer", "gameplay", "console", "manette", "playstation", "ps4", "ps5",
    "xbox", "nintendo", "switch", "steam", "zelda", "mario", "pokemon", "fortnite", "minecraft", "roblox", "gta",
    "valorant", "league of legends", "brawl stars", "clash royale", "call of duty", "fifa", "ea fc", "elden ring",
    "among us", "esport", "twitch", "speedrun", "rpg", "fps", "ranked", "skin",
  ],
  sports: [
    "sport", "foot", "football", "match", "ligue 1", "ligue des champions", "champions league", "psg", "basket",
    "nba", "tennis", "rugby", "handball", "volley", "f1", "formule 1", "velo", "cyclisme", "tour de france",
    "marathon", "footing", "running", "muscu", "musculation", "salle de sport", "fitness", "boxe", "mma", "judo",
    "natation", "ski", "olympique", "coupe du monde", "mbappe", "entrainement", "stade", "supporter",
  ],
  cuisine: [
    "cuisine", "cuisiner", "recette", "gateau", "patisserie", "dessert", "chocolat", "pizza", "burger", "sushi",
    "pates", "crepe", "brunch", "repas", "diner", "dejeuner", "restaurant", "resto", "boulangerie", "miam",
    "four", "ingredient", "plat", "manger", "gastronomie", "barbecue", "tacos", "kebab",
  ],
  tech: [
    "tech", "techno", "technologie", "iphone", "android", "smartphone", "telephone", "ordi", "ordinateur", "pc",
    "mac", "appli", "application", "app", "code", "coder", "coding", "developpeur", "dev", "javascript", "python",
    "vuejs", "react", "node", "html", "css", "ia", "intelligence artificielle", "chatgpt", "claude", "gemini",
    "apple", "samsung", "google", "microsoft", "windows", "linux", "bug", "wifi", "gpu", "nvidia", "robot",
    "github", "firebase", "site web", "logiciel",
  ],
  culture: [
    "film", "cinema", "serie", "netflix", "disney", "musique", "album", "concert", "chanson", "clip",
    "rap", "rappeur", "spotify", "livre", "roman", "lecture", "manga", "anime", "bd", "expo", "exposition",
    "musee", "theatre", "artiste", "festival", "dessin", "peinture", "danse", "acteur", "actrice",
  ],
  sciences: [
    "science", "scientifique", "espace", "nasa", "esa", "planete", "astronomie", "astronaute", "fusee", "etoile",
    "galaxie", "lune", "biologie", "physique", "chimie", "decouverte", "dinosaure",
    "telescope", "satellite", "adn", "cerveau",
  ],
};

// Ordre utilisé en cas d'égalité : le sujet le plus spécifique d'abord.
const PRIORITY = ["jeux", "cuisine", "sports", "sciences", "tech", "culture"];

export function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function countMatches(normalized, keywords) {
  const padded = ` ${normalized} `;
  let count = 0;
  for (const keyword of keywords) {
    if (padded.includes(` ${keyword} `) || padded.includes(` ${keyword}s `) || padded.includes(` ${keyword}x `)) count += 1;
  }
  return count;
}

export function classifyPostTopic(text) {
  const normalized = normalizeText(text);
  if (!normalized) return "news";
  let best = "news";
  let bestScore = 0;
  for (const topic of PRIORITY) {
    const score = countMatches(normalized, TOPIC_KEYWORDS[topic]);
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
}
