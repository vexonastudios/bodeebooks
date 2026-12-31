'use strict';
// Small phone-layout integration check. Only fictional data and a temporary profile.
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const assert = require('node:assert/strict');
if (app.isPackaged) throw Error('Development fixture only');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'bg-mobile-check-')));
const site = path.resolve(__dirname, '..');
const fixture = {
  serverTime: new Date().toISOString(),
  schoolActivities: [],
  students: [{ id: '11111111-1111-4111-8111-000000000001', name: 'Test Child', grade: '5' }],
  devices: [{ id: 'device-1', student_id: '11111111-1111-4111-8111-000000000001', computer_name: 'Test PC', current_subject: 'school-1', last_seen_at: new Date().toISOString(), app_version: 'test', revision: 1, acknowledged_revision: 1, locked: false, recovery_configured: true }],
  rules: { revision: 1, schedule: { enabled: false, timeZone: 'America/Chicago', days: [1,2,3,4,5], start: '08:00', end: '15:00', breaks: [], exceptions: [] }, subjects: [{ id: 'school-1', title: 'Abeka Academy', url: 'https://school.example', assignments: [{ studentId: '11111111-1111-4111-8111-000000000001', dailyGoalMinutes: 120 }] }] },
  activity: [{ student_id: '11111111-1111-4111-8111-000000000001', subject_id: 'school-1', date_utc: new Date().toISOString().slice(0, 10), seconds: 4200 }]
};
fixture.screenshotAvailability = { known: true, availableStudentIds: ['11111111-1111-4111-8111-000000000001'], checkedAt: new Date().toISOString() };
fixture.students = ['Alex', 'Jamie', 'Taylor', 'Morgan', 'Jordan', 'Avery', 'Casey', 'Riley', 'Sam'].map((name, i) => ({id:'11111111-1111-4111-8111-'+String(i+1).padStart(12,'0'),name,grade:'5'}));
fixture.students.forEach((student,i) => { student.last_child_message_sequence = i===0 ? '9' : i===1 ? '8' : null; });
fixture.students[0].main_school = { provider: 'abeka' };
let choresEnabled = true;
let studentReportCount = 2;
const history = new Map();
history.set('11111111-1111-4111-8111-000000000001', [{id:'incoming-1', sequence:'9', sender:'child', body:'I finished my reading. Can we play a game after lunch?', createdAt:new Date().toISOString()}, {id:'outgoing-1',sender:'parent',body:'Of course! Thank you for finishing your work.',createdAt:new Date().toISOString(),receivedAt:new Date().toISOString()}]);
const messageGroups = Array.from({length:20},(_,i)=>({id:'group-' + i,kind:i%2?'parent':'siblings',closedAt:i===0?'2026-10-05T12:00:00Z':null,members:fixture.students.filter((_,j)=>i===19||[i%9,(i+1)%9,(i+2)%9].includes(j)).map(student=>({studentId:student.id,name:student.name}))}));
const daysAgo = days => new Date(Date.now() - days * 86400000).toISOString();
messageGroups.forEach((group, index) => { group.lastMessageAt = daysAgo(index === 18 ? 0 : index === 0 ? 4 : 2); });
messageGroups.push({id:'quiet',kind:'siblings',closedAt:null,lastMessageAt:daysAgo(15),
  members:fixture.students.filter(student=>student.name!=='Sam').slice(0,2).map(student=>({studentId:student.id,name:student.name}))});
