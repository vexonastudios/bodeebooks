import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function setup() {
  const values = new Map([['bodee_progress_abcdefghijk', '98.7']]);
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync('components/listening-progress.ts','utf8'), {
    compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}
  }).outputText, {exports, localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
  return {open:fn=>exports.openBookmark('abcdefghijk',fn), values};
}
const key = 'a'.repeat(32);

test('guest bookmarks never leak to a child, sibling or unverified browser', async()=>{
  const {open,values} = setup();
  assert.equal((await open(async()=>({player:null}))).start,98);
  const first = await open(async()=>({player:{key}}));
  assert.equal(first.start,0);
  await first.sample(52,4);
  assert.equal((await open(async()=>({player:{key}}))).start,52);
  assert.equal((await open(async()=>({player:{key:'b'.repeat(32)}}))).start,0);
  const offline = await open(async()=>{throw Error('offline');});
  assert.equal(offline.start,0);
  await offline.sample(300,4);
  assert.equal(values.size,2);
  assert.equal(values.get('bodee_progress_abcdefghijk'),'98.7');
});

test('resume on a second device, measure playback instead of seeks, and stop stale writes',async()=>{
  const {open} = setup();
  let revision = 5, amount = 28;
  const writes = [];
  async function send(body) {
    if (body.action === 'reader') return {player:{key,progress:true}};
    if (body.operation === 'read') return {enabled:true,amount,revision,version:2};
    writes.push(body);
    if (body.revision !== revision) throw Error('newer bookmark');
    revision++;
    amount=body.amount;
    return {enabled:true,revision};
  }
  const first=await open(send), other=await setup().open(send);
  assert.equal(first.start,28);
  for (let i=1;i<=4;i++) await first.sample(4000+i,5);
  assert.equal(writes.length,1);
  assert.equal(writes[0].elapsed,20);
  assert.equal(writes[0].playerKey,key);
  assert.equal(writes[0].version,2);
  await other.sample(200,3);
  await other.flush(true);
  await other.sample(220,5);
  await other.flush(true);
  assert.equal(writes.length,2);
  assert.equal((await setup().open(send)).start,4004);
});

test('an open audiobook stops saving when another tab switches siblings',async()=>{
  const {open,values}=setup();
  let current=key;
  const reader=await open(async()=>({player:{key:current}}));
  assert.equal(await reader.sameReader(),true);
  await reader.sample(43,3);
  current='b'.repeat(32);
  assert.equal(await reader.sameReader(),false);
  reader.stop();
  await reader.sample(91,5);
  assert.equal(values.get('bodee_progress_'+key+'_abcdefghijk'),'43');
  assert.equal(values.has('bodee_progress_'+current+'_abcdefghijk'),false);
});
