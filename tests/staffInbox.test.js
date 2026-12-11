import assert from "node:assert/strict";
import test from "node:test";
import { buildEntries, countUnread, filterEntries, sanctionState, suspensionProgress } from "../src/utils/staffInbox.js";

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

test("on peut répondre à une réponse ou à un message du staff, pas à une demande en attente", () => {
  const [waiting, answered, report] = buildEntries([
    { id: "w", category: "bug", message: "B", createdAt: at(1) },
    { id: "a", category: "question", message: "Q", reply: "Oui", replyAt: at(5), createdAt: at(2) },
    { id: "r", category: "report", message: "R", reply: "Merci", replyAt: at(9), createdAt: at(3) },
  ].reverse()).reverse();
  assert.equal(waiting.quote, "");
  assert.equal(answered.quote, "Oui");
  assert.equal(answered.replyCategory, "question");
  assert.equal(report.replyCategory, "other");
  const [message] = buildEntries([], [{ id: "m", text: "Bonjour", read: true, createdAt: at(1) }]);
  assert.equal(message.quote, "Bonjour");
  assert.equal(message.replyCategory, "other");
});

test("la réponse du membre reste dans la même conversation, une seule fois", () => {
  const base = { id: "a", category: "bug", message: "Bug", reply: "On regarde", replyAt: at(5), createdAt: at(1) };
  const [open] = buildEntries([base]);
  assert.equal(open.canReply, true);
  assert.equal(open.linked, true);
  const [replied] = buildEntries([{ ...base, memberReply: "Toujours pareil", memberReplyAt: at(8), status: "progress" }]);
  assert.equal(replied.canReply, false);
  assert.deepEqual(replied.thread.map(message => message.from), ["me", "staff", "me"]);
  assert.match(replied.waitNote, /Le staff te répondra/);
  assert.equal(replied.sort, 8);
  const [closed] = buildEntries([{ ...base, memberReply: "Toujours pareil", memberReplyAt: at(8), followUp: "Corrigé !", followUpAt: at(9), replySeen: false }]);
  assert.equal(closed.canReply, false);
  assert.deepEqual(closed.thread.map(message => message.from), ["me", "staff", "me", "staff"]);
  assert.equal(closed.unread, true);
  assert.equal(closed.waitNote, "");
});

test("après une demande d'infos du staff, le membre peut répondre à nouveau, une fois par demande", () => {
  const base = { id: "a", category: "bug", message: "Le bug apparaît ici", reply: "Merci", replyAt: null, memberReply: "Voilà", memberReplyAt: null, createdAt: null };
  const waitingStaff = buildEntries([base])[0];
  assert.equal(waitingStaff.canReply, false);
  assert.equal(waitingStaff.moreThread, null);
  const asked = buildEntries([{ ...base, more: [{ from: "staff", text: "Quel écran ?", at: 1000 }] }])[0];
  assert.equal(asked.canReply, true);
  assert.equal(asked.quote, "Quel écran ?");
  assert.equal(asked.thread.length, 4);
  const answered = buildEntries([{ ...base, more: [{ from: "staff", text: "Quel écran ?", at: 1000 }, { from: "me", text: "Le profil", at: 2000 }] }])[0];
  assert.equal(answered.canReply, false);
  assert.match(answered.snippet, /Ta réponse/);
  const closed = buildEntries([{ ...base, followUp: "Corrigé", more: [{ from: "staff", text: "Quel écran ?", at: 1000 }] }])[0];
  assert.equal(closed.canReply, false);
});

test("une explication close par le staff ne permet plus de répondre", () => {
  const base = { id: "x", category: "appeal", message: "Je suis désolé", createdAt: new Date(1), reply: "Merci", replyAt: new Date(2) };
  assert.equal(buildEntries([{ ...base, status: "progress" }])[0].canReply, true);
  const [closed] = buildEntries([{ ...base, status: "done" }]);
  assert.equal(closed.canReply, false);
  assert.match(closed.waitNote, /clos/);
});

test("une seule explication à la fois : pas de seconde depuis le message de sanction", () => {
  const sanctionMessage = [{ id: "m", kind: "suspend", text: "Compte suspendu", createdAt: new Date(3) }];
  const open = buildEntries([{ id: "x", category: "appeal", status: "progress", message: "…", createdAt: new Date(1) }], sanctionMessage);
  assert.equal(open.find(entry => entry.source === "message").canReply, false);
  const free = buildEntries([], sanctionMessage)[0];
  assert.equal(free.canReply, true);
  assert.equal(free.replyCategory, "appeal");
});

test("avancement d'une demande : envoyée, en discussion, terminée, quelle que soit la longueur", () => {
  const base = { id: "a", category: "bug", message: "Bug", createdAt: at(1) };
  const stageOf = extra => { const [entry] = buildEntries([{ ...base, ...extra }]); return [entry.stage, entry.stageLabel]; };
  assert.deepEqual(stageOf({ status: "new" }), [1, "En attente du staff"]);
  assert.deepEqual(stageOf({ status: "progress" }), [2, "Le staff s’en occupe"]);
  assert.deepEqual(stageOf({ status: "progress", reply: "R", replyAt: at(2) }), [2, "À toi de répondre"]);
  const long = Array.from({ length: 8 }, (_, i) => ({ from: i % 2 ? "me" : "staff", text: "x", at: 10 + i }));
  assert.deepEqual(stageOf({ status: "progress", reply: "R", memberReply: "M", more: long }), [2, "Le staff s’en occupe"]);
  assert.deepEqual(stageOf({ status: "done", reply: "R", followUp: "Fini" }), [3, "Terminée"]);
  assert.deepEqual(stageOf({ status: "done", reply: "R" }), [3, "Terminée"]);
});

test("réponses toutes prêtes : seulement sur un bug, quand c'est au membre de répondre", () => {
  const base = { id: "a", message: "M", reply: "R", replyAt: at(2), createdAt: at(1), status: "progress" };
  assert.equal(buildEntries([{ ...base, category: "bug" }])[0].quickReplies.length, 2);
  assert.equal(buildEntries([{ ...base, category: "question" }])[0].quickReplies.length, 0);
  assert.equal(buildEntries([{ ...base, category: "bug", memberReply: "ok" }])[0].quickReplies.length, 0);
});

test("suspension : jours restants et part écoulée", () => {
  const day = 86_400_000;
  const progress = suspensionProgress({ kind: "suspended", createdAt: at(day), until: at(31 * day) }, 2 * day);
  assert.equal(progress.days, 29);
  assert.ok(progress.done > 0.03 && progress.done < 0.04);
  assert.equal(suspensionProgress({ kind: "banned" }), null);
  assert.equal(suspensionProgress({ kind: "suspended", until: at(5) }, 10), null);
});
