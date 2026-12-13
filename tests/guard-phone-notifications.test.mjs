import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const { createParentNotifications,stopParentPhoneNotifications,defaultNotificationLabel } = await import('data:text/javascript;base64,' + fs.readFileSync('app/guard/dashboard/parent-notifications-client.js').toString('base64'));
function fixture({ ios = false, standalone = true, permission = 'default', owner = null } = {}) {
  const calls = [], states = [], data = new Map(); if (owner) data.set('bodeeguard-phone-notifications', JSON.stringify({ userId: owner, renewed: 0 }));
  const key = Buffer.alloc(65, 4), publicKey = key.toString('base64url');
  const state = { sub: null, permissionCalls: 0, subscriptions: 0, unsubscriptions: 0, offline: false, revoked: false, owned: true, configured: true, messagePreview: false };
  const sub = () => ({ options: { applicationServerKey: key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) }, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/fixture', keys: {} }), unsubscribe: async () => { state.unsubscriptions++; state.sub = null; return true; } });
  const manager = { getSubscription: async () => state.sub, subscribe: async options => { assert.equal(options.userVisibleOnly, true); assert.deepEqual(Buffer.from(options.applicationServerKey), key); state.sub = sub(); state.subscriptions++; return state.sub; } };
  if (owner) state.sub = sub();
  const browser = { document: { hidden: false }, Notification: { permission, requestPermission: () => { state.permissionCalls++; browser.Notification.permission = 'granted'; return Promise.resolve('granted'); } }, PushManager: {},
    navigator: { userAgent: ios ? 'iPhone' : 'Chrome', platform: 'fixture', serviceWorker: { ready: Promise.resolve({ pushManager: manager }),getRegistration:async()=>({pushManager:manager}) } },
    matchMedia: () => ({ matches: standalone }), atob, localStorage: { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) } };
  const request = async (operation, subscription, userId,details) => { calls.push({ operation, subscription, userId,details }); if (state.offline) throw Error('offline'); if(operation==='preview')state.messagePreview=details.messagePreview;if(operation==='school-check-in')state.schoolCheckIn=details.enabled; return {schoolCheckIn:{enabled:state.schoolCheckIn===true},supported:state.configured,publicKey:state.configured?publicKey:null,deviceId:'a'.repeat(64),devices:state.owned&&(owner||state.sub)?[{id:'a'.repeat(64),label:'Phone',messagePreview:state.messagePreview,revokedAt:state.revoked?'2026-09-01':null,revokedReason:state.revoked?'remote':null}]:[],unread:[],enabled:operation==='subscribe',sent:true}; };
  const client = createParentNotifications({ userId: 'parent', browser, request, onChange: value => states.push(value) });
  return { client, browser, state, calls, states, data,request };
}
const markerKey='bodeeguard-phone-notifications',priorId='a'.repeat(64),newId='b'.repeat(64);
test('only an opted-in installed app with periodic permission requests one daily local check',async()=>{
  for(const [standalone,access,expected] of [[true,'granted',1],[false,'granted',0],[true,'denied',0]]) {
    const f=fixture({standalone}),sw=await f.browser.navigator.serviceWorker.ready;
    let registrations=0,saved=null,sync=0;
    f.browser.navigator.serviceWorker.getRegistration=async()=>sw;
    sw.periodicSync={getTags:async()=>registrations?['bodeeguard-alert-repair-v1']:[],register:async(tag,options)=>{
      assert.equal(options.minInterval,86400000);registrations++;
    },unregister:async()=>{}};
    sw.sync={register:async()=>{sync++;}};
    f.browser.navigator.permissions={query:async()=>({state:access})};
    f.browser.caches={open:async()=>({put:async(_,r)=>{saved=await r.json();}}),delete:async()=>{saved=null;}};
    const client=createParentNotifications({userId:'parent',browser:f.browser,request:async(...args)=>({
      ...await f.request(...args),deviceId:priorId,devices:[{id:priorId}],reconnectUntil:Date.now()+3600000
    })});
    await client.load();assert.equal(registrations,0);assert.equal(saved,null);
    await client.enable();await client.load();
    assert.equal(saved.deviceId,priorId);assert.equal(registrations,expected);
    client.offline();await new Promise(resolve=>setImmediate(resolve));assert.equal(sync,1);
    await client.disable();assert.equal(saved,null);client.offline();await new Promise(resolve=>setImmediate(resolve));assert.equal(sync,1);
  }
});
test('account email backup stays off until saved and does not silently toggle on failure',async()=>{
  const f=fixture();
  const client=createParentNotifications({userId:'parent',browser:f.browser,request:async(...args)=>{
    const data=await f.request(...args);
    return {...data,emailBackup:{available:true,enabled:args[0]==='email-backup'&&args[3]?.enabled===true}};
  }});
  await client.load();assert.equal(client.state().emailBackup.enabled,false);
  await client.setEmailBackup(true);assert.equal(client.state().emailBackup.enabled,true);
  f.state.offline=true;await client.setEmailBackup(false);assert.equal(client.state().emailBackup.enabled,true);
  f.state.offline=false;await client.setEmailBackup(false);assert.equal(client.state().emailBackup.enabled,false);
  assert.equal(f.state.permissionCalls,0);
});
async function repairFixture(mode='expired'){
  const f=fixture({owner:'parent',permission:'granted'});
  const manager=(await f.browser.navigator.serviceWorker.ready).pushManager;
  f.data.set(markerKey,JSON.stringify({userId:'parent',deviceId:priorId,renewed:Date.now()}));
  const makeReplacement=()=>{
    const current=f.state.sub;
    const json=current.toJSON();
    current.toJSON=()=>({...json,endpoint:json.endpoint+'/replacement'});
    return current;
  };
  const subscribe=manager.subscribe;
  manager.subscribe=async opts=>{await subscribe(opts);return makeReplacement();};
  if(mode==='rotated')makeReplacement();
  if(['missing','remote','off','absent'].includes(mode))f.state.sub=null;
  const prior={id:priorId,label:'Windows',revokedAt:['rotated','missing','active'].includes(mode)?null:'2026-12-12',
    revokedReason:['remote','off'].includes(mode)?mode:'expired'};
  const endpoint={id:newId,revokedAt:null,label:'Windows'};
  f.state.repaired=false;
  const request=async(op,sub,userId,details)=>{
    const result=await f.request(op,sub,userId,details);
    if(op==='test'&&f.state.rejectTest){
      if(f.state.rejectTest==='expired')prior.revokedAt='2026-12-12';
      throw Error('Test failed');
    }
    if(op==='repair'){
      assert.equal(userId,'parent');assert.equal(details.deviceId,priorId);
      assert.match(sub.endpoint,/replacement$/);
      if(f.state.refuse)throw Error('Denied');
      f.state.repaired=true;
      if(f.state.loseReply)throw Error('Lost response');
    }
    return {...result,canRepair:true,deviceId:!sub?null:sub.endpoint.endsWith('/replacement')?newId:priorId,
      enabled:f.state.repaired,devices:f.state.repaired?[{...prior,revokedReason:'replaced'},endpoint]:mode==='absent'?[]:[prior]};
  };
  const client=(sessionId='session-A',fn=request)=>createParentNotifications({userId:'parent',sessionId,browser:f.browser,request:fn});
  return {...f,client:client(),another:client,manager,request};
}
test('one approved Chrome device recovers a lost, expired or browser-rotated endpoint without a permission prompt',async()=>{
  for(const mode of ['missing','expired','rotated']){
    const f=await repairFixture(mode);
    await f.client.load();
    assert.equal(f.client.state().enabled,true,mode);
    assert.equal(f.client.state().attention,'');
    assert.deepEqual(f.calls.map(row=>row.operation),['status','repair']);
    assert.equal(f.state.permissionCalls,0);
    assert.equal(f.state.unsubscriptions,mode==='expired'?1:0);
    assert.equal(f.state.subscriptions,mode==='rotated'?0:1);
    const saved=JSON.parse(f.data.get(markerKey));
    assert.equal(saved.deviceId,newId);assert.notEqual(saved.session,'session-A');
    await f.client.renew();assert.equal(f.calls.length,2);
  }
});
test('no repair after local or remote stop, missing ownership, blocked permission or a changed login',async()=>{
  for(const mode of ['remote','off','absent','blocked','signed-out','changed-login','no-marker','no-push-permission']){
    const f=await repairFixture(mode);
    if(mode==='blocked')f.browser.Notification.permission='denied';
    if(mode==='no-push-permission')f.manager.permissionState=async()=>'denied';
    if(mode==='no-marker')f.data.delete(markerKey);
    if(mode==='changed-login')f.data.set(markerKey,JSON.stringify({userId:'parent',deviceId:priorId,session:'another-session'}));
    if(mode==='signed-out')await stopParentPhoneNotifications({browser:f.browser,userId:'parent',request:f.request});
    const client=mode==='changed-login'?f.another():f.client;
    await client.load();await client.load();
    assert.equal(client.state().enabled,false,mode);
    if(mode==='changed-login')assert.equal(f.data.has(markerKey),false);
    assert.equal(f.state.permissionCalls+f.state.subscriptions,0);
    assert.ok(!f.calls.some(row=>['repair','subscribe','renew'].includes(row.operation)),mode);
  }
});
test('preserve opt-in through outages, hidden worker events and a lost repair reply',async()=>{
  const f=await repairFixture('missing');
  f.browser.document.hidden=true;await f.client.load();assert.equal(f.calls.length,0);
  f.browser.document.hidden=false;f.state.offline=true;await f.client.renew();
  assert.equal(f.state.subscriptions,0);assert.ok(f.data.has(markerKey));
  f.state.offline=false;f.state.loseReply=true;await f.client.renew(true);
  assert.equal(f.client.state().enabled,false);assert.ok(f.data.has(markerKey));
  await f.client.load();
  assert.equal(f.client.state().enabled,true);
  assert.equal(f.state.subscriptions,1);
  assert.equal(f.calls.filter(row=>row.operation==='repair').length,1);
  assert.equal(f.state.permissionCalls,0);
});
test('a denied repair cannot loop, and sign-out during status prevents enrollment',async()=>{
  const denied=await repairFixture();denied.state.refuse=true;
  await denied.client.load();await denied.client.load();
  assert.equal(denied.client.state().enabled,false);assert.ok(denied.client.state().attention);
  assert.equal(denied.calls.filter(row=>row.operation==='repair').length,1);
  const f=await repairFixture('missing');
  const client=f.another('session-A',async(...args)=>{
    const result=await f.request(...args);
    await stopParentPhoneNotifications({browser:f.browser,userId:'parent',request:f.request});
    return result;
  });
  await client.load();
  assert.equal(f.state.subscriptions,0);assert.equal(f.data.has(markerKey),false);
  assert.deepEqual(f.calls.map(row=>row.operation),['status','revoke']);
});
test('two visible tabs serialize repair and never create duplicate registrations',async()=>{
  const f=await repairFixture('missing');
  let tail=Promise.resolve();
  f.browser.navigator.locks={request:(key,work)=>{assert.equal(key,'bodeeguard-parent-push');tail=tail.then(work);return tail;}};
  const other=f.another();
  await Promise.all([f.client.load(),other.load()]);
  assert.equal(f.state.subscriptions,1);assert.equal(f.calls.filter(row=>row.operation==='repair').length,1);
  assert.ok(f.client.state().enabled&&other.state().enabled);
});
test('Chrome dropping its address before the next scheduled check gets an immediate repair on focus',async()=>{
  const f=await repairFixture('active');
  await f.client.load();
  assert.equal(f.client.state().enabled,true);
  await f.client.renew();
  assert.equal(f.calls.length,1);
  f.state.sub=null;
  await f.client.renew();
  assert.deepEqual(f.calls.map(row=>row.operation),['status','status','repair']);
  assert.equal(f.client.state().enabled,true);
  assert.equal(f.state.permissionCalls,0);
});
test('a rejected test checks for provider expiry without resending or replacing a healthy device',async()=>{
  for(const failure of ['expired','busy']){
    const f=await repairFixture('active');
    await f.client.load();
    f.state.rejectTest=failure;
    await f.client.test();
    assert.equal(f.client.state().enabled,true);
    assert.equal(f.state.subscriptions,failure==='expired'?1:0);
    assert.equal(f.calls.filter(row=>row.operation==='test').length,1);
    assert.equal(f.state.permissionCalls,0);
    assert.match(f.client.state().message,failure==='expired'?/reconnected/:/Test failed/);
  }
});
test('online retries a failed repair immediately using the existing replacement',async()=>{
  const f=await repairFixture('missing');
  f.state.refuse=true;
  await f.client.load();
  assert.equal(f.client.state().enabled,false);
  f.state.refuse=false;
  f.browser.document.hidden=true;
  await f.client.renew(true);
  assert.equal(f.calls.length,2);
  f.browser.document.hidden=false;
  await f.client.renew();
  assert.equal(f.client.state().enabled,true);
  assert.equal(f.state.subscriptions,1);
  assert.equal(f.state.permissionCalls,0);
});
test('a stale tab cannot remove a newer login’s notifications when it regains focus',async()=>{
  const f=await repairFixture('active');
  await f.client.load();
  const newer=JSON.stringify({userId:'parent',deviceId:newId,session:'new-login'});
  f.data.set(markerKey,newer);
  await f.client.renew();
  assert.equal(f.client.state().enabled,false);
  assert.equal(f.data.get(markerKey),newer);
  assert.equal(f.state.unsubscriptions,0);
  assert.equal(f.calls.length,1);
});
test('sign-out while the permission dialog is open wins even over a previous explicit enable click',async()=>{
  const f=fixture();
  await f.client.load();
  let grant;
  f.browser.Notification.requestPermission=()=>new Promise(resolve=>{grant=resolve;});
  const enabling=f.client.enable();
  await stopParentPhoneNotifications({browser:f.browser,userId:'parent',request:f.request});
  grant('granted');await enabling;
  assert.equal(f.state.subscriptions,0);
  assert.equal(f.client.state().enabled,false);
  assert.ok(!f.data.has(markerKey));
  assert.deepEqual(f.calls.map(row=>row.operation),['status']);
});
test('enrollment requests permission directly on Enable, saves the device under the current account and sends a scoped test', async () => {
  const f = fixture(); await f.client.load(); assert.equal(f.state.permissionCalls, 0);
  const enabling = f.client.enable(); assert.equal(f.state.permissionCalls, 1); await enabling;
  assert.equal(f.state.subscriptions, 1); assert.equal(f.client.state().enabled, true);
  assert.equal(f.calls.at(-1).operation, 'subscribe'); assert.equal(f.calls.at(-1).userId, 'parent');
  await f.client.test(); assert.equal(f.calls.at(-1).operation, 'test'); assert.match(f.client.state().message, /Test accepted/);
});
test('iPhone browser tabs explain Home Screen setup without asking permission; unread counts remain available', async () => {
  const f = fixture({ ios: true, standalone: false }); await f.client.load(); await f.client.enable();
  assert.equal(f.client.state().iosInstall, true); assert.deepEqual(f.calls.map(c=>c.operation),['unread']); assert.equal(f.state.permissionCalls, 0);
});
test('automatic renewal never prompts or polls while hidden, disabled or already renewed today', async () => {
  const off = fixture(); await off.client.renew(); assert.deepEqual(off.calls.map(c=>c.operation),['status']);
  const f = fixture({ permission: 'granted', owner: 'parent' }); f.browser.document.hidden = true; await f.client.renew(); assert.equal(f.calls.length, 0);
  f.browser.document.hidden = false; await f.client.renew(); assert.deepEqual(f.calls.map(c => c.operation), ['status', 'renew']);
  await f.client.renew(); assert.equal(f.calls.length, 2); assert.equal(f.state.permissionCalls, 0);
});
test('switching parent accounts invalidates the old device and does not opt the new account in automatically', async () => {
  const f = fixture({ permission: 'granted', owner: 'old-parent' }); await f.client.renew();
  assert.equal(f.state.unsubscriptions, 1); assert.equal(f.calls.length, 0); assert.equal(f.state.sub, null);
  await f.client.load(); await f.client.enable(); assert.equal(f.calls.at(-1).userId, 'parent');
});
test('turning notifications off invalidates the local endpoint even when the server is unreachable', async () => {
  const f = fixture({ permission: 'granted', owner: 'parent' }); f.state.offline = true;
  await f.client.disable(); assert.equal(f.state.unsubscriptions, 1); assert.equal(f.client.state().enabled, false); assert.equal(f.data.has('bodeeguard-phone-notifications'), false);assert.equal(f.client.state().setupDismissed,true);
});
function worker() {
  const handlers = new Map(), notifications = [], opened = [], posted = []; let tabs = [];
  const self = { crypto:{randomUUID:()=> '22222222-2222-4222-8222-222222222222'}, location: { origin: 'https://guard.bodeebooks.com' }, addEventListener: (name, handler) => handlers.set(name, handler),
    navigator:{setAppBadge:async value=>{self.badge=value;},clearAppBadge:async()=>{self.badge=0;}}, registration: { getNotifications:async()=>notifications.map(row=>row[1]),showNotification: async (...args) => {args[1].close=()=>{args[1].closed=true;};notifications.push(args);} }, clients: { matchAll: async () => tabs, openWindow: async url => opened.push(url) } };
  vm.runInNewContext(fs.readFileSync('public/guard-parent-sw.js', 'utf8'), { self, URL, Response });
  return { self,notifications, opened, posted, setTabs: value => { tabs = value; },
    async event(name, data) { let work; handlers.get(name)({ ...data, waitUntil: promise => { work = promise; } }); await work; } };
}
test('Coloring Studio replaces one family alert, protects content and opens only an authorized review route',async()=>{
  const w=worker(),requestId='11111111-1111-4111-8111-111111111111';
  const single={type:'coloring-review',accountUserId:'parent',requestId,group:'0123456789abcdef0123',
    pending:1,children:1,studentId:requestId,preview:{studentName:'Private name'},prompt:'Private idea',url:'https://wrong.example'};
  const push=overrides=>w.event('push',{data:{json:()=>({...single,...overrides})}});
  await push({});
  const [title,first]=w.notifications[0];
  assert.match(title,/Coloring Studio/);assert.equal(first.actions,undefined);
  assert.doesNotMatch(JSON.stringify(first),/Private|wrong\.example|studentId/);
  assert.equal(w.self.badge,undefined);
  await w.event('notificationclick',{notification:first});
  assert.deepEqual(w.opened,['/dashboard/?coloring='+requestId]);
  await push({pending:4,children:3});
  const group=w.notifications[1][1];
  assert.equal(first.tag,group.tag);assert.equal(group.renotify,false);
  assert.match(group.body,/4 requests from 3 children/);assert.equal(group.data.requestId,'review');
  let focus=0;
  w.setTabs([{url:w.self.location.origin+'/dashboard/',focus:async()=>{focus++;},postMessage:item=>w.posted.push(item)}]);
  await w.event('notificationclick',{notification:group});
  assert.equal(focus,1);assert.equal(w.opened.length,1);assert.equal(w.posted[0].type,'bodeeguard-open-coloring');
  assert.equal(w.posted[0].requestId,'review');assert.equal(w.posted[0].accountUserId,'parent');
  await push({group:'invalid'});await push({pending:0});assert.equal(w.notifications.length,2);
  await push({requestId:'https://wrong.example',group:'0123456789abcdef0124'});
  assert.notEqual(w.notifications[2][1].tag,first.tag);assert.equal(w.notifications[2][1].data.requestId,'review');
});
test('push notifications hide message contents and reject notification-provided navigation URLs', async () => {
  const w = worker(); await w.event('push', { data: { json: () => ({ body: 'Private child message', url: 'https://evil.test', studentId: 'bad' }) } });
  const [title, options] = w.notifications[0]; assert.equal(title, 'BodeeGuard'); assert.ok(!JSON.stringify(options).includes('Private child message')); assert.equal(options.data.studentId, '');
  await w.event('notificationclick', { notification: { close() {}, data: { url: 'https://evil.test', studentId: 'bad' } } });
  assert.deepEqual(w.opened, ['/dashboard/#messages']);
});
test('a notification focuses the existing dashboard without reloading drafts, or opens the requested conversation', async () => {
  const w = worker(), id = '11111111-1111-4111-8111-111111111111'; let focused = 0, message;
  w.setTabs([{ url: 'https://foreign.test/dashboard/', focus: () => assert.fail() }, { url: 'https://guard.bodeebooks.com/dashboard/', postMessage: value => { message = value; }, focus: async () => focused++ }]);
  await w.event('notificationclick', { notification: { close() {}, data: { studentId: id } } });
  assert.equal(focused, 1); assert.equal(message.studentId, id); assert.equal(message.type, 'bodeeguard-open-messages'); assert.equal(w.opened.length, 0);
  w.setTabs([]); await w.event('notificationclick', { notification: { close() {}, data: { studentId: id } } });
  assert.equal(w.opened[0], '/dashboard/?conversation='+id+'#messages/' + id);
});

