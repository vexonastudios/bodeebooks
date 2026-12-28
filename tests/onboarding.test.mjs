import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const compile = path=>ts.transpileModule(readFileSync(path,"utf8"), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const model={};
vm.runInNewContext(compile("shared/onboarding.ts"),{exports:model});
const client=compile("app/family/onboarding.ts");
const host="www.bodeebooks.com", origin="https://"+host;
const midnight=Date.parse("2026-12-28T00:00:00Z");
function tab() {
  const store=new Map(),calls=[],window={},navigator={};
  const location={hostname:host};
  let now=midnight-120000;
  window.top=window;
  const exports={};
  const sessionStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
  vm.runInNewContext(client,{exports,require:()=>model,window,navigator,location,sessionStorage,
    Date:{now:()=>now},fetch:(path,options)=>{
      calls.push({path,body:JSON.parse(options.body),options});
      return Promise.resolve();
    }});
  return {...exports,store,sessionStorage,navigator,location,window,calls,tick:ms=>now+=ms,steps:()=>calls.map(c=>c.body.step)};
}
test("server accepts only named steps from Family, including a one-hour midnight grace period",()=>{
  const body={kind:"onboarding",step:"entry_open",day:"2026-12-27"};
  assert.ok(model.parseStep(origin,body,midnight));
  assert.equal(model.parseStep(origin,body,midnight+model.hour),undefined);
  for(const site of ["","null","https://games.bodeebooks.com",origin+".example"])assert.equal(model.parseStep(site,body,midnight),undefined);
  for(const event of [null,[body],{}, {...body,kind:"view"},{...body,day:"2026-12-29"},{...body,step:"other"},
    ...["email","value","pin","code","id","name","error","path","source"].map(key=>({...body,[key]:"private"}))])
    assert.equal(model.parseStep(origin,event,midnight),undefined);
});
test("a tab counts a failed attempt, retry and successful pairing once, with no identity or form data",()=>{
  const t=tab();
  t.startAccess("signin");
  t.startAccess("signin");
  t.tick(180000);
  t.track("signin","signin_done");
  t.track("signin","profiles_loaded");
  for(const step of ["device_submit","setup_open","setup_open","child_submit","child_error","child_submit","child_error",
    "child_saved","device_submit","device_error","device_submit"]) t.track("setup",step);
  t.deviceApproved(true);
  t.deviceApproved(false);
  assert.deepEqual(t.steps(),["entry_open","entry_chosen","signin_start","signin_done","profiles_loaded","setup_open",
    "child_submit","child_error","child_saved","device_submit","device_error","device_approved","approved_here"]);
  assert.equal(t.store.size,0);
  for(const [i,{options,path,body}] of t.calls.entries()){
    assert.equal(path,"/api/analytics/");
    assert.equal(options.credentials,"omit");
    assert.equal(options.referrerPolicy,"no-referrer");
    assert.equal(options.keepalive,true);
    assert.deepEqual(Object.keys(body).sort(),["day","kind","step"]);
    assert.equal(body.day,i<5?"2026-12-27":"2026-12-28");
    assert.ok(model.parseStep(origin,body,midnight+60000));
  }
});
test("opt outs, frames, unavailable storage and an expired tab cannot emit a later step",()=>{
  const t=tab();
  t.navigator.doNotTrack="1"; t.startAccess("signin"); delete t.navigator.doNotTrack;
  t.navigator.globalPrivacyControl=true; t.startAccess("code"); delete t.navigator.globalPrivacyControl;
  t.window.top={}; t.startAccess("signin"); t.window.top=t.window;
  t.location.hostname="preview.example"; t.startAccess("code"); t.location.hostname=host;
  assert.equal(t.calls.length,0);
  t.track("setup","setup_open");
  t.tick(model.hour); t.track("setup","child_submit");
  t.sessionStorage.getItem=()=>{throw Error("storage blocked")};
  t.startAccess("code");
  assert.deepEqual(t.steps(),["setup_open"]);
});
test("drop-offs use previous-step counts and suppress misleading comparisons",()=>{
  const make=counts=>model.funnel(counts.map(count=>({label:"step",count})));
  const rows=make([20,14,10]);
  assert.equal(rows[1].loss,6);
  assert.equal(rows[2].loss,4);
  assert.equal(rows[2].previous,14);
  assert.ok(make([0,5,2]).every(row=>!row.consistent && !row.loss));
  assert.ok(make([0,0,0]).every(row=>row.consistent && !row.loss));
});
