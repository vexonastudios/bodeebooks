import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {NextRequest} from 'next/server.js';
import ts from 'typescript';

function load(file,mocks,env={}) {
  const out={},local=createRequire(import.meta.url);
  const js=ts.transpileModule(readFileSync(file+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  Function('exports','require','process',js)(out,k=>Object.hasOwn(mocks,k)?mocks[k]:local(k),{env});
  return out;
}
test('demo controls require current staff access, same-origin JSON and an up-to-date revision',async()=>{
  const state={paused:false,revision:0,occupied:4,capacity:1000,rate:10};
  let writes=0;
  const db={database:()=>async(q,...args)=>{
    if(q[0].includes('admin_sessions'))return [{}];
    if(q[0].includes('UPDATE')){
      writes++;
      assert.match(q.join('?'),/WHERE singleton AND revision=/);
      if(args[1]!==state.revision)return [];
      return [{paused:state.paused=args[0],revision:++state.revision}];
    }
    return [state];
  }};
  const session=load('shared/admin-session',{'./stats-db':db},{ADMIN_PASSWORD:'local-test'});
  const abuse=load('shared/abuse',{'./stats-db':db,'./fit-budgets':{}});
  const api=load('app/api/demo-control/route',{'@/shared/admin-session':session,'@/shared/abuse':abuse,'@/shared/stats-db':db});
  const site='https://www.bodeebooks.com', cookie=session.cookieName+'='+'a'.repeat(64);
  const call=(body,headers={})=>{
    const method=body?'POST':'GET';
    return api[method](new NextRequest(site+'/api/demo-control/',{method,body:body&&JSON.stringify(body),
      headers:{cookie,'content-type':'application/json',origin:site,...headers}}));
  };
  const change={paused:true,revision:0};
  assert.equal((await call(null,{cookie:''})).status,401);
  assert.equal((await call(change,{cookie:''})).status,401);
  assert.equal((await call(change,{origin:'https://games.bodeebooks.com'})).status,401);
  assert.equal((await call(change,{'sec-fetch-site':'cross-site'})).status,401);
  assert.equal((await call(change,{'content-type':'text/plain'})).status,415);
  assert.equal((await call({paused:'true',revision:0})).status,400);
  assert.equal((await call({paused:false,revision:0,data:'a'.repeat(200)})).status,400);
  assert.equal(writes,0);
  const read=await call();
  assert.match(read.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await read.json(),state);
  assert.deepEqual(await (await call(change)).json(),{paused:true,revision:1});
  assert.equal((await call({paused:false,revision:0})).status,409);
  assert.equal((await (await call()).json()).paused,true);
  assert.deepEqual(await (await call({paused:false,revision:1})).json(),{paused:false,revision:2});
});
