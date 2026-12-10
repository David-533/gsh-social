import test from "node:test";
import assert from "node:assert/strict";
import { activeAnnouncements, adminList } from "../src/utils/announcements.js";

const day = "2026-12-09";

test("sans aucune annonce enregistrée, le message de bienvenue reste affiché", () => {
  assert.equal(activeAnnouncements([], day)[0].id, "bienvenue");
  assert.deepEqual(activeAnnouncements(null, day), []);
});

test("seule une annonce en ligne et non expirée s'affiche", () => {
  const docs = [
    { id: "a", live: false },
    { id: "b", live: true, endsAt: "2026-12-08" },
    { id: "c", live: true, endsAt: day },
  ];
  assert.deepEqual(activeAnnouncements(docs, day).map(item => item.id), ["c"]);
  assert.deepEqual(activeAnnouncements([{ id: "a", live: false }], day), []);
});

test("le message de bienvenue reste dans la liste admin pour être remis", () => {
  const list = adminList([{ id: "a", live: true }], day);
  assert.deepEqual(list.map(item => item.id), ["a", "bienvenue"]);
  assert.equal(list[1].online, false);
  assert.equal(adminList([], day)[0].online, true);
});

test("le message de bienvenue supprimé ne revient ni dans la liste ni chez les membres", () => {
  const docs = [{ id: "bienvenue", live: false, endsAt: "supprime" }];
  assert.deepEqual(adminList(docs, day), []);
  assert.deepEqual(activeAnnouncements(docs, day), []);
});
