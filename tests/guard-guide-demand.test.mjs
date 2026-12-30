import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as topics from '../shared/guard-guide-topics.js';
import { matchingGuide } from '../public/guard-admin/cloud-video-guides.js';

const local = createRequire(import.meta.url);
function compile(file, imports) {
  const js = ts.transpileModule(readFileSync(file,'utf8'), {compilerOptions:{
    module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022
  }}).outputText;
  const exports = {};
  Function('exports','require',js)(exports, name => imports[name] ?? local(name));
  return exports;
}

const question = 'How do I print a worksheet for Demo Name? Contact sample@example.org';
const answer = {mode:'guide', message:'Example response',sources:[{id:'workflow-workbook-pdf'}]};
test('missing help uses fixed topics and skips existing clips, failed replies, commands and reviews', () => {
  for (const [prompt, key] of [
    [question, 'workflow-workbook-pdf'],
    ['How do I share a music playlist?', 'workflow-playlist-access'],
    ['How do I turn on Abeka AutoFill?', 'workflow-school-login'],
    ['How do I reset Driver’s Ed?', 'driver-restart'],
    ['How do I change the student theme?', 'student-appearance'],
    ['How do I import a YouTube playlist?', 'video-playlist'],
    ['How do I add a school website?', 'workflow-site'],
    ['Can I import a list of audiobook links?', 'book-bulk'],
    ['Why can’t I pair my laptop?', 'pairing-help'],
    ['How do I turn off Abeka lesson speed?', 'school-speed'],
    ['How do I send a photo to a child?', 'photo-message'],
    ['How do I set school hours for one child?', 'school-hours-child'],
    ['Where can I see my settings?', 'settings'],
    ['How do I use this?', 'other'],
  ]) {
    const source = key==='settings' ? 'page-settings' : 'untrusted parent data';
    assert.equal(topics.missingGuideTopic(prompt,{mode:'ai',sources:[{id:source}]}),key,prompt);
    assert.ok(topics.describeTopic(key));
    assert.notEqual(topics.describeTopic(key).group, 'covered',prompt);
  }
  for (const [prompt, id] of [['How can I change video hours?', 'video-hours'], ['How do I change my coin balance?', 'coin-balance']]) {
    assert.equal(matchingGuide(prompt, {mode:'ai',sources:[]})?.id, id);
    assert.equal(topics.missingGuideTopic(prompt, {mode:'ai',sources:[]}), undefined);
  }
  for (const [prompt, id] of [['How do I approve a Windows app?', 'workflow-apps'],
    ['How do I share a music playlist?', 'workflow-playlist-access']]) {
    assert.equal(matchingGuide(prompt,answer), undefined);
    assert.equal(topics.missingGuideTopic(prompt,{mode:'guide',sources:[{id}]}), id);
    assert.equal(topics.describeTopic(id).group, 'record');
  }
  for (const result of [{mode:'settings-review'},{mode:'music-review'},{mode:'game-time-review'},
    {mode:'action'},{mode:'error'},{...answer,notice:'retry'}, {...answer,clarification:{}},
    {...answer,showSettingsCatalog:true}]) assert.equal(topics.missingGuideTopic(question,result),undefined);
  for (const prompt of ['How do I add a song?', 'Give everyone extra time', 'thanks', '', null])
    assert.equal(topics.missingGuideTopic(prompt,answer),undefined);
  assert.equal(topics.describeTopic('__proto__'), undefined);
});

function fixture(t, query) {
  const pending = [];
  const saved = process.env.BODEE_FAMILY_LINK_SECRET;
  process.env.BODEE_FAMILY_LINK_SECRET = 'synthetic development key'.repeat(2);
  t.after(()=>{ if(saved===undefined) delete process.env.BODEE_FAMILY_LINK_SECRET; else process.env.BODEE_FAMILY_LINK_SECRET=saved; });
  const service = compile('shared/guard-guide-demand.ts',{
    'server-only':{}, './guard-guide-topics.js':topics,
    'next/server':{after:fn=>pending.push(fn)}, './stats-db':{database:()=>query}
  });
  return {service,pending};
}

