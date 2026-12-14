import test from "node:test";
import assert from "node:assert/strict";
import { expandSearch, normalize } from "../src/utils/frenchTitles.js";

test("normalize enlève les accents et la ponctuation", () => {
  assert.equal(normalize("L’Attaque des Titans !"), "l attaque des titans");
  assert.equal(normalize("Détective   Conan"), "detective conan");
});

test("un titre français connu est relié au titre japonais", () => {
  assert.deepEqual(expandSearch("Détective Conan"), ["Meitantei Conan", "Détective Conan"]);
  assert.equal(expandSearch("le garçon et le héron")[0], "Kimitachi wa Dou Ikiru ka");
  assert.equal(expandSearch("Demon Slayer")[0], "Kimetsu no Yaiba");
});

test("pendant la frappe, le début d'un titre connu suffit", () => {
  assert.equal(expandSearch("détective co")[0], "Meitantei Conan");
  assert.equal(expandSearch("demo")[0], "Kimetsu no Yaiba");
});

test("un titre inconnu reste tel quel", () => {
  assert.deepEqual(expandSearch("Frieren"), ["Frieren"]);
  assert.deepEqual(expandSearch("  "), []);
});

test("jamais plus de trois termes", () => {
  assert.ok(expandSearch("les c").length <= 3);
});