test('lost, blocked and remotely removed registrations show a repair warning without re-enrollment',async()=>{
  for(const reason of ['lost','blocked','revoked']){
    const f=fixture({owner:'parent',permission:'granted'});
    if(reason==='lost')f.state.sub=null;
    if(reason==='blocked')f.browser.Notification.permission='denied';
    if(reason==='revoked')f.state.revoked=true;
    await f.client.load();assert.equal(f.client.state().enabled,false);assert.ok(f.client.state().attention);
    assert.equal(f.state.permissionCalls,0);assert.equal(f.state.subscriptions,0);
    if(reason==='revoked'){assert.equal(f.state.sub,null);assert.match(f.client.state().attention,/remotely/);}
  }
});
test('sign-out does not wait for a nonexistent worker and handles real local versus server failures',async()=>{
  const f=fixture();
  f.browser.navigator.serviceWorker={ready:new Promise(()=>{}),getRegistration:async()=>undefined};
  await stopParentPhoneNotifications({browser:f.browser,userId:'parent',request:f.request});
  const bad=fixture({owner:'parent',permission:'granted'});bad.state.offline=true;bad.state.sub.unsubscribe=async()=>false;
  await assert.rejects(stopParentPhoneNotifications({browser:bad.browser,userId:'parent',request:bad.request}),/Could not stop/);
  bad.state.offline=false;await stopParentPhoneNotifications({browser:bad.browser,userId:'parent',request:bad.request});
  assert.equal(bad.calls.at(-1).operation,'unsubscribe');
});
test('reading an alert preserves newer messages and siblings; only trusted parent pages can clear',async()=>{
  const w=worker(),a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
  for(const [studentId,sequence]of [[a,'1'],[a,'3'],[b,'2']])await w.event('push',{data:{json:()=>({studentId,sequence,unread:3,totalUnread:4})}});
  assert.notEqual(w.notifications[0][1].tag,w.notifications[2][1].tag);assert.equal(w.self.badge,4);
  const data={type:'bodeeguard-conversation-read',studentId:a,throughSequence:'1',totalUnread:2};
  await w.event('message',{source:{url:'https://evil.test/dashboard/'},data});assert.ok(w.notifications.every(row=>!row[1].closed));
  await w.event('message',{source:{url:'https://guard.bodeebooks.com/dashboard/'},data});
  assert.equal(w.notifications[0][1].closed,true);assert.ok(!w.notifications[1][1].closed&&!w.notifications[2][1].closed);assert.equal(w.self.badge,2);
  await w.event('message',{source:{url:'https://guard.bodeebooks.com/account/'},data:{type:'bodeeguard-notifications-stop'}});
  assert.ok(w.notifications.every(row=>row[1].closed));assert.equal(w.self.badge,0);
});
test('subscription changes ask the visible parent app to repair without background API calls',async()=>{
  const w=worker();let message;w.setTabs([{url:'https://guard.bodeebooks.com/dashboard/',postMessage:value=>message=value}]);
  await w.event('pushsubscriptionchange',{});assert.equal(message.type,'bodeeguard-notifications-attention');
});

