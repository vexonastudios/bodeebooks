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
