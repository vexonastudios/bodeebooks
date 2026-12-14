import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { gameOrigin, invitedParent, paintballPass } from "../shared/paintball-access.ts";

test("only explicit preview hosts can receive the handoff", () => {
  const host = "https://family-paintball-preview.qa-account.workers.dev";
  assert.equal(gameOrigin(host), host);
  assert.equal(gameOrigin("https://play.bodeebooks.com"), "https://play.bodeebooks.com");
  for (const origin of [undefined, "", "https://other.workers.dev", host + ".invalid",
    host + "/extra", host + "@other.invalid", host.replace("https:", "http:")]) {
    assert.equal(gameOrigin(origin), null);
  }
});

test("requires the invited primary Gmail and completed Clerk verification", () => {
  const key = "x".repeat(32);
  const email = "example@gmail.com";
  const makeInvite = email => createHmac("sha256", key).update("invite:" + email).digest("hex");
  const allowed = (address, status = "verified", list = makeInvite(email)) =>
    invitedParent({primaryEmailAddress:{emailAddress:address,verification:{status}}},list,key);
  assert.equal(allowed(email.toUpperCase()), true);
  assert.equal(allowed(email,"unverified"), false);
  assert.equal(allowed(email,"verified",email), false);
  assert.equal(allowed("other@gmail.com"), false);
  assert.equal(allowed("example@gmail.com.invalid","verified",makeInvite("example@gmail.com.invalid")), false);
  assert.equal(invitedParent(null,makeInvite(email),key), false);
  assert.equal(invitedParent({primaryEmailAddress:null},makeInvite(email),key), false);
});

test("handoff has only scope, expiry, random nonce and signature", () => {
  assert.throws(() => paintballPass("short"));
  const key = "x".repeat(32);
  const pass = paintballPass(key);
  assert.match(pass, /^launch\.\d{10}\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
  assert.notEqual(pass, paintballPass(key));
});
