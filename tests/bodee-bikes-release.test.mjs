import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../scripts/check-bodee-bikes.cjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = 'public/play/bodee-bikes';

test('the archive includes twelve-rider rooms, Downhill Cup, contests and Wild Cup and rejects a stale client or missing profile route', async t => {
  const site = mkdtempSync(join(tmpdir(), 'bikes-archive-'));
  t.after(() => rmSync(site, { recursive: true, force: true }));
  for (const file of [bundle, 'app/play/family-bikes/page.tsx', 'app/play/FamilyGameProfile.tsx',
    'app/guard/dashboard/workspace/route.ts', 'public/guard-admin/family-games/v1/bodee-bikes.jpg',
    'app/api/family-game-profile/route.ts', 'public/guard-admin/cloud-games-ui.js']) {
    cpSync(join(root, file), join(site, file), { recursive: true });
  }
  const route = join(site, 'app/guard/dashboard/workspace/route.ts');
  const original = readFileSync(route, 'utf8');
  writeFileSync(route, original.replace('family-bikes/', 'missing/'));
  assert.throws(() => check({ site }), /family-bikes/);
  writeFileSync(route, original);
  const net = join(site, bundle, 'guard-net.js');
  const current = readFileSync(net, 'utf8').replace(/\r?\n/g, '\r\n');
  writeFileSync(net, current);
  assert.equal(check({ site }), 110);
  for (const file of ['bike-design.js', 'part-art.js']) {
    assert.ok(readFileSync(join(site, bundle, file), 'utf8').length > 0);
  }
  for (const [page, entry] of [['index', 'ride'], ['race', 'race-view'], ['couch', 'couch']]) {
    const html = readFileSync(join(site, bundle, page + '.html'), 'utf8');
    assert.ok(html.includes('src="menu-start.js" data-entry="' + entry + '.js"'));
  }
  const { maxRiders } = await import(new URL('../' + bundle + '/roster.js', import.meta.url));
  assert.equal(maxRiders, 12);
  assert.match(readFileSync(join(site, 'app/play/family-bikes/page.tsx'), 'utf8'), /2–12 players/);
  const { games } = await import(new URL('../' + bundle + '/contest.js', import.meta.url));
  assert.deepEqual([games.tag.seconds, games.jam.seconds], [90, 60]);
  const lobby = readFileSync(join(site, bundle, 'race.html'), 'utf8');
  assert.match(lobby, /id="lobbyKit"[^>]*>Outfit &amp; rider/);
  assert.match(lobby, /id="lobbyBike"[^>]*>Choose bike/);
  assert.match(lobby, /Race \+ Free Ride/);
  const home = readFileSync(join(site, bundle, 'index.html'), 'utf8');
  assert.match(home, /id="garagePlay"[^>]*><b>Choose rider/);
  assert.match(home, /id="bikePlay"[^>]*><b>Choose bike/);
  for (const page of [home, lobby]) {
    assert.match(page, /data-key="go"[^>]*>(?:<span>)?HOLD TO GO/);
  }
  const { places } = await import(new URL('../' + bundle + '/district.js', import.meta.url));
  assert.equal(places.find(place => place.name === 'Río Cycles')?.a, 0);
  assert.match(lobby, /touch-icons\.css/);
  const garage = await import(new URL('../' + bundle + '/garage.js', import.meta.url));
  const pose = await import(new URL('../' + bundle + '/free-pose.js', import.meta.url));
  assert.equal(garage.helmets.length, 6);
  assert.deepEqual(garage.helmets.slice(4), ['Ridgeline', 'Checkered Flag']);
  assert.match(lobby, /id="profileSync"/);
  const { profileGarage } = await import(new URL('../' + bundle + '/profile-garage.js', import.meta.url));
  const restored = profileGarage(null, {revision: 1, data: garage.cleanGarage({bike: 2, badges: ['park']})});
  assert.equal(restored.book().bike, 2);
  assert.equal(restored.book().xp, 25);
  restored.pause();
  assert.equal(garage.faces.length, 4);
  const look = garage.setTrait(garage.setTrait(garage.applyKit(0, garage.kits[2]), 'shell', 5), 'face', 3);
  const remote = pose.decodePose(JSON.parse(JSON.stringify(pose.encodePose({ look }))));
  assert.equal(remote.look, look);
  assert.equal(garage.trait(remote.look, 'shell'), 5);
  assert.equal(garage.trait(remote.look, 'face'), 3);
  const { bikes, raceBikes, validBike } = await import(new URL('../' + bundle + '/bikes.js', import.meta.url));
  assert.deepEqual(raceBikes.map(b => b.name), bikes.map(b => b.name));
  assert.ok(raceBikes[1].drive > raceBikes[0].drive);
  assert.equal(validBike(bikes.length), false);
  assert.equal(validBike(0), true);
  assert.deepEqual(bikes.slice(3).map(b => b.name), [
    'Tall Bike', 'Road Racer', 'Trail MTB', 'Beach Cruiser', 'Fat Bike', 'Wheelie Bike',
  ]);
  for (const bike of bikes.keys()) {
    const girl = bike % 2 === 0;
    const rider = garage.setGirl(garage.setPlate(look, 40 + bike), girl);
    const saved = garage.cleanGarage({bike, look: rider, favorites: [rider]});
    const sibling = pose.decodePose(JSON.parse(JSON.stringify(pose.encodePose(saved))));
    assert.equal(sibling.bike, bike);
    assert.equal(sibling.look, rider);
    assert.equal(garage.isGirl(sibling.look), girl);
    assert.equal(saved.favorites[0], rider);
  }
  assert.match(lobby, /id="pickTag"[^>]*>Bike Tag/);
  assert.match(lobby, /id="pickJam"[^>]*>Trick Jam/);
  assert.match(lobby, /id="soloBike"[^>]*>Choose bike/);
  const split = readFileSync(join(site, bundle, 'couch.html'), 'utf8');
  for (const button of ['aBike', 'bBike']) assert.ok(split.includes('id="' + button + '"'));
  const { jamRun, jamStart } = await import(new URL('../' + bundle + '/contest.js', import.meta.url));
  const run = jamRun({ id: 1, bike: 5, score: 200, best: 2 });
  assert.equal(run.bike, 5);
  assert.equal(jamStart(1, 1, run).bike, 5);
  const tracks = await import(new URL('../' + bundle + '/race-core.js', import.meta.url));
  const racers = tracks.makeRace(tracks.courseById('canal'), 'club', 2, [5, 8]);
  assert.deepEqual(racers.riders.map(r => r.bike), [5, 8]);
  assert.equal(tracks.courseById('cerro').downhill, true);
  assert.equal(tracks.courseById('cerro').length, 2280);
  assert.equal(tracks.courseById('cerro').checkpoints.length, 10);
  assert.match(lobby, /id="pickHill"[^>]*>Downhill Cup/);
  const hills = tracks.cupPlan(tracks.courseById('cerro'));
  assert.deepEqual(hills, ['cerro', 'glacier', 'spillway', 'skyline']);
  assert.ok(hills.every(id => tracks.courseById(id).technical));
  const racing = await import(new URL('../' + bundle + '/cerro.js', import.meta.url));
  assert.equal(racing.raceCue({ tow: 1, draft: 0.9 }), 'Draft · Pull out');
  assert.deepEqual(hills.map(id => tracks.courseById(id).checkpoints.length), [10, 12, 12, 14]);
  assert.equal(hills.reduce((meters, id) => meters + tracks.courseById(id).length, 0), 10140);
  const chase = await import(new URL('../' + bundle + '/chase.js', import.meta.url));
  assert.equal(typeof chase.frameChase, 'function');
  const camera = await import(new URL('../' + bundle + '/presentation.js', import.meta.url));
  assert.equal(camera.viewLabel(camera.startingView()), 'First Person');
  assert.equal(camera.viewLabel(camera.startingView(null, 'Chase', true)), 'First Person');
  assert.deepEqual(tracks.cupPlan(tracks.courseById('canyon')), ['canyon', 'crane', 'reef', 'magma']);
  writeFileSync(net, 'export function guardNet() {}');
  assert.throws(() => check({ site }), /Unreviewed Bodee Bikes/);
  writeFileSync(net, current);
  rmSync(join(site, 'app/api/family-game-profile/route.ts'));
  assert.throws(() => check({ site }), /route.ts/);
});

