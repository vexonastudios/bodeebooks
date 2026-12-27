import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const js = ts.transpileModule(readFileSync("shared/site-stats.ts","utf8"),{
  compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022},
}).outputText;
const {webSection,parseCount,siteKeys}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
const host="www.bodeebooks.com";
const web="https://"+host;
const hub="https://games.bodeebooks.com";
const fit="https://fit.bodeebooks.com";
test("site sections never expose a page address, book, sign-in or staff route",()=>{
  for (const path of ["/guard/sign-in/","/admin/","/stats/","/guard/admin/","/guard/activate/","/guard/support/","/api/stats/"]) assert.equal(webSection(host,path),undefined);
  assert.equal(webSection(host,"/listen/long-private-id/"),"books");
  assert.equal(webSection(host,"/guard/"),"guard");
  assert.equal(webSection(host,"/play/family-bikes/"),"games");
  assert.equal(webSection(host,"/family/"),"family");
  assert.equal(webSection("guard.bodeebooks.com","/account/"),"guard");
  assert.equal(webSection("guard.bodeebooks.com","/admin/"),undefined);
  assert.equal(webSection("guard-api.bodeebooks.com","/"),undefined);
  assert.equal(webSection("math-pilot.bodeebooks.com","/"),undefined);
});
test("increments are bounded, origin-specific and reject unexpected fields",()=>{
  const event={site:"games",kind:"view"};
  for(const origin of ["","null","https://games.bodeebooks.com.example","http://games.bodeebooks.com",fit,"toString"])
    assert.equal(parseCount(origin,event),undefined);
  for(const name of ["email","href","player","visitorId","timestamp","device","title","student_id","duration"])
    assert.equal(parseCount(hub,{...event,[name]:"private"}),undefined);
  for(const input of [null,[],[{...event}],{...event,visit:"new-name"},{...event,kind:"workout"},{...event,seconds:1},
    ...[0,-1,1.5,"10",121,null].map(seconds=>({...event,kind:"time",seconds}))]) assert.equal(parseCount(hub,input),undefined);
  assert.equal(parseCount(fit,{site:"fit",kind:"workout"}).workouts,1);
  for(const site of ["guard","family"]) assert.equal(parseCount(web,{...event,site,visit:"first"}),undefined);
});
test("one local date per site, no browser identifier, hidden time excluded, opt-outs respected",()=>{
  const source=readFileSync("public/bodee-analytics.js","utf8");
  const store=new Map();
  const calls=[];
  let ms=0, day=24000;
  function visit(hostname,options={}){
    const window={},document={hidden:false},listeners={};
    window.top=window;
    document.addEventListener=window.addEventListener=(key,fn)=>{listeners[key]=fn;};
    vm.runInNewContext(source,{window,document,navigator:options,location:{hostname,pathname:"/",search:"?ticket=private"},
      performance:{now:()=>ms},Date:{now:()=>day*86400000},setInterval:()=>{},
      localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
      fetch:async (url,opts)=>{
        assert.equal(url,web+"/api/analytics/");
        assert.equal(opts.referrerPolicy,"no-referrer");
        assert.equal(opts.credentials,"omit");
        const value=JSON.parse(opts.body);
        assert.ok(parseCount("https://"+hostname,value));
        calls.push(value);
      }});
    return {listeners,document};
  }
  const v=visit("games.bodeebooks.com");
  ms=4400;v.document.hidden=true;v.listeners.visibilitychange();ms=85000;v.listeners.pagehide();
  visit("games.bodeebooks.com");day++;visit("games.bodeebooks.com");
  day+=29;visit("games.bodeebooks.com");
  assert.deepEqual(calls.map(c=>c.kind==="view"?c.visit:c.seconds),["first",4,undefined,"return","first"]);
  assert.deepEqual([...store.values()],[String(day)]);
  visit("fit.bodeebooks.com",{globalPrivacyControl:true});
  visit("fit.bodeebooks.com",{doNotTrack:"1"});
  visit("math-pilot.bodeebooks.com");
  assert.equal(calls.length,5);
  for(const id of ["fit","math","letters","grammar","numerals"]){
    const {listeners}=visit(id+".bodeebooks.com");
    assert.ok(siteKeys.includes(id));
    assert.equal(calls.at(-1).site,id);
    if(id==="fit") { listeners["bodee:workout-completed"]();assert.equal(calls.at(-1).kind,"workout"); }
  }
});
