import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { gameOrigin, tankBattlePass } from "../shared/tank-battle-access.ts";
import { lobbyURL as homeLobbyURL } from "../shared/home-lan.ts";

const lobbyURL = (address, id) => homeLobbyURL("tank-battle", address, id);

test("LAN passes and URLs are confined to the home game", () => {
  assert.match(tankBattlePass("a".repeat(32),"lan"), /^lan\./);
  const id = "0".repeat(32);
  assert.equal(lobbyURL("192.168.1.15",id),"http://192.168.1.15:8790/");
  for (const address of ["10.1.1.1:9999", "172.32.1.2", "127.0.0.1", "10.0.0.1/../", "example.com", "10.1.1.999", "010.0.0.5"]) {
    assert.equal(lobbyURL(address,id),null);
  }
  assert.equal(lobbyURL("10.0.0.1", "bad"),null);
});

test("only explicit preview hosts can receive the handoff", () => {
  const host = "https://tank-battle-preview.qa-account.workers.dev";
  assert.equal(gameOrigin(host), host);
  assert.equal(gameOrigin("https://play.bodeebooks.com"), "https://play.bodeebooks.com");
  for (const origin of [undefined, "", "https://other.workers.dev", host + ".invalid",
    host + "/extra", host + "@other.invalid", host.replace("https:", "http:")]) {
    assert.equal(gameOrigin(origin), null);
  }
});

test("handoff has only scope, expiry, random nonce and signature", () => {
  assert.throws(() => tankBattlePass("short"));
  const key = "x".repeat(32);
  const pass = tankBattlePass(key);
  assert.match(pass, /^launch\.\d{10}\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
  assert.notEqual(pass, tankBattlePass(key));
  const payload = pass.slice(0, -65);
  assert.equal(pass.slice(-64), createHmac("sha256", key).update(payload).digest("hex"));
  assert.notEqual(pass.slice(-64), createHmac("sha256", "other game").update(payload).digest("hex"));
});
