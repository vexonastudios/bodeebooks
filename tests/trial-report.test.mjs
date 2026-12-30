import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {renderToStaticMarkup} from "react-dom/server";
import React from "react";
import ts from "typescript";

function load(file) {
  const js = ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{
    module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true
  }}).outputText;
  const local=createRequire(import.meta.url);
  const out={};
  Function("exports","require",js)(out,name=>name.startsWith("react") || name==="lucide-react" ? local(name) : {});
  return out;
}

test("trial clock uses the authorized server time and shows the last hours and minutes",()=>{
  const {default:Clock,timeLeft}=load("app/guard/dashboard/TrialCountdown.tsx");
  const serverTime="2026-12-31T06:00:00Z", end="2027-01-01T06:00:00Z";
  const html=renderToStaticMarkup(React.createElement(Clock,{end,serverTime}));
  assert.match(html,/Free trial · 24 hours left/);
  assert.match(html,/Jan 1, 2027/);
  assert.match(html,/account-billing/);
  assert.equal(timeLeft(86400001),"2 days left");
  assert.equal(timeLeft(1),"1 minute left");
  assert.equal(timeLeft(-1),"Trial ended");
  assert.equal(renderToStaticMarkup(React.createElement(Clock,{end:"bad",serverTime})),"");
});

test("open trials are excluded from conversion and a zero denominator is explicit",()=>{
  const {TrialReport}=load("app/admin/SiteDashboard.tsx");
  const render=(paid,expired)=>renderToStaticMarkup(React.createElement(TrialReport,{
    stats:{signups:7,starts:5,active:4,soon:2,week:2,tomorrow:1,paid,expired},days:30
  }));
  assert.match(render(1,3),/25%/);
  assert.match(render(1,3),/1 of 4 closed trials/);
  assert.match(render(0,0),/No closed trials yet/);
  assert.doesNotMatch(render(0,0),/NaN|Infinity/);
});

test("trial totals use the extended deadline and separate recent activity from outcomes",
  {skip:!process.env.PGLITE_PATH},async t=>{
    const {PGlite}=createRequire(import.meta.url)(process.env.PGLITE_PATH);
    const db=new PGlite();
    t.after(()=>db.close());
    await db.exec(`
      create table commercial_households(id int, created_at timestamptz, billing_mode text, entitlement_status text, trial_ends_at timestamptz);
      create table commercial_trial_ledger(id int, household_id int, started_at timestamptz, ends_at timestamptz, converted_at timestamptz);
      create table commercial_household_erasure(household_id int, status text);
      create table commercial_trial_reminders(trial_id int, days int, sent_at timestamptz);
      insert into commercial_households values
        (1,now(),'stripe','inactive',null),
        (2,now()-interval '50 days','stripe','trial',now()+interval '2 days'),
        (3,now()-interval '60 days','stripe','trial',now()-interval '1 day'),
        (4,now()-interval '80 days','stripe','inactive',null),
        (5,now(),'complimentary','active',null),
        (6,now(),'stripe','trial',now()+interval '20 days'),
        (7,now(),'stripe','inactive',null);
      insert into commercial_household_erasure values(7,'complete');
      insert into commercial_trial_ledger
        select id,id,created_at,created_at+interval '30 days',case when id=4 then now() end
        from commercial_households where id in (2,3,4,6);
      insert into commercial_trial_reminders values (2,7,now()), (3,1,null);
    `);
    const source=readFileSync("shared/stats-db.ts","utf8");
    const q=source.split("sql"+String.fromCharCode(96)).find(q=>q.startsWith("WITH families AS"))
      .split(String.fromCharCode(96))[0].replaceAll("$"+"{today}","CURRENT_DATE").replaceAll("$"+"{days - 1}","29");
    assert.deepEqual((await db.query(q)).rows[0],
      {signups:2,starts:1,active:2,soon:1,paid:1,expired:1,week:1,tomorrow:0});
  });
