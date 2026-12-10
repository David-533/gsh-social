import test from "node:test";
import assert from "node:assert/strict";
import { memberRows } from "../src/utils/members.js";

const at = time => ({ toMillis: () => time });
const users = [
  { id: "staff", pseudo: "Admin", createdAt: at(1) },
  { id: "a", pseudo: "Karim", createdAt: at(2) },
  { id: "b", pseudo: "Léa", createdAt: at(3) },
];

test("la liste des membres cache le staff, met les plus récents en premier et filtre par pseudo", () => {
  assert.deepEqual(memberRows(users, new Set(["staff"]), new Map()).map(row => row.id), ["b", "a"]);
  assert.deepEqual(memberRows(users, new Set(["staff"]), new Map(), " lé ").map(row => row.id), ["b"]);
});

test("seule une sanction en cours est signalée", () => {
  const sanctions = new Map([["a", { kind: "banned" }], ["b", { kind: "suspended", until: at(100) }]]);
  const tags = now => memberRows(users, new Set(["staff"]), sanctions, "", now).map(row => row.sanction);
  assert.deepEqual(tags(50), ["Suspendu", "Banni"]);
  assert.deepEqual(tags(200), ["", "Banni"]);
});
