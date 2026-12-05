import test from "node:test";
import assert from "node:assert/strict";
import { classifyPostTopic } from "../src/utils/postTopic.js";

test("entertainment posts are sorted into their topic", () => {
  assert.equal(classifyPostTopic("Quelqu’un a testé le nouveau Zelda ?"), "jeux");
  assert.equal(classifyPostTopic("Grosse game sur Brawl Stars hier soir, on monte en ranked"), "jeux");
  assert.equal(classifyPostTopic("Quel match du PSG ce soir !"), "sports");
  assert.equal(classifyPostTopic("Ma recette de gâteau au chocolat 🍫"), "cuisine");
  assert.equal(classifyPostTopic("J’ai enfin fini mon appli en Vue avec Firebase"), "tech");
  assert.equal(classifyPostTopic("Vous avez vu le dernier film de Nolan au cinéma ?"), "culture");
  assert.equal(classifyPostTopic("La NASA a lancé une nouvelle fusée vers la Lune"), "sciences");
});

test("other posts stay in the news column", () => {
  assert.equal(classifyPostTopic("Grève des transports demain, pensez à vous organiser"), "news");
  assert.equal(classifyPostTopic("Bonne journée à tous !"), "news");
  assert.equal(classifyPostTopic(""), "news");
  assert.equal(classifyPostTopic(undefined), "news");
});

test("whole words only, accents and plurals handled", () => {
  assert.equal(classifyPostTopic("Je suis épuisé, journée longue"), "news", "« jeu » ne doit pas matcher dans « journée »");
  assert.equal(classifyPostTopic("Deux nouveaux jeux vidéo à tester"), "jeux");
  assert.equal(classifyPostTopic("Soirée crêpes avec les potes"), "cuisine");
  assert.equal(classifyPostTopic("Il a donné son point de vue en mars"), "news");
});
