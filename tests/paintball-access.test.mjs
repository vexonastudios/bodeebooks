import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { gameOrigin, invitedParent, paintballPass } from "../shared/paintball-access.ts";
import { lobbyURL as homeLobbyURL } from "../shared/home-lan.ts";

const lobbyURL = (address, id) => homeLobbyURL("family-paintball", address, id);

test("LAN passes and URLs are confined to the home game", () => {
  assert.match(paintballPass("a".repeat(32),"lan"), /^lan\./);
  const id = "0".repeat(32);
  assert.equal(lobbyURL("192.168.1.15",id),"http://192.168.1.15:8780/");
  for (const address of ["10.1.1.1:9999", "172.32.1.2", "127.0.0.1", "10.0.0.1/../", "example.com", "10.1.1.999", "010.0.0.5"]) {
    assert.equal(lobbyURL(address,id),null);
  }
  assert.equal(lobbyURL("10.0.0.1", "bad"),null);
});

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

test("an independent guest slot preserves prior invites and requires a verified primary Gmail", () => {
  const key = "a".repeat(64), salt = "b".repeat(64);
  const invite = (k, email) => createHmac("sha256", k).update("invite:" + email).digest("hex");
  const list = invite(key, "original@gmail.com");
  const slot = salt + ":" + invite(salt, "guest@gmail.com");
  const allowed = (emailAddress, status = "verified", slots = { PAINTBALL_PREVIEW_GUEST_01: slot }) =>
    invitedParent({ primaryEmailAddress: { emailAddress, verification: { status } } }, list, key, slots);
  assert.equal(allowed("original@gmail.com"), true);
  assert.equal(allowed(" Guest@Gmail.com "), true);
  assert.equal(allowed("guest@gmail.com", "unverified"), false);
  assert.equal(allowed("guest+other@gmail.com"), false);
  assert.equal(allowed("guest@gmail.com", "verified", {}), false);
  assert.equal(allowed("guest@gmail.com", "verified", { NEXT_PUBLIC_GUEST_01: slot }), false);
  assert.equal(allowed("guest@gmail.com", "verified", { PAINTBALL_PREVIEW_GUEST_01: "guest@gmail.com" }), false);
});

test("handoff has only scope, expiry, random nonce and signature", () => {
  assert.throws(() => paintballPass("short"));
  const key = "x".repeat(32);
  const pass = paintballPass(key);
  assert.match(pass, /^launch\.\d{10}\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
  assert.notEqual(pass, paintballPass(key));
});