test('an unavailable service worker leaves usable settings and an explicit error, never a stuck loading state',async()=>{
  const f=fixture({owner:'parent',permission:'granted'});
  f.browser.navigator.serviceWorker.ready=Promise.reject(Error('Worker unavailable'));
  await f.client.load();assert.equal(f.client.state().busy,false);assert.match(f.client.state().message,/unavailable/);assert.ok(f.client.state().attention);
});

test('chat presence uses only this enabled account device, without prompting or changing unread counts',async()=>{
  const f=fixture({owner:'parent',permission:'granted'});
  const sid='11111111-1111-4111-8111-111111111111',vid='22222222-2222-4222-8222-222222222222';
  assert.equal(await f.client.view(sid,vid),false);
  await f.client.load();const before=f.calls.length;
  assert.equal(await f.client.view(sid,vid),true);
  assert.deepEqual(f.calls.at(-1),{operation:'view',subscription:null,userId:'parent',details:{deviceId:'a'.repeat(64),studentId:sid,viewId:vid}});
  assert.equal(f.calls.length,before+1);assert.equal(f.state.permissionCalls,0);assert.deepEqual(f.client.state().unread,[]);
  f.client.dispose();assert.equal(await f.client.view(sid,vid),false);
  assert.equal(await f.client.view(null,vid),true);assert.equal(f.calls.at(-1).details.studentId,null);
  f.data.set('bodeeguard-phone-notifications',JSON.stringify({userId:'different-parent',deviceId:'a'.repeat(64)}));
  assert.equal(await f.client.view(null,vid),false);
});
test('an unenrolled or removed notification device cannot send chat presence',async()=>{
  const off=fixture();await off.client.load();assert.equal(await off.client.view(null,'anything'),false);
  const f=fixture({owner:'parent',permission:'granted'});await f.client.load();await f.client.disable();
  const before=f.calls.length;assert.equal(await f.client.view(null,'anything'),false);assert.equal(f.calls.length,before);
});
test('chat closure is a bounded same-origin keepalive request with no subscription keys',async()=>{
  const {notificationRequest}=await import('data:text/javascript;base64,'+fs.readFileSync('app/guard/dashboard/parent-notifications-client.js').toString('base64'));
  const previous=globalThis.fetch;let captured;
  globalThis.fetch=async(url,options)=>{captured={url,...options};return Response.json({active:false});};
  try{
    await notificationRequest('view',null,'parent',{deviceId:'a'.repeat(64),viewId:'fixture',studentId:null});
    assert.equal(captured.url,'/guard/dashboard/bridge/');assert.equal(captured.keepalive,true);
    assert.equal(captured.credentials,'same-origin');assert.equal(captured.cache,'no-store');assert.ok(!captured.body.includes('subscription'));
    await notificationRequest('view',null,'parent',{deviceId:'a'.repeat(64),viewId:'fixture',studentId:'child'});
    assert.equal(captured.keepalive,false);
  }finally{globalThis.fetch=previous;}
});


