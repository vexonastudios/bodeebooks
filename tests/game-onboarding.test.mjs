import { test } from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {Webhook} from "standardwebhooks";
import ts from "typescript";
const local=createRequire(import.meta.url);
const layout=local("../shared/emailLayout.js");
function compile(path,imports={}) {
  const js=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={};
  Function("exports","require",js)(mod,name=>name==="./emailLayout"?layout:imports[name]??local(name));
  return mod;
}
const stats=compile("shared/site-stats.ts");
test("X counters accept only the three game keys and coarse steps, never raw details",()=>{
  const origin="https://www.bodeebooks.com", body={kind:"x-game",game:"family-bikes",step:"account"};
  assert.deepEqual(stats.parseJourney(origin,body),{game:"family-bikes",step:"account"});
  for (const extra of [{game:"/admin"},{step:"free text"},{email:"private"},{kind:"arrival"}])
    assert.equal(stats.parseJourney(origin,{...body,...extra}),undefined);
  assert.equal(stats.parseJourney("https://example.org",body),undefined);
});

test("default delivery stays closed, including missing business footer",async()=>{
  const updates=compile("shared/parent-updates.ts",{"./stats-db":{}});
  delete process.env.BODEE_MAIL_FOOTER;
  assert.equal(updates.configured(),false);
  assert.equal(await updates.deliverBatch(()=>assert.fail()),0);
  assert.throws(()=>updates.draft(0,"token",""));
  assert.equal(await updates.stopUpdates("invalid"),false);
});

