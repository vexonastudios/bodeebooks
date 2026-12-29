import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {NextRequest} from 'next/server.js';
import ts from 'typescript';
const local=createRequire(import.meta.url);
const host='https://www.bodeebooks.com',play='https://play.bodeebooks.com';
const browser='__Host-bodee-demo='+'1'.repeat(64);
const id='12345678-1234-8ded-a000-123456789012';
const game='family-paintball';
let parent=false,queries=0,protectedNetwork=false,remaining=300000,hold,launchDecision,saturated=false;
const writes=[];
const secrets={BODEE_FAMILY_ACCOUNTS_ENABLED:'true',BODEE_FAMILY_LINK_SECRET:'a'.repeat(32),
  PAINTBALL_GAME_ORIGIN:play,TANK_BATTLE_GAME_ORIGIN:play,PAINTBALL_LAUNCH_KEY:'b'.repeat(32),TANK_BATTLE_LAUNCH_KEY:'c'.repeat(32)};
function load(file) {
  const out={};
  const js=ts.transpileModule(readFileSync(file+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mocks={'@clerk/nextjs/server':{auth:async()=>({userId:parent?'owner':null})},
    '@/shared/guard-domain':{BOOKS_ORIGIN:host},
    '@/shared/abuse':{admit:async()=>true,demoNetwork:async()=>!protectedNetwork,network:()=>'192.0.2.1',
      guestSetup:async f=>saturated?null:f(),allowBurst:()=>true,
      guestState:async()=>({left:remaining,started:remaining<300000,protected:protectedNetwork,hold}),boundedBody:r=>r.text()},
    '@/shared/stats-db':{database:()=>async (sql,...args)=>{queries++;
      const q=sql.join('?');writes.push(q);
      if(q.includes('RETURNING receipt'))return [{decision:launchDecision||'open',receipt:args.find(value=>String(value).includes('-8ded-'))}];
      if(q.startsWith('UPDATE bodee_stats.game_demos'))return [{started:true,left_ms:remaining}];
      if(q.startsWith('SELECT started_at') && !protectedNetwork && args[0]===id && args[1]===game)return [{started:true,left_ms:remaining}];
      return [];}}};
  Function('exports','require','process',js)(out,k=>Object.hasOwn(mocks,k)?mocks[k]:local(k),{env:secrets,cwd:process.cwd});
  return out;
}
const demo=load('app/api/game-demo/route');
const bikes=load('app/play/bikes-demo/route');
const request=(action='launch',cookie=browser,origin=host,title=game,receipt=id)=>demo.POST(
  new NextRequest(host+'/api/game-demo/',{method:'POST',headers:{cookie,origin,'Content-Type':'application/json'},
    body:JSON.stringify({action,game:title,id:receipt})}));
test('cache only approved preflights, never the actual time or family decision',async()=>{
  const pre=(origin,method='POST')=>demo.OPTIONS(new NextRequest(host+'/api/game-demo/',{method:'OPTIONS',
    headers:{origin,'access-control-request-method':method}}));
  assert.equal(pre(play).headers.get('access-control-max-age'),'600');
  assert.equal(pre(play).headers.get('access-control-allow-origin'),play);
  assert.equal(pre(play,'GET').status,403);
  assert.equal(pre(play+'.example.org').status,403);
  assert.match((await request('watch',browser,play)).headers.get('cache-control'),/no-store/);
});
test('busy or paused guests keep their trial, existing receipts can begin and renew',async()=>{
  try {
    for (const reason of ['paused','busy']) {
      hold=reason;
      const before=queries;
      for (const title of [game,'tank-battle','family-bikes']) {
        for(const action of ['check','launch']){
          const r=await request(action,browser,host,title);
          assert.equal(r.status,503);
          assert.deepEqual(await r.json(),{hold:reason});
          assert.equal(r.headers.has('set-cookie'),false);
        }
      }
      assert.equal(queries,before);
      hold=undefined;
      launchDecision=reason; // Staff paused between the offer and the atomic claim.
      assert.deepEqual(await (await request()).json(),{hold:reason});
      launchDecision=undefined;
    }
    saturated=true;
    assert.equal((await request()).status,503);
    for(const a of ['watch','begin','complete']) assert.equal((await request(a,browser,play)).status,200);
    protectedNetwork=true;
    for(const a of ['watch','begin','complete']) assert.equal((await request(a,browser,play)).status,403);
  } finally {hold=launchDecision=undefined;protectedNetwork=saturated=false;}
});
test('no demo operations on a managed browser, even with a previously valid guest cookie',async()=>{
  const before=queries;
  for(const flag of ['__Host-bodee-game-profile','__Host-bodee-private','__Host-bodee-refreshed',
    '__Host-bodee-managed','__Host-bodee-link','__client_uat','__client_uat_example']){
    for(const action of ['check','launch','watch','begin','complete']){
      assert.equal((await request(action,browser+'; '+flag+'=1',['check','launch'].includes(action)?host:play)).status,403);
    }
  }
  parent=true;
  try{assert.equal((await request()).status,403);}finally{parent=false;}
  assert.equal((await request('launch','')).status,403);
  assert.equal((await request('check',browser,play)).status,403);
  assert.equal((await request('watch',browser,host)).status,403);
  assert.equal((await request('watch',browser,play,game,id.replace('8ded','4000'))).status,403);
  assert.equal((await request('launch',browser,host,'other')).status,403);
  protectedNetwork=true;
  try {
    // A fresh private window has no local managed cookies.
    assert.equal((await request('check','')).status,403);
    assert.equal((await request()).status,403);
    assert.equal((await request('watch',browser,play)).status,403);
  } finally {protectedNetwork=false;}
  assert.equal(queries,before+1); // A watch combines network protection and receipt checks in one read.
});
test('fresh browser starts with no charge and every game uses a separate, guest-only receipt',async()=>{
  const res=await request('check','');
  assert.deepEqual(await res.json(),{started:false,left:300000});
  assert.match(res.headers.get('set-cookie'),/HttpOnly/);
  const ids=new Set();
  for(const title of [game,'tank-battle','family-bikes']){
    const launched=await request('launch',browser,host,title);
    const data=await launched.json();
    assert.match(data.id,/^[a-f0-9]{8}-[a-f0-9]{4}-8ded-/);
    ids.add(data.id);
    if(title==='family-bikes')assert.equal(data.pass,undefined);
    else assert.match(data.pass,/^browser-launch\.\d+\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
  }
  assert.equal(ids.size,3);
  assert.equal((await request('watch',browser,play,'tank-battle')).status,403);
});
test('all launches and checks stop after the shared trial ends, including the read-only renewal',async()=>{
  try {
    remaining=137000;
    for(const title of [game,'tank-battle','family-bikes']){
      assert.deepEqual(await (await request('check',browser,host,title)).json(),{started:true,left:137000});
    }
    const tick=await request('watch',browser,play);
    assert.equal((await tick.json()).left,137000);
    assert.match(writes.at(-1),/guard_windows/);
    assert.doesNotMatch(writes.at(-1),/UPDATE|INSERT/);
    remaining=0;
    for(const title of [game,'tank-battle','family-bikes']){
      assert.equal((await request('check',browser,host,title)).status,410);
      assert.equal((await request('launch',browser,host,title)).status,410);
    }
    assert.equal((await request('watch',browser,play)).status,410);
  } finally {remaining=300000;}
});
test('Bikes loads the clock before either solo entry point and never offers family hosting',async()=>{
  const cookie=browser+'; __Host-bodee-bike-demo='+id;
  const open=(query,extra='')=>bikes.GET(new NextRequest(host+'/play/bikes-demo/'+query,{headers:{cookie:cookie+extra}}));
  for(const query of ['','?race=1&course=cerro&cup=downhill']){
    const res=await open(query);
    assert.equal(res.status,200);
    const html=await res.text();
    assert.match(html,/game-demo-clock\.js/);
    assert.doesNotMatch(html,/data-race-server|<script[^>]+(?:ride|race-view)\.js|<a [^>]+href="[^"]*(?:couch\.html|family)/);
    if(!query)assert.match(html,/href="\/play\/bikes-demo\/\?race=1/);
    assert.equal((await open(query,'; __Host-bodee-managed=1')).status,303);
  }
  assert.equal((await open('?guard=1')).status,303);
});
function engine(title=game,duplicate=false){
  let now=1000,tick,renew,channel,redirect,status=200;
  const actions=[];
  const element=()=>({style:{},append(){},addEventListener(){}});
  const shell={generation:0,begin(){this.generation++},ready(){}};
  const window={addEventListener(){},paintballLoading:shell,tankBattleLoading:shell};
  const document={currentScript:{dataset:{game:title,receipt:id}},readyState:'complete',body:element(),documentElement:element(),addEventListener(){},createElement:element};
  const ctx={window,document,AbortController,navigator:duplicate?{locks:{request:async(k,o,cb)=>cb(null)}}:{},
    performance:{now:()=>now},Date:{now:()=>now},location:{replace:u=>redirect=u},setInterval:f=>{tick=f},
    clearInterval(){},clearTimeout(){},setTimeout:(f,n)=>{if(n>=10500 && n<12000)renew=f},
    BroadcastChannel:class{constructor(){channel=this}},
    fetch:async(u,o)=>{const {action}=JSON.parse(o.body);actions.push(action);
      return {status,ok:status===200,json:async()=>({started:actions.includes('begin'),left:300000})};}};
  runInNewContext(readFileSync('public/game-demo-clock.js','utf8'),ctx);
  return {ready:window.bodeeDemoReady,shell,actions,step(ms){now+=ms;tick()},renew(code){status=code;renew()},pair(){channel.onmessage()},get url(){return redirect}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('loading and menus are free, repeat reveals cannot reset five minutes',async()=>{
  for(const title of [game,'tank-battle']){
    const sim=engine(title);
    await sim.ready;
    sim.shell.ready();
    assert.deepEqual(sim.actions,['watch']);
    sim.shell.begin();sim.shell.ready();sim.shell.ready();
    await flush();
    assert.deepEqual(sim.actions,['watch','begin']);
    for(let i=0;i<30;i++){sim.step(9999);sim.renew(200);await flush();}
    assert.equal(sim.url,undefined);
    sim.step(30);
    assert.equal(sim.url,host+'/play/'+title+'/?demo=complete');
    assert.equal(sim.actions.at(-1),'complete');
  }
});
test('a newly linked family, duplicate tab, an outage or a lapsed lease stops the game',async()=>{
  const a=engine();await a.ready;a.pair();assert.match(a.url,/demo=family$/);
  const b=engine(game,true);await assert.rejects(b.ready);assert.match(b.url,/demo=duplicate$/);
  const c=engine();await c.ready;c.renew(503);await flush();assert.match(c.url,/demo=connection$/);
  const d=engine();await d.ready;d.step(20001);assert.match(d.url,/demo=connection$/);
  const e=engine();await e.ready;e.renew(403);await flush();assert.match(e.url,/demo=family$/);
});
