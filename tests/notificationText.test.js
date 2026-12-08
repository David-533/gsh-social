import assert from "node:assert/strict";
import test from "node:test";
import { notificationRoute, notificationText, relativeTime } from "../src/utils/notificationText.js";

test("le texte dépend du type de notification", () => {
  assert.equal(notificationText({ type: "like" }), "a aimé ta publication");
  assert.equal(notificationText({ type: "comment", preview: "Superbe !" }), "a commenté : « Superbe ! »");
  assert.equal(notificationText({ type: "comment" }), "a commenté ta publication");
  assert.equal(notificationText({ type: "follow" }), "s’est abonné à toi");
  assert.equal(notificationText({ type: "group", groupName: "Copains" }), "t’a invité dans le groupe « Copains »");
});

test("chaque notification ouvre la bonne page", () => {
  assert.equal(notificationRoute({ type: "follow", actorId: "abc" }), "/profil/abc");
  assert.equal(notificationRoute({ type: "group" }), "/messages");
  assert.equal(notificationRoute({ type: "group", groupId: "g1" }), "/messages?group=g1");
  assert.equal(notificationRoute({ type: "like", surface: "feed" }), "/communaute");
  assert.equal(notificationRoute({ type: "comment", surface: "profile" }), "/profil");
  assert.equal(notificationRoute({ type: "like", surface: "feed", postId: "abc" }), "/communaute?post=abc");
  assert.equal(notificationRoute({ type: "comment", surface: "profile", postId: "x y" }), "/profil?post=x%20y");
});

test("les dates sont relatives", () => {
  const now = Date.UTC(2026, 0, 10, 12, 0, 0);
  assert.equal(relativeTime(now - 20_000, now), "à l’instant");
  assert.equal(relativeTime(now - 5 * 60_000, now), "il y a 5 min");
  assert.equal(relativeTime(now - 3 * 3_600_000, now), "il y a 3 h");
  assert.equal(relativeTime(now - 30 * 3_600_000, now), "hier");
  assert.equal(relativeTime(now - 3 * 86_400_000, now), "il y a 3 j");
  assert.equal(relativeTime(undefined, now), "à l’instant");
});
