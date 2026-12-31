import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { NextRequest } from "next/server.js";
import ts from "typescript";

const books = "https://www.bodeebooks.com", guard = "https://guard.bodeebooks.com";
const filename = fileURLToPath(new URL("../app/api/parent-controls/route.ts",import.meta.url));
const local = createRequire(filename);
const source = ts.transpileModule(readFileSync(filename, "utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS},
}).outputText;

test("PIN recovery requires a same-origin parent, limits requests and keeps mail data server-side",async()=>{
  const route = new Module(filename), calls = [], limits = [];
  let authenticated = false, allowed = true;
  class CloudApiError extends Error {}
  route.require = name=>{
    if(name==="@clerk/nextjs/server")return {auth:async()=>({isAuthenticated:authenticated})};
    if(name==="@/shared/guard-domain")return {BOOKS_ORIGIN:books,GUARD_ORIGIN:guard};
    if(name==="@/shared/abuse")return {boundedBody:req=>req.text(),network:()=>"local",
      admit:async key=>{limits.push(key);return allowed;}};
    if(name==="@/app/guard/dashboard/cloud-api")return {CloudApiError,cloudApi:async(path,init)=>{
      assert.equal(path,"/games/family-account");
      assert.equal(init.method,"POST");
      const body=JSON.parse(init.body);calls.push(body);
      const status=body.mode==="request-reset"?{sent:true}:["unlock","setup"].includes(body.mode)
        ? {pin:true,unlocked:true,remaining:300000,dashboardRemaining:2592000000}
        : {pin:true,unlocked:false,notified:true};
      return {...status,code:"not-public",value:"private",email:"private@example.test"};
    }};
    return local(name);
  };
  route._compile(source,filename);
  const post=async(body,origin=books,site=books)=>{
    const response=await route.exports.POST(new NextRequest(site+"/api/parent-controls/",{
      method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify(body),
    }));
    assert.match(response.headers.get("cache-control"),/no-store/);
    return response;
  };
  const request={mode:"request-reset",operation:"minutes",email:"ignored@example.test",userId:"ignore"};
  assert.equal((await post(request)).status,401);
  authenticated=true;
  assert.equal((await post(request,guard)).status,403);
  assert.equal((await post(request,"https://other.example.test")).status,403);
  assert.equal((await post({mode:"change",value:"0000"})).status,400);
  assert.equal((await post({mode:"remove"})).status,400);
  assert.equal((await post({mode:"reset",value:"0000",code:123456})).status,400);
  assert.equal((await post({mode:"reset",value:"0000",code:"01234"})).status,400);
  allowed=false;
  assert.equal((await post(request)).status,429);
  assert.deepEqual(calls,[]);
  allowed=true;
  assert.deepEqual(await (await post(request)).json(),{sent:true});
  const reset={mode:"reset",value:"0123",code:"001234"};
  assert.deepEqual(await (await post({...reset,currentPin:"0000",email:"ignored@example.test"},guard,guard)).json(),
    {pin:true,unlocked:false,notified:true});
  assert.deepEqual(limits,["email","email","pairing"]);
  assert.deepEqual(calls,[{operation:"parent-access",mode:"request-reset"},{operation:"parent-access",...reset}]);

  const short={pin:true,unlocked:true,remaining:300000};
  for(const mode of ["setup","unlock"]){
    const credentials={mode,value:"0123"};
    const remember={...credentials,rememberDashboard:true};
    assert.deepEqual(await (await post(remember,guard,guard)).json(),{...short,dashboardRemaining:2592000000});
    assert.deepEqual(calls.at(-1),{operation:"parent-access",...remember});
    assert.deepEqual(await (await post(remember)).json(),short);
    assert.deepEqual(calls.at(-1),{operation:"parent-access",...credentials});
    await post({...credentials,rememberDashboard:"true"},guard,guard);
    assert.deepEqual(calls.at(-1),{operation:"parent-access",...credentials});
  }
  for(const mode of ["status","lock","reset","change","remove","request-reset"]){
    await post({...reset,mode,currentPin:"9999",rememberDashboard:true},guard,guard);
    assert.equal(calls.at(-1).mode,mode);
    assert.equal(Object.hasOwn(calls.at(-1),"rememberDashboard"),false);
  }
});
