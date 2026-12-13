import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash,webcrypto} from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
const key=Buffer.alloc(65,4), publicKey=key.toString('base64url');
const hash=address=>createHash('sha256').update(address).digest('hex');
const tag='bodeeguard-alert-repair-v1';
const endpoint='https://fcm.googleapis.com/fcm/send/test';
function worker() {
  const state={saved:{deviceId:hash(endpoint),publicKey,reconnectUntil:Date.now()+60000},calls:[],tries:0,removed:0,unregistered:0,registered:0,status:200};
  const handlers={},make=url=>({endpoint:url,options:{applicationServerKey:key},unsubscribe:async()=>{state.removed++;state.current=null;},toJSON:()=>({endpoint:url})});
  state.current=make(endpoint);
  const self={addEventListener:(name,fn)=>{handlers[name]=fn;},location:{origin:'https://guard.bodeebooks.com'},crypto:webcrypto,
    navigator:{locks:{request:(_,fn)=>fn()}},clients:{matchAll:async()=>[]},Notification:{permission:'granted'},
    caches:{match:async()=>state.saved?Response.json(state.saved):null,delete:async()=>{state.saved=null;},open:async()=>({put:async(_,value)=>{state.saved=await value.json();}})},
    registration:{getNotifications:async()=>[],sync:{register:async()=>{state.registered++;}},periodicSync:{unregister:async()=>{state.unregistered++;}},
      pushManager:{permissionState:async()=>self.Notification.permission,getSubscription:async()=>state.current,subscribe:async()=>{state.tries++;return state.current=make(endpoint+'/new');}}}};
  const fetch=async(path,init)=>{
    state.calls.push({path,init});if(state.offline)throw Error('offline');
    return Response.json({enabled:true,deviceId:hash(state.current.endpoint)},{status:state.status});
  };
  vm.runInNewContext(fs.readFileSync('public/guard-parent-sw.js','utf8'),{self,fetch,URL,Response,AbortSignal,TextEncoder,atob});
  async function event(type,extra={}){
    let pending;
    handlers[type]({tag,waitUntil:p=>{pending=p;},...extra});await pending;
  }
  return {state,event,self,make};
}
test('100 healthy app checks and unrelated tags make no network calls or subscriptions',async()=>{
  const {event,state}=worker();
  for(let i=0;i<100;i++)await event('periodicsync');
  state.current=null;await event('sync',{tag:'unrelated'});
  assert.equal(state.calls.length,0);assert.equal(state.tries,0);
});
test('change, installed app wake, and one-shot retry reuse a replacement and persist only safe metadata',async()=>{
  for(const type of ['pushsubscriptionchange','periodicsync','sync']){
    const {event,state,make}=worker();
    state.current=type==='sync'?make(endpoint+'/rotated'):null;
    await event(type);await event('periodicsync');
    assert.equal(state.tries,type==='sync'?0:1);assert.equal(state.calls.length,1);
    assert.equal(state.calls[0].path,'/guard/dashboard/notification-reconnect/');
    assert.equal(state.calls[0].init.credentials,'same-origin');
    assert.equal(state.saved.deviceId,hash(state.current.endpoint));
    assert.deepEqual(Object.keys(state.saved).sort(),['deviceId','publicKey','reconnectUntil']);
  }
});
test('permission loss, expiry, sign-out and remote removal stop repair without repeated calls',async()=>{
  for(const reason of ['denied','expired','stop',401,403,409,410]){
    const {event,state,self}=worker();state.current=null;
    if(reason==='denied')self.Notification.permission='denied';
    if(reason==='expired')state.saved.reconnectUntil=Date.now()-1;
    if(reason==='stop')await event('message',{data:{type:'bodeeguard-notifications-stop'},source:{url:self.location.origin+'/dashboard/'}});
    if(typeof reason==='number')state.status=reason;
    await event('periodicsync');await event('sync');
    assert.equal(state.current,null);assert.equal(state.saved,null);assert.equal(state.unregistered,1);
    assert.equal(state.calls.length,typeof reason==='number'?1:0);
  }
});
test('offline subscription change schedules one retry and does not create a second endpoint',async()=>{
  const {event,state}=worker();state.current=null;state.offline=true;
  await event('pushsubscriptionchange');assert.equal(state.registered,1);
  state.offline=false;await event('sync');assert.equal(state.tries,1);assert.equal(state.calls.length,2);
});
test('repair cookie is short-lived, scoped, HttpOnly and omitted from JSON, foreign requests cannot use it',async()=>{
  const cookie={},route={},calls=[];
  function compile(path,exports){
    const src=fs.readFileSync('app/guard/dashboard/'+path,'utf8');
    vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{
      exports,require:()=>cookie,Response,URL,AbortSignal,TextDecoder,process:{env:{BODEEGUARD_COMMERCIAL_API_URL:'https://fixture.invalid/api'}},
      fetch:async(url,init)=>{calls.push({url,init});return Response.json({enabled:true,deviceId:hash(endpoint),devices:['private'],reconnectGrant:'a'.repeat(120),reconnectUntil:Date.now()+90000});}
    });
  }
  compile('notification-cookie.ts',cookie);compile('notification-reconnect/route.ts',route);
  const grant='x'.repeat(120);
  const first=cookie.notificationResponse({reconnectGrant:grant,reconnectUntil:Date.now()+90000});
  assert.doesNotMatch(await first.text(),/reconnectGrant/);
  assert.match(first.headers.get('set-cookie'),/Path=\/guard\/dashboard\/notification-reconnect\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict/);
  const origin='https://guard.bodeebooks.com',body=JSON.stringify({deviceId:hash(endpoint),subscription:{endpoint},accountUserId:'other',operation:'revoke'});
  const post=(overrides={},data=body)=>route.POST(new Request(origin+'/guard/dashboard/notification-reconnect/',{
    method:'POST',headers:{origin,'sec-fetch-site':'same-origin',cookie:cookie.cookieName+'='+grant,'content-type':'application/json',...overrides},body:data}));
  assert.equal((await post({origin:'https://elsewhere.invalid'})).status,403);
  assert.equal((await post({cookie:''})).status,401);
  assert.equal((await post({},'x'.repeat(4100))).status,413);
  assert.equal(calls.length,0);
  const good=await post();assert.equal(good.status,200);
  assert.doesNotMatch(await good.text(),/private|reconnectGrant/);
  assert.equal(calls[0].url,'https://fixture.invalid/api/v1/notifications/reconnect');
  assert.equal(calls[0].init.headers.Authorization,'Bearer '+grant);
  assert.doesNotMatch(calls[0].init.body,/other|revoke/);
});