test('desktop installation exposes setup without silently enrolling or requesting permission',async()=>{
  const f=fixture();f.browser.navigator.userAgent='Windows Chrome/140.0.0.0';await f.client.load();
  assert.equal(f.client.state().desktopApp,true);assert.equal(f.client.state().ready,true);
  assert.equal(f.client.state().enabled,false);assert.equal(f.client.state().permission,'default');
  assert.deepEqual(f.calls.map(c=>c.operation),['status']);assert.equal(f.state.permissionCalls,0);assert.equal(f.state.subscriptions,0);
  f.client.dismissSetup();assert.equal(f.client.state().setupDismissed,true);
  const again=createParentNotifications({userId:'parent',browser:f.browser,request:f.request});assert.equal(again.state().setupDismissed,true);
  const other=createParentNotifications({userId:'different-parent',browser:f.browser,request:f.request});assert.equal(other.state().setupDismissed,false);
  f.data.set('bodeeguard-notification-reminder',JSON.stringify({userId:'parent',until:Date.now()-1}));
  assert.equal(createParentNotifications({userId:'parent',browser:f.browser,request:f.request}).state().setupDismissed,false);
  assert.equal(defaultNotificationLabel(f.browser),'Windows · Chrome');
  f.browser.navigator.userAgent+=' Edg/140.0.0.0';assert.equal(defaultNotificationLabel(f.browser),'Windows · Edge');
  const phone=fixture({ios:true});await phone.client.load();assert.equal(phone.client.state().desktopApp,false);
  const tab=fixture({standalone:false});await tab.client.load();assert.equal(tab.client.state().desktopApp,false);
});

