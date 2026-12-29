import { createHmac, randomUUID, randomBytes } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { admit, boundedBody, network, demoNetwork } from "@/shared/abuse";
import { database } from "@/shared/stats-db";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

const PLAY = "https://play.bodeebooks.com";
const BROWSER = "__Host-bodee-demo";
const options = { path:"/", secure:true, httpOnly:true, sameSite:"lax" as const, maxAge:86400 * 2 };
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
  return new Response(null,{status:origin===PLAY?204:403,headers:{...headers(origin),
    "Access-Control-Allow-Methods":"POST", "Access-Control-Allow-Headers":"Content-Type"}});
}

export async function POST(req:NextRequest) {
  const origin = req.headers.get("origin");
  const send = (body:object,status=200)=>NextResponse.json(body,{status,headers:headers(origin)});
  const deny = ()=>send({error:"Open your family account to choose a player."},403);
  const unavailable = ()=>send({error:"Couldn’t verify the demo. Reconnect and try again."},503);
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
    if(!await admit(action==="launch"?"demoLaunch":"demo",ip,browser))
      return send({error:"Too many requests. Wait a minute and try again."},429);
    if (!await demoNetwork(ip)) return deny();
    const day=new Date().toISOString().slice(0,10);
    const digest=(date:string)=>createHmac("sha256",key).update(["demo",game,date,browser].join(":")).digest("hex");
    const bucket=digest(day);
    const measure=req.headers.get("dnt")!=="1" && req.headers.get("sec-gpc")!=="1";
    const sql=database();
    const columns = (row:Record<string,unknown>) => ({
      started:row.started===true, left:Number(row.left_ms)
    });
    if(action==="check"){
      const [row]=await sql`SELECT started_at IS NOT NULL AS started,
        CASE WHEN completed THEN 0 ELSE greatest(0,ceil(300000 - extract(epoch from (now()-started_at))*1000))::int END AS left_ms
        FROM bodee_stats.game_demos WHERE day=${day} AND game=${game} AND bucket=${bucket}`;
      const result=send(row?.started?columns(row):{started:false,left:300000});
      if(fresh) result.cookies.set(BROWSER,browser,options);
      return result;
    }
    if(action==="launch"){
      const receipt=randomUUID().replace(/^(.{14})..../,(_,prefix)=>prefix+"8ded");
      const [row]=await sql`WITH cleanup AS (
        DELETE FROM bodee_stats.game_demos WHERE receipt IN (
          SELECT receipt FROM bodee_stats.game_demos WHERE day < ${day}::date-95 LIMIT 64 FOR UPDATE SKIP LOCKED
        )
      )
      INSERT INTO bodee_stats.game_demos AS d(day,game,bucket,receipt,measure)
      VALUES (${day},${game},${bucket},${receipt}::uuid,${measure})
      ON CONFLICT(day,game,bucket) DO UPDATE SET issued_at=now(),measure=d.measure AND excluded.measure
        WHERE NOT d.completed AND (d.started_at IS NULL OR d.started_at>now()-interval '5 minutes')
      RETURNING receipt`;
      if(!row) return send({ended:true},410);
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
    }
    const yesterday=digest(new Date(Date.now()-86400000).toISOString().slice(0,10));
    // Atomic first field entry. A reload, concurrent tab or course change uses
    // the original timestamp. A launch just before midnight can still finish.
    const [row]=await sql`UPDATE bodee_stats.game_demos SET
      started_at=CASE WHEN ${action}='begin' THEN coalesce(started_at,now()) ELSE started_at END,
      completed=completed OR (started_at IS NOT NULL AND now()>=started_at+interval '298 seconds' AND ${action}='complete'),
      measure=measure AND ${measure}
      WHERE receipt=${id}::uuid AND game=${game} AND bucket IN (${bucket},${yesterday})
        AND issued_at>now()-interval '25 minutes'
      RETURNING started_at IS NOT NULL AS started,measure,completed,
        greatest(0,ceil(300000 - extract(epoch from (now()-started_at))*1000))::int AS left_ms`;
    if (!row) return deny();
    if (row.completed || (row.started && Number(row.left_ms)<=0)) return send({ended:true},410);
    const result=send(row.started?columns(row):{started:false,left:300000});
    if(action==="begin" && row.measure) result.cookies.set("__Host-bodee-last-demo",id,{...options,maxAge:1800});
    return result;
  } catch(error) {return error instanceof SyntaxError?deny():unavailable();}
}
