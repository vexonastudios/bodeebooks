import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { NextResponse } from "next/server.js";

function fixture(route, staff, rows) {
  const source = readFileSync("app/api/"+route+"/route.ts","utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const queries = [];
  const stubs = {
    "@/shared/abuse": {},
    "next/server": { NextResponse },
    "@/shared/admin-session": { authorized: async () => staff, adminHeaders: {} },
    "@/shared/site-stats": {},
    "@/shared/onboarding": {},
    "@/shared/stats-db": { database: () => async (strings,...args) => {
      queries.push({sql:strings.join("?"), args});
      return rows;
    }}
  };
  const handlers = {};
  Function("exports","require",js)(handlers,key=>{
    assert.ok(Object.hasOwn(stubs,key),"Reads must stay in the private database");
    return stubs[key];
  });
  return { handlers, queries };
}

test("archive and inbox queries require staff access", async () => {
  for (const route of ["analytics","feedback"]) {
    const {handlers, queries}=fixture(route,false,[]);
    assert.equal((await handlers.GET({})).status,401);
    if (handlers.PATCH) assert.equal((await handlers.PATCH({})).status,401);
    assert.equal(queries.length,0);
  }
});

test("private archive reports deduplicate past visits and omit stored identifiers", async () => {
  const date=new Date().toISOString().slice(0,10);
  const content=JSON.stringify({date,totalPageViews:4,totalGameSessions:1,totalPlayTimeMs:1200,
    uniqueVisitors:["sample-id","sample-id"],games:{},sites:{},devices:{},
    recentEvents:[{event:"session",site:"games",timestamp:date,visitorId:"sample-id"}]});
  const {handlers,queries}=fixture("analytics",true,[{content}]);
  const response=await handlers.GET({nextUrl:new URL("https://www.bodeebooks.com/api/analytics/?range=7")});
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.summary.uniqueVisitors,1);
  assert.equal(body.summary.totalPageViews,4);
  assert.equal(body.daily.length,7);
  assert.ok(!JSON.stringify(body).includes("sample-id"));
  assert.ok(queries[0].args[0].includes("analytics/"+date+".json"));
});

test("feedback uses private record IDs, and archiving accepts no remote URL", async () => {
  const id="11111111-2222-4333-8444-555555555555";
  const {handlers,queries}=fixture("feedback",true,[{id,details:{message:"Sample"}}]);
  const inbox=await (await handlers.GET({})).json();
  assert.deepEqual(inbox.items,[{message:"Sample",id}]);
  const archive=value=>handlers.PATCH({json:async()=>({action:"archive",id:value})});
  assert.equal((await archive("https://example.net/other.json")).status,400);
  assert.equal(queries.length,1);
  assert.equal((await archive(id)).status,200);
  assert.deepEqual(queries[1].args,[id,id]);
  assert.match(queries[1].sql,/pathname LIKE 'feedback\/%'/);
});
