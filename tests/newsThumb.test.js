import assert from "node:assert/strict";
import test from "node:test";
import { newsThumb, shiftHue } from "../src/utils/newsThumb.js";

test("une même vignette pour un même article, des variantes pour des articles différents", () => {
  const a = newsThumb("tech", "Google Workspace passe aux agents");
  assert.deepEqual(newsThumb("tech", "Google Workspace passe aux agents"), a);
  const b = newsThumb("tech", "Samsung lance un nouveau Galaxy S26");
  assert.notEqual(a.background + a.deco, b.background + b.deco);
  assert.equal(a.icon, b.icon);
});

test("un thème inconnu garde une vignette par défaut", () => {
  const thumb = newsThumb("inconnu", "Un titre");
  assert.match(thumb.background, /linear-gradient/);
  assert.ok(thumb.icon.length > 0);
});

test("shiftHue renvoie une couleur hsl", () => {
  assert.match(shiftHue("#2f6b8a", 8), /^hsl\(\d+ \d+% \d+%\)$/);
});