test('lost local marker recovers and renews only an already permitted server-owned subscription',async()=>{
  const f=fixture({owner:'parent',permission:'granted'});f.data.clear();await f.client.load();
  assert.equal(f.client.state().enabled,true);assert.equal(JSON.parse(f.data.get('bodeeguard-phone-notifications')).userId,'parent');
  assert.deepEqual(f.calls.map(c=>c.operation),['status','renew']);assert.equal(f.state.permissionCalls,0);assert.equal(f.state.subscriptions,0);assert.equal(f.state.unsubscriptions,0);
  await f.client.renew();assert.equal(f.calls.length,2);
});

test('lost marker never enrolls revoked, foreign or denied devices and does not mistake offline status for approval',async()=>{
  for(const mode of ['revoked','foreign','denied','offline','key']){
    const f=fixture({owner:'parent',permission:mode==='denied'?'denied':'granted'});f.data.clear();
    if(mode==='revoked')f.state.revoked=true;if(mode==='foreign')f.state.owned=false;if(mode==='offline')f.state.offline=true;
    if(mode==='key')f.state.sub.options.applicationServerKey=new Uint8Array(65).buffer;
    await f.client.load();assert.equal(f.client.state().enabled,false,mode);assert.equal(f.data.has('bodeeguard-phone-notifications'),false,mode);
    assert.equal(f.state.permissionCalls,0);assert.equal(f.state.subscriptions,0);assert.ok(!f.calls.some(c=>c.operation==='renew'||c.operation==='subscribe'));
    if(mode==='revoked'||mode==='foreign')assert.equal(f.state.unsubscriptions,1);
    if(mode==='denied'||mode==='offline')assert.ok(f.client.state().attention);
  }
});

