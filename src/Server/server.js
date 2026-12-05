import "dotenv/config";
import express from "express";
import cors from "cors";
import { loadNewsFeed } from "./newsFeed.js";
import { findCommonsImage } from "./commonsImages.js";

// Crée l'application Express
const app = express();
// Active CORS pour permettre les demandes cross-origin
app.use(cors());
// Ajoute le middleware pour parser les JSON
app.use(express.json());

const PORT = Number(process.env.PORT ?? 3001);

// ✅ Stockage simple de l'utilisateur connecté (en mémoire, pas de base de données)
let connectedUser = null;

/**
 * Endpoint POST /api/login
 * Marque un utilisateur comme connecté
 * Récupère le nom d'utilisateur depuis le body de la requête
 */
app.post("/api/login", (req, res) => {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({ error: "Nom d'utilisateur manquant" });
  }

  // Enregistre l'utilisateur avec l'heure de connexion
  connectedUser = {
    name: username,
    connectedAt: new Date().toISOString()
  };

  console.log("✅ Utilisateur connecté :", connectedUser);

  res.json({ success: true, user: connectedUser });
});

/**
 * Endpoint GET /api/user
 * Vérifie si un utilisateur est actuellement connecté
 */
app.get("/api/user", (req, res) => {
  if (!connectedUser) {
    return res.json({ connected: false });
  }

  res.json({
    connected: true,
    user: connectedUser
  });
});

app.get("/api/news.xml", async (req, res) => {
  const topic = req.query.topic ?? "general";
  if (typeof topic !== "string" || !["general", "culture", "sports"].includes(topic)) {
    return res.status(400).type("text/plain").send("Rubrique inconnue");
  }
  try {
    const feed = await loadNewsFeed(topic);
    res.set({ "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }).send(feed);
  } catch (error) {
    console.error("News feed unavailable:", error.message);
    res.status(503).type("text/plain").send("Actualités indisponibles");
  }
});

/**
 * Endpoint GET /api/commons-image?title=...
 * Illustration Wikimedia Commons libre de droits et en rapport avec le titre de l'article.
 * Renvoie { image: null } quand aucune image fiable n'est trouvée.
 */
app.get("/api/commons-image", async (req, res) => {
  const { title } = req.query;
  if (typeof title !== "string" || !title.trim() || title.length > 300) {
    return res.status(400).json({ error: "Titre invalide" });
  }
  try {
    const image = await findCommonsImage(title);
    res.set({ "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" }).json({ image });
  } catch (error) {
    console.error("Commons image unavailable:", error.message);
    res.status(503).json({ image: null });
  }
});

export const server = app.listen(PORT, () => {
  console.log(`✅ Serveur social sur http://localhost:${PORT}`);
});