const origin='https://guard.example';
function post(area, body, headers={}) {
  return new Request(origin+'/guard/'+area+'/bridge/',{method:'POST',headers:{
    origin,'content-type':'application/json',...headers},body:JSON.stringify(body)});
}
test('authenticated help counts after the reply only, respects privacy and never accepts a client topic',async t=>{
  const values=[];
  const {service,pending}=fixture(t, async (sql,...args)=>{values.push(args);throw Error('private DB detail');});
  let parent=null, fail=false, payload;
  const {POST}=compile('app/guard/dashboard/bridge/route.ts',{
    '../../../../shared/guard-guide-demand':service,'../../../../shared/family-events.js':{},'../notification-cookie':{},
    '@clerk/nextjs/server':{auth:async()=>({isAuthenticated:!!parent,userId:parent})},
    '../cloud-api':{CloudApiError:class extends Error{}, cloudApi:async (_path,options)=>{
      if(fail)throw Error('service unavailable');
      payload=JSON.parse(options.body);
      return answer;
    }}
  });
  const input={action:'assistant-ask',prompt:question,requestId:crypto.randomUUID(),history:[{role:'user',text:'private chat'}], topic:'forged', userId:'someone-else'};
  const ask=(headers,body=input)=>POST(post('dashboard',body,headers));
  assert.equal((await ask()).status,401);
  parent='synthetic-parent';
  assert.equal((await ask({origin:'https://wrong.example'})).status,403);
  fail=true;assert.equal((await ask()).status,503);fail=false;
  for(const h of [{'sec-gpc':'1'},{dnt:'1'}])assert.equal((await ask(h)).status,200);
  await ask({},{...input,skipGuideCount:true});
  assert.equal(payload.skipGuideCount,undefined);
  await ask({},{...input,action:'assistant-welcome'});
  assert.equal(pending.length,0);
  assert.deepEqual(await (await ask()).json(),answer);
  assert.equal(pending.length,1);
  assert.equal(values.length,0);
  const warnings=[];
  t.mock.method(console,'warn',(...args)=>warnings.push(args));
  await pending[0]();
  assert.equal(warnings.length,1);
  assert.equal(values[0].at(-1),'workflow-workbook-pdf');
  for(const value of values[0])assert.match(value,/^(\d{4}-\d{2}-\d{2}|[0-9a-f]{64}|workflow-workbook-pdf)$/);
  assert.doesNotMatch(JSON.stringify(warnings),/private DB detail|sample@|synthetic-parent/);
});

test('only staff can read aggregate demand, with no store access on denied requests',async()=>{
  class OperatorError extends Error {constructor(status){super('denied');this.status=status;}}
  let status=401,reads=0;
  const {POST}=compile('app/guard/admin/bridge/route.ts',{
    '../operator-api':{OperatorError,operatorApi:async()=>{if(status!==200)throw new OperatorError(status);}},
    '../../../../shared/guard-guide-demand':{guideDemandReport:async()=>{reads++;return {topics:[]};}}
  });
  const get=(headers)=>POST(post('admin',{action:'video-guide-demand'},headers));
  assert.equal((await get()).status,401);
  status=403;assert.equal((await get()).status,403);
  status=200;assert.equal((await get({'sec-fetch-site':'cross-site'})).status,403);
  assert.equal(reads,0);
  const ok=await get();
  assert.equal(ok.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await ok.json(),{topics:[]}); assert.equal(reads,1);
});

test('Postgres counts one parent per topic per UTC day and expires prior markers and old totals',
  {skip:!process.env.PGLITE_PATH},async t=>{
    const {PGlite}=local(process.env.PGLITE_PATH);
    const db=new PGlite();
    t.after(()=>db.close());
    const migration=readFileSync('migrations/20261229_video_guide_demand.sql','utf8');
    await db.exec(migration);
    await db.exec(migration);
    const {service,pending}=fixture(t,async (parts,...args)=>{
      const sql=parts.reduce((s,part,i)=>s+(i?'$'+i:'')+part,'');
      return (await db.query(sql,args)).rows;
    });
    const day=new Date().toISOString().slice(0,10);
    await db.query("INSERT INTO bodee_stats.guide_seen VALUES ($1::date - 1, repeat('0',64))",[day]);
    await db.query("INSERT INTO bodee_stats.guide_demand SELECT $1::date - n, 'workflow-workbook-pdf', 1 FROM unnest(ARRAY[6,7,29,30,89,90]) n",[day]);
    for (const user of ['one','one','two']) service.countMissingGuide(user,question,answer);
    service.countMissingGuide('one','How do I print another worksheet?',answer);
    service.countMissingGuide('one','How can I send a photo?',answer);
    service.countMissingGuide('one','How do I add a song?',answer);
    await Promise.all(pending.map(fn=>fn()));
    const seen=(await db.query('SELECT * FROM bodee_stats.guide_seen')).rows;
    assert.equal(seen.length,3);
    assert.equal(new Set(seen.map(row=>row.marker)).size,3);
    assert.equal((await db.query('SELECT count(*)::int n FROM bodee_stats.guide_demand')).rows[0].n,7);
    await db.query("INSERT INTO bodee_stats.guide_demand VALUES ($1,'unknown-topic',33)",[day]);
    const report=await service.guideDemandReport();
    assert.equal(report.topics.length,2);
    const print=report.topics.find(row=>row.title.includes('print'));
    assert.deepEqual([print.latest,print.week,print.month,print.quarter],[day,3,5,7]);
    assert.equal(report.topics.find(row=>row.title.includes('photo')).week,1);
    assert.doesNotMatch(JSON.stringify(report),/unknown-topic|marker|sample@|Demo Name/);
  });
