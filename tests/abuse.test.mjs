import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const local=createRequire(import.meta.url);
function load(file,mocks={}) {
  const out={};
  const js=ts.transpileModule(readFileSync(file+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  Function('exports','require',js)(out,k=>Object.hasOwn(mocks,k)?mocks[k]:local(k));
  return out;
}
const budgets=load('shared/fit-budgets');
const queries=[];
test('guest network checks share only a temporary code after verified family use',async t=>{
  const old=process.env.BODEE_FAMILY_LINK_SECRET;
  process.env.BODEE_FAMILY_LINK_SECRET='q'.repeat(32);
  t.after(()=>{if(old===undefined)delete process.env.BODEE_FAMILY_LINK_SECRET;else process.env.BODEE_FAMILY_LINK_SECRET=old;});
  const blocks=new Set();
  const {demoNetwork}=load('shared/abuse',{'./fit-budgets':budgets,'./stats-db':{database:()=>async(q,key)=>{
    assert.match(key,/^[a-f0-9]{64}$/);
    if(q[0].includes('INSERT')){
      assert.match(q.join('?'),/interval '24 hours'/);
      blocks.add(key);return [];
    }
    assert.match(q.join('?'),/expires_at>now\(\)/);
    return [{eligible:!blocks.has(key)}];
  }}});
  assert.equal(await demoNetwork('unknown'),false);
  assert.equal(await demoNetwork('192.0.2.30'),true);
  await demoNetwork('192.0.2.30',true);
  assert.equal(await demoNetwork('192.0.2.30'),false);
  assert.equal(await demoNetwork('192.0.2.31'),true);
});
const guard=load('shared/abuse',{'./fit-budgets':budgets,'./stats-db':{database:()=>async (sql,...args)=>{queries.push(args);return [{ok:true}]}}});
test('guest overload stays separate from family time and automatically recovers',async t=>{
  t.mock.timers.enable({apis:['Date'],now:5000});
  const {guestSetup}=load('shared/abuse',{'./fit-budgets':budgets,'./stats-db':{}});
  let done;
  const wait=new Promise(resolve=>{done=resolve;});
  const pending=Array.from({length:16},()=>guestSetup(()=>wait));
  assert.equal(await guestSetup(async()=>assert.fail('guest SQL should not run')),null);
  done(true);
  await Promise.all(pending);
  assert.equal(await guestSetup(async()=>true),true);
  await guestSetup(async()=>{t.mock.timers.tick(1600);});
  assert.equal(await guestSetup(async()=>true),null);
  t.mock.timers.tick(3001);
  assert.equal(await guestSetup(async()=>true),true);
  await assert.rejects(guestSetup(async()=>{throw Error('unavailable')}));
  assert.equal(await guestSetup(async()=>true),null);
});
test('a guest request burst is bounded before SQL and does not crowd out other visitors or timer checks',()=>{
  const visitor='trial-client';
  for(let i=0;i<60;i++)assert.equal(guard.allowBurst(visitor,'check'),true);
  assert.equal(guard.allowBurst(visitor,'launch'),false);
  assert.equal(guard.allowBurst(visitor,'watch'),true);
  for(let i=0;i<2000;i++)assert.equal(guard.allowBurst('independent-'+i,'check'),true);
  assert.equal(guard.allowBurst(visitor,'check'),false);
});
test('progress writes and time receipts have independent windows and no raw identifiers enter SQL', async t=>{
  const old=process.env.ADMIN_PASSWORD;
  t.after(()=>{if(old===undefined)delete process.env.ADMIN_PASSWORD;else process.env.ADMIN_PASSWORD=old;});
  process.env.ADMIN_PASSWORD='fixture';
  const {admit,familyFeature}=guard;
  assert.equal(familyFeature('progress','save'),'progress');
  assert.equal(familyFeature('bikes-renew'),'session');
  assert.equal(familyFeature('finish'),'session');
  assert.equal(familyFeature('switch-player'),'pairing');
  for(const area of ['progress','session','email']) await admit(area,'192.0.2.5','fixture@example.test');
  assert.equal(new Set(queries.map(q=>q[0])).size,3);
  assert.doesNotMatch(JSON.stringify(queries),/192\.0\.2|fixture/);
});
test('enforce body ceiling even if length header missing',async()=>{
  const read=(s,n)=>guard.boundedBody(new Request('https://example.org',{method:'POST',body:s}),n);
  assert.equal(await read('🍏',4),'🍏');
  assert.equal(await read('🍏',3),null);
});
test('only the Fit server may reserve bounded generation units',async t=>{
  const old=process.env.BODEE_FIT_QUOTA_TOKEN;
  t.after(()=>{if(old===undefined)delete process.env.BODEE_FIT_QUOTA_TOKEN;else process.env.BODEE_FIT_QUOTA_TOKEN=old;});
  const token=process.env.BODEE_FIT_QUOTA_TOKEN='x'.repeat(48);
  let calls=0;
  const {POST}=load('app/api/fit-quota/route',{'@/shared/abuse':{...guard,admit:async()=>++calls===1}});
  const reserve=(feature,units,auth=token)=>POST(new Request('https://example.org',{method:'POST',headers:{authorization:'Bearer '+auth},body:JSON.stringify({feature,units,tag:'a'.repeat(64)})}));
  assert.equal((await reserve('fitPlan',1,'bad')).status,403);
  assert.equal((await reserve('fitVoice',5000)).status,400);
  assert.equal((await reserve('fitPlan',0)).status,400);
  assert.equal((await reserve('fitVoice',90)).status,204);
  assert.equal((await reserve('fitPlan',1)).status,429);
  assert.equal(calls,2);
});
test('cross-origin and throttled requests never write feedback or dispatch login mail',async()=>{
  const origin='https://www.bodeebooks.com';
  const stubs={'next/server':local('next/server.js'),'@/shared/admin-session':{},'@/shared/stats-db':{database:()=>assert.fail('no insert')},
    '@/shared/guard-domain':{BOOKS_ORIGIN:origin,GUARD_ORIGIN:'https://guard.bodeebooks.com'},
    '@/shared/abuse':{...guard,admit:async()=>false}};
  for(const area of ['email-limit','feedback']){
    const {POST}=load('app/api/'+area+'/route',stubs);
    const request=o=>new Request(origin,{method:'POST',headers:{origin:o,'content-type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({email:'fixture@example.test',message:'Test'})});
    assert.equal((await POST(request('https://other.example'))).status,403);
    assert.equal((await POST(request(origin))).status,429);
  }
});
