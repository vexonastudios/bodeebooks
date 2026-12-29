import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sectionEntries } from '../scripts/build-guard-dashboard.cjs';
import { load, CloudApiError } from './guard-dashboard-loader.cjs';
import test from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

const origin = 'https://www.bodeebooks.com';
const deviceId = '10000000-0000-4000-8000-000000000001';

test('documents send editable text only through the signed-in same-origin file upload', async () => {
  const calls = [];
  const api = async (path, init) => { calls.push({path,body:JSON.parse(init.body)}); return {saved:true}; };
  const document = {id:crypto.randomUUID(),studentId:deviceId,purpose:'paper',title:'My story',text:'I can keep writing.'};
  const input = {...document,action:'upload-file',householdId:'ignored',storagePath:'ignored',source:'child'};
  const route = load('upload/route.ts', {api});
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/files/upload',body:document}]);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await load('upload/route.ts',{api,authenticated:false}).POST(request(input))).status,401);
  assert.equal((await load('bridge/route.ts',{api}).POST(request(input))).status,400);
  assert.equal(calls.length,1);
});

test('update buttons use the signed-in parent bridge and never select an installer, URL or family', async () => {
  const calls = [];
  const api = async (path, init) => { calls.push({path,body:JSON.parse(init.body)}); return {delivery:'sent'}; };
  const route = load('bridge/route.ts', {api});
  for (const kind of ['update-check', 'update-retry', 'update-restart', 'update-reopen']) {
    const command = {kind,deviceId,studentId:crypto.randomUUID(),requestId:crypto.randomUUID(),revision:Date.now()};
    const input = {action:'computer-command',...command,householdId:'ignored',target:'ignored',url:'ignored'};
    assert.deepEqual(await (await route.POST(request(input))).json(),{delivery:'sent'});
    assert.deepEqual(calls.at(-1),{path:'/computers/command',body:command});
    assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
    assert.equal((await load('bridge/route.ts',{api,authenticated:false}).POST(request(input))).status,401);
  }
  assert.equal(calls.length,4);
});

test('offline update and cancellation forward the version and request ID only within the authenticated dashboard', async () => {
  const calls = [], expiresAt = Date.now() + 48 * 3600000;
  const api = async (path, init) => {
    const body = JSON.parse(init.body);
    calls.push({path, body});
    return body.kind === 'update-queue' ? {delivery:'queued', expiresAt} : {delivery:'cancelled'};
  };
  const route = load('bridge/route.ts', {api});
  const selection = {deviceId, studentId:crypto.randomUUID(), requestId:crypto.randomUUID(), target:'1.2.385'};
  for (const kind of ['update-queue','update-cancel']) {
    const input = {action:'computer-command',kind,...selection,householdId:'ignored',url:'ignored',channel:'ignored',expiresAt:1};
    const expected = kind === 'update-queue' ? {delivery:'queued', expiresAt} : {delivery:'cancelled'};
    assert.deepEqual(await (await route.POST(request(input))).json(),expected);
    assert.deepEqual(calls.at(-1),{path:'/computers/command',body:{kind,...selection}});
    assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
    assert.equal((await load('bridge/route.ts',{api,authenticated:false}).POST(request(input))).status,401);
  }
  assert.equal(calls.length,2);
});

test('chores forwards the selected date and scope without caller-controlled refunds', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (path, init) => {
    calls.push({path, body: JSON.parse(init.body)});
    return {items: [], history: [{id: deviceId, date: '2026-11-04', penaltyAmount: 10, penaltyRefunded: true}]};
  }});
  for (const operation of ['excuse', 'excuse-before-today', 'excuse-through-today', 'refund']) {
    const input = {operation, id: deviceId, date: '2026-11-04', requestId: crypto.randomUUID(), ...(operation === 'refund' ? {} : {revision: 7, reviewedDate: '2026-12-12'})};
    const result = await route.POST(request({action: 'chores', ...input, householdId: 'ignored', penaltyAmount: 1000}));
    assert.equal(result.status, 200);
    assert.deepEqual(calls.at(-1), {path: '/chores', body: input});
    assert.equal((await result.json()).history[0].penaltyAmount, 10);
  }
});

test('White Noise bridge restores every parent operation without forwarding caller authority', async () => {
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({path, body: JSON.parse(init.body)}); return {saved: true}; } });
  for (const operation of ['list', 'enabled', 'begin', 'finish', 'preview', 'remove']) {
    const input = {action: 'white-noise', operation, studentId: deviceId, enabled: false, id: deviceId, title: 'Quiet rain', scope: 'family', size: 1234, sha256: 'a'.repeat(64), householdId: 'forged', isReleaseOperator: true, object_key: 'forged', url: 'https://foreign.example', password: 'never-forward'};
    assert.equal((await route.POST(request(input))).status, 200);
    assert.deepEqual(calls.at(-1), {path: '/white-noise', body: {action: operation, studentId: deviceId, enabled: false, id: deviceId, title: 'Quiet rain', scope: 'family', size: 1234, sha256: 'a'.repeat(64)}});
  }
  const input = {action: 'white-noise', operation: 'list'};
  assert.equal((await load('bridge/route.ts', {authenticated: false}).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, {requestOrigin: 'https://foreign.example'}))).status, 403);
  assert.equal((await route.POST(request({...input, operation: '../../settings'}))).status, 400);
  assert.equal(calls.length, 6);
});

test('served parent workspace includes White Noise, its maintained assets and bounded upload origin', async () => {
  const result = await load('workspace/route.ts').GET(new Request(`${origin}/guard/dashboard/workspace/`));
  const html = await result.text();
  assert.equal(result.status, 200);
  assert.equal((html.match(/data-tab="white-noise"/g) || []).length, 1);
  assert.equal((html.match(/id="cloud-white-noise"/g) || []).length, 1);
  assert.match(html, /cloud-white-noise\.css\?v=20261109-white-noise1/);
  assert.match(html, /cloud-workspace\.js\?v=20261229-start/);
  assert.match(html, /cloud-monitoring\.css\?v=controls2/);
  assert.match(html, /cloud-assistant\.css\?v=20261226-dictation1/);
  assert.match(fs.readFileSync('public/guard-admin/cloud-workspace.js', 'utf8'), /cloud-assistant\.js\?v=clarity3/);
  assert.equal((html.match(/cloud-economy-controls\.css/g) || []).length, 1);
  assert.match(html, /cloud-economy-controls\.css\?v=20261223-inline-gift/);
  assert.match(html, /id="reward-gift"/);
  assert.match(html, /cloud-messages\.css\?v=20261221-chat-back/);
  const workspace = fs.readFileSync('public/guard-admin/cloud-workspace.js','utf8');
  assert.match(workspace, /cloud-mobile\.js\?v=clarity3/);
  assert.match(html, /cloud-mobile\.css\?v=clarity3/);
  assert.match(workspace, /cloud-daily-plan\.js\?v=20261228-search/);
  assert.match(workspace, /cloud-monitoring\.js\?v=20261227-connections/);
  assert.match(workspace, /cloud-notification-navigation\.js\?v=20261217-safari1/);
  assert.match(html, /cloud-reports\.css\?v=20261228-inline/);
  assert.match(workspace, /cloud-records\.js\?v=20261214-reports1/);
  for (const id of ['cloud-report-picker','cloud-report-toggle','cloud-reports-filters','cloud-report-export',
    'cloud-time-reports','cloud-computer-reports','cloud-assessment-reports','cloud-reading-reports',
    'cloud-daily-reports','cloud-practice-reports','cloud-geography-reports','cloud-spanish-reports']) {
    assert.equal(html.split('id="' + id + '"').length, 2, 'one Reports control or panel for ' + id);
  }
  assert.match(workspace, /cloud-approved-apps\.js\?v=20261215-access1/);
  assert.match(workspace, /cloud-push-client\.js\?v=games1/);
  assert.match(workspace, /cloud-update-progress\.js\?v=20261228-inline/);
  assert.match(workspace, /cloud-song-requests\.js\?v=20261223-song-review/);
  assert.match(fs.readFileSync('public/guard-admin/cloud-dashboard-features.js', 'utf8'), /cloud-economy\.js\?v=20261223-inline-gift/);
  const songs = fs.readFileSync('public/guard-admin/cloud-song-requests.js','utf8');
  assert.match(songs, /cloud-song-request-review\.js\?v=20261223-song-review/);
  assert.match(songs, /cloud-song-requests\.css\?v=20261223-song-review/);
  assert.match(workspace, /approvedApps\.scanSignal\(hint\.studentId\)/);
  assert.match(fs.readFileSync('public/guard-admin/cloud-approved-apps.js','utf8'), /cloud-approved-apps\.css\?v=20261215-access1/);
  const connect = result.headers.get('content-security-policy').split(';').find(part => part.trim().startsWith('connect-src')).trim().split(/\s+/);
  assert.ok(connect.includes('https://bodeeguard-cloud-assets.james-7f8.workers.dev'));
  assert.ok(!connect.includes('*') && !connect.includes('https:'));
  const workspaceSource = fs.readFileSync('public/guard-admin/cloud-workspace.js', 'utf8');
  assert.match(workspaceSource, /import \{ setupWhiteNoise \} from '\.\/cloud-white-noise\.js\?v=20261109-white-noise1'/);
  assert.match(workspaceSource, /const whiteNoise = setupWhiteNoise\(\{ endpoint \}\)/);
  assert.match(workspaceSource, /whiteNoise\.setActive\(id === 'white-noise'\)/);
  for (const name of ['cloud-white-noise.js', 'cloud-white-noise.css']) assert.ok(fs.statSync(`public/guard-admin/${name}`).size > 100);
});
test('Quizlet review uses authenticated fixed routes and never accepts child text or household authority from the parent bridge',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const settings={action:'quizlet-review-settings',studentId:deviceId,enabled:true,householdId:'forged',question:'never-forward'};
  assert.equal((await route.POST(request(settings))).status,200);
  assert.deepEqual(calls[0],{path:'/quizlet-review/settings',body:{studentId:deviceId,enabled:true}});
  await route.POST(request({action:'quizlet-review-list',studentId:deviceId,offset:50,householdId:'forged'}));
  assert.deepEqual(calls[1],{path:'/quizlet-review/list',body:{studentId:deviceId,offset:50}});
  await route.POST(request({action:'quizlet-review-clear',studentId:deviceId,confirmation:true,householdId:'forged'}));
  assert.deepEqual(calls[2],{path:'/quizlet-review/clear',body:{studentId:deviceId,confirmation:true}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(settings))).status,401);
  assert.equal((await route.POST(request(settings,{requestOrigin:'https://foreign.example'}))).status,403);
  const manifest=JSON.parse(fs.readFileSync('app/guard/dashboard/generated/workspace.json','utf8'));
  assert.match(manifest.html,/id="cloud-quizlet-review"/);
});

