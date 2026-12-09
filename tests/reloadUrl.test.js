import test from "node:test";
import assert from "node:assert/strict";
import { reloadUrl } from "../src/utils/reloadUrl.js";

// Même traduction que le script de index.html.
const restore = url => {
  const l = new URL(url, "https://example.test");
  const decoded = l.search.slice(1).split("&").map(part => part.replace(/~and~/g, "&")).join("?");
  return l.pathname.slice(0, -1) + decoded + l.hash;
};

const base = "/gsh-social/";

test("recharge la même page avec un paramètre de version", () => {
  const url = reloadUrl({ pathname: "/gsh-social/parametres" }, base, "abc123");
  assert.equal(restore(url), "/gsh-social/parametres?maj=abc123");
});

test("garde les paramètres de la page et remplace l'ancien maj", () => {
  const url = reloadUrl({ pathname: "/gsh-social/messages", search: "?to=u1&maj=old" }, base, "new");
  assert.equal(restore(url), "/gsh-social/messages?to=u1&maj=new");
});

test("fonctionne depuis l'accueil de l'appli", () => {
  assert.equal(restore(reloadUrl({ pathname: "/gsh-social/" }, base, "v2")), "/gsh-social/?maj=v2");
});
