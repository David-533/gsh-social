import "dotenv/config";
import express from "express";
import cors from "cors";
import { loadNewsFeed, newsTopics } from "./newsFeed.js";

// Crée l'application Express
const app = express();
// Active CORS pour permettre les demandes cross-origin
app.use(cors());
// Ajoute le middleware pour parser les JSON
app.use(express.json());

const PORT = Number(process.env.PORT ?? 3001);

app.get("/api/news.xml", async (req, res) => {
  const topic = req.query.topic ?? "general";
  if (typeof topic !== "string" || !newsTopics.includes(topic)) {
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

export const server = app.listen(PORT, () => {
  console.log(`✅ Serveur social sur http://localhost:${PORT}`);
});
