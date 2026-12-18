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

test("scheduleToWeek : une entrée par série, sans adulte ni non-japonais", async () => {
  const { scheduleToWeek } = await import("../src/utils/releases.js");
  const row = (id, airingAt, extra = {}) => ({ airingAt, episode: 3, media: { id, isAdult: false, countryOfOrigin: "JP", popularity: id, ...extra } });
  const week = scheduleToWeek([row(1, 300), row(2, 100), row(1, 500), row(3, 200, { isAdult: true }), row(4, 250, { countryOfOrigin: "CN" })]);
  assert.deepEqual(week.map(item => item.id), [2, 1]);
  assert.equal(week[1].nextAiringEpisode.airingAt, 300);
});

test("featuredReleases : les plus populaires, dans l'ordre de sortie", async () => {
  const { featuredReleases } = await import("../src/utils/releases.js");
  const item = (id, popularity, airingAt) => ({ id, popularity, nextAiringEpisode: { airingAt } });
  const top = featuredReleases([item(1, 10, 50), item(2, 90, 300), item(3, 80, 100), item(4, 5, 10)], 2);
  assert.deepEqual(top.map(entry => entry.id), [3, 2]);
});

test("scheduleToWeek : retire les séries pour tout-petits et les mini-formats", async () => {
  const { scheduleToWeek } = await import("../src/utils/releases.js");
  const row = (id, extra) => ({ airingAt: id, episode: 1, media: { id, isAdult: false, countryOfOrigin: "JP", ...extra } });
  const week = scheduleToWeek([
    row(1, { tags: [{ name: "Kids", rank: 93 }], format: "TV", duration: 24 }),
    row(2, { tags: [{ name: "Kids", rank: 10 }], format: "TV", duration: 24 }),
    row(3, { tags: [], format: "TV_SHORT", duration: 2 }),
    row(4, { tags: [], format: "ONA", duration: 2 }),
    row(5, { tags: [], format: "TV", duration: 24 }),
    row(6, { tags: [], format: "TV", duration: null }),
  ]);
  assert.deepEqual(week.map(item => item.id), [2, 5, 6]);
});

test("byRecentYears : alterne les années, la plus récente d'abord", async () => {
  const { byRecentYears } = await import("../src/utils/releases.js");
  const item = (id, year) => ({ id, startDate: { year } });
  const out = byRecentYears([item(1, 2024), item(2, 2024), item(3, 2026), item(4, 2025), item(5, 2026)]);
  assert.deepEqual(out.map(entry => entry.id), [3, 4, 1, 5, 2]);
});

test("isForLittleKids : Kids même faible, éducatif, et séries familiales connues", async () => {
  const { isForLittleKids } = await import("../src/utils/releases.js");
  const media = (romaji, tags = []) => ({ title: { romaji }, format: "TV", duration: 24, tags });
  assert.equal(isForLittleKids(media("X", [{ name: "Kids", rank: 25 }])), true);
  assert.equal(isForLittleKids(media("Sazae-san", [{ name: "Educational", rank: 90 }])), true);
  assert.equal(isForLittleKids(media("Keroro Gunsou")), true);
  assert.equal(isForLittleKids(media("Meitantei Conan", [{ name: "Detective", rank: 100 }])), false);
  assert.equal(isForLittleKids(media("Spy x Family", [{ name: "Family Life", rank: 90 }])), false);
});

test("isSeries : refuse films, OVA et spéciaux", async () => {
  const { isSeries } = await import("../src/utils/releases.js");
  assert.equal(isSeries({ format: "TV" }), true);
  assert.equal(isSeries({ format: "ONA" }), true);
  for (const format of ["MOVIE", "OVA", "SPECIAL", "TV_SHORT", "MUSIC"]) assert.equal(isSeries({ format }), format === "TV_SHORT" ? false : false);
});
