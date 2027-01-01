import assert from "node:assert/strict";
import test from "node:test";
import { directRooms, directTimedRooms, homeCandidates, usesAppleMobileHandoff, verifyLobby } from "../shared/home-lan.ts";

const id = "1234abcd".repeat(4);

for (const [game, port] of [["family-paintball", 8780], ["tank-battle", 8790], ["family-bikes", 8787]]) {
  test(`${game}: unverified iPhone links use a fixed port and only the room ID`, () => {
    const candidates = homeCandidates(game, [
      { address: "192.168.1.40", id, name: "Unverified name", href: "https://example.invalid" },
      { address: "192.168.1.40", id }, // duplicate address
      { address: "8.8.8.8", id },
      { address: "169.254.2.3", id },
      { address: "10.0.0.1", id: id + "#invalid" },
      null,
      { address: "192.168.1.41", id }, // beyond the directory's six entries
    ]);
    assert.deepEqual(directRooms(candidates), [
      { name: "Windows game", href: `http://192.168.1.40:${port}/?join=${id}`, verified: false },
    ]);
    const multiple = directRooms(homeCandidates(game, [
      { address: "192.168.1.40", id }, { address: "10.0.0.2", id },
    ]));
    assert.deepEqual(multiple.map(({ name }) => name), ["Windows game 1", "Windows game 2"]);
  });

  test(`${game}: a normal browser still checks the current ID and game locally`, async (t) => {
    const [candidate] = homeCandidates(game, [{ address: "192.168.1.40", id }]);
    let lobby = { id, game, name: " After school " };
    t.mock.method(globalThis, "fetch", async (url, options) => {
      assert.equal(url, `http://192.168.1.40:${port}/lobby/${id}`);
      assert.equal(options.targetAddressSpace, "local");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      return Response.json(lobby);
    });
    const signal = new AbortController().signal;
    assert.deepEqual(await verifyLobby(game, candidate, signal), {
      name: "After school", href: `http://192.168.1.40:${port}/?join=${id}`, verified: true,
    });
    lobby = { ...lobby, timed: true };
    assert.equal((await verifyLobby(game, candidate, signal)).candidate.address, "192.168.1.40");
    lobby = { ...lobby, id: "bad" };
    assert.equal(await verifyLobby(game, candidate, signal), null);
    lobby = { ...lobby, id, game: "different-game" };
    assert.equal(await verifyLobby(game, candidate, signal), null);
  });

  test(`${game}: iPhone timed discovery excludes offline-only rooms and forged public hosts`, () => {
    const candidates = homeCandidates(game, [
      { address: "192.168.1.40", id, timed: "true" },
      { address: "172.17.0.21", id, timed: true },
      { address: "8.8.8.8", id, timed: true },
    ]);
    const [timed, ...extra] = directTimedRooms(candidates);
    assert.equal(extra.length, 0);
    assert.equal(timed.verified, false);
    assert.deepEqual(timed.candidate, { host: `http://172.17.0.21:${port}/`, id, address: "172.17.0.21", timed: true });
  });
}

test("iPhone, iOS Chrome and touch iPad get a direct handoff, not Android or a Mac", () => {
  assert.equal(usesAppleMobileHandoff("Mozilla (iPhone; CPU iPhone OS 18_0)", "iPhone", 5), true);
  assert.equal(usesAppleMobileHandoff("Mozilla (iPhone) CriOS/142", "iPhone", 5), true);
  assert.equal(usesAppleMobileHandoff("Mozilla (Macintosh) Safari/605", "MacIntel", 5), true);
  assert.equal(usesAppleMobileHandoff("Mozilla (Macintosh) Safari/605", "MacIntel", 0), false);
  assert.equal(usesAppleMobileHandoff("Mozilla (Linux; Android) Chrome/142", "Linux arm", 5), false);
});
