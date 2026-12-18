import assert from "node:assert/strict";
import test from "node:test";
import { safeNext } from "../src/services/guest.js";

test("safeNext : garde les chemins internes", () => {
  assert.equal(safeNext("/cercle/anime/171018"), "/cercle/anime/171018");
  assert.equal(safeNext("/communaute?tab=manga"), "/communaute?tab=manga");
});

test("safeNext : refuse les autres sites et les pages de connexion", () => {
  for (const value of ["https://evil.example", "//evil.example", "javascript:alert(1)", "/login", "/inscription?x=1", "", undefined, 42]) {
    assert.equal(safeNext(value), "/home");
  }
});