test('parent exit controls keep authentication, same-origin protection, explicit confirmation and fixed authority',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const settings={action:'parent-exit-settings',studentId:deviceId,showIcon:true,householdId:'forged',password:'never-forward'};
  assert.equal((await route.POST(request(settings))).status,200);
  assert.deepEqual(calls.at(-1),{path:'/parent-exit/settings',body:{studentId:deviceId,showIcon:true}});
  const review={action:'parent-exit-review',id:deviceId,studentId:deviceId,decision:'deduct',confirmation:true,householdId:'forged',coins:999};
  assert.equal((await route.POST(request(review))).status,200);
  assert.deepEqual(calls.at(-1),{path:'/parent-exit/review',body:{id:deviceId,studentId:deviceId,decision:'deduct',confirmation:true}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(review))).status,401);
  assert.equal((await route.POST(request(review,{requestOrigin:'https://foreign.example'}))).status,403);
  const clear={action:'parent-exit-clear',confirmation:true,householdId:'forged',decision:'deduct',reports:[{id:deviceId,studentId:deviceId,sequence:3,password:'never-forward',coins:100}]};
  assert.equal((await route.POST(request(clear))).status,200);
  assert.deepEqual(calls.at(-1),{path:'/parent-exit/clear',body:{confirmation:true,reports:[{id:deviceId,studentId:deviceId,sequence:3}]}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(clear))).status,401);
  assert.equal((await route.POST(request(clear,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal(calls.length,3);
  const manifest=JSON.parse(fs.readFileSync('app/guard/dashboard/generated/workspace.json','utf8'));
  assert.match(manifest.html,/id="cloud-parent-exit-controls"/);
  assert.match(fs.readFileSync('public/guard-admin/cloud-workspace.js','utf8'),/parentExitControls.render\(\)/);
});

test('App Launcher bridge restores per-computer approvals with parent authentication and fixed authority', async () => {
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { computers: [], apps: [] }; } });
  assert.equal((await route.POST(request({ action: 'approved-apps', operation: 'list', householdId: 'forged' }))).status, 200);
  assert.deepEqual(calls[0], { path: '/apps', body: { action: 'list' } });
  const scan = { action: 'approved-apps', operation: 'scan', deviceId: 'synthetic-device', studentId: deviceId, householdId: 'forged', executable: 'forged.exe' };
  assert.equal((await route.POST(request(scan))).status, 200);
  assert.deepEqual(calls.pop(), { path: '/apps', body: { action: 'scan', deviceId: scan.deviceId, studentId: scan.studentId } });
  const input = { action: 'approved-apps', operation: 'approve', id: deviceId, deviceId: 'synthetic-device', studentId: deviceId, sha256: 'a'.repeat(64), revision: 3, approved: true, householdId: 'forged', executable: 'forged.exe', signature_valid: true };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[1], { path: '/apps', body: { action: 'approve', id: input.id, deviceId: input.deviceId, studentId: input.studentId, sha256: input.sha256, revision: 3, approved: true } });
  const schedule = { days:[1,2], start:'15:00', end:'19:00', afterSchool:true };
  const custom = {...input, reviewBuild:'parent-exe-v1', accessSchedule:{...schedule, path:'bad', householdId:'forged'}};
  assert.equal((await route.POST(request(custom))).status, 200);
  const reviewed = calls.pop().body;
  assert.deepEqual(reviewed.accessSchedule,schedule);
  assert.equal(reviewed.reviewBuild,'parent-exe-v1');
  assert.equal((await route.POST(request({...custom, approved:false}))).status, 200);
  const removed = calls.pop().body;
  assert.equal(removed.reviewBuild,undefined);
  assert.equal(removed.accessSchedule,undefined);
  assert.equal((await route.POST(request({...custom, accessSchedule:null}))).status, 200);
  assert.equal(calls.pop().body.accessSchedule,null);
  assert.equal((await route.POST(request({...custom, accessSchedule:{}}))).status, 400);
  const reviewBuild = 'antigravity-ide-2.10.0-x64';
  for (const [patch, expected] of [[{reviewBuild},reviewBuild],[{reviewBuild,approved:false},undefined],[{reviewBuild:'other'},undefined]]) {
    assert.equal((await route.POST(request({...input,...patch}))).status, 200);
    const {body} = calls.pop();
    assert.equal(body.reviewBuild, expected);
    assert.equal(body.signature_valid, undefined);
  }
  assert.equal((await load('bridge/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
});

test('full media panels do not crash dashboard initialization when the compact library is absent', async () => {
  const response = await load('workspace/route.ts').GET(new Request(`${origin}/guard/dashboard/workspace/`));
  const html = await response.text();
  assert.doesNotMatch(html, /id="cloud-learning-videos"/);
  const source = fs.readFileSync('public/guard-admin/cloud-learning-videos-ui.js', 'utf8');
  const { setupCloudLearningVideos } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  let calls = 0;
  const library = setupCloudLearningVideos({ root: null, parent: true, request: () => { calls++; } });
  library.setActive(true); library.setCategory('music'); library.clear();
  assert.equal(calls, 0);
  assert.match(html, /cloud-workspace\.js\?v=[a-zA-Z0-9-]+/);
});

test('the dashboard loads phone styles in the head at the same breakpoint used by mobile navigation', async () => {
  const response = await load('workspace/route.ts').GET(new Request(`${origin}/guard/dashboard/workspace/`));
  const head = (await response.text()).split('</head>')[0];
  assert.match(head, /<link rel="stylesheet" href="\/guard-admin\/cloud-dashboard-loading\.css\?v=20261228-mobile-start">/);
  const media = head.match(/parent-mobile\.css" media="([^"]+)"/)?.[1];
  assert.ok(media);
  assert.ok(fs.readFileSync('public/guard-admin/cloud-dashboard-loading.css', 'utf8').includes(`@media ${media} {`));
  assert.ok(fs.readFileSync('public/guard-admin/cloud-mobile.js', 'utf8').includes(`matchMedia('${media}')`));
});

test('dashboard removes its initial loading cover after success or a visible connection failure', async () => {
  const source = fs.readFileSync('public/guard-admin/cloud-workspace.js', 'utf8');
  const refresh = source.slice(source.indexOf('async function refresh()'), source.indexOf('const controlQueue ='));
  for (const ok of [true, false]) {
    const classes = new Set(['cloud-startup-loading']), attributes = {}, messages = [];
    let removed = false, rendered = false;
    const loader = { parentElement: { classList: { remove: name => classes.delete(name) }, setAttribute: (name, value) => { attributes[name] = value; } }, remove: () => { removed = true; } };
    const elements = { 'cloud-dashboard-loading': loader, 'live-text': {}, 'live-indicator': { dataset: {} } };
    await vm.runInNewContext(`${refresh}; refresh()`, {
      document: { hidden: false }, inFlight: null, timer: null, endpoint: '/synthetic', snapshot: null, usable: false, failures: 0,
      controlQueue: {version:0, mergeSnapshot:value=>value}, songRequests:{refreshPending(){}},
      AbortController, setTimeout: () => 1, clearTimeout() {}, byId: id => elements[id], setControls() {},
      feedback: (message, error) => messages.push({ message, error }), showSnapshot: () => { rendered = true; },
      connectionRefresh: { start() {}, isIdle: () => false }, livePush: {start() {}, isConnected: () => false},
      coloringStudio: {refreshPending() { messages.push('coloring-count'); }},
      parentSession: { read: async () => ({ ok, status: ok ? 200 : 503, json: async () => ok ? { serverTime: '2026-09-22T14:00:00Z' } : { error: 'Synthetic connection failure' } }) },
    });
    assert.equal(removed, true);
    assert.equal(classes.has('cloud-startup-loading'), false);
    assert.equal(attributes['aria-busy'], 'false');
    assert.equal(rendered, ok);
    assert.equal(messages.includes('coloring-count'), ok);
    if (!ok) assert.equal(messages.at(-1).error, true);
  }
});

test('School completion proxy strips submitted household, provider and reward authority', async () => {
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { saved: true }; } });
  const input = { action: 'review-school', id: deviceId, studentId: deviceId, subjectId: deviceId, date: '2026-09-08', revision: 0, rulesRevision: 1,
    completed: true, parentNotes: 'Private parent review', householdId: 'forged', source: 'provider', coins: 999 };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[0], { path: '/school/review', body: { id: deviceId, studentId: deviceId, subjectId: deviceId, date: input.date, revision: 0, rulesRevision: 1, completed: true, parentNotes: input.parentNotes } });
  assert.equal((await load('bridge/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
  await route.POST(request({ ...input, action: 'list-school' }));
  assert.deepEqual(calls[1], { path: '/school/list', body: { studentId: deviceId, date: input.date } });
});

test('School transfer proxy requires parent origin and forwards only the exact retained review', async () => {
  const calls = [], route = load('legacy/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { saved: true }; } });
  const input = { action: 'planSchoolTransfer', id: 'a'.repeat(64), requestId: deviceId, householdId: 'forged', rows: [], links: [], subjects: [], coins: 99 };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[0], { path: '/legacy/planSchoolTransfer', body: { id: input.id, requestId: deviceId } });
  assert.equal((await load('legacy/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
  await route.POST(request({ ...input, action: 'applySchoolTransfer', planId: deviceId, digest: 'b'.repeat(64) }));
  assert.deepEqual(calls[1], { path: '/legacy/applySchoolTransfer', body: { planId: deviceId, digest: 'b'.repeat(64) } });
  await route.POST(request({ ...input, action: 'rollbackSchoolTransfer', planId: deviceId }));
  assert.deepEqual(calls[2], { path: '/legacy/rollbackSchoolTransfer', body: { planId: deviceId } });
});

test('Worksheet transfer route forwards only the reviewed family snapshot and strips submitted rows or image authority',async()=>{
  const calls=[],route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}}),input={action:'planWorksheetTransfer',id:'a'.repeat(64),requestId:deviceId,studentId:deviceId,householdId:'forged',rows:[{}],audio:'forged',level:6};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planWorksheetTransfer',body:{id:input.id,requestId:deviceId}});assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyWorksheetTransfer',planId:deviceId,digest:'b'.repeat(64),recordings:[],coins:999}));assert.deepEqual(calls[1],{path:'/legacy/applyWorksheetTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});await route.POST(request({action:'rollbackWorksheetTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackWorksheetTransfer',body:{planId:deviceId}});
});

test('Poem transfer route forwards only the reviewed family snapshot and strips uploaded records or audio authority',async()=>{
  const calls=[],route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}}),input={action:'planPoemTransfer',id:'a'.repeat(64),requestId:deviceId,studentId:deviceId,householdId:'forged',rows:[{}],audio:'forged',level:6};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planPoemTransfer',body:{id:input.id,requestId:deviceId}});assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyPoemTransfer',planId:deviceId,digest:'b'.repeat(64),recordings:[],coins:999}));assert.deepEqual(calls[1],{path:'/legacy/applyPoemTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});await route.POST(request({action:'rollbackPoemTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackPoemTransfer',body:{planId:deviceId}});
});

