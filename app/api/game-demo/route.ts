import { createHmac, randomUUID, randomBytes } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { admit, boundedBody, network, demoNetwork, allowBurst, guestState, guestSetup } from "@/shared/abuse";
import { database } from "@/shared/stats-db";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

const PLAY = "https://play.bodeebooks.com";
const BROWSER = "__Host-bodee-demo";
const options = { path:"/", secure:true, httpOnly:true, sameSite:"lax" as const, maxAge:86400 * 400 };
const games = ["family-paintball", "tank-battle", "family-bikes"];
// Reserve a distinct UUID version for guest receipts. Existing game Workers only
// accept signed browser launches and cannot use those sessions for LAN discovery.
const demoId = /^[0-9a-f]{8}-[0-9a-f]{4}-8ded-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function headers(origin: string | null) {
  return {"Cache-Control":"private, no-store", Vary:"Origin",
    ...(origin === PLAY ? {"Access-Control-Allow-Origin":PLAY,"Access-Control-Allow-Credentials":"true"} : {})};
}
export function OPTIONS(req:NextRequest) {
  const origin = req.headers.get("origin");
  if(origin!==PLAY || req.headers.get("access-control-request-method")!=="POST")
    return new Response(null,{status:403,headers:headers(null)});
  return new Response(null,{status:204,headers:{...headers(origin),
    "Access-Control-Allow-Methods":"POST", "Access-Control-Allow-Headers":"Content-Type",
    "Access-Control-Max-Age":"600"}});
}

