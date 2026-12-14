import assert from "node:assert/strict";
import test from "node:test";
import { circleIdFor, countByDay, countdown, dayKey, nextDays, plainSummary, releasesThisWeek } from "../src/utils/releases.js";

const at = (offsetSeconds, nowMs) => ({ nextAiringEpisode: { airingAt: nowMs / 1000 + offsetSeconds, episode: 3 } });

test("nextDays renvoie sept jours consécutifs à partir d'aujourd'hui", () => {
  const days = nextDays(7, new Date(2026, 11, 14, 22, 30));
  assert.equal(days.length, 7);
  assert.equal(days[0].number, 14);
  assert.equal(days[0].index, 0);
  assert.equal(days[6].number, 20);
  assert.equal(new Set(days.map(day => day.key)).size, 7);
});

test("nextDays passe correctement d'un mois à l'autre", () => {
  const days = nextDays(3, new Date(2026, 0, 30));
  assert.deepEqual(days.map(day => day.number), [30, 31, 1]);
});

test("dayKey donne la même clé pour deux heures du même jour", () => {
  assert.equal(dayKey(new Date(2026, 5, 1, 0, 5)), dayKey(new Date(2026, 5, 1, 23, 55)));
  assert.notEqual(dayKey(new Date(2026, 5, 1)), dayKey(new Date(2026, 5, 2)));
});

test("countdown affiche les jours quand il en reste, sinon les secondes", () => {
  const now = 1_000_000_000_000;
  assert.equal(countdown(now / 1000 + 2 * 86400 + 3 * 3600 + 15 * 60 + 9, now), "2 j 03 h 15 min");
  assert.equal(countdown(now / 1000 + 8 * 3600 + 52 * 60 + 14, now), "08 h 52 min 14 s");
});

test("countdown ne devient jamais négatif", () => {
  assert.equal(countdown(10, 1_000_000_000_000), "00 h 00 min 00 s");
});

test("releasesThisWeek garde la semaine et trie du plus proche au plus lointain", () => {
  const now = 1_700_000_000_000;
  const list = [at(3 * 86400, now), at(3600, now), at(9 * 86400, now), { nextAiringEpisode: null }, null];
  const result = releasesThisWeek(list, now);
  assert.equal(result.length, 2);
  assert.ok(result[0].nextAiringEpisode.airingAt < result[1].nextAiringEpisode.airingAt);
});

test("releasesThisWeek accepte une liste absente", () => {
  assert.deepEqual(releasesThisWeek(undefined), []);
});

test("countByDay compte les sorties d'un même jour", () => {
  const base = new Date(2026, 6, 10, 9, 0).getTime() / 1000;
  const counts = countByDay([
    { nextAiringEpisode: { airingAt: base } },
    { nextAiringEpisode: { airingAt: base + 3600 } },
    { nextAiringEpisode: { airingAt: base + 86400 } },
  ]);
  assert.equal(counts[dayKey(base * 1000)], 2);
  assert.equal(Object.keys(counts).length, 2);
});

test("plainSummary retire le HTML et raccourcit", () => {
  assert.equal(plainSummary("Un <b>héros</b><br>part<br/>en voyage"), "Un héros part en voyage");
  assert.equal(plainSummary("a".repeat(500), 10).length, 10);
  assert.equal(plainSummary(null), "");
});

test("circleIdFor donne un identifiant stable et sûr", () => {
  assert.equal(circleIdFor("anime", 21), "anime-21");
  assert.equal(circleIdFor("manga", "30013"), "manga-30013");
  assert.equal(circleIdFor("autre", 5), "anime-5");
});