// Exercise the actual website export without a browser, child account or network.
for (const action of ['create', 'join', 'resume']) {
  test('managed race automatically sends ' + action + ' after the signed directory responds', async t => {
    // Use the exported file URL so relative imports resolve as in the browser.
    const client = await import(new URL('../' + bundle + '/guard-net.js', import.meta.url));
    const sent = [], notices = [], frame = new EventTarget();
    frame.document = { getElementById: () => ({}) };
    frame.parent = { postMessage: msg => notices.push(msg.type) };
    const socket = { readyState: 1, send: msg => sent.push(JSON.parse(msg)), close() {} };
    const net = client.guardNet('wss://fixture.invalid', { reset() {}, joined() {}, status() {} }, () => socket, frame);
    t.after(() => net.disconnect());
    assert.deepEqual(notices, ['bikes-ready']);
    const pass = Buffer.from(JSON.stringify({ family: 'a'.repeat(32), player: 'b'.repeat(32) })).toString('base64url') + '.fixture';
    const grant = source => frame.dispatchEvent(Object.assign(new Event('message'), { source, data: { type: 'bikes-pass', pass } }));
    grant({});
    assert.equal(socket.onopen, undefined);
    grant(frame.parent);
    socket.onopen();
    const directory = session => socket.onmessage({ data: JSON.stringify({ type: 'directory', session, name: 'Test', host: 'Host' }) });
    directory('busy');
    assert.deepEqual(sent, [{ type: 'auth', pass }]);
    directory(action);
    directory(action);
    assert.deepEqual(sent.slice(1), [{ type: action }]);
    const { cleanGarage, familySlot, setPlate, setGirl } = await import(new URL('../' + bundle + '/garage.js', import.meta.url));
    const slot = await familySlot('a'.repeat(32), 'b'.repeat(32));
    assert.match(slot, /^family-[a-f0-9]{32}$/);
    const data = cleanGarage({look: setGirl(setPlate(0, 42), true), bike: 8, badges: ['park']});
    socket.onmessage({ data: JSON.stringify({ type: 'joined', ticket: { seat: 1 }, garage: {revision: 3, data} }) });
    const profile = await client.garageReady;
    assert.deepEqual(profile.snapshot(), data);
    assert.equal(profile.book().xp, 25);
    profile.book().earn('bridge');
    const saving = profile.drain();
    const write = sent.at(-1);
    assert.deepEqual(write, {type: 'command', id: 1, action: 'garage', revision: 3, data: profile.snapshot()});
    assert.equal(write.data.look, data.look);
    assert.equal(write.data.bike, 8);
    assert.deepEqual(write.data.badges, ['bridge', 'park']);
    socket.onmessage({data: JSON.stringify({type: 'ok', id: write.id, garage: {revision: 4, data: write.data}})});
    await saving;
    assert.equal(profile.status(), 'Saved to BodeeGuard');
  });
}