test('denied permission and unavailable delivery are explicit and cannot silently enable desktop alerts',async()=>{
  const f=fixture({permission:'denied'});await f.client.load();assert.match(f.client.state().attention,/blocked for this computer/);
  const off=fixture();off.state.configured=false;await off.client.load();assert.equal(off.client.state().ready,false);await off.client.enable();
  assert.equal(off.state.permissionCalls,0);assert.equal(off.state.subscriptions,0);assert.match(off.client.state().message,/not available/);
});


test('preview preferences apply only to this signed-in enabled device and report failures without toggling',async()=>{
  const f=fixture({owner:'parent',permission:'granted'});await f.client.load();
  await f.client.setPreview(true);
  assert.deepEqual(f.calls.at(-1),{operation:'preview',subscription:null,userId:'parent',details:{deviceId:'a'.repeat(64),messagePreview:true}});
  assert.equal(f.client.state().devices[0].messagePreview,true);
  f.state.offline=true;await f.client.setPreview(false);assert.equal(f.client.state().devices[0].messagePreview,true);
  f.state.offline=false;await f.client.setPreview(false);assert.equal(f.client.state().devices[0].messagePreview,false);
  const off=fixture();await off.client.load();const count=off.calls.length;await off.client.setPreview(true);
  assert.equal(off.calls.length,count);assert.match(off.client.state().message,/Enable notifications/);
});

