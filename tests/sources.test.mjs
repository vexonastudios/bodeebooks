import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {NextRequest,NextResponse} from "next/server.js";

const www="https://www.bodeebooks.com";
const games="https://games.bodeebooks.com";
function compile(path,imports={}) {
  const js=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
  }}).outputText;
  const mod={};
  Function("exports","require",js)(mod,name=>imports[name]);
  return mod;
}
const stats=compile("shared/site-stats.ts");
const browser=readFileSync("public/bodee-analytics.js","utf8");
function entry({referrer="",search="",cookie="",navigator={}}={}) {
  const document={cookie,referrer,hidden:false,addEventListener(){}};
  const window={addEventListener(){}};
  window.top=window;
  const calls=[];
  vm.runInNewContext(browser,{URL,URLSearchParams,document,window,navigator,setInterval(){},
    location:{hostname:"games.bodeebooks.com",pathname:"/",search},performance:{now:()=>0},
    fetch:async(url,options)=>{calls.push({url,options,body:JSON.parse(options.body)});}});
  return {arrival:calls.find(c=>c.body.kind==="arrival"),cookie:document.cookie};
}
test("standalone and Next share a 30 minute coarse source, with no query or referrer payload",()=>{
  const fn=readFileSync("shared/capture-source.js","utf8").trim().replace("export function","function");
  assert.ok(browser.replace(/^  /gm,"").replaceAll("\r","").includes(fn.replaceAll("\r","")));
  for (const [referrer,search,source] of [
    ["https://m.youtube.com/watch?v=private","","youtube"],
    ["https://open.spotify.com/show/private","","spotify"],
    ["https://www.google.co.uk/search?q=private","","google"],
    ["https://accounts.google.com/","","direct"],
    ["https://t.co/private","","x"],["https://mobile.twitter.com/","","x"],
    ["","?utm_source=Twitter","x"],["","?utm_source=x","x"],["https://x.com.invalid/","","other"],
    ["https://www.bodeebooks.com/","","direct"],
    ["https://youtube.com.invalid/","","other"],
    ["https://google.com/","?utm_source=Spotify&ticket=private","spotify"],
    ["","?utm_source=private","other"],["","","direct"],
  ]) {
    const {arrival,cookie}=entry({referrer,search});
    assert.equal(arrival.url,www+"/api/analytics/");
    assert.equal(arrival.options.credentials,"omit");
    assert.equal(arrival.options.referrerPolicy,"no-referrer");
    assert.deepEqual(arrival.body,{site:"games",kind:"arrival",source});
    assert.equal(cookie,"bb_entry_v1="+source+"; Domain=bodeebooks.com; Path=/; Max-Age=1800; SameSite=Lax; Secure");
    assert.equal(entry({cookie,search:"?utm_source=youtube"}).arrival,undefined);
  }
  for (const options of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:"1"}},{cookie:"__Host-bodee-private=1"}])
    assert.equal(entry(options).arrival,undefined);
});
test("sources validate origin, destination and field list",()=>{
  const row={kind:"arrival",site:"games",source:"spotify"};
  assert.deepEqual(stats.parseArrival(games,row),{site:"games",source:"spotify"});
  for (const invalid of [{...row,site:"books"},{...row,source:"toString"},{...row,source:"unknown@example.org"},{...row,email:"private"},null])
    assert.equal(stats.parseArrival(games,invalid),undefined);
  assert.equal(stats.parseArrival("https://invalid.example",row),undefined);
});
test("only the authenticated household owner can be counted, once and near registration",async()=>{
  const writes=[];
  let userId=null;
  const {POST}=compile("app/api/family-attribution/route.ts",{
    "next/server":{NextResponse},"@/shared/site-stats":stats,
    "@/shared/abuse":{admit:async()=>true,network:()=>"test"},
    "@/shared/guard-domain":{BOOKS_ORIGIN:www,GUARD_ORIGIN:"https://guard.bodeebooks.com"},
    "@clerk/nextjs/server":{auth:async()=>({userId})},
    "@/shared/stats-db":{database:()=>async (sql,...args)=>writes.push({query:sql.join("?"),args})},
  });
  const request=(headers={},body)=>POST(new NextRequest(www+"/api/family-attribution/",{method:"POST",body,
    headers:{origin:www,"sec-fetch-site":"same-origin",cookie:"bb_entry_v1=youtube",...headers}}));
  assert.equal((await request()).status,204);
  userId="owner";
  for(const headers of [{origin:games},{"sec-fetch-site":"cross-site"},{cookie:"bb_entry_v1=name"},{cookie:"__Host-bodee-private=1; bb_entry_v1=spotify"},{dnt:"1"},{"sec-gpc":"1"}])
    await request(headers);
  await request({},"untrusted");
  assert.equal(writes.length,0);
  assert.equal((await request()).status,204);
  assert.deepEqual(writes[0].args,["youtube",null,"owner","owner"]);
  assert.match(writes[0].query,/m.role='owner'/);
  assert.match(writes[0].query,/interval '30 minutes'/);
  assert.match(writes[0].query,/ON CONFLICT \(household_id\) DO NOTHING/);
});