let peerMessagingEnabled=false, failPeerSetting=true;
const childPeerSettings=new Map(fixture.students.map(student=>[student.id,true]));
const photoTest = require('./helpers/message-attachments.cjs')();
let failSend = true, failSharedSend = true;
const calls = [], papers=[];
const paperData='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const server = http.createServer(async (req, res) => {
  if (req.url === '/parent') {
    res.setHeader('Content-Type','text/html');
    res.end('<iframe style="position:fixed;inset:0;width:100%;height:100%;border:0" sandbox="allow-same-origin allow-scripts allow-forms allow-modals allow-downloads allow-top-navigation-by-user-activation" src="/"></iframe>');
    return;
  }
  if (req.url === '/') {
    const workspace = JSON.parse(fs.readFileSync(path.join(site, 'app/guard/dashboard/generated/workspace.json'), 'utf8'));
    // A classic script at the end of the document runs before the deferred
    // workspace module. Measure what a slow phone can display during that gap.
    workspace.html = workspace.html
      .replace('</head>', '<link rel="stylesheet" href="/guard-admin/cloud-dashboard-loading.css"></head>')
      .replace('<main class="main-content">', '<main class="main-content cloud-startup-loading" aria-busy="true"><section id="cloud-dashboard-loading" class="cloud-dashboard-loading"></section>')
      .replace('</body>', `<script>
        window.firstLayout = {
          sidebar: document.querySelector('.sidebar').offsetWidth,
          assistant: document.getElementById('parent-assistant-launcher').offsetWidth,
          fullWidth: document.querySelector('main').offsetWidth === document.documentElement.clientWidth,
          loading: document.getElementById('cloud-dashboard-loading').offsetHeight > 0
        };
      </script></body>`);
    res.setHeader('Content-Type', 'text/html');
    res.end(workspace.html.replace('</head>', '<script>window.chatViews=[];addEventListener("message",event=>{if(event.source===window&&event.origin===location.origin&&event.data?.type==="bodeeguard-conversation-view")chatViews.push(event.data.studentId);});window.WebSocket=class{constructor(){window.fixtureSocket=this;setTimeout(()=>this.onopen?.(),0)}send(){this.onmessage?.({data:"pong"})}close(){}};</script><link rel="stylesheet" href="/guard-admin/parent-mobile.css" media="(max-width:900px)"><link rel="stylesheet" href="/guard-admin/cloud-mobile.css"><link rel="stylesheet" href="/guard-admin/cloud-documents.css?v=20261028-document-alert1"></head>')); return;
  }
  const assetPath = new URL(req.url, 'http://fixture.local').pathname;
  if (/^\/guard-admin\/[a-z0-9.-]+$/.test(assetPath)) {
    const file = path.join(site, 'public', assetPath);
    if (fs.existsSync(file)) { res.setHeader('Content-Type', file.endsWith('.css') ? 'text/css' : 'text/javascript'); res.end(fs.readFileSync(file)); return; }
  }
  if (req.url === '/guard/report/api/') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ count: studentReportCount }));
    return;
  }
  if (req.url === '/guard/dashboard/bridge/' || req.url === '/guard/dashboard/upload/') {
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'GET') { fixture.serverTime = new Date().toISOString(); res.end(JSON.stringify(fixture)); return; }
    let raw = ''; for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw);
    if(photoTest.handle(input, res)) return;
    calls.push(input);
    let output = {};
    if (input.action === 'game-room') output = { children: [], matches: [] };
    if (input.action === 'abeka-assessments-list') output = { term: input.term, terms: [], entries: [], sources: [] };
    if (input.action === 'approved-apps') output = { computers: [] };
    if (input.action === 'list-spelling') output = { students: fixture.students, defaults: {}, lists: [], date: '2026-12-21' };
    if (input.action === 'chores') output = { enabled: choresEnabled, revision: 1, date: new Date().toISOString().slice(0,10), timeZone: 'America/Chicago', students: fixture.students, items: [], history: [], computers: [] };
    if(input.action==='push-ticket')output={url:'wss://bodeeguard-cloud-assets.james-7f8.workers.dev/v1/push/connect?fixture=synthetic'};
    if (input.action === 'set-school-pause') { fixture.devices[0].locked = input.locked; fixture.devices[0].revision++; }
    if (input.action === 'get-setup') output = { completed: false, step: 4, features: {}, contentChoices: {}, catalog: { version: 1 } };
    if (input.action === 'list-grades') output = { grades: [], nextBefore: null };
    if (input.action === 'list-files') output = { files: papers, usage: { bytes: 0 } };
    if (input.action === 'read-file') output = {file:papers.find(file=>file.id===input.id),data:paperData};
    if (input.action === 'review-file') {const file=papers.find(file=>file.id===input.id);file.reviewedAt=input.reviewed?new Date().toISOString():null;output={file};}
    if (input.action === 'list-message-groups') output = {groups:messageGroups,peerMessagingEnabled,
      familyActivity:{lastMessageAt:daysAgo(1)},asOf:new Date().toISOString(),
      childPeerSettings:[...childPeerSettings].map(([studentId,enabled])=>({studentId,enabled}))};
    if (input.action === 'list-family-messages') output = {messages:[],childrenCanPost:false,version:'0'};
    if (input.action === 'list-group-messages') output = {group:messageGroups.find(group=>group.id===input.groupId),messages:photoTest.rows,version:'0'};
    if (input.action === 'create-message-group') output = {group:messageGroups[19]};
    if (input.action === 'send-shared-message') {
      if(failSharedSend){failSharedSend=false;res.statusCode=503;return res.end(JSON.stringify({error:'Reply interrupted.'}));}
      output={id:input.familyThreadId,saved:true,recipients:input.recipients};
    }
    if (input.action === 'peer-message-settings') {
      if(failPeerSetting){failPeerSetting=false;res.statusCode=503;return res.end(JSON.stringify({error:'Connection interrupted.'}));}
      peerMessagingEnabled=input.enabled;output={peerMessagingEnabled};
    }
    if (input.action === 'child-peer-message-settings') {
      childPeerSettings.set(input.studentId,input.enabled);output={studentId:input.studentId,enabled:input.enabled};
    }
    if (input.action === 'list-messages') output = { studentId: input.studentId, messages: input.before ? [{id:'older-1',sender:'child',body:'Yesterday’s message',createdAt:'2026-09-24T14:30:00Z'}] : history.get(input.studentId)||[], version: (history.get(input.studentId)||[]).length, nextBefore: input.before ? null : 'older-page' };
    if (input.action === 'send-message') {
      if(failSend){failSend=false;res.statusCode=503;return res.end(JSON.stringify({error:'Connection interrupted.'}));}
      const rows=history.get(input.studentId)||[];if(!rows.some(row=>row.id===input.id))rows.push({...input,sender:'parent',createdAt:new Date().toISOString()});history.set(input.studentId,rows);
      output = { id: input.id, studentId: input.studentId, saved: true };
    }
    if (input.action === 'screenshots-overview') output = { retention_days: 3, screenshots: [], availability: fixture.screenshotAvailability };
    if (input.action === 'request-screenshot') output = { id: 'request-1', student_id: '11111111-1111-4111-8111-000000000001', status: 'pending', request_expires_at: new Date(Date.now() + 60000).toISOString() };
    if (input.action === 'upload-file') output = { saved: true, file: { id: input.id } };
    res.end(JSON.stringify(output)); return;
  }
  res.writeHead(404); res.end();
});
async function run() {
  await app.whenReady(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(origin) && !details.url.startsWith('data:') && !details.url.startsWith('blob:') }));
  const win = new BrowserWindow({ show: false, width: 390, height: 844, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  const js = source => win.webContents.executeJavaScript(source, true);
  const wait = async expression => { const end = Date.now() + 10000; while (Date.now() < end) { if (await js(expression)) return; await new Promise(resolve => setTimeout(resolve, 100)); } throw Error(`Timed out: ${expression}`); };
  win.webContents.on('console-message', (_event, level, message) => { if (level >= 3 && !message.includes('ERR_BLOCKED_BY_CLIENT') && !message.includes('404')) console.error(message); });
  await win.loadURL(origin);
  assert.deepEqual(await js('window.firstLayout'), {sidebar:0, assistant:0, fullWidth:true, loading:true});
  await wait('document.querySelectorAll(".monitor-card").length===9');
  assert.ok(await js('document.querySelector(".app-header #parent-assistant-launcher").offsetWidth > 0'));
  await wait('document.querySelectorAll(".chore-child-summary").length===9');
  // Let the connection expire locally. No snapshot or chores request should be needed for the new cards.
  const choreReads = () => calls.filter(call => call.action === 'chores').length;
  const initialReads = choreReads();
  fixture.devices[0].connection = { state: 'connected', checkedAt: new Date(Date.now() - 72500).toISOString() };
  await wait('!document.getElementById("cloud-refresh").disabled');
  await js('document.getElementById("cloud-refresh").click()');
  await wait('document.querySelector(".monitor-card--active") && !document.getElementById("cloud-refresh").disabled');
  await wait('document.querySelector(".monitor-card .monitor-status-badge").textContent === "Connection not checked"');
  assert.equal(await js('document.querySelectorAll(".chore-child-summary").length'), 9, 'connection-only redraw keeps the chore badges');
  assert.equal(choreReads(), initialReads, 'no extra chore reads during refresh or connection expiry');
  delete fixture.devices[0].connection;
  // Controls repaint frequently on a phone. Only the refreshed regions should get new SVGs.
  await wait('!document.getElementById("cloud-refresh").disabled');
  await js(`window.choreIcon = document.querySelector('.chore-tabs svg');
    window.firstCard = document.querySelector('.monitor-card');
    document.getElementById('cloud-refresh').click()`);
  await wait('!firstCard.isConnected && document.querySelectorAll(".chore-child-summary").length===9');
  assert.equal(await js('choreIcon.isConnected'),true,'overview refresh preserves unrelated toolbar icons');
  assert.equal(await js('document.querySelectorAll(".chore-list .chore-card, .chore-list .chore-empty").length'),0,'closed tab skips the list');
  assert.equal(await js('document.querySelectorAll("#overview-grid i[data-lucide], #students-list i[data-lucide], #family-school-setup i[data-lucide]").length'),0,'new controls have rendered icons');
  const visible = selector => js(`!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
  await wait('document.querySelector("#tab-overview").dataset.familyDashboardActive==="true"');
  assert.equal(await visible('#parent-start-guide'),false,'active family sees daily controls before finishing the guide');
  assert.equal(await visible('#overview-actions a[href="/guard/activate/"]'),false,'active family approval moves out of Controls');
  assert.equal(await visible('.parent-start-welcome'),false,'unfinished checklist stays out of daily mobile controls');
  for (const width of [320,390,768]) {
    win.setContentSize(width,844); await new Promise(r=>setTimeout(r,100));
    const tools = await js(`[...document.querySelector('.mobile-overview-shortcuts').children].filter(el=>el.getClientRects().length).map(el=>({box:el.getBoundingClientRect().toJSON(),icon:!!el.querySelector('svg'),label:el.getAttribute('aria-label')}))`);
    assert.equal(await visible('#cloud-student-preview'),false,'Preview is desktop only');
    const [lock, plan] = await js('[...document.querySelectorAll("#cloud-lock-all, #overview-actions .cloud-daily-plan-shortcut")].map(button=>button.getBoundingClientRect().toJSON())');
    assert.ok(lock.top===plan.top && plan.left>=lock.right && plan.height>=44,'Daily Plan sits beside Lock All Computers');
    assert.equal(tools.length,2,'Chores and Papers share the mobile row');
    assert.ok(tools.every(tool=>tool.box.top===tools[0].box.top && tool.box.width>=44 && tool.box.height>=44 && tool.box.height<=100 && tool.icon && tool.label),'compact, labeled touch targets with Lucide icons');
    assert.equal(await js('document.documentElement.scrollWidth<=innerWidth'),true,'no horizontal overflow');
    assert.equal(await visible('.monitor-card .monitor-quick-unlock'),true,'Quick Unlock is available without expanding');
    const quick = await js(`(()=>{const card=document.querySelector('.monitor-card'),control=card.querySelector('.monitor-quick-unlock'),toggle=card.querySelector('.mobile-card-toggle');return {inHeader:control.parentElement===card.querySelector('.monitor-card-top'),icon:!!control.querySelector('svg'),label:control.getAttribute('aria-label'),button:control.getBoundingClientRect().toJSON(),toggle:toggle.getBoundingClientRect().toJSON(),ring:card.querySelector('.monitor-completion-ring').getBoundingClientRect().toJSON(),card:card.getBoundingClientRect().toJSON()};})()`);
    assert.ok(quick.inHeader && quick.icon && quick.label.includes('Quick Unlock') && quick.button.width>=44 && quick.button.height>=44,'the labeled icon control replaces the header timer');
    assert.equal(quick.button.top,quick.toggle.top,'Quick Unlock and expand are in the same header row');
    assert.ok(quick.button.top>=quick.ring.bottom && quick.button.right<=quick.toggle.left,'actions stay clear of progress and each other');
    assert.ok(quick.card.height<165,'collapsed mobile card fits two compact rows');
    assert.ok(await js(`(() => {
      const card = document.querySelector('.monitor-card');
      const status = card.querySelector('.monitor-status-badge');
      return status.scrollWidth <= status.clientWidth + 1 && status.scrollHeight <= status.clientHeight + 1 &&
        card.querySelector('.monitor-quick-unlock').innerText.includes('Quick Unlock') &&
        card.querySelector('.mobile-card-toggle').innerText.includes('Controls');
    })()`), 'status and both action labels are readable');
    assert.equal(await js('document.querySelector(".mobile-card-time")'),null,'school duration is removed from the mobile header');
    assert.equal(await visible('.monitor-card .chore-child-summary'),false,'chores stay out of collapsed cards');
    assert.equal(await visible('.monitor-card .monitor-timer-row'),false,'school durations stay in expanded details');
    assert.equal(await visible('.monitor-card .monitor-control--close'),false,'only Quick Unlock remains in collapsed controls');
    await js('document.querySelector(".mobile-card-toggle").click()');
    assert.equal(await visible('.monitor-card .chore-child-summary'),true,'expansion reveals chores');
    assert.equal(await visible('.monitor-card .monitor-timer-row'),true,'expansion reveals school durations');
    assert.equal(await visible('.monitor-card .monitor-control--close'),true,'expansion reveals computer controls');
    await js('document.querySelector(".mobile-card-toggle").click()');
  }
  win.setContentSize(390,844); await new Promise(r=>setTimeout(r,100));
  await js('document.querySelector("#overview-actions .cloud-daily-plan-shortcut").click()');
  assert.equal(await visible('#tab-daily-plan'),true,'mobile Daily Plan opens from Controls');
  await js('document.querySelector("[data-mobile-tab=overview]").click()');
  fs.mkdirSync(path.join(site,'.tmp'),{recursive:true});
  fs.writeFileSync(path.join(site,'.tmp','mobile-overview-compact.png'),(await win.webContents.capturePage()).toPNG());
  assert.equal(await js(`(() => {
    const badge = document.querySelector('.monitor-card svg[data-lucide]');
    document.querySelector('.monitor-quick-unlock').click();
    return badge.isConnected && !!document.querySelector('#cloud-quick-unlock-dialog svg');
  })()`),true,'Quick Unlock paints the dialog without redrawing the overview');
  assert.equal(await js('document.querySelector("#cloud-quick-unlock-dialog").open'),true,'collapsed Quick Unlock opens the existing dialog');
  await js('document.querySelector("#cloud-quick-unlock-dialog").close();document.querySelector(".chore-summary").click()');
  assert.equal(await js('document.querySelector("#tab-chores").classList.contains("active")'),true);
  await js('document.querySelector("[data-mobile-tab=overview]").click();document.querySelector(".mobile-paper-shortcut").click()');
  assert.equal(await js('document.querySelector("#tab-grades").classList.contains("active")'),true);
  await js('document.querySelector("[data-mobile-tab=overview]").click()');
  assert.equal(await js('document.querySelector("#cloud-abeka-parent-shortcut").pathname'),'/Account/Students/AssessmentPermissions.aspx');
  choresEnabled=false;
  await js('window.dispatchEvent(new Event("cloud-chores-setting-saved"))');
  await wait('document.querySelector(".chore-summary").hidden');
  assert.equal(await visible('.chore-summary'),false,'disabled chores are not exposed by the compact layout');
  await js('document.querySelector("[data-mobile-tab=mobile-more]").click()');
  assert.equal(await visible('[data-more-item=chores]'),false,'disabled chores are hidden in More');
  await js('document.querySelector("[data-mobile-tab=overview]").click()');
  assert.equal(await js('document.querySelectorAll(".chore-child-summary").length'),0);
  choresEnabled=true;
  await js('window.dispatchEvent(new Event("cloud-chores-setting-saved"))');
  await wait('document.querySelectorAll(".chore-child-summary").length===9');
  win.setContentSize(1280,900); await new Promise(r=>setTimeout(r,100));
  assert.equal(await visible('#cloud-student-preview'),true,'desktop retains Preview');
  await js('document.querySelector("#cloud-student-preview").click()');
  assert.equal(await visible('.cloud-preview-dialog[open]'),true,'desktop Preview opens');
  await js('document.querySelector("[data-preview-close]").click()');
  assert.equal(await visible('.mobile-overview-shortcuts'),false,'mobile tool row disappears on desktop');
  assert.equal(await visible('.chore-summary'),true,'desktop keeps its chore summary');
  assert.equal(await visible('#cloud-abeka-parent-shortcut'),false,'Overview has no standing Abeka shortcut');
  await js('document.querySelector("[data-tab=reports]").click()');
  await js('document.querySelector("[data-report=assessment]").click()');
  await wait('document.querySelector("#tab-reports .cloud-assessment-empty")');
  assert.equal(await visible('#tab-reports #cloud-abeka-parent-shortcut'),true,'desktop keeps Abeka access in Reports');
  await js('document.querySelector("[data-tab=overview]").click()');
  assert.equal(await visible('.monitor-card .chore-child-summary'),true,'desktop card details remain visible');
  assert.equal(await js('document.querySelector(".monitor-quick-unlock").parentElement.classList.contains("monitor-primary-actions")'),true,'desktop restores the full Quick Unlock button');
  win.setContentSize(390,844); await new Promise(r=>setTimeout(r,100));
  assert.equal(await visible('.monitor-card .chore-child-summary'),false,'returning to mobile restores collapsed details');
  console.log('Mobile overview passed: 320/390/768px labeled controls, collapsed Quick Unlock, expanded chores and power controls, existing shortcut actions, optional chores visibility and desktop restoration.');
  await js('document.querySelector("[data-mobile-tab=mobile-more]").click()');
  const filterTools = query => js(`(() => {
    const input = document.querySelector('.mobile-more-search');
    input.value = ${JSON.stringify(query)};
    input.dispatchEvent(new Event('input'));
    return [...document.querySelectorAll('#tab-mobile-more [data-more-item]')].filter(row => row.getClientRects().length).map(row => row.dataset.moreItem);
  })()`);
  const toolsBeforeSearch = await filterTools('');
  assert.ok((await filterTools('overview')).includes('overview'));
  assert.ok((await filterTools('grades')).includes('grades'));
  assert.deepEqual(await filterTools('school lesson videos'),['learning-videos']);
  assert.deepEqual(await filterTools('entertainment videos'),['videos']);
  for (const [id, name] of [['overview','Controls'],['grades','Papers']]) {
    const labels = await js(`['.sidebar [data-tab="${id}"]','[data-more-item="${id}"] .mobile-more-label','[data-mobile-tab="${id}"]','#tab-${id} h1'].map(selector=>document.querySelector(selector)?.textContent.trim())`);
    assert.ok(labels.every(label=>label?.includes(name)), JSON.stringify(labels));
  }
  assert.deepEqual(await filterTools('  PAIR computer '), ['approve-computer']);
  assert.equal((await filterTools('coins')).length, 1);
  assert.deepEqual(await filterTools('unlisted tool'), []);
  assert.ok(await visible('.mobile-more-empty'));
  assert.deepEqual(await filterTools(''), toolsBeforeSearch, 'clearing search restores only available tools');
  assert.equal(await visible('.mobile-more-empty'), false);
  const moreRows = await js(`[...document.querySelectorAll('#tab-mobile-more .mobile-more-item:not([hidden])')].map(row => ({
    id: row.dataset.moreItem,
    icon: row.querySelector('.mobile-more-symbol svg')?.getAttribute('data-lucide'),
    label: row.querySelector('.mobile-more-label')?.textContent,
    arrow: !!row.querySelector(':scope > svg.lucide-chevron-right'),
    height: row.getBoundingClientRect().height,
    color: getComputedStyle(row.querySelector('.mobile-more-symbol')).color
  }))`);
  assert.ok(moreRows.length > 20 && moreRows.every(row => row.icon && row.label && row.arrow && row.height >= 44), 'More rows use labeled icons and touch targets');
  const row = id => moreRows.find(item => item.id === id);
  assert.equal(row('chores').icon, 'list-checks');
  assert.equal(row('videos').icon, 'tv-2');
  assert.equal(row('chores').height, row('videos').height, 'Chores shares the regular row layout');
  assert.notEqual(row('chores').color, row('videos').color, 'feature colors help distinguish entries');
  assert.equal(row('family-watch').label, 'Family Watch');
  assert.equal(row('approve-computer').icon, 'monitor-check');
  assert.equal(await js('document.querySelector("[data-more-item=approve-computer]").getAttribute("href")'),'/guard/activate/');
  assert.match(await js('document.querySelector("[data-more-item=report-bug] small").textContent'), /2 student reports need/);
  studentReportCount = 0;
  await js('window.dispatchEvent(new Event("cloud-student-report-refresh"))');
  await wait('document.querySelector(".cloud-student-report-banner").hidden');
  await js('document.querySelector("[data-more-item=settings]").click()');
  assert.equal(await visible('#tab-settings .settings-header-actions button'),true,'Family setup remains reachable in Settings');
  await js('document.querySelector("[data-mobile-tab=mobile-more]").click()');
  assert.equal(await js('document.documentElement.scrollWidth<=innerWidth && document.querySelector(".main-content").scrollWidth<=document.querySelector(".main-content").clientWidth'),true,'More fits the phone viewport');
  await js('document.querySelector("[data-more-item=videos]").scrollIntoView({block:"center"})');
  fs.writeFileSync(path.join(site,'.tmp','mobile-more-icons.png'),(await win.webContents.capturePage()).toPNG());
  await js('document.querySelector("[data-more-item=chores]").click()');
  assert.equal(await js('document.querySelector("#tab-chores").classList.contains("active")'),true,'the More row opens Chores');
  await js('document.querySelector("[data-mobile-tab=overview]").click()');

  await js('document.querySelector("[data-mobile-tab=messages]").click()');
  await wait('document.querySelectorAll(".cloud-chat-person").length===9');
  assert.equal(await js('document.querySelector(".cloud-chat-person").dataset.studentId'),'11111111-1111-4111-8111-000000000001');
  const unread = async items => { await js(`window.postMessage({type:'bodeeguard-unread',items:${JSON.stringify(items)}},location.origin)`); await new Promise(r=>setTimeout(r,100)); };
  await unread([{studentId:'11111111-1111-4111-8111-000000000004',count:1,sequence:'20'}]);
  assert.equal(await js('document.querySelector(".cloud-chat-person strong").textContent'),'Morgan','new student message moves its conversation first');
  await unread([]);
  assert.equal(await js('document.querySelector(".cloud-chat-person strong").textContent'),'Morgan','reading leaves the newest conversation first');
  await unread([{studentId:'11111111-1111-4111-8111-000000000001',count:1,sequence:'31'}]);
  assert.equal(await js('document.querySelector(".cloud-chat-person strong").textContent'),'Alex');
  await js('document.querySelector("#messages-back").click()');
  assert.equal(await js('document.querySelector("#tab-overview").classList.contains("active")'),true,'cold/list back returns to Controls');
  await js('document.querySelector("[data-mobile-tab=mobile-more]").click();document.querySelector("[data-mobile-tab=messages]").click();document.querySelector("#messages-back").click()');
  assert.equal(await js('document.querySelector("#tab-mobile-more").classList.contains("active")'),true,'back remembers the previous section');
  await js('document.querySelector("[data-mobile-tab=overview]").click();document.querySelector("[data-mobile-tab=messages]").click()');
  const listBackBox = await js('document.querySelector("#messages-back").getBoundingClientRect().toJSON()');
  assert.ok(listBackBox.width>=44 && listBackBox.height>=44);
  const capture=async name=>{await new Promise(r=>setTimeout(r,150));fs.mkdirSync(path.join(site,'.tmp'),{recursive:true});fs.writeFileSync(path.join(site,'.tmp','messages-'+name+'.png'),(await win.webContents.capturePage()).toPNG());};
  const layout=()=>js(`({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth,people:getComputedStyle(document.querySelector('.cloud-chat-people')).display,chat:getComputedStyle(document.querySelector('.cloud-chat-conversation')).display,nav:getComputedStyle(document.querySelector('.bottom-nav')).display,assistant:getComputedStyle(document.querySelector('#parent-assistant-launcher')).display,composer:document.querySelector('#messages-reply-box').getBoundingClientRect().toJSON(),header:document.querySelector('.cloud-chat-heading').getBoundingClientRect().toJSON(),input:document.querySelector('#messages-reply-input').getBoundingClientRect().toJSON()})`);
  assert.equal((await layout()).chat,'none');assert.notEqual((await layout()).nav,'none');assert.equal((await layout()).assistant,'none');
  await wait('document.querySelectorAll(".cloud-group-list-item").length===19');
  assert.equal(await js('document.querySelector("#messages-tab-children").getAttribute("aria-selected")'),'true','individual children open first');
  assert.equal(await visible('#messages-all-kids'),false,'group controls do not bury children');
  assert.equal(await visible('.cloud-peer-settings'),false,'settings stay out of the conversation list');
  for(const width of [320,390,768]){
    win.setContentSize(width,844);await new Promise(r=>setTimeout(r,100));
    const nav=await js('[...document.querySelectorAll(".cloud-chat-list-toolbar button")].map(el=>el.getBoundingClientRect().toJSON())');
    await capture('navigation-check-'+width);
    assert.ok(nav.every(box=>box.width>=44 && box.height>=44),'tabs and settings have comfortable touch targets: '+JSON.stringify(nav));
    assert.ok(await js('document.querySelector(".cloud-chat-person").getBoundingClientRect().top<240'),'children are reachable at the top without scrolling past groups');
    assert.ok(await js('document.querySelector("#messages-student-list").clientHeight>480'),'children have one large scroll area');
    assert.equal(await js('document.documentElement.scrollWidth<=innerWidth'),true);
    await capture('children-'+width);
  }
  win.setContentSize(390,844);await new Promise(r=>setTimeout(r,100));
  await js('document.querySelector("#messages-settings").click()');
  assert.equal(await js('document.querySelector("#messages-settings-dialog").open'),true);
  assert.equal(await js('document.querySelector(".cloud-peer-setting input").checked'),false);
  assert.ok(await js('document.querySelector(".cloud-peer-setting").getBoundingClientRect().height>=44'),'the entire setting label is tappable');
  const settingsBox=await js('document.querySelector("#messages-settings-dialog").getBoundingClientRect().toJSON()');
  assert.ok(settingsBox.left>=15 && settingsBox.right<=375 && settingsBox.top>0 && settingsBox.bottom<844,'settings dialog is centered within the phone');
  assert.ok(await js('document.querySelector(".cloud-peer-setting input").getBoundingClientRect().width>=44'),'the switch stays full width on mobile');
  await capture('settings');
  await js('document.querySelector(".cloud-peer-setting").click()');
  await wait('document.querySelector(".cloud-chat-settings-status").classList.contains("is-error")');
  assert.equal(await js('document.querySelector(".cloud-peer-setting input").checked'),false,'failed save restores the confirmed setting');
  assert.equal(peerMessagingEnabled,false);
  assert.equal(await visible('.cloud-chat-settings-status.is-error'),true,'save failures remain visible in the dialog');
  await js('document.querySelector(".cloud-peer-setting").click()');
  await wait('document.querySelector(".cloud-peer-setting input").checked && !document.querySelector(".cloud-peer-setting input").disabled');
  assert.equal(peerMessagingEnabled,true,'the existing API saves the toggle');
  assert.equal(await js('document.querySelectorAll(".cloud-child-peer-row input").length'),9,'all children have individual controls');
  await js('document.querySelectorAll(".cloud-child-peer-row input")[1].click()');
  await wait('!document.querySelectorAll(".cloud-child-peer-row input")[1].disabled');
  assert.equal(childPeerSettings.get(fixture.students[1].id),false,'a parent can pause one child without changing the others');
  assert.equal(childPeerSettings.get(fixture.students[0].id),true);
  assert.ok(await js('document.querySelector(".cloud-child-peer-settings .cloud-chat-settings-status").textContent.includes("Jamie")'),
    'the save result is shown beside the child controls');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  await wait('!document.querySelector("#messages-settings-dialog").open');
  assert.equal(await js('document.activeElement.id'),'messages-settings','closing returns focus to settings');
  await js('document.querySelector("#messages-tab-groups").click()');
  assert.equal(await visible('.cloud-chat-person'),false);
  assert.equal(await visible('.cloud-family-conversation-link'),true);
  assert.equal(await visible('#messages-all-kids'),true);
  assert.equal(await js('document.querySelectorAll(".cloud-group-list-item").length'),19);
  assert.deepEqual(await js('Array.from(document.querySelectorAll(".cloud-chat-group-row"),row=>row.dataset.groupId).slice(0,2)'),['group-18','family-conversation']);
  assert.equal(await visible('[data-group-id="group-0"],[data-group-id="quiet"]'),false,'closed and inactive chats stay out of the active list');
  assert.ok(await js('document.querySelector("#messages-tab-groups").textContent.includes("20")'),'group count excludes archives and includes Family');
  await js('document.querySelector("#messages-archived-groups").click()');
  assert.equal(await js('document.querySelectorAll(".cloud-group-list-item").length'),2);
  assert.equal(await visible('.cloud-family-conversation-link'),false);
  assert.equal(await visible('#messages-all-kids'),false);
  assert.equal(await js('document.querySelector(".cloud-chat-search").placeholder'),'Search archived chats');
  assert.match(await js('document.querySelector("[data-group-id=group-0] small").textContent'),/^Closed/);
  assert.match(await js('document.querySelector("[data-group-id=quiet] small").textContent'),/^Quiet/);
  await capture('archived-groups');
  await js('document.querySelector("[data-group-id=group-0]").click()');
  await wait('document.querySelector("#tab-messages").dataset.messageLoad==="ready"');
  assert.equal(await visible('#messages-reply-box'),false,'parent-closed conversations are read-only');
  assert.equal(await visible('.cloud-chat-bottom-back'),true,'archived groups keep the lower Back button');
  await js('document.querySelector(".cloud-chat-back").click();document.querySelector("#messages-archived-groups").click()');
  assert.equal(await js('document.querySelectorAll(".cloud-group-list-item").length'),19);
  assert.equal(await visible('[data-group-id="group-0"],[data-group-id="quiet"]'),false);
  assert.ok(await js('document.querySelector(".cloud-chat-group-rows").scrollHeight>document.querySelector(".cloud-chat-group-rows").clientHeight'),'all groups use one scrolling list');
  await capture('groups');
  await js('document.querySelector(".cloud-chat-group-rows").scrollTop=10000');
  assert.ok(await js('document.querySelector(".cloud-group-list-item:last-child").getBoundingClientRect().bottom<=document.querySelector(".cloud-chat-group-rows").getBoundingClientRect().bottom'),'the last group can be reached');
  await js('document.querySelector(".cloud-chat-group-rows").scrollTop=0;document.querySelector(".cloud-group-list-item").click()');
  await wait('document.querySelector("#tab-messages").dataset.messageView==="thread" && document.querySelector("#tab-messages").dataset.messageLoad==="ready"');
  await js('document.querySelector(".cloud-chat-back").click()');
  assert.equal(await js('document.querySelector("#messages-tab-groups").getAttribute("aria-selected")'),'true');
  await new Promise(r=>setTimeout(r,150));
  assert.equal(await js('document.activeElement.classList.contains("cloud-group-list-item")'),true,'group back restores the matching list and focus');
  await js('document.querySelector(".cloud-family-conversation-link").click()');
  await wait('document.querySelector("#tab-messages").dataset.messageView==="thread" && document.querySelector("#tab-messages").dataset.messageLoad==="ready"');
  await js('document.querySelector(".cloud-chat-bottom-back").click()');
  await wait('document.querySelector("#tab-messages").dataset.messageView==="list" && !history.state?.bodeeThread');
  assert.equal(await js('document.activeElement.classList.contains("cloud-family-conversation-link")'),true,'lower Back restores Family in Groups');
  await js('{const input=document.querySelector(".cloud-chat-search");input.value="Sam";input.dispatchEvent(new Event("input"));}');
  assert.equal(await js('document.querySelectorAll(".cloud-group-list-item").length'),messageGroups.filter(group=>!group.closedAt&&group.members.some(member=>member.name==='Sam')).length,'search includes group members');
  await js('document.querySelector("#messages-tab-children").click()');
  assert.equal(await js('document.querySelector(".cloud-chat-search").value'),'','children have an independent search');
  await js('{const input=document.querySelector(".cloud-chat-search");input.value="Jamie";input.dispatchEvent(new Event("input"));document.querySelector("#messages-tab-groups").focus();}');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'ArrowRight'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'ArrowRight'});
  assert.equal(await js('document.querySelector("#messages-tab-children").getAttribute("aria-selected")'),'true','arrow keys select and focus tabs');
  await js('document.querySelector("#messages-tab-groups").click()');
  assert.equal(await js('document.querySelector(".cloud-chat-search").value'),'Sam','switching keeps each tab’s search');
  await js('document.querySelector("#messages-tab-children").click()');
  assert.equal(await js('document.querySelector(".cloud-chat-search").value'),'Jamie');
  assert.equal(calls.filter(call=>call.action==='peer-message-settings').length,2,'navigation never changes sibling permissions');
  console.log('Mobile conversation navigation passed: children first, 19 active groups and a separate archive, independent searches, large touch targets, keyboard tabs, group back focus, compact settings, failed-save recovery and confirmed API save.');
  await js('document.querySelector("#messages-tab-groups").click();document.querySelector("#messages-all-kids").click()');
  await wait('document.querySelector("#messages-reply-input").disabled===false');
  assert.ok(await js('document.querySelector(".cloud-group-status").textContent.includes("already have a chat")'),'same-audience reuse is explained before sending');
  await js('{const input=document.querySelector("#messages-reply-input");input.value="Existing group draft";input.dispatchEvent(new Event("input"));document.querySelector("#messages-reply-box").requestSubmit();}');
  await wait('document.querySelector("#messages-reply-btn").disabled===false && document.querySelector("#messages-cloud-status").textContent.includes("draft is retained")');
  assert.equal(await js('document.querySelector("#messages-reply-input").value'),'Existing group draft');
  await js('document.querySelector("#messages-reply-box").requestSubmit()');
  await wait('document.querySelector("#messages-reply-input").value==="" && document.querySelector("#tab-messages").dataset.messageLoad==="ready"');
  const creates=calls.filter(call=>call.action==='create-message-group'), sharedSends=calls.filter(call=>call.action==='send-shared-message');
  assert.equal(creates.length,1,'retry reuses the confirmed audience');
  assert.notEqual(creates[0].id,'group-19','the server can return an existing ID');
  assert.equal(sharedSends.length,2);
  assert.ok(sharedSends.every(call=>call.groupId==='group-19'&&call.recipients.length===9));
  assert.equal(sharedSends[0].familyThreadId,sharedSends[1].familyThreadId,'retry does not create another post');
  assert.equal(await js('document.querySelector(".cloud-group-status").textContent.includes("already have a chat")'),false,'successful send opens the existing conversation');
  await photoTest.check({js,wait,capture,win});
  await js('document.querySelector(".cloud-chat-back").click();document.querySelector("#messages-tab-children").click()');
  console.log('Group reuse passed: archive isolation, read-only history, canonical ID reuse, retained draft, idempotent retry and existing conversation navigation.');
  await capture('list');
  await js(`{const s=document.querySelector('.cloud-chat-search');s.value='Jamie';s.dispatchEvent(new Event('input'));}`);
  assert.equal(await js('document.querySelectorAll(".cloud-chat-person").length'),1);
  await js(`{const s=document.querySelector('.cloud-chat-search');s.value='Not a child';s.dispatchEvent(new Event('input'));}`);
  assert.equal(await js('document.querySelectorAll(".cloud-chat-person").length'),0);
  await js(`{const s=document.querySelector('.cloud-chat-search');s.value='';s.dispatchEvent(new Event('input'));document.querySelector('.cloud-chat-person').click();}`);
  await wait('document.querySelectorAll(".cloud-message").length===2');
  await wait('window.chatViews.at(-1)==="11111111-1111-4111-8111-000000000001"');
  const activeChild=fixture.students[0].id;
  history.get(activeChild).push({id:'incoming-live',sequence:'32',sender:'child',body:'Synthetic live reply',createdAt:new Date().toISOString()});
  await js('window.fixtureSocket.onmessage({data:JSON.stringify({kind:"messages",studentId:"11111111-1111-4111-8111-000000000001"})})');
  await wait('document.querySelectorAll(".cloud-message").length===3');
  await js('document.querySelector(".cloud-chat-back").click()');
  await wait('window.chatViews.at(-1)===null');
  await js('document.querySelector(".cloud-chat-person").click()');
  await wait('window.chatViews.at(-1)==="11111111-1111-4111-8111-000000000001"');
  await js('window.fixtureSocket.onerror()');
  await wait('window.chatViews.at(-1)===null');
  await wait('window.chatViews.at(-1)==="11111111-1111-4111-8111-000000000001"');

  for(const [label,width,height]of [['chat',390,844],['small',320,568],['keyboard',390,420],['landscape',844,390]]){
    win.setContentSize(width,height);await new Promise(r=>setTimeout(r,150));
    assert.ok(await js(`(()=>{const b=document.querySelector('.cloud-chat-bottom-back').getBoundingClientRect();
      const a=document.querySelector('.cloud-chat-attachment-field').getBoundingClientRect();
      return b.width>=44 && b.height>=44 && b.left>=0 && b.right<=a.left && b.bottom<=innerHeight+1})()`),label);
    const state=await layout();assert.equal(state.people,'none');assert.equal(state.nav,'none');assert.equal(state.overflow,false);assert.ok(state.composer.bottom<=state.height+1,JSON.stringify(state));assert.ok(state.composer.top>state.header.bottom);assert.ok(state.input.width>70);await capture(label);
  }
  win.setContentSize(390,844);await new Promise(r=>setTimeout(r,100));
  await wait('history.state?.bodeeThread');
  await js(`{const t=document.querySelector('#messages-reply-input');t.value='Draft for Alex';t.dispatchEvent(new Event('input'));}`);
  const depth = win.webContents.navigationHistory.getActiveIndex();
  assert.ok(depth>0);
  win.webContents.navigationHistory.goBack();
  await wait('document.querySelector("#tab-messages").dataset.messageView==="list" && !history.state?.bodeeThread');
  assert.equal(await js('document.activeElement.classList.contains("cloud-chat-person")'),true);
  await js('document.querySelector(".cloud-chat-person").click()');
  await wait('history.state?.bodeeThread');
  assert.equal(await js('document.querySelector("#messages-reply-input").value'),'Draft for Alex');
  assert.equal(win.webContents.navigationHistory.getActiveIndex(),depth,'reopening does not stack history entries');
  await js('document.querySelector(".cloud-chat-bottom-back").click()');
  await wait('document.querySelector("#tab-messages").dataset.messageView==="list" && !history.state?.bodeeThread');
  await js(`document.querySelector('.cloud-chat-person[data-student-id="11111111-1111-4111-8111-000000000002"]').click()`);
  await wait('document.querySelector("#messages-thread-header").textContent==="Jamie"');
  assert.equal(await js('document.querySelector("#messages-reply-input").value'),'');
  await js('document.querySelector(".cloud-chat-back").click();document.querySelector(".cloud-chat-person").click()');
  assert.equal(await js('document.querySelector("#messages-reply-input").value'),'Draft for Alex');
  await wait('document.querySelector("#messages-cloud-status").textContent==="Messages updated."');
  await js('document.querySelector("#messages-reply-input").focus()');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter'});
  win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter'});
  await wait('document.querySelector("#messages-cloud-status").textContent.includes("draft is retained")');
  assert.equal(await js('document.querySelector("#messages-reply-btn").getAttribute("aria-label")'),'Retry same message');
  await js('document.querySelector("#messages-reply-box").requestSubmit()');
  await wait('document.querySelector("#messages-reply-input").value===""');
  const sends=calls.filter(x=>x.action==='send-message');assert.equal(sends.length,2);assert.equal(sends[0].id,sends[1].id);assert.equal(sends[0].studentId,'11111111-1111-4111-8111-000000000001');
  await wait('document.querySelectorAll(".cloud-message").length===4');
  await js('document.querySelector("#messages-older").click()');await wait('document.querySelectorAll(".cloud-message").length===5');
  await js(`{const d=new DataTransfer();d.items.add(new File(['synthetic'],'school.pdf',{type:'application/pdf'}));const f=document.querySelector('#messages-attachment');f.files=d.files;f.dispatchEvent(new Event('change'));}`);
  assert.equal(await js('document.querySelector("#messages-attachment-status").textContent'),'school.pdf');
  await js('document.querySelector("#messages-attachment-clear").click()');assert.equal(await js('document.querySelector("#messages-attachment-clear").hidden'),true);
  await js(`{const t=document.querySelector('#messages-reply-input');t.value=Array(10).fill('A longer message').join(String.fromCharCode(10));t.dispatchEvent(new Event('input'));}`);
  assert.ok((await layout()).input.height<=112);assert.ok((await layout()).composer.bottom<=844);
  await js('document.querySelector(".cloud-chat-back").click();document.querySelector("[data-mobile-tab=overview]").click()');
  assert.equal(await js('document.body.classList.contains("cloud-messages-active")'),false);assert.equal(await js('document.body.classList.contains("cloud-conversation-open")'),false);
  await js('document.querySelector("[data-mobile-tab=messages]").click()');
  win.setContentSize(1365,900);await wait('!document.body.classList.contains("cloud-mobile")');
  assert.notEqual((await layout()).people,'none');assert.notEqual((await layout()).chat,'none');await capture('desktop');
  // Notification navigation puts the desktop reply box in focus without a click.
  await js('window.postMessage({type:"bodeeguard-open-messages",studentId:"11111111-1111-4111-8111-000000000001"},location.origin)');
  await wait('document.activeElement.id==="messages-reply-input"');
  assert.equal(await visible('.cloud-chat-bottom-back'),false);
  assert.equal(await js('!!history.state?.bodeeThread'),false);
  await js('document.querySelector("#messages-reply-input").value="First line";window.postMessage({type:"bodeeguard-open-messages",studentId:"11111111-1111-4111-8111-000000000001"},location.origin)');
  await new Promise(resolve=>setTimeout(resolve,100));
  assert.equal(await js('document.querySelector("#messages-reply-input").value'),'First line','notification reopen keeps the existing draft');
  await js('document.querySelector("#messages-reply-input").setSelectionRange(10,10)');
  // Desktop keyboard sends through the same composer; Shift+Enter keeps multiline drafts.
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter',modifiers:['shift']});
  win.webContents.sendInputEvent({type:'char',keyCode:'\r',modifiers:['shift']});
  win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter',modifiers:['shift']});
  await wait('document.querySelector("#messages-reply-input").value.includes(String.fromCharCode(10))');
  assert.equal(await js('document.querySelector("#messages-reply-input").value'), 'First line\n');
  await js('document.querySelector("#messages-reply-input").value+="Second line";for(const options of [{isComposing:true},{keyCode:229},{repeat:true}])document.querySelector("#messages-reply-input").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true,...options}))');
  assert.equal(calls.filter(x=>x.action==='send-message').length,2,'newline, IME and held Enter do not send');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter'});
  win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter'});
  await wait('document.querySelector("#messages-reply-input").value===""');
  assert.equal(calls.filter(x=>x.action==='send-message').length,3);
  assert.equal(calls.filter(x=>x.action==='send-message')[2].body,'First line\nSecond line');
  await js('document.querySelector("#messages-reply-input").focus()');
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Enter'});
  win.webContents.sendInputEvent({type:'keyUp',keyCode:'Enter'});
  await new Promise(r=>setTimeout(r,100));
  assert.equal(calls.filter(x=>x.action==='send-message').length,3,'empty Enter does not send');
  const paper={id:'33333333-3333-4333-8333-333333333333',studentId:activeChild,source:'child',purpose:'paper',name:'Essay <b>proofread</b>.png',mime:'image/png',size:Buffer.from(paperData,'base64').length,ready:true,createdAt:new Date().toISOString(),reviewedAt:null,gradeId:null};
  papers.push(paper,{...paper,id:'44444444-4444-4444-8444-444444444444',source:'parent'},{...paper,id:'55555555-5555-4555-8555-555555555555',ready:false});
  history.get(activeChild).push({id:'paper-notice',sequence:'40',sender:'child',body:'Document sent for review or printing: '+paper.name,createdAt:paper.createdAt,attachment:{id:paper.id,purpose:'paper',name:paper.name,mime:paper.mime,size:paper.size}});
  await js('window.fixtureSocket.onmessage({data:JSON.stringify({kind:"messages",studentId:"11111111-1111-4111-8111-000000000001"})})');
  await wait('document.querySelector(".cloud-document-count")?.textContent==="1"');
  await wait('[...document.querySelectorAll(".cloud-message button")].some(b=>b.textContent==="Open document for review or printing")');
  for(const width of [390,320]) {
    win.setContentSize(width,844);await new Promise(r=>setTimeout(r,150));
    assert.equal(await js('(()=>{const b=[...document.querySelectorAll(".cloud-message button")].find(b=>b.textContent==="Open document for review or printing");b.scrollIntoView({block:"center",behavior:"instant"});const r=b.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&r.height>=42&&document.documentElement.scrollWidth<=innerWidth;})()'),true,'document message action fits a phone and is touchable');
    await new Promise(r=>setTimeout(r,150));
    if(width===390)fs.writeFileSync(path.join(site,'.tmp','document-message-action.png'),(await win.webContents.capturePage()).toPNG());
  }
  await js('[...document.querySelectorAll(".cloud-message button")].find(b=>b.textContent==="Open document for review or printing").click()');
  await wait('!!document.querySelector(".cloud-document-dialog canvas")');
  assert.equal(await js('document.querySelector(".cloud-document-dialog h2").textContent'),paper.name);
  assert.equal(await js('!!document.querySelector(".cloud-document-dialog h2 b")'),false);
  assert.equal(await js('document.querySelector(".cloud-document-count").hidden'),false,'opening does not silently resolve the request');
  assert.equal(await js('[...document.querySelectorAll(".cloud-document-dialog button")].find(b=>b.textContent==="Print").disabled'),false);
  await js('[...document.querySelectorAll(".cloud-document-dialog button")].find(b=>b.textContent==="Close").click();document.querySelector("[data-mobile-tab=overview]").click()');
  for(const width of [1280,390,320]) {
    win.setContentSize(width,844);await new Promise(r=>setTimeout(r,150));
    assert.equal(await visible('#tab-overview .cloud-document-attention'),true);
    assert.equal(await js('getComputedStyle(document.querySelector("#tab-overview .cloud-document-attention")).display'),'flex','document reminder uses the production stylesheet');
    const fit=await js('(()=>{const r=document.querySelector("#tab-overview .cloud-document-attention").getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;})()');assert.equal(fit,true);
    fs.writeFileSync(path.join(site,'.tmp','document-attention-'+width+'.png'),(await win.webContents.capturePage()).toPNG());
  }
  await win.reload();await wait('document.querySelectorAll(".monitor-card").length===9');
  await wait('document.querySelector(".cloud-document-count")?.textContent==="1"');
  assert.equal(await visible('#tab-overview .cloud-document-attention'),true,'unreviewed documents load without opening Documents or receiving a new message');
  await js('document.querySelector("#tab-overview .cloud-document-attention button").click()');
  await wait('document.querySelector("#tab-documents").classList.contains("active")');
  assert.equal(await js('document.querySelector("#tab-documents select[aria-label=\\\"Review status\\\"]").value'),'pending');
  await js('document.querySelector(".cloud-document-card button").click()');await wait('!!document.querySelector(".cloud-document-dialog canvas")');
  await js('[...document.querySelectorAll(".cloud-document-dialog button")].find(b=>b.textContent==="Mark complete").click()');
  await wait('document.querySelector(".cloud-document-count").hidden');
  assert.equal(await js('document.querySelector("#tab-overview .cloud-document-attention").hidden'),true);
  await js('[...document.querySelectorAll(".cloud-document-dialog button")].find(b=>b.textContent==="Close").click()');
  await win.reload();await wait('document.querySelectorAll(".monitor-card").length===9');await wait('!!document.querySelector(".cloud-document-count")');
  assert.equal(await js('document.querySelector(".cloud-document-count").hidden'),true,'review acknowledgement survives a fresh dashboard load');
  const requestCount=calls.filter(call=>call.action==='list-files').length;await new Promise(r=>setTimeout(r,1200));
  assert.equal(calls.filter(call=>call.action==='list-files').length,requestCount,'no document idle polling');
  // The installed parent dashboard embeds the workspace. Exercise the outer
  // browser's Back action, starting from inside the frame.
  win.setContentSize(390,844);
  await win.loadURL(origin+'/parent');
  await wait('frames[0]?.document.querySelectorAll(".monitor-card").length===9');
  await js('frames[0].document.querySelector("[data-mobile-tab=messages]").click()');
  await wait('frames[0].document.querySelector(".cloud-chat-person")?.offsetWidth>0');
  const initialIndex=win.webContents.navigationHistory.getActiveIndex();
  await js('frames[0].document.querySelector(".cloud-chat-person").click()');
  await wait('frames[0].history.state?.bodeeThread');
  assert.equal(win.webContents.navigationHistory.getActiveIndex(),initialIndex+1);
  win.webContents.navigationHistory.goBack();
  await wait('frames[0].document.querySelector("#tab-messages.active")?.dataset.messageView==="list"');
  assert.equal(win.webContents.getURL(),origin+'/parent');
  assert.equal(win.webContents.navigationHistory.getActiveIndex(),initialIndex);
  await js('frames[0].document.querySelector(".cloud-chat-person").click()');
  await wait('frames[0].history.state?.bodeeThread');
  await js('frames[0].document.querySelector(".cloud-chat-bottom-back").click()');
  await wait('!frames[0].history.state?.bodeeThread && frames[0].document.querySelector("#tab-messages.active")?.dataset.messageView==="list"');
  assert.equal(win.webContents.navigationHistory.getActiveIndex(),initialIndex,'bottom arrow removes its own navigation step');
  console.log('Browser Back stayed inside the parent dashboard and returned to the conversation list.');
  // Test browser-level history through the same sandbox as the parent PWA.
  await js('frames[0].rejections=[];frames[0].addEventListener("unhandledrejection",e=>frames[0].rejections.push(e.reason.stack))');
  const navigation = win.webContents.navigationHistory;
  const frameClick = selector => js(`frames[0].document.querySelector(${JSON.stringify(selector)}).click()`);
  const atPage = async (tab, depth) => {
    await wait(`frames[0].document.querySelector("#tab-${tab}.active") && (frames[0].history.state?.bodeeDepth ?? 0)===${depth}`);
    assert.equal(navigation.getActiveIndex(),initialIndex-1+depth,tab+' browser depth');
    assert.equal(win.webContents.getURL(),origin+'/parent');
  };
  const goBack = async (tab, depth) => { navigation.goBack(); await atPage(tab,depth); };
  await goBack('overview',0);
  await frameClick('.mobile-card-toggle');
  await atPage('overview',1);
  await frameClick('.monitor-quick-unlock');
  await atPage('overview',2);
  await goBack('overview',1);
  assert.equal(await js('frames[0].document.querySelector(".mobile-card-toggle").getAttribute("aria-expanded")'),'true');
  await frameClick('[data-mobile-tab=mobile-more]');
  await atPage('mobile-more',2);
  await frameClick('[data-mobile-tab=overview]');
  await atPage('overview',1);
  await goBack('overview',0);
  assert.equal(await js('frames[0].document.querySelector(".mobile-card-toggle").getAttribute("aria-expanded")'),'false');
  await frameClick('[data-mobile-tab=grades]');
  await atPage('grades',1);
  await frameClick('[data-mobile-tab=grades]');
  await atPage('grades',1);
  await frameClick('[data-mobile-tab=mobile-more]');
  await atPage('mobile-more',2);
  await frameClick('[data-more-item=settings]');
  await atPage('settings',3);
  await frameClick('#parent-assistant-launcher');
  await atPage('settings',4);
  await goBack('settings',3);
  assert.equal(await js('frames[0].document.querySelector("#parent-assistant-drawer").inert'),true);
  await goBack('mobile-more',2);
  await goBack('grades',1);
  navigation.goForward();
  await atPage('mobile-more',2);
  await goBack('grades',1);
  await goBack('overview',0);
  await frameClick('.monitor-quick-unlock');
  await atPage('overview',1);
  // A confirmation with a save in progress can veto cancellation.
  await js('frames[0].document.querySelector("#cloud-quick-unlock-dialog").addEventListener("cancel",event=>{event.preventDefault(); frames[0].vetoed=true;},{once:true})');
  navigation.goBack();
  await wait('frames[0].vetoed');
  await atPage('overview',1);
  assert.equal(await js('frames[0].document.querySelector("#cloud-quick-unlock-dialog").open'),true);
  await goBack('overview',0);
  assert.equal(await js('frames[0].document.querySelector("#cloud-quick-unlock-dialog").open'),false);
  await frameClick('#overview-actions .cloud-daily-plan-shortcut');
  await atPage('daily-plan',1);
  await goBack('overview',0);
  await frameClick('[data-mobile-tab=mobile-add]');
  await atPage('mobile-add',1);
  for (const item of await js('[...frames[0].document.querySelectorAll("[data-schoolwork-kind], [data-media-kind]")].map(el=>el.dataset.schoolworkKind||el.dataset.mediaKind)')) {
    await frameClick('[data-schoolwork-kind="'+item+'"] .mobile-schoolwork-open,[data-media-kind="'+item+'"] .mobile-media-open');
    await atPage(item,2);
    if (item==='spelling') {
      await wait('frames[0].document.querySelector("#spelling-admin-status").textContent.includes("9 children")');
      await frameClick('#spelling-add-list');
      await atPage('spelling',3);
      await goBack('spelling',2);
      assert.equal(await js('frames[0].document.querySelector("#spelling-list-modal").classList.contains("active")'),false);
    }
    await goBack('mobile-add',1);
  }
  await frameClick('[data-media-kind=music] .mobile-media-open');
  await frameClick('#tab-music .mobile-media-toolbar button');
  await atPage('mobile-add',1);
  await js('for(const tab of ["overview","mobile-more","grades"]) frames[0].document.querySelector("[data-mobile-tab="+tab+"]").click()');
  await atPage('grades',2);
  await goBack('mobile-more',1);
  await goBack('overview',0);
  await frameClick('[data-mobile-tab=mobile-more]');
  const sections = await js('[...frames[0].document.querySelectorAll("#tab-mobile-more .more-list button[data-more-item]:not([hidden])")].map(el=>el.dataset.moreItem)');
  assert.ok(sections.length>15);
  await js('frames[0].document.querySelector(".main-content").scrollTop = 225');
  await frameClick('[data-more-item=reports]');
  await atPage('reports',2);
  await goBack('mobile-more',1);
  assert.equal(await js('frames[0].document.querySelector(".main-content").scrollTop'),225,'Back restores scroll position in More');
  for (const section of sections) {
    if (section==='overview') continue;
    await frameClick('[data-more-item="'+section+'"]');
    await atPage(section,2);
    await goBack('mobile-more',1);
  }
  await goBack('overview',0);
  assert.deepEqual(await js('frames[0].rejections'),[]);
  console.log('Mobile Back passed for '+sections.length+' More entries, Papers, Add media, schoolwork, Quick Unlock, Daily plan and the assistant.');
  console.log('Document notifications passed: live submit hint, ready child-only count, phone/desktop reminder, direct message action, exact private preview, literal titles, reachable Print, explicit review and persisted resolution.');
  console.log('Mobile messages passed: visible chat leases, incoming live reply, list/connection-loss release, reconnect, desktop/phone Enter sends, Shift+Enter multiline, IME/repeat/empty guards, latest student first/read-stable order, previous-section back, nine-child list/search, full-screen chat, four sizes, drafts, exact-ID send retry, older messages, attachment removal, navigation and desktop split view.');win.destroy();
}
run().then(() => { server.close(); app.quit(); }).catch(error => { console.error(error.stack); server.close(); app.exit(1); });
