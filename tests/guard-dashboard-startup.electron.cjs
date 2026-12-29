'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Electron browser fixture. */
// Run with BodeeGuard's scripts/run-electron-fixture.js. No live credentials or network.
const { app, BrowserWindow, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { buildDashboardAssets } = require('../scripts/build-guard-dashboard.cjs');
const { load } = require('./guard-dashboard-loader.cjs');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-startup-'));
app.setPath('userData', profile);
app.disableHardwareAcceleration();
const site = path.resolve(__dirname, '../public');
const students = Array.from({ length: 8 }, (_, i) => ({ id: 'id-' + i, name: 'Student ' + i, grade: '5' }));
const devices = students.map(({ id }, i) => ({
  student_id: id, id: '10000000-0000-4000-8000-00000000000' + i, last_seen_at: new Date().toISOString(),
  computer_name: 'Fixture ' + i, app_version: 'test', revision: 1, acknowledged_revision: 1, locked: false,
}));
const family = {
  students, devices, serverTime: new Date().toISOString(), family: {}, activity: [], monitoring: { games: [] }, schoolActivities: [],
  rules: {
    revision: 1, subjects: [{ id: 'sub', title: 'School', url: 'https://school.example/',
      assignments: students.map(student => ({ studentId: student.id, dailyGoalMinutes: 45 })) }],
    schedule: { enabled: false, timeZone: 'America/Chicago', days: [1,2,3,4,5], start: '08:00', end: '15:00', breaks: [], exceptions: [] },
  },
};
const paths = [], initial = [], errors = [], actions = [];
const api = async route => { paths.push(route); return route === '/session' ? { ready: true } : family; };
const workspace = load('workspace/route.ts', { api }), bridge = load('bridge/route.ts', { api });
let origin, hold, failOnce, heldRequest;
function reply(command) {
  actions.push(command.action);
  if (command.action === 'media') {
    const route = command.path || '';
    const body = route === '/api/students' ? students : route.endsWith('requests-count') ? { count: 0 }
      : /settings|assignments/.test(route) ? {} : [];
    return { status: 200, body };
  }
  if (command.action === 'game-room') return { children: [], matches: [], players: [], games: [], invitations: [] };
  return { students, count: 0, items: [], lists: [], worksheets: [], defaults: {}, date: '2026-01-01', challenges: [] };
}
const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, origin);
    if (pathname === '/' || (pathname === '/guard/dashboard/bridge/' && req.method === 'GET')) {
      const response = pathname === '/' ? await workspace.GET(new Request(origin + '/guard/dashboard/workspace/')) : await bridge.GET();
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text()); return;
    }
    if (req.method === 'POST') {
      let data = ''; for await (const chunk of req) data += chunk;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(reply(JSON.parse(data)))); return;
    }
    if (!/^\/guard-(admin|icons)\//.test(pathname)) { res.writeHead(404); res.end(); return; }
    if (/\.(js|css)$/.test(pathname) && paths.length === 1) initial.push(pathname);
    if (pathname.includes('/packed-part-')) {
      if (failOnce) { failOnce = false; res.writeHead(503); res.end(); return; }
      if (hold) { heldRequest = true; await hold; }
    }
    const file = path.join(site, pathname);
    assert.ok(file.startsWith(site + path.sep));
    const mime = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'image/webp', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(file));
  } catch (error) { errors.push(error.message); res.end(); }
});
const delay = ms => new Promise(done => setTimeout(done, ms));
async function run() {
  Object.assign(process.env, await buildDashboardAssets(), { BODEE_GAMES_CHILD_PROFILES_ENABLED: 'true' });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  origin = 'http://127.0.0.1:' + server.address().port;
  session.defaultSession.webRequest.onBeforeRequest((info, done) => done({
    cancel: !(info.url.startsWith(origin + '/') || /^(blob|data):/.test(info.url))
  }));
  const win = new BrowserWindow({ show: false, width: 390, height: 844, useContentSize: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const wc = win.webContents;
  wc.on('console-message', event => {
    if (/Uncaught|Dashboard section failed|Refused to execute/.test(event.message)) errors.push([event.message, event.sourceId, event.lineNumber]);
  });
  const js = code => wc.executeJavaScript(code);
  async function until(code) {
    for (let i = 0; i < 160; i++) { if (await js(code)) return; await delay(40); }
    throw Error('Timed out waiting for ' + code + ' ' + JSON.stringify(errors));
  }
  const click = selector => js('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const open = async id => {
    await click('.nav-item[data-tab="' + id + '"]');
    await until('document.querySelector("#tab-' + id + '.active:not([data-loading-panel])") !== null');
  };
  await win.loadURL(origin + '/');
  await until('!document.querySelector("#cloud-dashboard-loading") && document.querySelectorAll(".monitor-card").length === 8');
  assert.deepEqual(paths, ['/session', undefined]);
  assert.equal(initial.length, new Set(initial).size);
  assert.ok(initial.length <= 20, initial.join(', '));
  assert.ok(initial.includes('/guard-admin/' + process.env.GUARD_DASHBOARD_CSS));
  assert.ok(initial.includes('/guard-admin/' + process.env.GUARD_DASHBOARD_JS));
  const hidden = await js('document.querySelectorAll(".tab-content:not(.active) *").length');
  assert.ok(hidden < 3000);
  assert.equal(await js('document.querySelectorAll("template[data-dashboard-panel]").length'), 12);
  assert.ok(await js('document.body.classList.contains("cloud-mobile")'));
  assert.equal(await js('!!document.querySelector("#video-yt-url, .cloud-game-header, #spelling-admin-status")'), false);
  console.log('First overview with eight children,', initial.length, 'unique JS/CSS requests and', hidden, 'hidden elements');

  await js("window.addEventListener('unhandledrejection', e => console.error('Uncaught', e.reason.stack))");
  let release;
  hold = new Promise(done => { release = done; });
  await click('.nav-item[data-tab="family-games"]');
  await until('document.querySelector("#tab-family-games[aria-busy=true] [role=status]") !== null');
  for (let i = 0; i < 100 && !heldRequest; i++) await delay(20);
  assert.ok(heldRequest);
  await open('overview');
  release(); hold = null;
  await delay(250);
  assert.equal(await js('!!document.querySelector(".cloud-game-header, [data-loading-panel]")'), false);
  assert.ok(!actions.includes('game-room'));
  await open('family-games');
  await until('!!document.querySelector(".cloud-game-header")');
  assert.ok(actions.includes('game-room'));

  await click('[data-media-kind=videos] .mobile-media-open');
  await until('!!document.querySelector("#tab-videos.mobile-media-add .mobile-media-add-form #video-yt-url")');
  await js('document.querySelector("#video-yt-url").value="unsaved draft"');
  await open('spelling');
  assert.ok(await js('!!document.querySelector(".mobile-spelling-coach")'));
  await click('[data-media-kind=videos] .mobile-media-open');
  assert.equal(await js('document.querySelector("#video-yt-url").value'), 'unsaved draft');
  for (const [name, field] of [['music','music-yt-url'],['audiobooks','ab-youtube-url']]) {
    await click('[data-media-kind=' + name + '] .mobile-media-open');
    await until('!!document.querySelector("#tab-' + name + '.mobile-media-add .mobile-media-add-form #' + field + '")');
  }
  await js('document.dispatchEvent(new Event("cloud-open-song-requests"))');
  await until('!!document.querySelector("#tab-music.active:not(.mobile-media-add) #mreq-list")');
  await open('learning-videos');
  assert.equal(await js('document.querySelectorAll("#tab-learning-videos .video-destinations").length'), 1);

  win.setContentSize(1366, 768);
  await until('!document.body.classList.contains("cloud-mobile")');
  for (const id of ['calendar', 'vocabulary', 'poems', 'typing', 'quizzes', 'worksheets', 'bible', 'economy', 'family-watch', 'family-games', 'overview']) await open(id);
  assert.equal(await js('document.querySelectorAll(".cloud-game-header").length'), 1);
  assert.equal(await js('document.querySelectorAll("template[data-dashboard-panel]").length'), 0);
  failOnce = true;
  await click('.nav-item[data-tab="math-coach"]');
  await until('!!document.querySelector("#tab-math-coach .cloud-panel-status button")');
  await click('#tab-math-coach .cloud-panel-status button');
  await until('!!document.querySelector("#tab-math-coach.active:not([data-loading-panel])")');
  await open('overview');
  assert.deepEqual(errors, []);
  console.log('Passed delayed navigation, first-use forms, retained draft, school tabs, games, mobile/desktop and failed import retry.');
}
app.whenReady().then(run).then(() => app.exit(0), error => { console.error(error, errors); app.exit(1); });