export async function POST(req:NextRequest) {
  const origin = req.headers.get("origin");
  const send = (body:object,status=200)=>NextResponse.json(body,{status,headers:headers(origin)});
  const deny = ()=>send({error:"Open your family account to choose a player."},403);
  const unavailable = ()=>send({error:"Couldn’t verify the demo. Reconnect and try again."},503);
  const hold = (reason:string)=>{
    const res=send({hold:reason},503);
    res.headers.set("Retry-After",reason==="paused"?"60":"15");
    return res;
  };
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED !== "true" || req.nextUrl.origin !== BOOKS_ORIGIN ||
      (origin !== PLAY && origin !== BOOKS_ORIGIN) || req.headers.get("content-type")?.split(";")[0] !== "application/json") return deny();
  // Reject a managed browser even after sign-out, partial cookie loss, revocation
  // or an expired pairing. Only a parent-approved disconnect clears these flags.
  if (["__Host-bodee-game-profile","__Host-bodee-private","__Host-bodee-refreshed","__Host-bodee-managed","__Host-bodee-link"]
      .some(name=>req.cookies.has(name)) ||
      req.cookies.getAll().some(c=>/^__client_uat(?:_|$)/.test(c.name) && Number(c.value)>0)) return deny();
  try {
    const raw = await boundedBody(req,512);
    if(!raw) return deny();
    const {game,action,id} = JSON.parse(raw) ?? {};
    if (!games.includes(game) || !["check","launch","watch","begin","complete"].includes(action)) return deny();
    const setup = action==="check" || action==="launch";
    const bikes = game==="family-bikes";
    if (origin !== (setup || bikes ? BOOKS_ORIGIN : PLAY) || (!setup && (typeof id!=="string" || !demoId.test(id)))) return deny();
    if ((await auth()).userId) return deny();
    const key=process.env.BODEE_FAMILY_LINK_SECRET;
    if (!key || key.length<32) return unavailable();
    const stored=req.cookies.get(BROWSER)?.value;
    const fresh=!stored || !/^[a-f0-9]{64}$/.test(stored);
    if(fresh && action!=="check") return deny();
    const browser=fresh?randomBytes(32).toString("hex"):stored;
    const ip=network(req);
    const digest=(value:string)=>createHmac("sha256",key).update(value).digest("hex");
    const bucket=digest("guest-trial-v2:"+browser);
    const net=digest("guest-network-v2:"+ip);
    const family=digest("demo-family-network-v1:"+ip);
    const used=req.cookies.has("__Host-bodee-tried");
    const ended=()=>send({ended:true,left:0},410);
    const day=new Date().toISOString().slice(0,10);
    const measure=req.headers.get("dnt")!=="1" && req.headers.get("sec-gpc")!=="1";
    const first=req.cookies.get("__Host-bb-game")?.value;
    const xGame=measure && req.cookies.get("bb_entry_v1")?.value==="x" && first && games.includes(first) ? first : null;
    const sql=database();
    // Renewals are read-only, authenticated by the game receipt and browser.
    // Reject bursts locally before incurring a round trip. Launch and setup
    // additionally use the persistent per-network limits across instances.
    if(!ip || ip==="unknown") return deny();
    if(!allowBurst(net,action))
      return send({error:"Please wait a minute and try again."},429);
    if(action==="watch") {
      const [row]=await sql`SELECT started_at IS NOT NULL AS started,completed,
        greatest(0,ceil(300000 - extract(epoch from (now()-started_at))*1000))::int AS left_ms
        FROM bodee_stats.game_demos WHERE receipt=${id}::uuid AND active_game=${game} AND bucket=${bucket}
          AND issued_at>now()-interval '25 minutes'
          AND NOT EXISTS (SELECT FROM bodee_stats.guard_windows WHERE bucket=${family} AND expires_at>now())`;
      if(!row) return deny();
      if(row.completed || (row.started && Number(row.left_ms)<=0)) return ended();
      return send(row.started?{started:true,left:Number(row.left_ms)}:{started:false,left:300000});
    }
    if(setup) return await guestSetup(async()=>{
      if(!await admit(action==="launch"?"demoLaunch":"demo",ip,bucket))
        return send({error:"Please wait a minute and try again."},429);
      const state=await guestState(browser,ip,used);
      if(state.protected) return deny();
      if(state.left===0) return ended();
      if(state.hold) return hold(state.hold);
      if(action==="check") {
        const result=send({started:state.started,left:state.left});
        if(fresh) result.cookies.set(BROWSER,browser,options);
        return result;
      }
      const receipt=randomUUID().replace(/^(.{14})..../,(_,prefix)=>prefix+"8ded");
      const [row]=await sql`WITH admission AS MATERIALIZED (
        SELECT bodee_stats.admit_demo(${bucket}) AS decision
      ), cleanup AS (
        DELETE FROM bodee_stats.game_demos WHERE receipt IN (
          SELECT receipt FROM bodee_stats.game_demos WHERE day < ${day}::date-95 LIMIT 64 FOR UPDATE SKIP LOCKED
        )
      ), expired AS (
        DELETE FROM bodee_stats.guest_networks WHERE network_tag IN (
          SELECT network_tag FROM bodee_stats.guest_networks WHERE expires_at<now() AND network_tag<>${net}
          ORDER BY expires_at LIMIT 32 FOR UPDATE SKIP LOCKED
        )
      ), claim AS (
        INSERT INTO bodee_stats.guest_networks AS n(network_tag,trial_tag,expires_at)
        SELECT ${net},${bucket},now()+interval '24 hours' FROM admission WHERE decision='open'
        ON CONFLICT(network_tag) DO UPDATE SET trial_tag=excluded.trial_tag,
          expires_at=CASE WHEN n.expires_at<=now() THEN excluded.expires_at ELSE n.expires_at END
          WHERE n.expires_at<=now() OR n.trial_tag=excluded.trial_tag
        RETURNING 1
      ), issued AS (
      INSERT INTO bodee_stats.game_demos AS d(day,game,active_game,bucket,receipt,measure,x_game,admitted_at)
      SELECT ${day},${game},${game},${bucket},${receipt}::uuid,${measure},${xGame},clock_timestamp() FROM claim
      ON CONFLICT(bucket) DO UPDATE SET issued_at=now(),measure=d.measure AND excluded.measure,
        admitted_at=CASE WHEN d.started_at IS NULL AND d.issued_at<=now()-interval '25 minutes'
          THEN excluded.admitted_at ELSE d.admitted_at END,
        active_game=excluded.active_game,
        game=CASE WHEN d.started_at IS NULL THEN excluded.game ELSE d.game END,
        receipt=CASE WHEN d.started_at IS NULL THEN excluded.receipt ELSE d.receipt END
        WHERE NOT d.completed AND (d.started_at IS NULL OR d.started_at>now()-interval '5 minutes')
      RETURNING receipt)
      SELECT decision, (SELECT receipt FROM issued) AS receipt FROM admission`;
      if(row?.decision==="busy" || row?.decision==="paused") return hold(row.decision);
      if(!row?.receipt) return ended();
      const data:{id:string;pass?:string}={id:row.receipt};
      if (!bikes) {
        const prefix=game==="family-paintball"?"PAINTBALL":"TANK_BATTLE";
        const secret=process.env[prefix+"_LAUNCH_KEY"];
        if(!secret || secret.length<32 || process.env[prefix+"_GAME_ORIGIN"]!==PLAY) return unavailable();
        const signed="browser-launch."+ (Math.floor(Date.now()/1000)+60)+"."+row.receipt.replaceAll("-","");
        data.pass=signed+"."+createHmac("sha256",secret).update(signed).digest("hex");
      }
      const result=send(data);
      result.cookies.set(BROWSER,browser,options);
      if(bikes) result.cookies.set("__Host-bodee-bike-demo",row.receipt,{...options,maxAge:1200});
      return result;
    }) ?? hold("busy");
    if(!await admit("demo",ip,bucket)) return send({error:"Please wait a minute and try again."},429);
    if(!await demoNetwork(ip)) return deny();
    // The first field reveal starts the only clock across all three games.
    const [row]=await sql`UPDATE bodee_stats.game_demos SET
      started_at=CASE WHEN ${action}='begin' THEN coalesce(started_at,now()) ELSE started_at END,
      completed=completed OR (started_at IS NOT NULL AND now()>=started_at+interval '298 seconds' AND ${action}='complete'),
      measure=measure AND ${measure}
      WHERE receipt=${id}::uuid AND active_game=${game} AND bucket=${bucket}
        AND issued_at>now()-interval '25 minutes'
      RETURNING started_at IS NOT NULL AS started,measure,completed,
        greatest(0,ceil(300000 - extract(epoch from (now()-started_at))*1000))::int AS left_ms`;
    if (!row) return deny();
    if (row.completed || (row.started && Number(row.left_ms)<=0)) return ended();
    const result=send(row.started?{started:true,left:Number(row.left_ms)}:{started:false,left:300000});
    if(action==="begin") result.cookies.set("__Host-bodee-tried","1",options);
    if(action==="begin" && row.measure) result.cookies.set("__Host-bodee-last-demo",id,{...options,maxAge:1800});
    return result;
  } catch(error) {return error instanceof SyntaxError?deny():unavailable();}
}