test('Vocabulary transfer route forwards only the retained family review without submitted records or scores',async()=>{
  const calls=[],route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const input={action:'planVocabularyTransfer',id:'a'.repeat(64),requestId:deviceId,sourceId:'forged',studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planVocabularyTransfer',body:{id:input.id,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyVocabularyTransfer',planId:deviceId,digest:'b'.repeat(64),mastery:100}));assert.deepEqual(calls[1],{path:'/legacy/applyVocabularyTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackVocabularyTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackVocabularyTransfer',body:{planId:deviceId}});
});

test('Vocabulary parent route bounds terms and excludes submitted mastery, device and household authority',async()=>{
  const calls=[],route=load('vocabulary/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const terms=['steadfast','guile','integrity'].map(word=>({word,definition:'Synthetic exact '+word,score:100,id:'forged'}));
  const input={action:'command',kind:'list',id:deviceId,listId:deviceId,studentId:deviceId,revision:0,title:'Synthetic vocabulary',terms,householdId:'forged',deviceCredential:'private',coins:999,model:'forged'};
  assert.equal((await load('vocabulary/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);assert.equal((await route.POST(request(input,{contentType:'text/plain'}))).status,415);
  assert.equal((await route.POST(request({...input,title:'a'.repeat(1024*1024)}))).status,413);assert.equal((await route.POST(request({...input,kind:'respond'}))).status,400);assert.equal((await route.POST(request({...input,terms:Array(61).fill(terms[0])}))).status,400);
  const result=await route.POST(request(input));assert.equal(result.status,200);assert.match(result.headers.get('cache-control'),/no-store/);assert.deepEqual(calls[0],{path:'/vocabulary/command',body:{id:deviceId,kind:'list',studentId:deviceId,listId:deviceId,revision:0,title:input.title,terms:terms.map(({word,definition})=>({word,definition}))}});
  await route.POST(request({action:'list',studentId:deviceId,offset:2,view:'archived',householdId:'forged'}));assert.deepEqual(calls[1],{path:'/vocabulary/list',body:{studentId:deviceId,offset:2,view:'archived'}});
});

test('Science transfer route accepts only the family archive review and excludes submitted records and balances',async()=>{
  const calls=[],route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const input={action:'planScienceTransfer',id:'a'.repeat(64),requestId:deviceId,sourceId:'forged',studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planScienceTransfer',body:{id:input.id,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyScienceTransfer',planId:deviceId,digest:'b'.repeat(64),researchEnergy:9999}));assert.deepEqual(calls[1],{path:'/legacy/applyScienceTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackScienceTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackScienceTransfer',body:{planId:deviceId}});
});
test('Science parent route bounds lists and excludes device, household, answer and provider authority',async()=>{
  const calls=[],route=load('science-spelling/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const input={action:'command',kind:'list',id:deviceId,listId:deviceId,revision:0,title:'Synthetic science',student_ids:[deviceId],words:[{word:'molecule',definition:'A group of atoms',correct:true,id:'forged',audio_url:'https://foreign.example'}],householdId:'forged',deviceCredential:'private',coins:999,model:'forged'};
  assert.equal((await load('science-spelling/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);assert.equal((await route.POST(request(input,{contentType:'text/plain'}))).status,415);
  assert.equal((await route.POST(request({...input,title:'a'.repeat(1024*1024)}))).status,413);assert.equal((await route.POST(request({...input,kind:'attempt'}))).status,400);assert.equal((await route.POST(request({...input,words:Array(151).fill({word:'molecule'})}))).status,400);
  const result=await route.POST(request(input));assert.equal(result.status,200);assert.match(result.headers.get('cache-control'),/no-store/);assert.deepEqual(calls[0],{path:'/science-spelling/command',body:{id:deviceId,kind:'list',listId:deviceId,revision:0,title:input.title,student_ids:[deviceId],words:[{word:'molecule',definition:'A group of atoms'}]}});
  await route.POST(request({action:'list',view:'history',studentId:deviceId,offset:200,householdId:'forged'}));assert.deepEqual(calls[1],{path:'/science-spelling/list',body:{studentId:deviceId,view:'history',offset:200}});
});
test('Spelling photo bridge restricts parent origin and body size and forwards only the exact scan',async()=>{
  const calls=[],route=load('spelling-scan/route.ts',{api:async(path,init)=>{const body=JSON.parse(init.body);if(body.mime==='text/html')throw new CloudApiError('Unsupported photo',400);calls.push({path,body});return{words:[]};}});
  const input={id:deviceId,data:'a'.repeat(150000),mime:'image/jpeg',householdId:'forged',model:'forged',studentName:'Private',fileUrl:'https://foreign.example'};
  assert.equal((await load('spelling-scan/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);assert.equal((await route.POST(request(input,{contentType:'text/plain'}))).status,415);
  assert.equal((await route.POST(request({...input,data:'a'.repeat(5*1024*1024)}))).status,413);assert.equal((await route.POST(request({...input,mime:'text/html'}))).status,400);
  const result=await route.POST(request(input));assert.equal(result.status,200);assert.match(result.headers.get('cache-control'),/no-store/);assert.deepEqual(calls,[{path:'/spelling/scan',body:{id:deviceId,data:input.data,mime:'image/jpeg'}}]);
  assert.match(fs.readFileSync('app/guard/dashboard/cloud-api.ts','utf8'),/path === "\/spelling\/scan"/);
});
test('legacy transfer uses parent-only fixed actions and bounded payloads without submitted authority', async () => {
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {saved:true};}});
  const input={action:'put',id:'a'.repeat(64),sha256:'b'.repeat(64),data:'ZGF0YQ==',householdId:'forged',token:'secret',storagePath:'/other'};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/legacy/put',body:{id:input.id,sha256:input.sha256,data:input.data}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await route.POST(request({...input,action:'constructor'}))).status,400);
  assert.equal((await route.POST(request({...input,data:'a'.repeat(3*1024*1024)}))).status,413);
});

test('Transfer activation requires parent origin and exact reviewed plan, without submitted balance authority',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const input={action:'applyActivation',planId:deviceId,digest:'a'.repeat(64),balance:9999,householdId:'forged',studentId:deviceId,records:[{}]};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/legacy/applyActivation',body:{planId:deviceId,digest:'a'.repeat(64)}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'rollbackActivation',planId:deviceId,balances:{coins:9999},householdId:'forged'}));
  assert.deepEqual(calls[1],{path:'/legacy/rollbackActivation',body:{planId:deviceId}});
  const mappings=[{sourceId:'original',studentId:deviceId,includeWallet:true}];
  await route.POST(request({action:'planActivation',id:'a'.repeat(64),requestId:deviceId,mappings,manifest:{},coins:9999}));
  assert.deepEqual(calls[2],{path:'/legacy/planActivation',body:{id:'a'.repeat(64),requestId:deviceId,mappings}});
});

test('Typing transfer bridge only forwards archive, source identity and exact review IDs',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'planTypingTransfer',id:'a'.repeat(64),sourceId:'original-child',requestId:deviceId,studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planTypingTransfer',body:{id:input.id,sourceId:input.sourceId,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyTypingTransfer',planId:deviceId,digest:'b'.repeat(64),coins:9999}));assert.deepEqual(calls[1],{path:'/legacy/applyTypingTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackTypingTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackTypingTransfer',body:{planId:deviceId}});
});

test('Daily transfer bridge only forwards archive, source identity and exact review IDs',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'planDailyTransfer',id:'a'.repeat(64),sourceId:'original-child',requestId:deviceId,studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planDailyTransfer',body:{id:input.id,sourceId:input.sourceId,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyDailyTransfer',planId:deviceId,digest:'b'.repeat(64),coins:9999}));assert.deepEqual(calls[1],{path:'/legacy/applyDailyTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackDailyTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackDailyTransfer',body:{planId:deviceId}});
});
test('Practice transfer bridge only forwards archive, source identity and exact review IDs',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'planPracticeTransfer',id:'a'.repeat(64),sourceId:'original-child',requestId:deviceId,studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planPracticeTransfer',body:{id:input.id,sourceId:input.sourceId,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyPracticeTransfer',planId:deviceId,digest:'b'.repeat(64),coins:9999}));assert.deepEqual(calls[1],{path:'/legacy/applyPracticeTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackPracticeTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackPracticeTransfer',body:{planId:deviceId}});
});
test('Spelling transfer bridge only forwards archive, source identity and exact review IDs',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'planSpellingTransfer',id:'a'.repeat(64),sourceId:'original-child',requestId:deviceId,studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planSpellingTransfer',body:{id:input.id,sourceId:input.sourceId,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applySpellingTransfer',planId:deviceId,digest:'b'.repeat(64),coins:9999}));assert.deepEqual(calls[1],{path:'/legacy/applySpellingTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackSpellingTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackSpellingTransfer',body:{planId:deviceId}});
});
test('Geography transfer bridge only forwards archive, source identity and exact review IDs',async()=>{
  const calls=[];const route=load('legacy/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'planGeographyTransfer',id:'a'.repeat(64),sourceId:'original-child',requestId:deviceId,studentId:deviceId,coins:9999,householdId:'forged',rows:[{}]};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/legacy/planGeographyTransfer',body:{id:input.id,sourceId:input.sourceId,requestId:deviceId}});
  assert.equal((await load('legacy/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'applyGeographyTransfer',planId:deviceId,digest:'b'.repeat(64),coins:9999}));assert.deepEqual(calls[1],{path:'/legacy/applyGeographyTransfer',body:{planId:deviceId,digest:'b'.repeat(64)}});
  await route.POST(request({action:'rollbackGeographyTransfer',planId:deviceId,rows:[]}));assert.deepEqual(calls[2],{path:'/legacy/rollbackGeographyTransfer',body:{planId:deviceId}});
});
function request(input, { requestOrigin = origin, contentType = 'application/json' } = {}) {
  return new Request(`${origin}/guard/dashboard/bridge/`, { method: 'POST',
    headers: { ...(requestOrigin ? { origin: requestOrigin } : {}), 'content-type': contentType }, body: typeof input === 'string' ? input : JSON.stringify(input) });
}

test('Spelling bridge restricts parent list/settings commands and strips child attempts and household authority',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
  const input={action:'spelling-command',studentId:deviceId,id:deviceId,kind:'list',listId:deviceId,revision:0,title:'Synthetic weekly list',weekStart:'2026-09-07',testDate:'2026-09-11',status:'active',words:[{word:'letter'}],householdId:'forged',coins:999,attempts:[{correct:true}]};
  assert.equal((await route.POST(request(input))).status,200);assert.equal(calls[0].path,'/spelling/command');assert.equal(calls[0].body.householdId,undefined);assert.equal(calls[0].body.coins,undefined);assert.equal(calls[0].body.attempts,undefined);assert.deepEqual(calls[0].body.words,[{word:'letter'}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'list-spelling',studentId:deviceId,offset:100,credential:'secret',coins:99}));assert.deepEqual(calls[1],{path:'/spelling/list',body:{studentId:deviceId,offset:100}});
  // Parent-entered school scores use these fields; they are not child attempts.
  await route.POST(request({action:'spelling-command',studentId:deviceId,id:deviceId,kind:'school-results',listId:deviceId,correct:9,total:10,missed:['letter'],note:'Synthetic school test',coins:99,householdId:'forged',attempts:[{correct:true}]}));
  assert.deepEqual(calls[2],{path:'/spelling/command',body:{studentId:deviceId,id:deviceId,kind:'school-results',listId:deviceId,correct:9,total:10,missed:['letter'],note:'Synthetic school test'}});
});

