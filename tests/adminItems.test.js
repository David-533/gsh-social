import assert from "node:assert/strict";
import test from "node:test";
import { buildPeople, countNew, firstSectionToHandle, formatAdminDate, matchesFilter, reportItem, supportItem } from "../src/utils/adminItems.js";

const now = new Date(2026, 5, 10, 15, 0);

test("un message du staff est classé selon son sujet", () => {
  assert.equal(supportItem({ id: "a", category: "bug", message: "x" }, now).section, "Bug");
  assert.equal(supportItem({ id: "a", category: "question" }, now).section, "Question");
  assert.equal(supportItem({ id: "a", category: "report" }, now).section, "Signalements");
  assert.equal(supportItem({ id: "a", category: "other" }, now).section, "Autre");
  assert.equal(supportItem({ id: "a", category: "inconnu" }, now).section, "Autre");
});

test("un document sans statut est nouveau", () => {
  assert.equal(supportItem({ id: "a", category: "bug" }, now).status, "new");
  assert.equal(supportItem({ id: "a", category: "bug", status: "done" }, now).status, "done");
  assert.equal(supportItem({ id: "a", category: "bug", status: "n'importe quoi" }, now).status, "new");
});

test("un signalement montre le signalé, qui signale et le motif", () => {
  const item = reportItem(
    { id: "r", targetType: "post", targetOwnerId: "u1", reporterId: "u2", reason: "inapproprie", details: "Insultes" },
    { u1: "Karim", u2: "Inès" },
    now,
  );
  assert.equal(item.section, "Signalements");
  assert.equal(item.category, "Publication");
  assert.equal(item.pseudo, "Signalé : Karim");
  assert.equal(item.email, "Signalé par Inès");
  assert.equal(item.text, "Motif : contenu inapproprié. Précisions : « Insultes »");
  assert.equal(item.userId, "u1");
});

test("un signalement sans pseudo connu ni précisions reste lisible", () => {
  const item = reportItem({ id: "r", targetType: "profile", targetOwnerId: "u1", reporterId: "u2", reason: "spam", details: "" }, {}, now);
  assert.equal(item.pseudo, "Signalé : un membre");
  assert.equal(item.text, "Motif : spam.");
  assert.equal(item.category, "Profil");
});

test("les dates sont lisibles", () => {
  assert.match(formatAdminDate(new Date(2026, 5, 10, 9, 5), now), /^Aujourd’hui, 09:05$/);
  assert.match(formatAdminDate(new Date(2026, 5, 9, 21, 40), now), /^Hier, 21:40$/);
  assert.match(formatAdminDate(new Date(2026, 5, 1, 8, 0), now), /^1 juin/);
  assert.equal(formatAdminDate(undefined, now), "À l’instant");
});

test("le compteur ne compte que les nouveaux d'une section", () => {
  const items = [
    { section: "Bug", status: "new" }, { section: "Bug", status: "done" },
    { section: "Bug", status: "progress" }, { section: "Autre", status: "new" },
  ];
  assert.equal(countNew(items, "Bug"), 1);
  assert.equal(countNew(items, "Autre"), 1);
  assert.equal(countNew(items, "Question"), 0);
});

test("la réponse du staff est reprise dans le message", () => {
  const item = supportItem({ id: "a", category: "question", reply: "Voilà la réponse.", replyAt: new Date(2026, 5, 10, 9, 5) }, now);
  assert.equal(item.reply, "Voilà la réponse.");
  assert.equal(item.replyDate, "Aujourd’hui, 09:05");
  assert.equal(supportItem({ id: "b", category: "bug" }, now).reply, "");
  const followed = supportItem({ id: "c", category: "bug", reply: "On regarde.", followUp: "C’est corrigé.", followUpAt: new Date(2026, 5, 10, 9, 30) }, now);
  assert.equal(followed.followUp, "C’est corrigé.");
  assert.equal(followed.followUpDate, "Aujourd’hui, 09:30");
  assert.equal(supportItem({ id: "d", category: "bug" }, now).followUp, "");
});

test("un signalement garde de quoi renvoyer vers le contenu et prévenir les deux personnes", () => {
  const item = reportItem(
    { id: "r", targetType: "post", targetId: "p1", targetOwnerId: "u1", reporterId: "u2", reason: "spam", reporterNotified: true },
    { u1: "Karim", u2: "Inès" },
    now,
  );
  assert.equal(item.targetType, "post");
  assert.equal(item.targetId, "p1");
  assert.equal(item.reporterId, "u2");
  assert.equal(item.reporterName, "Inès");
  assert.equal(item.targetName, "Karim");
  assert.equal(item.reporterNotified, true);
  assert.equal(item.targetNotified, false);
});

