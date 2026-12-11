import test from "node:test";
import assert from "node:assert/strict";
import { clockTime, dayLabel, listTime, withDays } from "../src/utils/messageTime.js";

const now = new Date(2026, 11, 11, 17, 0);

test("le séparateur dit Aujourd’hui, Hier, puis la date", () => {
  assert.equal(dayLabel(new Date(2026, 11, 11, 0, 5), now), "Aujourd’hui");
  assert.equal(dayLabel(new Date(2026, 11, 10, 23, 59), now), "Hier");
  assert.match(dayLabel(new Date(2026, 11, 7), now), /^Lundi 7 décembre$/);
  assert.match(dayLabel(new Date(2025, 11, 7), now), /2025/);
});

test("la liste raccourcit la date selon l’ancienneté", () => {
  assert.equal(listTime(new Date(2026, 11, 11, 9, 8), now), "09:08");
  assert.equal(listTime(new Date(2026, 11, 10), now), "Hier");
  assert.match(listTime(new Date(2026, 11, 7), now), /^Lun/);
  assert.match(listTime(new Date(2026, 10, 2), now), /^2 nov/);
  assert.equal(listTime(undefined, now), "");
});

test("le jour n’apparaît qu’au changement, et un message en cours d’envoi compte comme maintenant", () => {
  const stamp = date => ({ toDate: () => date });
  const items = withDays([
    { id: "a", createdAt: stamp(new Date(2026, 11, 10, 18, 2)) },
    { id: "b", createdAt: stamp(new Date(2026, 11, 10, 18, 10)) },
    { id: "c", createdAt: null },
  ], now);
  assert.deepEqual(items.map(item => item.day), ["Hier", "", "Aujourd’hui"]);
  assert.equal(items[2].time, clockTime(now));
});