test('assistant bridge requires parent sign-in and same-origin JSON, strips identity and arbitrary model/tools', async () => {
  const calls=[];
  const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {message:'Product help'};}});
  const input={action:'assistant-ask',prompt:'Help',requestId:deviceId,ai:true,history:[],topicId:'offline',contextTab:'overview',householdId:'foreign',apiKey:'secret',tools:['delete'],path:'https://attacker.example',model:'expensive'};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/assistant/ask',body:{prompt:'Help',requestId:deviceId,ai:true,history:[],topicId:'offline',contextTab:'overview'}}]);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  await route.POST(request({action:'assistant-welcome',householdId:'foreign'}));
  assert.deepEqual(calls[1],{path:'/assistant/welcome',body:{}});
  assert.equal((await route.POST(request({action:'assistant-execute'}))).status,400);
});

test('learning library bridge strips family authority and provides only fixed library routes', async () => {
  const calls=[]; const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  await route.POST(request({action:'list-learning-videos',householdId:'forged',studentId:'forged'}));
  assert.deepEqual(calls[0],{path:'/learning-videos/list',body:{}});
  const input={id:deviceId,revision:0,url:'https://youtu.be/47wkdQ80RSA',title:'Capitals',folder:'Songs',order:0,active:true,approved:true};
  await route.POST(request({...input,action:'save-learning-video',householdId:'forged',deviceCredential:'secret',path:'/elsewhere'}));
  assert.deepEqual(calls[1],{path:'/learning-videos/save',body:input});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request({action:'list-learning-videos'}))).status,401);
  assert.equal((await route.POST(request({action:'save-learning-video'},{requestOrigin:'https://foreign.example'}))).status,403);
  const workspace=await load('workspace/route.ts').GET(new Request(`${origin}/guard/dashboard/workspace/`));
  assert.match(workspace.headers.get('content-security-policy'),/frame-src 'self'/);
});

test('Reading bridge uses fixed routes and strips household, device and reward authority', async () => {
  const calls=[]; const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  const input={action:'reading-command',studentId:deviceId,id:deviceId,kind:'finish',bookId:deviceId,revision:2,householdId:'forged',deviceCredential:'forged',completionBonus:9000,path:'/arbitrary'};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/reading/command',body:{studentId:deviceId,id:deviceId,kind:'finish',bookId:deviceId,revision:2}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'list-reading',studentId:deviceId,householdId:'forged'}));
  assert.deepEqual(calls[1],{path:'/reading/list',body:{studentId:deviceId}});
  await route.POST(request({action:'reading-history',studentId:deviceId,bookId:deviceId,offset:50,deviceId:'forged'}));
  assert.deepEqual(calls[2],{path:'/reading/history',body:{studentId:deviceId,bookId:deviceId,offset:50}});
});

