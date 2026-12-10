import test from "node:test";
import assert from "node:assert/strict";
import { adminCanOpen } from "../src/utils/adminAccess.js";

const page = (name, extra = {}) => ({ name, meta: { social: true }, params: {}, query: {}, ...extra });

test("l'admin n'a pas accès aux pages des membres", () => {
  for (const name of ["Home", "Messages", "Parametres", "Profil", "Communaute", "Recherche"]) assert.equal(adminCanOpen(page(name), "moi"), false);
  assert.equal(adminCanOpen({ name: "login", meta: {}, params: {}, query: {} }, "moi"), false);
});

test("l'admin garde l'espace admin, les pages légales et ce qu'il faut pour juger un signalement", () => {
  assert.equal(adminCanOpen({ name: "Admin", meta: { admin: true }, params: {}, query: {} }, "moi"), true);
  assert.equal(adminCanOpen({ name: "Privacy", meta: {}, params: {}, query: {} }, "moi"), true);
  assert.equal(adminCanOpen(page("MemberProfile", { params: { memberId: "karim" } }), "moi"), true);
  assert.equal(adminCanOpen(page("MemberProfile", { params: { memberId: "moi" } }), "moi"), false);
  assert.equal(adminCanOpen(page("Communaute", { query: { post: "p1" } }), "moi"), true);
});