test('opted-in real alerts show bounded names and messages, keep quick reply, and retain no preview in notification data',async()=>{
  const w=worker(),studentId='11111111-1111-4111-8111-111111111111';
  await w.event('push',{data:{json:()=>({type:'message',studentId,accountUserId:'parent',sequence:'12',unread:2,totalUnread:2,preview:{studentName:'Fixture\nChild\u202e',message:'I need help\n'+ 'x'.repeat(200)}})}});
  const [title,options]=w.notifications[0];assert.equal(title,'Fixture Child · BodeeGuard');
  assert.equal(options.body.length,160);assert.ok(options.body.startsWith('I need help '));assert.ok(options.body.endsWith('…'));
  assert.equal(options.actions[0].type,'text');assert.equal(options.actions[0].action,'reply');
  assert.equal(options.data.studentId,studentId);assert.ok(!JSON.stringify(options.data).includes('Fixture'));assert.ok(!JSON.stringify(options.data).includes('I need help'));
  await w.event('push',{data:{json:()=>({type:'test',studentId,accountUserId:'parent',preview:{studentName:'Fixture Child',message:'Private text'}})}});
  assert.equal(w.notifications[1][0],'BodeeGuard');assert.equal(w.notifications[1][1].actions.length,0);assert.ok(!JSON.stringify(w.notifications[1]).includes('Private text'));
  await w.event('push',{data:{json:()=>({type:'message',studentId:'invalid',accountUserId:'parent',preview:{studentName:'Fixture Child',message:'Private text'}})}});
  assert.equal(w.notifications[2][0],'BodeeGuard');assert.ok(!JSON.stringify(w.notifications[2]).includes('Private text'));
});

