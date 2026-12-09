import test from "node:test";
import assert from "node:assert/strict";
import { adminTime, adminTimeText, cleanMinutes, formatCountdown, isOverdue, maintenancePhase, returnLabel, secondsLeft } from "../src/utils/maintenance.js";

const now = new Date(2026, 11, 9, 22, 0, 0).getTime();
const at = offset => ({ toMillis: () => now + offset });

test("ouvert, compte à rebours puis bloqué", () => {
  assert.equal(maintenancePhase(null, now), "open");
  assert.equal(maintenancePhase({ active: false, startsAt: at(0) }, now), "open");
  assert.equal(maintenancePhase({ active: true, startsAt: at(60000) }, now), "countdown");
  assert.equal(maintenancePhase({ active: true, startsAt: at(0) }, now), "blocked");
  assert.equal(secondsLeft({ startsAt: at(90000) }, now), 90);
});

test("affichage du temps et de l'heure de retour", () => {
  assert.equal(formatCountdown(272), "4 : 32");
  assert.equal(formatCountdown(3661), "1 h 01 : 01");
  assert.equal(returnLabel({ startsAt: at(0), durationMin: 45 }), "22 h 45");
  assert.equal(returnLabel({ startsAt: at(0), durationMin: 0 }), "");
});

test("les minutes saisies sont bornées", () => {
  assert.equal(cleanMinutes("7"), 7);
  assert.equal(cleanMinutes(-3), 0);
  assert.equal(cleanMinutes("abc"), 0);
  assert.equal(cleanMinutes(99999), 10080);
});

test("délai dépassé seulement si une durée est annoncée et passée", () => {
  assert.equal(isOverdue({ startsAt: at(-120000), durationMin: 1 }, now), true);
  assert.equal(isOverdue({ startsAt: at(0), durationMin: 30 }, now), false);
  assert.equal(isOverdue({ startsAt: at(-120000), durationMin: 0 }, now), false);
});

test("temps affiché à l'admin selon le moment", () => {
  assert.equal(adminTime({ active: false }, now), null);
  assert.equal(adminTimeText(adminTime({ active: true, startsAt: at(60000), durationMin: 5 }, now)), "Coupure dans 1 : 00");
  assert.equal(adminTimeText(adminTime({ active: true, startsAt: at(-60000), durationMin: 5 }, now)), "Retour prévu dans 4 : 00");
  assert.equal(adminTimeText(adminTime({ active: true, startsAt: at(-90000), durationMin: 1 }, now)), "Délai dépassé de 0 : 30");
  assert.equal(adminTimeText(adminTime({ active: true, startsAt: at(-5000) }, now)), "En maintenance depuis 0 : 05");
});