test("every opt-in update is branded, with a working action and an escaped unsubscribe footer",()=>{
  const updates=compile("shared/parent-updates.ts",{"./stats-db":{}});
  const token="00000000-0000-4000-8000-000000000001";
  const stop="https://www.bodeebooks.com/api/parent-updates/unsubscribe/?token="+token;
  for (const [step,subject,action,,url] of updates.messages) {
    const message=updates.draft(step,token,"Example & <office>");
    assert.equal(message.subject,subject);
    assert.ok(message.text.includes(url) && message.text.includes(stop));
    assert.match(message.html,/<!doctype html>/);
    assert.ok(message.html.includes('href="'+url+'"') && message.html.includes(action));
    assert.ok(message.html.includes('href="'+stop+'"'));
    assert.ok(message.html.includes("Example &amp; &lt;office&gt;"));
    assert.doesNotMatch(message.html,/<office>|<script|<form|<iframe/i);
    assert.equal(message.headers["List-Unsubscribe"],"<"+stop+">");
    assert.equal(message.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");
  }
});

// PGLITE_PATH points to a local PGlite install. No network or production data.
test("migration, measured returns, verified consent, one-click removal, replay and bounce safety",{skip:!process.env.PGLITE_PATH},async t=>{
  const {PGlite}=local(process.env.PGLITE_PATH);
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec("CREATE SCHEMA bodee_stats; CREATE TABLE bodee_stats.arrivals(source text CHECK(source<>'bad'));"+
    "CREATE TABLE bodee_stats.signup_sources(household_id uuid PRIMARY KEY,source text CHECK(source<>'bad'));"+
    "CREATE TABLE bodee_stats.game_demos(started_at timestamptz,completed boolean,measure boolean);"+
    "CREATE TABLE cloud_parent_updates(household_id uuid,user_id text,changed_at timestamptz,notice text,subscribed bool,PRIMARY KEY(household_id,user_id));"+
    "CREATE TABLE commercial_households(id uuid,clerk_organization_id text,created_at timestamptz);"+
    "CREATE TABLE commercial_household_members(household_id uuid,clerk_user_id text,role text);"+
    "CREATE TABLE cloud_students(household_id uuid,deleted_at timestamptz);"+
    "CREATE TABLE cloud_browser_game_profiles(household_id uuid,expires_at timestamptz);"+
    "CREATE TABLE cloud_external_game_sessions(household_id uuid,charged_seconds int,started_at timestamptz);");
  const migration=readFileSync("migrations/20261229_game_onboarding.sql","utf8");
  await db.exec("BEGIN;"+migration+"COMMIT;");
  const sql=async(strings,...args)=>(await db.query(strings.reduce((s,part,i)=>s+(i?"$"+i:"")+part,""),args)).rows;
  await db.exec("INSERT INTO commercial_households VALUES(gen_random_uuid(),'clerk-user:fixture',now()-interval '12 days');"+
    "INSERT INTO commercial_household_members SELECT id,'fixture','owner' FROM commercial_households;"+
    "INSERT INTO cloud_parent_updates SELECT id,'fixture',now(),'books-games-pe-guard-2026-12',true FROM commercial_households;"+
    "INSERT INTO bodee_stats.signup_sources SELECT id,'x','family-bikes' FROM commercial_households;"+
    "INSERT INTO bodee_stats.x_games(game,step,hits) VALUES('family-bikes','landing',2);"+
    "INSERT INTO cloud_external_game_sessions SELECT id,20,now()-interval '11 days' FROM commercial_households;"+
    "INSERT INTO cloud_external_game_sessions SELECT id,30,now()-interval '9 days' FROM commercial_households;");
  const source=readFileSync("shared/stats-db.ts","utf8");
  const q=source.slice(source.lastIndexOf("sql"+String.fromCharCode(96)+"WITH bounds")+4).split(String.fromCharCode(96))[0].replaceAll("$"+"{today}","CURRENT_DATE").replace("$"+"{days-1}","29");
  const report=(await db.query(q)).rows[0];
  assert.equal(report.played,1);assert.equal(report.returned,1);assert.equal(report.opted,1);
  assert.equal(report.hits.landing,2);
  const deps={"./stats-db":{database:()=>sql}};
  const updates=compile("shared/parent-updates.ts",deps);
  const key="fixture-only".repeat(4), address="parent@example.invalid";
  const secret="whsec_"+Buffer.from(key).toString("base64");
  Object.assign(process.env,{BODEE_FAMILY_LINK_SECRET:key,CRON_SECRET:key,BODEE_MAIL_FOOTER:"Fixture only",
    CLERK_SECRET_KEY:key,RESEND_API_KEY:key,BODEE_RESEND_WEBHOOK_SECRET:secret,BODEE_PARENT_DELIVERY:"enabled"});
  const sent=[];
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    assert.equal(url,"https://api.resend.com/emails");
    sent.push(JSON.parse(init.body));
    return Response.json({id:"fixture-"+sent.length});
  });
  const deliver=()=>updates.deliverBatch(async()=>address);
  assert.equal(await deliver(),0);
  assert.equal(await updates.bindConsent("other",address),false);
  assert.equal(await updates.bindConsent("fixture",address),true);
  assert.equal(await updates.deliverBatch(async()=>"different@example.invalid"),0);
  await Promise.all([deliver(),deliver()]);
  assert.equal(sent.length,1);assert.deepEqual(sent[0].to,[address]);
  assert.match(sent[0].html,/Try your first game/);
  const token=sent[0].text.match(/token=([a-f0-9-]+)/)[1];
  const unsub=compile("app/api/parent-updates/unsubscribe/route.ts",{"@/shared/parent-updates":updates});
  const url="https://www.bodeebooks.com/api/parent-updates/unsubscribe/?token="+token;
  assert.equal(unsub.GET().status,200);
  const subscribed=async()=>(await db.query("select subscribed from cloud_parent_updates")).rows[0].subscribed;
  assert.equal(await subscribed(),true);
  assert.equal((await unsub.POST(new Request(url,{method:"POST"}))).status,200);
  assert.equal(await subscribed(),false);
  assert.equal(await deliver(),0);
  await db.exec("UPDATE cloud_parent_updates SET subscribed=true,changed_at=now()");
  assert.equal(await updates.bindConsent("fixture",address),true);
  assert.equal(await deliver(),0);
  const webhook=compile("app/api/parent-updates/events/route.ts",{"@/shared/parent-updates":updates,
    "@/shared/stats-db":deps["./stats-db"],"@/shared/abuse":{boundedBody:r=>r.text()}});
  const raw=JSON.stringify({type:"email.bounced",data:{to:[address],email_id:"fixture-1"}});
  const now=new Date();
  const notify=sig=>webhook.POST(new Request(url,{method:"POST",body:raw,headers:{"svix-id":"msg","svix-timestamp":String(Math.floor(+now/1000)),"svix-signature":sig}}));
  assert.equal((await notify("invalid")).status,401);
  assert.equal(await subscribed(),true);
  assert.equal((await notify(new Webhook(secret).sign("msg",now,raw))).status,204);
  assert.equal(await subscribed(),false);
  await db.exec("UPDATE cloud_parent_updates SET subscribed=true,changed_at=now()");
  assert.equal(await updates.bindConsent("fixture",address),false);
  assert.equal(await deliver(),0);
});