test('Store bridge preserves receipt and price revisions while rejecting submitted family authority', async () => {
  const calls=[]; const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  const input={action:'store-command',id:deviceId,kind:'refund',redemptionId:deviceId,revision:1,householdId:'forged',studentBalance:9000,deviceCredential:'forged',sender:'forged'};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/store/command',body:{id:deviceId,kind:'refund',revision:1,redemptionId:deviceId}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'list-store',studentId:deviceId,offset:50,householdId:'forged'}));
  assert.deepEqual(calls[1],{path:'/store/list',body:{studentId:deviceId,offset:50}});
});

test('Daily question bridge offers parent history only and strips submitted authority', async () => {
  const calls=[];const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  const input={action:'list-daily-questions',studentId:deviceId,offset:50,householdId:'forged',deviceCredential:'forged',coins:9999,questionId:deviceId};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/daily-questions/list',body:{studentId:deviceId,offset:50}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await route.POST(request({...input,action:'daily-questions-command'}))).status,400);
});

test('Practice report bridge forwards only the selected child, module and page',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{answers:[]};}});
  const input={action:'list-practice',studentId:deviceId,module:'words',offset:50,householdId:'foreign',coins:9999,selection:'forged'};
  assert.equal((await route.POST(request(input))).status,200);assert.deepEqual(calls[0],{path:'/practice/list',body:{studentId:deviceId,module:'words',offset:50}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await route.POST(request({action:'practice-command',studentId:deviceId,module:'words',selection:'forged'}))).status,400);
});

test('Typing bridge forwards only parent settings and rejects submitted reward and child authority', async () => {
  const calls=[]; const route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  const input={action:'typing-command',id:deviceId,studentId:deviceId,kind:'reset',revision:1,householdId:'forged',coins:9000,deviceCredential:'forged',correct_keystrokes:99999};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/typing/command',body:{id:deviceId,studentId:deviceId,kind:'reset',revision:1}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  await route.POST(request({action:'list-typing',studentId:deviceId,offset:50,householdId:'forged'}));
  assert.deepEqual(calls[1],{path:'/typing/list',body:{studentId:deviceId,offset:50}});
});

test('game bridge forwards only parent game controls, not client-chosen family or player authority', async () => {
  const calls=[]; const route=load('bridge/route.ts',{api:async (path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {};}});
  const settings={enabled:true,dailyMinutes:60,requireSchool:true,start:'08:00',end:'20:00',days:[1,2,3],unlockDate:null};
  assert.equal((await route.POST(request({action:'game-settings',studentId:deviceId,revision:1,settings,householdId:'forged'}))).status,200);
  assert.deepEqual(calls[0],{path:'/games/settings',body:{studentId:deviceId,revision:1,settings}});
  await route.POST(request({action:'game-action',gameAction:'cancel',id:deviceId,matchId:deviceId,revision:2,studentId:'forged',opponentId:'forged',deviceCredential:'forged'}));
  assert.deepEqual(calls[1],{path:'/games/action',body:{action:'cancel',id:deviceId,matchId:deviceId,revision:2}});
  await route.POST(request({action:'game-room',householdId:'forged'})); assert.deepEqual(calls[2],{path:'/games/room',body:{}});
  await route.POST(request({action:'game-add-time',studentId:deviceId,minutes:30,requestId:deviceId,householdId:'forged',coins:999}));
  assert.deepEqual(calls[3],{path:'/games/add-time',body:{studentId:deviceId,minutes:30,requestId:deviceId}});
});

test('workspace checks sign-in and household eligibility before serving shared controls', async () => {
  let calls = 0;
  const anonymous = load('workspace/route.ts', { authenticated: false, api: async () => { calls++; } });
  assert.equal((await anonymous.GET(new Request(`${origin}/guard/dashboard/workspace/`))).status, 401);
  assert.equal(calls, 0);
  const forbidden = load('workspace/route.ts', { api: async () => { throw new CloudApiError('Private Beta only', 403); } });
  const result = await forbidden.GET(new Request(`${origin}/guard/dashboard/workspace/`));
  assert.equal(result.status, 403);
  const html = await result.text();
  assert.match(html, /Private Beta only/);
  assert.doesNotMatch(html, /cloud-workspace\.js|overview-grid/);
});
test('workspace escapes identity, inherits real navigation, restricts scripts and never caches family HTML', async () => {
  const route = load('workspace/route.ts', { name: '<script>attack</script>' });
  const result = await route.GET(new Request(`${origin}/guard/dashboard/workspace/`));
  assert.equal(result.status, 200);
  assert.match(result.headers.get('cache-control'), /no-store/);
  assert.match(result.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(result.headers.get('x-frame-options'), 'SAMEORIGIN');
  const html = await result.text();
  assert.match(html, /&lt;script&gt;attack&lt;\/script&gt;/);
  assert.match(html, /cloud-workspace\.js\?v=20261229-start/, 'current controls replace an already-versioned generated bundle');
  assert.match(html, /cloud-reports\.css\?v=20261228-inline/, 'desktop and mobile receive the update panel styles');
  assert.doesNotMatch(html, /<script>attack|admin123|admin-password|kioskAPI/);
  for (const label of ['Live Monitoring', 'Student Management', 'Activity library', 'Learning Videos', 'Calendar / Schedule', 'Family Games', 'Account &amp; billing']) assert.ok(html.includes(label), label);
});
test('workspace checks household access and only the bridge builds the family overview', async () => {
  const calls = [];
  const api = async path => { calls.push(path); return { ready: true }; };
  const req = new Request(`${origin}/guard/dashboard/workspace/`);
  assert.equal((await load('workspace/route.ts', { api }).GET(req)).status, 200);
  assert.deepEqual(calls, ['/session']);
  assert.equal((await load('bridge/route.ts', { api }).GET()).status, 200);
  assert.deepEqual(calls, ['/session', undefined]);
  const unavailable = load('workspace/route.ts', { api: async () => ({ ready: false }) });
  assert.equal((await unavailable.GET(req)).status, 503);
  for (const status of [401, 403, 503]) {
    const denied = load('workspace/route.ts', { api: async () => { throw new CloudApiError('Unavailable', status); } });
    const result = await denied.GET(req);
    assert.equal(result.status, status);
    assert.match(result.headers.get('cache-control'), /private, no-store/);
    assert.doesNotMatch(await result.text(), /cloud-workspace|overview-grid|packed-|data-dashboard-panel/);
  }
});
test('direct workspace navigation returns to the Clerk-managed page for long-lived sessions', async () => {
  const route = load('workspace/route.ts');
  const result = await route.GET(new Request(`${origin}/guard/dashboard/workspace/`, { headers: { 'sec-fetch-dest': 'document' } }));
  assert.equal(result.status, 307);
  assert.equal(result.headers.get('location'), `${origin}/guard/dashboard/`);
});
test('outage text does not expose internal errors or show an empty household', async () => {
  const route = load('workspace/route.ts', { api: async () => { throw new Error('postgres secret connection detail'); } });
  const result = await route.GET(new Request(`${origin}/guard/dashboard/workspace/`));
  assert.equal(result.status, 503);
  const html = await result.text();
  assert.match(html, /temporarily unavailable/);
  assert.doesNotMatch(html, /postgres|No cloud test computers/);
});
test('both bridge methods require a parent session; missing and foreign origins cannot mutate', async () => {
  let calls = 0;
  const api = async () => { calls++; };
  const anonymous = load('bridge/route.ts', { authenticated: false, api });
  assert.equal((await anonymous.GET()).status, 401);
  assert.equal((await anonymous.POST(request({ action: 'add-student', name: 'Test' }))).status, 401);
  const route = load('bridge/route.ts', { api });
  for (const requestOrigin of [null, 'https://attacker.example', 'null']) assert.equal((await route.POST(request({ action: 'add-student' }, { requestOrigin }))).status, 403);
  assert.equal(calls, 0);
});
test('bridge allowlist strips submitted identity and refuses arbitrary API paths and device IDs', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (...args) => { calls.push(args); return { ok: true }; } });
  const result = await route.POST(request({ action: 'add-student', name: 'Test', grade: '5', householdId: 'other', token: 'secret', path: '/admin', locked: true }));
  assert.equal(result.status, 200);
  assert.deepEqual(calls, [['/students', { method: 'POST', body: JSON.stringify({ name: 'Test', grade: '5' }) }]]);
  for (const input of [{ action: 'fetch', path: 'https://attacker.example' }, { action: 'create-recovery', deviceId: '../../billing' }, { action: 'set-school-pause', deviceId, locked: 'true' }]) assert.equal((await route.POST(request(input))).status, 400);
  assert.equal(calls.length, 1);
});
test('student edits use a fixed family-scoped API path and strip submitted authority', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (...args) => { calls.push(args); return { id: deviceId, name: 'Updated', grade: '6' }; } });
  const result = await route.POST(request({ action: 'edit-student', studentId: deviceId, name: 'Updated', grade: '6', householdId: 'foreign', role: 'owner' }));
  assert.equal(result.status, 200);
  assert.deepEqual(calls, [[`/students/${deviceId}`, { method: 'PATCH', body: JSON.stringify({ name: 'Updated', grade: '6' }) }]]);
  assert.equal((await route.POST(request({ action: 'edit-student', studentId: '../../other', name: 'Bad' }))).status, 400);
});
test('grades, report and archive bridge keep fixed routes and discard forged family authority', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (...args) => { calls.push(args); return {}; } });
  for (const input of [
    { action: 'list-grades', studentId: deviceId, before: '30' },
    { action: 'school-report', start: '2026-09-01', end: '2026-09-06', subjectId: deviceId },
    { action: 'save-grade', id: deviceId, revision: 2, studentId: deviceId, title: 'Quiz', course: 'Math', date: '2026-09-06', category: 'Quiz', scoreEarned: 17, scorePossible: 20, childFeedback: 'Practice', parentNotes: 'Private' },
    { action: 'remove-grade', id: deviceId, revision: 2 },
    { action: 'archive-student', studentId: deviceId, archived: true },
    { action: 'archive-student', studentId: deviceId, archived: false },
  ]) {
    const result = await route.POST(request({ ...input, householdId: 'forged', senderId: 'forged', path: 'https://other.example', token: 'secret' }));
    assert.equal(result.status, 200); assert.match(result.headers.get('cache-control'), /no-store/);
  }
  assert.deepEqual(calls.map(call => call[0]), ['/grades/list', '/reports/school-time', '/grades/save', '/grades/remove', `/students/${deviceId}/archive`, `/students/${deviceId}/archive`]);
  assert.equal(JSON.stringify(calls).includes('forged'), false); assert.equal(JSON.stringify(calls).includes('secret'), false);
  assert.equal(JSON.parse(calls[2][1].body).revision, 2);
  assert.equal((await route.POST(request({ action: 'archive-student', studentId: '../other', archived: true }))).status, 400);
  assert.equal((await route.POST(request({ action: 'archive-student', studentId: deviceId, archived: 'true' }))).status, 400);
});
test('bridge preserves rules revision and returns conflicts without retrying mutations', async () => {
  let calls = 0;
  const schedule = { enabled: true, timeZone: 'America/Chicago', days: [1, 2, 3, 4, 5], start: '08:00', end: '15:00' };
  const route = load('bridge/route.ts', { api: async (path, init) => {
    calls++; assert.equal(path, '/school-rules');
    assert.deepEqual(JSON.parse(init.body), { revision: 2, subjects: [], schedule });
    throw new CloudApiError('School rules changed in another window. Refresh before saving again.', 409);
  } });
  const result = await route.POST(request({ action: 'save-subjects', revision: 2, subjects: [], schedule, householdId: 'foreign' }));
  assert.equal(result.status, 409);
  assert.equal(calls, 1);
});

