import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../public/bodee-game-session.js", import.meta.url), "utf8");
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({ game = "family-paintball", firstGrant = 45, secondStatus = 200, duplicate = false, offline = false } = {}) {
  const requests = [], redirects = [], events = new Map(), timers = new Map();
  const element = () => ({
    style: {}, children: [],
    append(...items) { this.children.push(...items); },
    addEventListener(event, handler) { this[event] = handler; },
    setAttribute() {},
  });
  let time = 0, seq = 0, renewals = 0;
  const clock = (fn, ms, repeat = false) => {
    timers.set(++seq, { fn, at: time + ms, repeat, ms });
    return seq;
  };
  const document = {
    currentScript: { dataset: { game, receipt: "f3f88966-e597-4b95-a5eb-78613fcc2156" } },
    addEventListener: (name, fn) => events.set(name, fn), body: element(), hidden: false,
    createElement: element,
  };
  const global = {
    window: {}, document, Date: { now: () => 1000 + time }, performance: { now: () => time },
    navigator: duplicate ? { locks: { request: (_name, _mode, fn) => Promise.resolve(fn(null)) } } : {},
    AbortController, setTimeout: clock, clearTimeout: key => timers.delete(key),
    setInterval: (fn, ms) => clock(fn, ms, true), clearInterval: key => timers.delete(key),
    addEventListener: (name, fn) => events.set(name, fn), location: { replace: url => redirects.push(url) },
    fetch: async (url, request) => {
      const data = JSON.parse(request.body);
      requests.push({ url, data, request });
      if (data.action === "finish") return { ok: true };
      if (offline) throw Error("No internet");
      const status = ++renewals === 1 ? 200 : secondStatus;
      return {
        ok: status === 200, status,
        json: async () => ({ remainingSeconds: firstGrant, availableSeconds: renewals === 1 ? 60 : 48 }),
      };
    },
  };
  runInNewContext(source, global);
  events.get("DOMContentLoaded")();
  const advance = async elapsed => {
    const until = time + elapsed;
    while (true) {
      const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, timer] = next;
      time = timer.at;
      if (timer.repeat) timer.at += timer.ms; else timers.delete(id);
      timer.fn();
      await flush();
    }
    time = until;
  };
  return { requests, redirects, events, document, global, advance };
}

test("the game waits for authorization and ends without granting extra time after a parent pause", async () => {
  const run = harness({ secondStatus: 403 });
  await run.global.window.bodeeFamilyGameReady;
  assert.equal(run.requests[0].request.credentials, "include");
  assert.equal(run.requests[0].url, "https://www.bodeebooks.com/api/family-game-profile/");
  assert.equal(run.document.body.children[0].children[0].textContent, "1:00 left");
  await run.advance(12000);
  assert.deepEqual(run.requests.map(r => r.data.action), ["renew", "renew", "finish"]);
  assert.equal(run.requests[2].request.keepalive, true);
  assert.equal(run.document.body.inert, true);
  assert.match(run.redirects[0], /family-paintball\/\?profiles=1&session=ended$/);
});

test("Tank Battle closes on page exit and does not renew after a cached restore", async () => {
  const run = harness({ game: "tank-battle" });
  await run.global.window.bodeeFamilyGameReady;
  run.events.get("pagehide")();
  run.events.get("pageshow")({ persisted: true });
  await run.advance(50000);
  assert.deepEqual(run.requests.map(r => [r.data.game, r.data.action]), [["tank-battle", "renew"], ["tank-battle", "finish"]]);
  assert.match(run.redirects[0], /tank-battle\/\?profiles=1&session=finished$/);
});

test("a duplicate tab cannot stop the original session; a disconnected load never starts", async () => {
  const duplicate = harness({ duplicate: true });
  await assert.rejects(duplicate.global.window.bodeeFamilyGameReady);
  assert.equal(duplicate.requests.length, 0);
  assert.match(duplicate.redirects[0], /session=duplicate$/);
  const disconnected = harness({ offline: true });
  await disconnected.advance(10000);
  await assert.rejects(disconnected.global.window.bodeeFamilyGameReady);
  assert.match(disconnected.redirects[0], /session=connection$/);
});

test("a sleeping tab cannot keep the game open beyond the server lease", async () => {
  const run = harness();
  await run.global.window.bodeeFamilyGameReady;
  run.document.hidden = true;
  await run.advance(46000);
  assert.deepEqual(run.requests.map(r => r.data.action), ["renew", "finish"]);
  assert.match(run.redirects[0], /session=connection$/);
});

test("end play and failed game startup both release their session", async () => {
  const manual = harness();
  await manual.global.window.bodeeFamilyGameReady;
  manual.document.body.children[0].children[1].click();
  await flush();
  await manual.advance(2000);
  assert.deepEqual(manual.requests.map(r => r.data.action), ["renew", "finish"]);
  assert.equal(manual.redirects.length, 1);
  assert.match(manual.redirects[0], /session=finished$/);
  const failed = harness();
  await failed.global.window.bodeeFamilyGameReady;
  failed.global.window.bodeeFamilyGameBootFailed();
  assert.deepEqual(failed.requests.map(r => r.data.action), ["renew", "finish"]);
  assert.match(failed.redirects[0], /session=game-error$/);
});
