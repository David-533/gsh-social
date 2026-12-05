// Vérifie que chaque source RSS des rubriques répond : npm run check-feeds
import { NEWS_TOPICS, fetchFeed } from "../src/Server/newsFeed.js";

let failures = 0;
for (const [topic, { label, urls }] of Object.entries(NEWS_TOPICS)) {
  for (const url of urls) {
    try {
      const xml = await fetchFeed(url);
      const count = (xml.match(/<(item|entry)[\s>]/g) ?? []).length;
      console.log(`OK   ${label.padEnd(11)} ${count} articles  ${url}`);
    } catch (error) {
      failures += 1;
      console.log(`KO   ${label.padEnd(11)} ${error.message}  ${url}`);
    }
  }
}
console.log(failures ? `\n${failures} source(s) en échec : la source de secours de la rubrique prendra le relais si elle existe.` : "\nToutes les sources répondent.");