test('family default uses the authenticated rules save without caller-supplied household identity', async () => {
  const template = { version: 1, activities: [{ key: 'module:typing', goal: 15, placement: 'school', days: [1], start: null, end: null, limitMinutes: null }] };
  const route = load('bridge/route.ts', { api: async (path, init) => {
    assert.equal(path, '/school-rules'); assert.equal(init.method, 'PUT');
    assert.deepEqual(JSON.parse(init.body), { revision: 2, subjects: [], dailyPlanTemplate: template }); return { revision: 3 };
  } });
  assert.equal((await route.POST(request({ action: 'save-subjects', revision: 2, subjects: [], dailyPlanTemplate: template, householdId: 'foreign' }))).status, 200);
});
test('recovery and pause/assignment route only to the selected device through household-authenticated API', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (...args) => { calls.push(args); return { code: 'synthetic-test-code', revision: 7 }; } });
  const recovery = await route.POST(request({ action: 'create-recovery', deviceId }));
  assert.match(recovery.headers.get('cache-control'), /no-store/);
  assert.equal((await recovery.json()).code, 'synthetic-test-code');
  await route.POST(request({ action: 'set-school-pause', deviceId, locked: true }));
  await route.POST(request({ action: 'assign-student', deviceId, studentId: null }));
  assert.deepEqual(calls.map(([path, init]) => [path, init.method, JSON.parse(init.body)]), [
    [`/devices/${deviceId}/recovery`, 'POST', {}], [`/devices/${deviceId}`, 'PATCH', { locked: true }], [`/devices/${deviceId}`, 'PATCH', { studentId: null }],
  ]);
});
test('bridge rejects malformed JSON, form submissions and oversized bodies before upstream access', async () => {
  let calls = 0;
  const route = load('bridge/route.ts', { api: async () => { calls++; } });
  assert.equal((await route.POST(request('{"broken":'))).status, 400);
  assert.equal((await route.POST(request('[]'))).status, 400);
  assert.equal((await route.POST(request('{}', { contentType: 'text/plain' }))).status, 415);
  assert.equal((await route.POST(request({ action: 'add-student', name: 'x'.repeat(100000) }))).status, 413);
  assert.equal(calls, 0);
});
test('bridge GET has no cache or cross-origin access and does not mask errors with empty lists', async () => {
  const route = load('bridge/route.ts', { api: async () => { throw new CloudApiError('Private Beta only', 403); } });
  const result = await route.GET();
  assert.equal(result.status, 403);
  assert.match(result.headers.get('cache-control'), /no-store/);
  assert.equal(result.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await result.json(), { error: 'Private Beta only' });
});

test('message bridge preserves retry IDs but strips household, sender and device authority', async () => {
  const calls = [];
  const route = load('bridge/route.ts', { api: async (...args) => { calls.push(args); return { saved: true }; } });
  const input = { action: 'send-message', studentId: deviceId, id: deviceId, body: 'Hello', householdId: 'foreign', senderId: 'forged', deviceCredential: 'secret' };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(JSON.parse(calls[0][1].body), { studentId: deviceId, id: deviceId, body: 'Hello' });
  assert.equal(calls[0][0], '/messages/send');
  await route.POST(request({ action: 'list-messages', studentId: deviceId, before: '123', receivedIds: [deviceId], version: 'same' }));
  assert.deepEqual(JSON.parse(calls[1][1].body), { studentId: deviceId, before: '123', receivedIds: [deviceId], version: 'same' });
  assert.equal((await route.POST(request({ action: 'list-messages', studentId: '../../other' }))).status, 400);
});

test('private file upload has bounded dedicated parsing, sign-in, origin checks and no submitted authority', async () => {
  assert.match(fs.readFileSync('app/guard/dashboard/ParentWorkspace.tsx', 'utf8'), /sandbox="[^"]*allow-downloads/);
  const calls = [], api = async (...args) => { calls.push(args); return { saved: true }; };
  const upload = load('upload/route.ts', { api });
  const input = { action: 'upload-file', id: deviceId, studentId: deviceId, purpose: 'paper', name: 'Work.pdf', mime: 'application/pdf', data: 'a'.repeat(100000), householdId: 'foreign', storage_path: '/other', token: 'secret' };
  assert.equal((await load('upload/route.ts', { authenticated: false, api }).POST(request(input))).status, 401);
  assert.equal((await upload.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
  assert.equal((await load('bridge/route.ts', { api }).POST(request(input))).status, 413);
  const response = await upload.POST(request(input)); assert.equal(response.status, 200); assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(calls[0][0], '/files/upload'); assert.deepEqual(Object.keys(JSON.parse(calls[0][1].body)).sort(), ['data', 'id', 'mime', 'name', 'purpose', 'studentId']);
  assert.equal((await upload.POST(request({ ...input, data: 'a'.repeat(3 * 1024 * 1024) }))).status, 413);
  assert.equal((await upload.POST(request({ action: 'set-school-pause' }))).status, 400);
  const bridge = load('bridge/route.ts', { api });
  await bridge.POST(request({ action: 'read-file', id: deviceId, householdId: 'foreign', url: 'https://attacker.example' }));
  assert.equal(calls[1][0], '/files/read'); assert.deepEqual(JSON.parse(calls[1][1].body), { id: deviceId });
});

test('Geography bridge allows parent reports only and removes reward and device authority',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  assert.equal((await route.POST(request({action:'list-geography',studentId:deviceId,offset:50,coins:9999,deviceCredential:'forged',householdId:'other'}))).status,200);
  assert.deepEqual(calls,[{path:'/geography/list',body:{studentId:deviceId,offset:50}}]);
  assert.equal((await route.POST(request({action:'geography-command',studentId:deviceId}))).status,400);
});

