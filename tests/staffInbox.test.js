import assert from "node:assert/strict";
import test from "node:test";
import { buildEntries, countUnread, filterEntries, sanctionState } from "../src/utils/staffInbox.js";

const at = ms => ({ toMillis: () => ms });

test("demandes et messages du staff sont classés du plus récent au plus ancien", () => {
  const entries = buildEntries(
    [{ id: "r1", category: "bug", message: "Ça plante", createdAt: at(1000) }, { id: "r2", category: "question", message: "Q", reply: "R", replyAt: at(5000), replySeen: false, createdAt: at(2000) }],
    [{ id: "m1", text: "Merci", read: true, createdAt: at(3000) }],
  );
  assert.deepEqual(entries.map(entry => entry.key), ["request:r2", "message:m1", "request:r1"]);
});

test("une demande sans réponse attend, une réponse non vue est non lue", () => {
  const [answered, waiting] = buildEntries([
    { id: "a", category: "question", message: "Q", reply: "Oui", replyAt: at(9), replySeen: false, createdAt: at(1) },
    { id: "b", category: "bug", message: "B", createdAt: at(2) },
  ]);
  assert.equal(answered.unread, true);
  assert.equal(answered.thread.length, 2);
  assert.equal(waiting.waiting, true);
  assert.equal(waiting.unread, false);
  assert.equal(waiting.snippet, "En attente de réponse");
});

test("un message avec un type de sanction va dans l'onglet Sanctions", () => {
  const entries = buildEntries([], [
    { id: "1", kind: "suspend", text: "Suspendu", read: false, createdAt: at(2) },
    { id: "2", text: "Merci", read: false, createdAt: at(1) },
  ]);
  assert.equal(filterEntries(entries, "sanction").length, 1);
  assert.equal(filterEntries(entries, "sanction")[0].title, "Suspension");
  assert.equal(filterEntries(entries, "staff").length, 1);
  assert.equal(filterEntries(entries, "all").length, 2);
  assert.equal(countUnread(entries, "all"), 2);
  assert.equal(countUnread(entries, "sanction"), 1);
});

test("l'état du compte : suspension en cours, expirée, bannissement, rien", () => {
  const now = 10_000;
  assert.equal(sanctionState(null, now), null);
  assert.equal(sanctionState({ kind: "suspended", until: at(5_000) }, now), null);
  assert.match(sanctionState({ kind: "suspended", until: at(99_999_999_999) }, now), /suspendu jusqu’au/);
  assert.match(sanctionState({ kind: "banned" }, now), /banni/);
});
