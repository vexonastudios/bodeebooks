import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { NextRequest } from "next/server.js";
import ts from "typescript";

const site = "https://www.bodeebooks.com";
const play = "https://play.bodeebooks.com";
const url = site + "/api/family-game-profile/";
const id = "99052d93-ca2c-4783-84c1-f27c5fdcbf15";
const device = "9a62c958-9015-432d-8a12-12b798a89afb";
const credential = [id, device, "e".repeat(64)].join(".");
const PAINT_KEY = "fixture-only-paintball-launch-key-0";
const TANK_KEY = "fixture-only-tank-battle-launch-key";
const filename = fileURLToPath(new URL("../app/api/family-game-profile/route.ts", import.meta.url));
const local = createRequire(filename);
const compiled = ts.transpileModule(readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const cookieHeader = "__Host-bodee-game-profile=" + credential;

test("browser profile route exposes only scoped game passes and only to the intended origins", async (t) => {
  for (const [key, value] of Object.entries({
    BODEE_FAMILY_ACCOUNTS_ENABLED: "false",
    BODEE_GAME_EXTRAS_ENABLED: "false", BODEE_FAMILY_PROGRESS_ENABLED: "false", BODEE_FAMILY_LINK_SECRET: "x".repeat(32),
    BODEE_GAMES_CHILD_PROFILES_ENABLED: "true", BODEE_GAMES_TIMED_LAN_ENABLED: "true", BODEEGUARD_COMMERCIAL_API_URL: "https://test.invalid/api",
    PAINTBALL_PREVIEW_INVITES: "one-fixture-parent", PAINTBALL_LAUNCH_KEY: PAINT_KEY, TANK_BATTLE_LAUNCH_KEY: TANK_KEY,
    TANK_BATTLE_GAME_ORIGIN: play, PAINTBALL_GAME_ORIGIN: play,
  })) {
    const old = process.env[key];
    process.env[key] = value;
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  }
  const parentCalls = [], childCalls = [];
  let billingUrl = "https://checkout.stripe.com/fixture";
  let invited = false, parentSignedIn = true, verified = false;
  let membership = true, allowHelp = true;
  const help = [];
  let lookups = 0, marks = 0, guestNetwork = true, demosHeld, busy=false, trialLeft=300000;
  const admissions=[];
  class CloudApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
  const route = new Module(filename);
  route.require = name => {
    if (name === "@/shared/parent-updates") return {bindConsent:async()=>true};
    if (name === "@/shared/abuse") return { boundedBody:req=>req.text(),admit:async feature=>{admissions.push(feature);return feature !== "feedback" || allowHelp;},network:()=>"test",
      guestSetup:async f=>busy?null:f(),guestState:async()=>{
        if (demosHeld==="error") throw new Error("Lookup failed");
        return {left:trialLeft,started:false,protected:!guestNetwork,hold:demosHeld};
      },
      demoNetwork:async (_,mark)=>{if(mark)marks++;return guestNetwork;},familyFeature:()=>"family" };
    if (name === "@/shared/stats-db") return { database: () => async (sql, ...params) => {
      if (sql.join("?").includes("INSERT INTO bodee_stats.feedback")) {
        help.push(JSON.parse(params[0]));
        return [];
      }
      lookups++;
      assert.match(sql.join("?"), /commercial_household_members[\s\S]*m.household_id = p.household_id/);
      assert.deepEqual(params, ["test-parent",id,device,createHash("sha256").update("e".repeat(64)).digest("hex")]);
      if (membership === "offline") throw new Error("unavailable");
      return membership === null ? [] : [{matches: membership}];
    }};
    if (name === "@clerk/nextjs/server") return {
      auth: async () => ({userId: parentSignedIn ? "test-parent" : null}),
      currentUser: async () => parentSignedIn ?
      { id: "test-parent", primaryEmailAddress: { emailAddress: "verified@example.test", verification: { status: verified ? "verified" : "unverified" } } } : null };
    if (name === "@/app/guard/dashboard/cloud-api") return {
      CloudApiError,
      cloudApi: async (path, request) => {
        parentCalls.push([path, JSON.parse(request.body)]);
        if (path.endsWith("tutor-plan")) return { url:billingUrl };
        return path.endsWith("pair") ? { credential, expiresIn: 604800 } : { profiles: [{ id, name: "Test Child" }] };
      },
    };
    if (name === "@/shared/guard-domain") return { BOOKS_ORIGIN: site };
    if (name === "@/shared/paintball-access") return {
      invitedParent: () => invited,
      paintballPass: (key, scope) => {
        const payload = scope + ".1999999999." + id.replaceAll("-", "");
        return payload + "." + createHmac("sha256", key).update(payload).digest("hex");
      },
    };
    if (name === "@/shared/home-lan") {
      const lanFile = fileURLToPath(new URL("../shared/home-lan.ts", import.meta.url));
      const lan = new Module(lanFile);
      lan._compile(ts.transpileModule(readFileSync(lanFile, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, lanFile);
      return lan.exports;
    }
    return local(name);
  };
  route._compile(compiled, filename);
  t.mock.method(globalThis, "fetch", async (target, request) => {
    if (target.endsWith("/browser-link")) {
      assert.equal(request.headers.Authorization, "Bearer " + "x".repeat(32));
      const input = JSON.parse(request.body);
      assert.match(input.proof,/^[0-9a-f]{64}$/);
      return Response.json(input.operation === "request" ? { code:"123456",proof:input.proof,expiresAt:"time",credential } : { credential,expiresIn:3600 });
    }
    assert.equal(target, "https://test.invalid/api/v1/cloud/games/browser");
    assert.equal(request.headers.Authorization, "Bearer " + credential);
    assert.equal(request.redirect, "error");
    const body = JSON.parse(request.body);
    childCalls.push(body);
    if (body.action === "progress") return Response.json({ enabled:true,version:5,credential,entries:[{item:"harvest",amount:4,savedAt:"time",credential}] });
    if (body.action === "tutor-launch" || body.action === "math-practice") return Response.json({ ticket:"fixture-ticket", credential });
    if (body.action === "switch-unlock") {
      if (body.value === "9999") return Response.json({ error: "Sign in as a parent." }, { status: 429 });
      return Response.json({ token: "a".repeat(64), profiles: [{ id, name: "Sam", usage: 200 }], credential });
    }
    if (body.action === "switch-player") return Response.json({ credential: "rotated", expiresIn: 321 });
    return Response.json(body.action === "status" ? { remembered:true, orchardOutfit:true, playerKey: "a".repeat(32), switching: { pin: true }, profile: { name: "Test Child", allowed: true, remainingSeconds: 59 } } :
      body.action === "lan-prepare" ? { invitation: id + "." + "b".repeat(64) } :
      body.action === "finish" ? { finished: true } : { id, availableSeconds: 59, remainingSeconds: 45 });
  });
  const { GET, POST, OPTIONS } = route.exports;
  const refresh = origin => GET(new NextRequest(url, {headers:{Origin:origin}}));
  const post = (body, origin = site, paired = false) => POST(new NextRequest(url, { method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Origin: origin, ...(paired ? { Cookie: cookieHeader } : {}) } }));
  const options = origin => OPTIONS(new NextRequest(url, { method: "OPTIONS",
    headers: { Origin: origin, "Access-Control-Request-Method": "POST" } }));
  assert.equal((await post({ action: "profiles" })).status, 403);
  invited = true;
  assert.equal((await post({ action: "profiles" })).status, 200);
  const pairing = await post({ action: "pair", studentId: id });
  assert.deepEqual(await pairing.json(), { paired: true });
  assert.match(pairing.headers.get("set-cookie"), /__Host-bodee-game-profile=[^;]+; Path=\/;.*Secure; HttpOnly; SameSite=lax/i);
  assert.deepEqual(parentCalls[1], ["/games/browser-pair", { studentId: id }]);
  assert.equal((await post({ action: "pair", studentId: id, pin: "123" })).status, 400);
  assert.equal((await post({ action: "pair", studentId: id, pin: "0123" })).status, 200);
  assert.deepEqual(parentCalls.at(-1)[1], { studentId: id, pin: "0123" });
  parentSignedIn = false;
  assert.equal((await post({ action: "pair", studentId: id, pin: null }, site, true)).status, 401);
  const unlock = { action: "switch-unlock", value: "0123" };
  const change = { action: "switch-player", studentId: id, token: "a".repeat(64) };
  for (const action of [unlock, change]) {
    assert.equal((await post(action, play, true)).status, 403);
    assert.equal((await post(action, "https://other.invalid", true)).status, 403);
    assert.equal((await post(action, site, false)).status, 401);
  }
  assert.equal((await post({ ...unlock, value: 1234 }, site, true)).status, 400);
  assert.equal((await post({ ...change, token: "" }, site, true)).status, 400);
  const limited = await post({ ...unlock, value: "9999" }, site, true);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.has("set-cookie"), false);
  for (const value of ["0123", "fixture-password"]) {
    const response = await post({ ...unlock, value, pin: null, studentId: id }, site, true);
    assert.deepEqual(childCalls.at(-1), { action: "switch-unlock", value });
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.has("set-cookie"), false);
    assert.deepEqual(await response.json(), { token: change.token, profiles: [{ id, name: "Sam" }] });
  }
  const switched = await post({ ...change, pin: "0000", previous: "other" }, site, true);
  assert.deepEqual(childCalls.at(-1), change);
  assert.deepEqual(await switched.json(), { paired: true });
  assert.match(switched.headers.get("set-cookie"), /^__Host-bodee-game-profile=rotated; Path=\/;.*Max-Age=321;.*Secure; HttpOnly; SameSite=lax/i);
  assert.equal((await post({ action: "profiles" }, site, true)).status, 401);
  assert.equal((await post({ action: "pair", studentId: id }, site, true)).status, 401);
  assert.equal((await post({ action: "start", game: "tank-battle" })).status, 401);
  assert.equal((await post({ action: "start", game: "mountain-rush" }, site, true)).status, 400);
  assert.equal((await post({ action: "status" }, play, true)).status, 403);
  assert.equal((await options("https://not-bodee.example")).status, 403);
  assert.equal((await options(play)).headers.get("access-control-allow-origin"), play);
  for (const [game, key, gameKey] of [["family-paintball", PAINT_KEY, "family-paintball-showdown"], ["tank-battle", TANK_KEY, "tank-battle"]]) {
    const launch = await post({ action: "start", game, id: "ignored", studentId: "ignored" }, site, true);
    assert.equal(launch.status, 200);
    const { pass, action } = await launch.json();
    assert.equal(action, play + "/" + game + "/start");
    assert.deepEqual(Object.keys(childCalls.at(-1)).sort(), ["action", "gameKey", "id"]);
    assert.equal(childCalls.at(-1).gameKey, gameKey);
    assert.match(pass, /^browser-launch\.\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);
    assert.equal(createHmac("sha256", key).update(pass.slice(0, -65)).digest("hex"), pass.slice(-64));
    const renew = await post({ action: "renew", game, id }, play, true);
    assert.equal(renew.status, 200);
    assert.equal(renew.headers.get("access-control-allow-credentials"), "true");
    assert.equal(renew.headers.get("cache-control"), "private, no-store");
    assert.equal((await post({ action: "renew", game, id }, "https://not-bodee.example", true)).status, 403);
    assert.equal((await post({ action: "renew", game, id }, site, true)).status, 403);
  }
  assert.equal((await post({ action: "finish", game: "tank-battle", id }, play, true)).status, 200);
  const roomId = "fabe0000000000000000000000000001";
  assert.equal((await post({ action: "lan-find", game: "tank-battle" })).status, 401);
  assert.equal((await post({ action: "lan-find", game: "tank-battle" }, play, true)).status, 403);
  const search = await post({ action: "lan-find", game: "tank-battle" }, site, true);
  const discovery = await search.json();
  assert.equal(discovery.action, play + "/tank-battle/lan/find");
  assert.match(discovery.pass, /^lan\./);
  assert.equal(childCalls.at(-1).action, "status", "discovery doesn't start a running lease");
  assert.equal((await post({ action: "lan-prepare", game: "tank-battle", address: "127.0.0.1", roomId }, site, true)).status, 400);
  const ride = await (await post({action:"lan-find",game:"family-bikes"},site,true)).json();
  assert.match(ride.pass, /^bikes-lan\./);
  assert.equal(ride.action,play+"/tank-battle/lan/find");
  assert.equal((await post({action:"start",game:"family-bikes"},site,true)).status,400);
  for (const [game, port, gameKey] of [["family-paintball", 8780, "family-paintball-showdown"], ["tank-battle", 8790, "tank-battle"], ["family-bikes", 8787, "bodee-bikes"]]) {
    const response = await post({ action: "lan-prepare", game, address: "192.168.0.14", roomId, studentId: "forged" }, site, true);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { handoff: "http://192.168.0.14:" + port + "/timed/" + roomId + "/", invitation: id + "." + "b".repeat(64) });
    assert.deepEqual(childCalls.at(-1), { action: "lan-prepare", gameKey, roomId });
  }
  process.env.BODEE_GAMES_TIMED_LAN_ENABLED = "false";
  assert.equal((await post({ action: "lan-find", game: "tank-battle" }, site, true)).status, 404);
  assert.equal((await post({ action: "bikes-start", id }, site, false)).status, 401);
  assert.equal((await post({ action: "bikes-start", id }, play, true)).status, 403);
  for (const action of ["start", "renew", "finish"]) {
    assert.equal((await post({ action: "bikes-" + action, id, studentId: "wrong", gameKey: "tank-battle" }, site, true)).status, 200);
    assert.deepEqual(childCalls.at(-1), { action, id, gameKey: "bodee-bikes" });
  }
  process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED = "false";
  assert.equal((await post({ action: "status" }, site, true)).status, 404);
  const hub = "https://games.bodeebooks.com", fit = "https://fit.bodeebooks.com";
  assert.equal((await options(hub)).status, 403);
  process.env.BODEE_FAMILY_ACCOUNTS_ENABLED = "true";
  invited = false;
  const create = { action:"family", operation:"add", name:"Alex", dailyMinutes:30, householdId:"wrong", subscription:"paid" };
  parentSignedIn = false;
  assert.equal((await post(create)).status, 401);
  assert.equal((await post({action:"tutor-plan",operation:"checkout"})).status,401);
  assert.equal((await post({action:"forget"},site,true)).status, 401);
  parentSignedIn = true;
  assert.equal((await post(create)).status, 403);
  verified = true;
  assert.equal((await post(create)).status, 200);
  assert.deepEqual(parentCalls.at(-1), ["/games/family-account", {operation:"add", name:"Alex", dailyMinutes:30}]);
  const checkout = {action:"tutor-plan",operation:"checkout",price:"fake",returnUrl:"https://bad.invalid"};
  assert.deepEqual(await (await post(checkout)).json(),{url:billingUrl});
  assert.deepEqual(parentCalls.at(-1),["/games/tutor-plan",{operation:"checkout"}]);
  billingUrl = "https://checkout.stripe.com.example.org";
  assert.equal((await post(checkout)).status,503);
  assert.equal((await post({action:"tutor-launch"})).status,401);
  assert.deepEqual(await (await post({action:"tutor-launch",studentId:"other"},site,true)).json(),{ticket:"fixture-ticket"});
  assert.deepEqual(childCalls.at(-1),{action:"tutor-launch"});
  assert.equal((await post({action:"math-practice"})).status,401);
  assert.deepEqual(await (await post({action:"math-practice",scope:"chat",studentId:"other"},site,true)).json(),{ticket:"fixture-ticket"});
  assert.deepEqual(childCalls.at(-1),{action:"math-practice"});
  assert.equal((await post({action:"pair", studentId:id})).status, 200);
  assert.equal((await options(hub+".example.org")).status, 403);
  for (const origin of [hub,fit]) {
    assert.equal((await options(origin)).headers.get("access-control-allow-origin"), origin);
    for (const action of ["family","profiles","pair","forget","switch-unlock","switch-player","status","bikes-start","tutor-plan","tutor-launch","math-practice"]) {
      assert.equal((await post({action},origin,true)).status, 403);
    }
    assert.deepEqual(await (await post({action:"player"},origin)).json(),{player:null}); // signed-in parent
    const res = await post({action:"player"},origin,true);
    assert.equal(res.headers.get("access-control-allow-credentials"), "true");
    assert.deepEqual(await res.json(), { player:{key:"a".repeat(32), name:"Test Child",
      ...(origin === fit ? {} : { allowed:true,remainingSeconds:59 })} });
  }
  for (const action of ["start","renew","finish"]) {
    const data = {action,id,gameKey:"bodee-bikes",studentId:"wrong",playerKey:"a".repeat(32)};
    assert.equal((await post(data,fit,true)).status,403);
    assert.equal((await post(data,hub,true)).status,200);
    assert.equal(childCalls.at(-1).gameKey,"game-hub");
    assert.equal(childCalls.at(-1).studentId,undefined);
    if (action === "start") {
      assert.notEqual(childCalls.at(-1).id,id);
      assert.equal(childCalls.at(-1).playerKey,data.playerKey);
      assert.equal((await post({action},hub,true)).status,400);
    }
  }

  process.env.BODEE_FAMILY_PROGRESS_ENABLED = "true";
  process.env.BODEE_GAME_EXTRAS_ENABLED = "true";
  assert.equal((await (await post({action:"player"},fit,true)).json()).player.orchardOutfit,undefined);
  assert.equal((await (await post({action:"player"},hub,true)).json()).player.orchardOutfit,true);
  const playerKey="a".repeat(32);
  const input={action:"progress",area:"games",playerKey,operation:"read",plan:"plus",email:"invalid",studentId:id};
  assert.equal((await post(input,fit,true)).status,403);
  assert.equal((await post(input,site,true)).status,403);
  assert.equal((await post(input,play,true)).status,403);
  assert.deepEqual(await (await post(input,hub,false)).json(),{enabled:false});
  assert.deepEqual(await (await post(input,hub,true)).json(),{
    enabled:true,version:5,entries:[{item:"harvest",amount:4,savedAt:"time"}]
  });
  assert.deepEqual(childCalls.at(-1),{action:"progress",area:"games",operation:"read",playerKey});
  assert.deepEqual(await (await post({action:"reader"},site,true)).json(),{player:{key:playerKey,progress:true}});
  const link={action:"device-link",operation:"request"};
  parentSignedIn=true;
  assert.equal((await post(link)).status,409);
  parentSignedIn=false;
  assert.equal((await post(link,hub)).status,403);
  assert.equal((await post(link,site,true)).status,409);
  const session=await post(link);
  assert.deepEqual(await session.json(),{code:"123456",expiresAt:"time"});
  const cookie=session.cookies.get("__Host-bodee-link");
  assert.ok(cookie.httpOnly && cookie.secure && cookie.maxAge===300);
  const claim={action:"device-link",operation:"claim",confirmation:"987654"};
  assert.equal((await post(claim)).status,400);
  const confirmed=await POST(new NextRequest(url,{method:"POST",body:JSON.stringify(claim),
    headers:{"Content-Type":"application/json",Origin:site,Cookie:cookie.name+"="+cookie.value}}));
  assert.deepEqual(await confirmed.json(),{paired:true});
  assert.equal(confirmed.cookies.get("__Host-bodee-game-profile").value,credential);
  assert.equal(confirmed.cookies.get("__Host-bodee-private").value,"1");
  assert.equal(confirmed.cookies.get(cookie.name).maxAge,0);
  for (const [action,origin] of [["status",site],["reader",site],["player",hub],["player",fit]]) {
    const refreshed=await post({action},origin,true);
    const renewed=refreshed.cookies.get("__Host-bodee-game-profile");
    assert.ok(renewed.secure && renewed.httpOnly && renewed.maxAge===34560000);
    assert.equal(renewed.value,credential);
    assert.doesNotMatch(JSON.stringify(await refreshed.json()),/credential|remembered/);
  }
  const marked=(cookie,action="player")=>POST(new NextRequest(url,{method:"POST",body:JSON.stringify({action}),
    headers:{"Content-Type":"application/json",Origin:hub,Cookie:cookie}}));
  assert.equal((await marked(cookieHeader+"; __Host-bodee-refreshed=1")).headers.has("set-cookie"),false);
  assert.equal((await marked("__Host-bodee-private=1")).status,401);
  assert.deepEqual(await (await marked("__Host-bodee-released=1")).json(),{player:null,disconnected:true,demoEligible:true});
  assert.equal(admissions.at(-1),"demoLookup");
  demosHeld="paused";
  assert.deepEqual(await (await marked("")).json(),{player:null});
  demosHeld="error";
  assert.deepEqual(await (await marked("")).json(),{player:null});
  demosHeld="busy";
  assert.deepEqual(await (await marked("")).json(),{player:null,demoBusy:true});
  guestNetwork=false;
  assert.deepEqual(await (await marked("")).json(),{player:null});
  guestNetwork=true;
  trialLeft=0;
  assert.deepEqual(await (await marked("")).json(),{player:null});
  trialLeft=300000;
  demosHeld=undefined;
  busy=true;
  const saturated=await marked("__Host-bodee-released=1");
  assert.deepEqual(await saturated.json(),{player:null,disconnected:true,demoBusy:true});
  assert.equal(saturated.headers.has("set-cookie"),false);
  assert.deepEqual(await (await post({action:"status"})).json(),{profile:null,demoEligible:false,demoBusy:true,disconnected:false});
  assert.equal((await (await marked(cookieHeader)).json()).player.name,"Test Child");
  assert.equal(admissions.at(-1),"family");
  busy=false;
  assert.equal((await marked("__Host-bodee-managed=1")).status,401);
  assert.ok(marks>0);
  guestNetwork=false;
  assert.equal((await (await post({action:"status"})).json()).demoEligible,false);
  assert.deepEqual(await (await marked("")).json(),{player:null});
  assert.equal((await marked(cookieHeader)).status,200);
  guestNetwork=true;
  assert.equal((await post({action:"forget"},site,true)).status,401);
  parentSignedIn=true;
  // A valid player can remain connected across parent sign-ins. Only the
  // verified household decides whether an existing connection can be used.
  const same = await post({action:"player"},fit,true);
  assert.equal((await refresh(fit)).status,204);
  assert.equal((await refresh("https://other.invalid")).status,403);
  assert.equal((await same.json()).player.name, "Test Child");
  assert.equal(same.cookies.get("__Host-bodee-game-profile").value, credential);
  const readConnection=async paired=>(await post({action:"family",operation:"read"},site,paired)).json();
  assert.equal((await readConnection(false)).connectedHere,false);
  assert.equal((await readConnection(true)).connectedHere,true);
  const ask = {action:"family",operation:"browser-help",browserLabel:"9A62C958",email:"fake@example.test",message:"ignore"};
  assert.equal((await readConnection(false)).browserLabel,undefined);
  assert.equal((await readConnection(true)).browserLabel,ask.browserLabel);
  assert.equal((await post(ask,site,true)).status,409);
  membership = false;
  const other = await readConnection(true);
  assert.equal(other.connectedHere,false);
  assert.equal(other.browserLabel,ask.browserLabel);
  assert.ok(!JSON.stringify(other).includes(device));
  assert.equal((await post(ask,site,false)).status,409);
  assert.equal((await post({...ask,browserLabel:"12345678"},site,true)).status,409);
  verified = false;
  assert.equal((await post(ask,site,true)).status,403);
  verified = true;
  assert.equal((await post(ask,fit,true)).status,403);
  allowHelp = false;
  assert.equal((await post(ask,site,true)).status,429);
  allowHelp = true;
  assert.equal(help.length,0);
  const receipt = await post(ask,site,true);
  assert.deepEqual(await receipt.json(),{requested:true});
  assert.equal(receipt.headers.has("set-cookie"),false);
  assert.equal(help.length,1);
  assert.equal(help[0].email,"verified@example.test");
  assert.match(help[0].message,/Browser 9A62C958/);
  assert.doesNotMatch(JSON.stringify(help),/fake@example|99052d93|9015-432d|ignore|Test Child/);
  const before = childCalls.length;
  for (const [origin,action] of [[hub,"player"],[fit,"player"],[hub,"start"],[hub,"renew"],[fit,"progress"],
    [hub,"progress"],[site,"status"],[site,"reader"],[site,"switch-unlock"],[site,"switch-player"],
    [site,"bikes-start"],[site,"bikes-renew"],[site,"start"],[play,"renew"],[site,"pair"],[site,"forget"]]) {
    const blocked = await post({action,id,studentId:id,playerKey,operation:"save",area:origin===fit?"fit":"games"},origin,true);
    assert.equal(blocked.status,403,action);
    assert.equal(blocked.headers.has("set-cookie"),false);
    const body = await blocked.json();
    assert.equal(body.code,"different_family");
    assert.doesNotMatch(JSON.stringify(body), /Test Child|test-parent|99052d93|9a62c958/);
  }
  assert.equal(childCalls.length,before);
  assert.equal((await (await post({action:"family",operation:"read"},site,true)).json()).differentFamily,true);
  assert.equal((await (await post({action:"profiles"},site,true)).json()).differentFamily,true);
  assert.equal((await post({action:"finish",id},hub,true)).status,200);
  membership = "offline";
  assert.equal((await post({action:"player"},fit,true)).status,503);
  membership = null;
  assert.equal((await readConnection(true)).browserLabel,undefined);
  assert.equal((await post(ask,site,true)).status,409);
  assert.equal((await readConnection(true)).connectedHere,false);
  assert.equal((await (await post({action:"player"},hub,true)).json()).code,"choose_player");
  assert.equal((await post({action:"pair",studentId:id},site,true)).status,200);
  membership = true;
  parentSignedIn = false;
  const checks = lookups;
  assert.equal((await refresh(hub)).status,401);
  assert.equal((await (await marked(cookieHeader+"; __client_uat=123")).json()).code,"check_parent");
  assert.equal((await (await marked(cookieHeader+"; __client_uat=0")).json()).player.name,"Test Child");
  assert.equal(lookups,checks);
  parentSignedIn=true;
  await post({...create,sync:true,syncRevision:0,updates:true});
  assert.deepEqual(parentCalls.at(-1)[1],{operation:"add",name:"Alex",dailyMinutes:30,sync:true,syncRevision:0});
  const release=await post({action:"forget",previous:"bad"},site,true);
  assert.deepEqual(parentCalls.at(-1)[1],{operation:"disconnect-browser",previous:credential});
  assert.equal(release.cookies.get("__Host-bodee-game-profile").maxAge,0);
  assert.equal(release.cookies.get("__Host-bodee-released").value,"1");
});