test('Spanish progress report bridge keeps parent authentication and strips submitted family and write authority',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'list-spanish',studentId:deviceId,householdId:'foreign',events:[{correct:true}],coins:9999};
  const response=await route.POST(request(input));assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.deepEqual(calls,[{path:'/spanish/list',body:{studentId:deviceId}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
});

test('Coloring Studio bridge keeps page controls family-scoped and strips submitted image or household authority',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  const input={action:'coloring-request-action',requestId:deviceId,requestAction:'share',householdId:'forged',studentId:'forged',data:'forged-page',providerKey:'forged'};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/coloring-studio/action',body:{requestId:deviceId,action:'share'}});
  await route.POST(request({action:'coloring-student-settings',studentId:deviceId,enabled:true,daily_limit:4,custom_prompts_enabled:true,allow_people:false,require_parent_approval:true,require_image_approval:false,householdId:'forged',image:'forged'}));
  assert.deepEqual(calls[1],{path:'/coloring-studio/settings',body:{scope:'student',studentId:deviceId,enabled:true,daily_limit:4,custom_prompts_enabled:true,allow_people:false,require_parent_approval:true,require_image_approval:false}});
  await route.POST(request({action:'coloring-image',requestId:deviceId,householdId:'forged',data:'forged'}));
  assert.deepEqual(calls[2],{path:'/coloring-studio/image',body:{requestId:deviceId,delivery:'url',thumbnail:false}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
});

test('assistant approval bridge keeps explicit parent approval and strips submitted family authority', async () => {
 const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{mode:'action'};}});
 const input={action:'assistant-music-approve',prompt:'add song test for all my kids',requestId:deviceId,youtubeId:'abcdefghijk',approved:true,householdId:'forged',student_ids:['foreign'],screened:true};
 assert.equal((await route.POST(request(input))).status,200);
 assert.deepEqual(calls,[{path:'/assistant/music/approve',body:{prompt:input.prompt,requestId:deviceId,youtubeId:'abcdefghijk',approved:true}}]);
 await route.POST(request({action:'assistant-game-time-approve',prompt:'add 30 more minutes of game time for all my kids',requestId:deviceId,minutes:30,approved:true,householdId:'forged',studentIds:['foreign']}));
 assert.deepEqual(calls[1],{path:'/assistant/game-time/approve',body:{prompt:'add 30 more minutes of game time for all my kids',requestId:deviceId,minutes:30,approved:true}});
 assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
 assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
});


test('Coloring Studio bridge preserves explicit preview/full-size selection and parent sharing choice',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{};}});
  await route.POST(request({action:'coloring-image',requestId:deviceId,thumbnail:true,householdId:'forged'}));
  await route.POST(request({action:'coloring-image',requestId:deviceId,thumbnail:false}));
  await route.POST(request({action:'coloring-global-settings',family_daily_limit:8,family_monthly_limit:60,reuse_matching_pages:true,auto_share_with_family:false}));
  await route.POST(request({action:'coloring-pending'}));
  assert.deepEqual(calls[0],{path:'/coloring-studio/image',body:{requestId:deviceId,delivery:'url',thumbnail:true}});
  assert.equal(calls[1].body.thumbnail,false);assert.equal(calls[2].body.auto_share_with_family,false);
  assert.deepEqual(calls[3],{path:'/coloring-studio/pending',body:{}});
  const source=fs.readFileSync('public/guard-admin/cloud-coloring-studio.js','utf8');
  assert.match(source,/IntersectionObserver/);assert.match(source,/dataUrl\(request, false\)/);assert.match(source,/thumbnail = true/);
});


test('notebook recovery bridge authenticates, validates operations and strips submitted family authority', async () => {
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { backups: [], restores: [] }; } });
  const input = { action: 'recovery-backups', operation: 'restore', id: deviceId, deviceId: 'assigned-child-device', householdId: 'forged', studentId: 'forged', storagePath: 'forged', state: 'applied' };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[0], { path: '/backups', body: { operation: 'restore', id: deviceId, deviceId: 'assigned-child-device' } });
  assert.equal((await route.POST(request({ ...input, operation: 'upload' }))).status, 400);
  assert.equal((await load('bridge/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
  const source = fs.readFileSync('public/guard-admin/cloud-workspace.js', 'utf8');
  assert.match(source, /setupRecoveryBackups/); assert.match(source, /recoveryBackups.setActive\(id === 'settings'\)/);
});


test('attendance controls are reachable in the calendar and bridge ignores submitted coin authority', async () => {
  const response = await load('workspace/route.ts').GET(new Request(`${origin}/guard/dashboard/workspace/`));
  const html = await response.text();
  assert.match(html, /School start time &amp; late coins/);
  assert.match(html, /id="cloud-calendar-attendance"/);
  assert.match(html, /cloud-school-hours.css/);
  assert.doesNotMatch(html, /have not moved to this calendar/);
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { enabled: true, rows: [] }; } });
  const input = { action: 'attendance-excuse', date: '2026-09-28', studentId: deviceId, householdId: 'forged', coins: 999, penaltyCoins: 0 };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[0], { path: '/attendance/excuse', body: { date: input.date, studentId: deviceId } });
  assert.equal((await route.POST(request({ action: 'attendance-list', date: input.date }))).status, 200);
  assert.deepEqual(calls[1], { path: '/attendance/list', body: { date: input.date } });
  assert.equal((await load('bridge/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
});

test('active chat proxy preserves device/window identity but strips forged family authority and requires parent origin',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {active:true};}});
  const input={action:'phone-notifications',operation:'view',accountUserId:'parent',deviceId:'a'.repeat(64),viewId:deviceId,studentId:deviceId,householdId:'forged',activeUntil:'2099-01-01',read:true};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls[0],{path:'/notifications',body:{operation:'view',accountUserId:'parent',deviceId:input.deviceId,viewId:deviceId,studentId:deviceId}});
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.test'}))).status,403);
  await route.POST(request({...input,studentId:null}));assert.equal(calls[1].body.studentId,null);
});


test('Abeka mixed-day reports remain pending until a corrected child completion arrives', async () => {
  const source=fs.readFileSync('public/guard-admin/cloud-workspace-model.js','utf8');
  const {abekaCourseLabel,abekaCourseStatus}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const old={courseName:'English 7',lessonLabel:'Lesson 22 (English 7) · Lesson 20 (English 7)',completed:false};
  assert.equal(abekaCourseStatus(old),'refresh-needed');
  assert.equal(abekaCourseLabel(old),'English 7 · Lessons 22, 20');
  assert.equal(abekaCourseStatus({...old,completed:true}),'complete');
  const refreshed={...old,lessonLabel:'Lesson 20 (English 7)',completed:true};
  assert.equal(abekaCourseStatus(refreshed),'complete');
  assert.equal(abekaCourseLabel(refreshed),'English 7 · Lesson 20');
  assert.equal(abekaCourseStatus({...refreshed,completed:false}),'incomplete');
  assert.equal(abekaCourseStatus({...old,lessonLabel:'Lesson 20 (English) · Lesson 20 (Practice)'}),'incomplete');
});


test('remote sleep bridge forwards only the selected computer and parent request identity', async () => {
  const calls=[], route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {delivery:'pending'};}});
  const input={action:'computer-command',kind:'sleep',deviceId,revision:2,requestId:deviceId,householdId:'forged',userId:'forged',command:'shutdown'};
  const response=await route.POST(request(input));assert.equal(response.status,200);
  assert.deepEqual(calls,[{path:'/computers/command',body:{kind:'sleep',deviceId,revision:2,requestId:deviceId}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
});


test('parent coin gifts forward explicit recipients with one authenticated store request', async () => {
  const calls=[], route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {saved:true};}});
  const input={action:'store-command',kind:'gift',id:deviceId,studentIds:[deviceId,'20000000-0000-4000-8000-000000000002'],amount:25,reason:'Great job!',householdId:'forged',wallet:{balance:999999}};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/store/command',body:{kind:'gift',id:deviceId,studentIds:input.studentIds,amount:25,reason:input.reason}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
});

test('school reward settings cross the authenticated bridge without accepting supplied household or coin awards', async () => {
  const calls=[], route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true}}});
  const settings={school:{coins:200,bonusEnabled:true,bonusCoins:50,finishBy:'15:00'},children:{[deviceId]:{coins:300,bonusEnabled:true,bonusCoins:75,finishBy:'17:00'}}};
  const input={action:'store-command',kind:'earnings',id:deviceId,revision:2,settings,householdId:'forged',wallet:{balance:999999},base_coins:99999};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/store/command',body:{kind:'earnings',id:deviceId,revision:2,settings}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal(calls.length,1);
});


test('notification preview preferences cross the authenticated parent bridge without supplied household or message text',async()=>{
  const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return {devices:[]};}});
  const input={action:'phone-notifications',operation:'preview',accountUserId:'parent',deviceId:'a'.repeat(64),messagePreview:true,householdId:'forged',preview:{studentName:'forged',message:'forged'}};
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/notifications',body:{operation:'preview',accountUserId:'parent',deviceId:input.deviceId,messagePreview:true}}]);
  assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.test'}))).status,403);
  assert.equal(calls.length,1);
});

