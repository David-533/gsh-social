// Télécharge tous les flux RSS dans public/news/<id>.xml pour que le site statique
// (GitHub Pages, sans serveur Express) puisse les servir depuis son propre domaine.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadNewsFeed, newsTopics } from "../src/Server/newsFeed.js";

const outputDirectory = fileURLToPath(new URL("../public/news/", import.meta.url));
await mkdir(outputDirectory, { recursive: true });

const results = await Promise.allSettled(newsTopics.map(async topic => {
  const xml = await loadNewsFeed(topic);
  await writeFile(`${outputDirectory}${topic}.xml`, xml, "utf8");
}));

results.forEach((result, index) => {
  if (result.status === "rejected") console.warn(`Flux ignoré : ${newsTopics[index]} (${result.reason?.message})`);
});
console.log(`${results.filter(result => result.status === "fulfilled").length}/${newsTopics.length} flux enregistrés.`);