test('Windows help is available in ordinary browser windows as well as the installed PWA, but not on mobile',()=>{
  for(const standalone of [true,false]){
    const f=fixture({standalone});f.client.dispose();f.browser.navigator.userAgent='Windows Chrome/140';
    const client=createParentNotifications({userId:'parent',browser:f.browser,request:f.request});
    assert.equal(client.state().windows,true);assert.equal(client.state().desktopApp,standalone);client.dispose();
  }
  assert.equal(fixture({ios:true}).client.state().windows,false);
});

test('noon alerts keep child details private, preserve message badges and open the overview',async()=>{
 const w=worker();w.self.badge=3;
 await w.event('push',{data:{json:()=>({type:'school-check-in',schoolDate:'2026-10-06',body:'Secret names',url:'https://evil.test'})}});
 assert.equal(w.notifications.length,1);const [title,options]=w.notifications[0];
 assert.match(title,/Noon school check-in/);assert.equal(options.renotify,false);assert.equal(w.self.badge,3);
 assert.equal(JSON.stringify(options).includes('Secret'),false);assert.equal(JSON.stringify(options).includes('evil.test'),false);
 await w.event('notificationclick',{notification:options});assert.deepEqual(w.opened,['/dashboard/#overview']);
});

test('noon preference saves for the signed-in parent and an offline save never falsely toggles it',async()=>{
 const f=fixture();await f.client.load();assert.equal(f.client.state().schoolCheckIn.enabled,false);
 await f.client.setSchoolCheckIn(true);assert.equal(f.client.state().schoolCheckIn.enabled,true);
 assert.equal(f.calls.at(-1).userId,'parent');assert.equal(f.calls.at(-1).details.enabled,true);assert.equal(f.state.permissionCalls,0);
 f.state.offline=true;await f.client.setSchoolCheckIn(false);assert.equal(f.client.state().schoolCheckIn.enabled,true);assert.match(f.client.state().message,/offline/);
});


test('submitted paper alerts clearly request review or printing without exposing private titles or content',async()=>{
  const w=worker(),studentId='11111111-1111-4111-8111-111111111111';
  await w.event('push',{data:{json:()=>({type:'message',document:true,accountUserId:'parent',studentId,sequence:'4',unread:1,totalUnread:1,title:'Secret essay'})}});
  const options=w.notifications[0][1];assert.match(options.body,/document for review or printing/);assert.ok(!JSON.stringify(options).includes('Secret essay'));
  await w.event('notificationclick',{notification:{close(){},data:options.data}});assert.equal(w.opened[0],'/dashboard/?conversation='+studentId+'#messages/'+studentId);
});