test('reaction bridge preserves message/emoji only, with normal parent authentication and origin checks', async () => {
  const calls = [], api = async (...args) => { calls.push(args); return { saved: true }; };
  const route = load('bridge/route.ts', { api });
  const input = { action: 'react-message', studentId: deviceId, messageId: deviceId, emoji: '👍', householdId: 'foreign', actor: 'forged', deviceCredential: 'secret' };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.equal(calls[0][0], '/messages/react');
  assert.deepEqual(JSON.parse(calls[0][1].body), { studentId: deviceId, messageId: deviceId, emoji: '👍' });
  await route.POST(request({ ...input, emoji: null })); assert.equal(JSON.parse(calls[1][1].body).emoji, null);
  assert.equal((await load('bridge/route.ts', { authenticated: false, api }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
  assert.equal((await route.POST(request({ ...input, studentId: '../other' }))).status, 400);
});

test('learning challenge controls use authenticated fixed routes without client household authority', async () => {
  const calls = [], route = load('bridge/route.ts', { api: async (path, init) => { calls.push({ path, body: JSON.parse(init.body) }); return { saved: true }; } });
  assert.equal((await route.POST(request({ action: 'learning-challenges-read', householdId: 'forged' }))).status, 200);
  assert.deepEqual(calls[0], { path: '/challenges', body: { action: 'read' } });
  const input = { action: 'learning-challenges-save', id: deviceId, revision: 2, settings: { family: { enabled: true }, children: {} }, householdId: 'forged', studentId: 'forged' };
  assert.equal((await route.POST(request(input))).status, 200);
  assert.deepEqual(calls[1], { path: '/challenges', body: { action: 'save', id: deviceId, revision: 2, settings: input.settings } });
  assert.equal((await load('bridge/route.ts', { authenticated: false }).POST(request(input))).status, 401);
  assert.equal((await route.POST(request(input, { requestOrigin: 'https://foreign.example' }))).status, 403);
});


test('student deletion requires explicit confirmation and strips forged authority',async()=>{
 const calls=[],route=load('bridge/route.ts',{api:async(...args)=>{calls.push(args);return{deleted:true};}});
 for(const input of [{confirmation:false},{confirmation:'true'},{studentId:'../other'},{expectedName:''}]){
  assert.equal((await route.POST(request({action:'delete-student',studentId:deviceId,confirmation:true,expectedName:'Test Child',...input}))).status,400);
 }
 assert.equal(calls.length,0);
 const result=await route.POST(request({action:'delete-student',studentId:deviceId,confirmation:true,expectedName:'Test Child',householdId:'foreign',path:'/admin'}));
 assert.equal(result.status,200);
 assert.deepEqual(calls,[[`/students/${deviceId}/delete`,{method:'POST',body:JSON.stringify({confirmation:true,expectedName:'Test Child'})}]]);
});

test('assessment review uses fixed authenticated routes and strips forged family authority',async()=>{
 const manifest=JSON.parse(fs.readFileSync('app/guard/dashboard/generated/workspace.json','utf8'));
 const calls=[],route=load('bridge/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
 const input={action:'abeka-assessments-list',studentId:deviceId,term:'2026-2027',householdId:'forged',answers:'never-forward'};
 assert.equal((await route.POST(request(input))).status,200);
 assert.deepEqual(calls[0],{path:'/abeka-assessments/list',body:{studentId:deviceId,term:'2026-2027'}});
 const snapshot={version:1,source:'permissions',records:[]};
 const importRoute=load('assessment-import/route.ts',{api:async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};}});
 await importRoute.POST(request({...input,action:'abeka-assessments-import',id:deviceId,snapshot,confirmation:true}));
 assert.deepEqual(calls[1],{path:'/abeka-assessments/import',body:{id:deviceId,studentId:deviceId,snapshot,confirmation:true}});
 assert.equal((await load('bridge/route.ts',{authenticated:false}).POST(request(input))).status,401);
 assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
 assert.match(manifest.html,/id="cloud-abeka-assessments"/);
 assert.match(manifest.html,/cloud-abeka-assessments\.css/);
});

test('large assessment summaries use a dedicated bounded parent import without broadening ordinary dashboard limits',async()=>{
 const calls=[],api=async(path,init)=>{calls.push({path,body:JSON.parse(init.body)});return{saved:true};},route=load('assessment-import/route.ts',{api});
 const input={action:'abeka-assessments-import',id:deviceId,studentId:deviceId,confirmation:true,snapshot:{version:1,source:'permissions',recognized:true,sections:['permissions'],term:'2026-2027',records:Array.from({length:500},(_,i)=>({course:'Synthetic '+ 'a'.repeat(100),title:'Quiz '+i+' '+ 'b'.repeat(140),source:'permissions',status:'listed',permission:'locked'}))},householdId:'forged',answers:'never-forward'};
 assert.ok(JSON.stringify(input).length>96000);
 assert.equal((await load('bridge/route.ts',{api}).POST(request(input))).status,413);
 assert.equal((await load('assessment-import/route.ts',{authenticated:false,api}).POST(request(input))).status,401);
 assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
 assert.equal((await route.POST(request({...input,confirmation:false}))).status,400);
 assert.equal((await route.POST(request({...input,action:'set-school-pause'}))).status,400);
 assert.equal((await route.POST(request({...input,padding:'x'.repeat(512*1024)}))).status,413);
 assert.equal((await route.POST(request(input))).status,200);assert.equal(calls.length,1);
 assert.deepEqual(Object.keys(calls[0].body).sort(),['confirmation','id','snapshot','studentId']);assert.equal(calls[0].path,'/abeka-assessments/import');
 assert.match(fs.readFileSync('public/guard-admin/cloud-abeka-assessments.js','utf8'),/assessment-import\//);
});

test('parent dashboard startup imports all resolve to deployed assets', () => {
  const assetRoot = path.resolve('public/guard-admin');
  const pending = ['cloud-workspace.js', ...sectionEntries];
  const featureSource = fs.readFileSync(path.join(assetRoot, 'cloud-dashboard-features.js'), 'utf8');
  const lazy = [...featureSource.matchAll(/loadSection\('\.\/(cloud-[^'?]+\.js)/g)].map(match => match[1]);
  assert.deepEqual(new Set(sectionEntries), new Set(lazy));
  const visited = new Set();
  while (pending.length) {
    const asset = pending.pop();
    if (visited.has(asset)) continue;
    visited.add(asset);
    const source = fs.readFileSync(path.join(assetRoot, asset), 'utf8');
    for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
      if (!fileName.startsWith('.')) continue;
      const imported = path.resolve(assetRoot, path.dirname(asset), fileName.split('?')[0]);
      assert.ok(imported.startsWith(assetRoot + path.sep), `Unexpected dashboard import: ${asset} -> ${fileName}`);
      assert.ok(fs.existsSync(imported), `Missing deployed dashboard asset: ${asset} -> ${fileName}`);
      if (imported.endsWith('.js')) pending.push(path.relative(assetRoot, imported));
    }
  }
  assert.ok(visited.size > 80, `Expected dashboard dependency graph, found ${visited.size} modules`);
});

test('Family Games offers all three managed browser games only for enabled child profiles', async t => {
  const flag = 'BODEE_GAMES_CHILD_PROFILES_ENABLED', previous = process.env[flag];
  t.after(() => { if (previous === undefined) delete process.env[flag]; else process.env[flag] = previous; });
  const render = async () => (await load('workspace/route.ts').GET(new Request(origin+'/guard/dashboard/workspace/'))).text();
  process.env[flag] = 'false';
  assert.equal((await render()).includes('family-browser-games'), false);
  process.env[flag] = 'true';
  const html = await render();
  const cards = html.match(/<template id="family-browser-games">([\s\S]+?)<\/template>/)?.[1];
  assert.ok(cards && html.includes('cloud-games.css?v=20261226-game-terms'));
  assert.deepEqual([...cards.matchAll(/data-game-key="([^"]+)"/g)].map(m=>m[1]),
    ['bodee-bikes','family-paintball-showdown','tank-battle']);
  assert.deepEqual([...cards.matchAll(/href="([^"]+)" target="_top" rel="noreferrer"/g)].map(m=>m[1]),
    ['family-bikes/', 'family-paintball/?profiles=1', 'tank-battle/?profiles=1'].map(route => origin+'/play/'+route));
  for (const [,image] of cards.matchAll(/<img src="([^"]+)"/g)) assert.ok(fs.statSync('public'+new URL(image, origin).pathname).size);
});

test('Windows terms use only same-origin parent credentials and explicitly selected children', async () => {
  const calls = [];
  const api = async (path,init) => { calls.push({path,body:JSON.parse(init.body)}); return {saved:true}; };
  const route = load('bridge/route.ts',{api});
  const receipt = {operation:'accept',gameKey:'tank-battle',digest:'a'.repeat(64),accepted:true,studentIds:[deviceId]};
  const input = {...receipt, action:'game-license',householdId:'other',userId:'forged',password:'unused',enabled:true};
  assert.equal((await route.POST(request(input,{requestOrigin:'https://foreign.example'}))).status,403);
  assert.equal((await load('bridge/route.ts',{api,authenticated:false}).POST(request(input))).status,401);
  assert.equal((await route.POST(request(input))).status,200);
  assert.deepEqual(calls,[{path:'/games/license',body:receipt}]);
});