test("le pseudo de la personne concernée est repris dans le message", () => {
  assert.equal(supportItem({ id: "a", category: "report", aboutPseudo: "Karim" }, now).aboutPseudo, "Karim");
  assert.equal(supportItem({ id: "b", category: "report" }, now).aboutPseudo, "");
});

test("les captures d'écran jointes sont reprises (3 au maximum, liens seulement)", () => {
  const urls = ["https://res.cloudinary.com/x/a.jpg", "https://res.cloudinary.com/x/b.jpg", "https://res.cloudinary.com/x/c.jpg", "https://res.cloudinary.com/x/d.jpg"];
  assert.equal(supportItem({ id: "a", category: "bug", screenshots: urls }, now).screenshots.length, 3);
  assert.deepEqual(supportItem({ id: "b", category: "bug" }, now).screenshots, []);
  assert.deepEqual(supportItem({ id: "c", category: "bug", screenshots: [42, null] }, now).screenshots, []);
});

test("un signalement a les mêmes champs d'affichage qu'un message (pas de plantage à l'ouverture)", () => {
  const item = reportItem({ id: "r", targetType: "post", targetId: "p", targetOwnerId: "u1", reporterId: "u2", reason: "spam" }, {}, now);
  assert.deepEqual(item.screenshots, []);
  assert.equal(item.aboutPseudo, "");
  assert.equal(item.reply, "");
});

test("une réponse du membre à traiter compte comme nouveau dans la section", () => {
  const replied = supportItem({ id: "r", category: "bug", status: "progress", reply: "On regarde", memberReply: "Toujours pareil", memberReplyAt: new Date(2026, 5, 10, 9, 40) }, now);
  assert.equal(replied.memberReply, "Toujours pareil");
  assert.equal(replied.memberReplyDate, "Aujourd’hui, 09:40");
  assert.equal(replied.needsReply, true);
  assert.equal(countNew([replied], "Bug"), 1);
  const answered = supportItem({ id: "r", category: "bug", status: "done", reply: "x", memberReply: "y", followUp: "z" }, now);
  assert.equal(answered.needsReply, false);
  assert.equal(countNew([answered], "Bug"), 0);
  assert.equal(supportItem({ id: "n", category: "bug", status: "progress", reply: "x" }, now).needsReply, false);
});

test("les personnes signalées sont regroupées, les plus signalées en premier", () => {
  const report = (id, target, status, day) => reportItem({ id, targetOwnerId: target, reporterId: "r", targetType: "post", reason: "spam", status, createdAt: new Date(2026, 5, day, 10, 0) }, { a: "Moa", b: "Karim" }, now);
  const people = buildPeople([report("1", "a", "done", 1), report("2", "a", "progress", 2), report("3", "a", "new", 3), report("4", "b", "done", 9)], { a: "Moa", b: "Karim" });
  assert.deepEqual(people.map(person => [person.name, person.count]), [["Moa", 3], ["Karim", 1]]);
  assert.equal(people[0].level, "new");
  assert.equal(people[1].level, "progress");
  assert.equal(people[0].summary, "1 traité · 1 en cours · 1 nouveau");
  assert.equal(people[0].reports[0].id, "3");
  assert.equal(buildPeople([], {}).length, 0);
  assert.equal(buildPeople([supportItem({ id: "s", category: "bug" }, now)], {}).length, 0);
});

test("supportItem : demande d'infos en attente du membre, puis réponse à regarder", () => {
  const base = { message: "Un bug", category: "bug", reply: "Merci", memberReply: "Voilà", status: "progress" };
  const waiting = supportItem({ ...base, more: [{ from: "staff", text: "Quel écran ?", at: 1000 }] });
  assert.equal(waiting.waitingMember, true);
  assert.equal(waiting.needsReply, false);
  const answered = supportItem({ ...base, more: [{ from: "staff", text: "Quel écran ?", at: 1000 }, { from: "me", text: "Le profil", at: 2000 }] });
  assert.equal(answered.waitingMember, false);
  assert.equal(answered.needsReply, true);
  assert.equal(answered.more.length, 2);
});

test("le filtre « Nouveau » montre aussi les réponses des membres, comme le chiffre des cases", () => {
  const replied = supportItem({ id: "r", category: "bug", status: "progress", reply: "x", memberReply: "y" }, now);
  const fresh = supportItem({ id: "n", category: "question" }, now);
  assert.equal(matchesFilter(replied, "new"), true);
  assert.equal(matchesFilter(replied, "progress"), false);
  assert.equal(matchesFilter(fresh, "new"), true);
  assert.equal(matchesFilter(fresh, "done"), false);
  assert.equal(firstSectionToHandle([fresh, replied], ["Signalements", "Bug", "Question"]), "Bug");
  assert.equal(firstSectionToHandle([], ["Signalements", "Bug"]), "Signalements");
});
