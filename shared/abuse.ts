import { fitBudgets } from "./fit-budgets";
import { createHmac } from "node:crypto";
import { database } from "./stats-db";

// Network ceilings leave room for multiple children behind one router.
// The second window applies independently to each paired device or address.
export const rules = {
  analytics: [180, 60, 0, 0],
  attribution: [60, 60, 0, 0],
  feedback: [6, 600, 1, 300],
  email: [12, 600, 1, 30],
  emailHour: [45, 3600, 8, 3600],
  progress: [240, 60, 45, 60],
  family: [300, 60, 0, 0],
  demoLookup: [120, 60, 0, 0],
  demoLaunch: [20, 600, 8, 600],
  demo: [240, 60, 60, 60],
  pairing: [60, 60, 0, 0],
  session: [300, 60, 90, 60],
  fitVoice: [40, 60, 240, 86400],
  fitPlan: [3, 60, 12, 86400],
} as const;
export type Feature = keyof typeof rules;
const budgets: Partial<Record<Feature, number>> = fitBudgets;

export function familyFeature(action: unknown, operation: unknown): Feature {
  if (action === "progress" && operation === "save") return "progress";
  if (["renew","finish","bikes-renew","bikes-finish"].includes(String(action))) return "session";
  if (["pair","switch-player","switch-unlock","device-link"].includes(String(action))) return "pairing";
  return "family";
}

export function network(req: Request) {
  return (req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for") || "unknown")
    .split(",")[0].trim();
}

// A private window has no family cookies. After a verified child connection,
// temporarily require family play for this network too. Never use the network
// as proof of identity or change an existing profile's access or allowance.
export async function demoNetwork(ip: string, mark = false) {
  const key = process.env.BODEE_FAMILY_LINK_SECRET;
  if (!key || key.length < 32 || !ip || ip === "unknown") return false;
  const bucket = createHmac("sha256",key).update("demo-family-network-v1:" + ip).digest("hex");
  const sql = database();
  if (mark) {
    await sql`INSERT INTO bodee_stats.guard_windows AS w (bucket,used,expires_at)
      VALUES (${bucket},1,now()+interval '24 hours')
      ON CONFLICT(bucket) DO UPDATE SET expires_at=excluded.expires_at
      WHERE w.expires_at < now()+interval '23 hours 55 minutes'`;
    return false;
  }
  const [row] = await sql`SELECT NOT EXISTS (SELECT 1 FROM bodee_stats.guard_windows
    WHERE bucket=${bucket} AND expires_at>now()) AS eligible`;
  return row?.eligible === true;
}

// Bound the amount of work sent to Postgres during a burst. Each runtime
// keeps a small fixed-size cache. Persistent limits still protect launches.
const bursts=new Map<string,{minute:number;count:number}>();
export function allowBurst(net:string,action:string) {
  const minute=Math.floor(Date.now()/60000);
  const name=net+(action==="watch"?":watch":":setup");
  const limit=action==="watch"?90:60;
  const slot=bursts.get(name);
  if(slot && slot.minute===minute) return ++slot.count<=limit;
  if(bursts.size>=4096) bursts.delete(bursts.keys().next().value!);
  bursts.set(name,{minute,count:1});
  return true;
}

// Shed new guest requests locally before they can queue up behind slow SQL.
// No family operation, game heartbeat or completion uses this allowance.
let pendingGuests=0, coolingUntil=0;
export async function guestSetup<T>(work:()=>Promise<T>):Promise<T|null> {
  if(pendingGuests>=16 || Date.now()<coolingUntil) return null;
  const start=Date.now();
  pendingGuests++;
  try {
    return await work();
  } catch(error) {
    coolingUntil=Date.now()+3000;
    throw error;
  } finally {
    pendingGuests--;
    if(Date.now()-start>1500) coolingUntil=Date.now()+3000;
  }
}

// Only a keyed digest reaches storage. A short network claim limits cookie
// resets. The longer browser marker has no ID and survives deletion of stats.
export async function guestState(browser:string|undefined,ip:string,used:boolean) {
  const key=process.env.BODEE_FAMILY_LINK_SECRET;
  if(!key || key.length<32 || !ip || ip==="unknown") throw Error("Demo unavailable");
  const digest=(v:string)=>createHmac("sha256",key).update(v).digest("hex");
  const bucket=browser && /^[a-f0-9]{64}$/.test(browser)?digest("guest-trial-v2:"+browser):"";
  const net=digest("guest-network-v2:"+ip);
  const family=digest("demo-family-network-v1:"+ip);
  const sql=database();
  const [row]=await sql`SELECT d.started_at IS NOT NULL AS started,
    EXISTS(SELECT FROM bodee_stats.guard_windows WHERE bucket=${family} AND expires_at>now()) AS protected,
    CASE WHEN d.started_at IS NOT NULL OR d.issued_at>now()-interval '25 minutes' THEN NULL
      WHEN c.paused THEN 'paused' WHEN c.occupied>=c.max_slots THEN 'busy' END AS hold,
    CASE WHEN d.completed OR coalesce(n.trial_tag<>${bucket},false) THEN 0
      WHEN d.started_at IS NULL THEN CASE WHEN ${used}::boolean THEN 0 ELSE 300000 END
      ELSE greatest(0,ceil(300000 - extract(epoch from (now()-d.started_at))*1000))::int END AS left_ms
    FROM bodee_stats.demo_capacity c
    LEFT JOIN bodee_stats.game_demos d ON d.bucket=${bucket}
    LEFT JOIN bodee_stats.guest_networks n ON n.network_tag=${net} AND n.expires_at>now()`;
  if(!row || !Number.isInteger(row.left_ms)) throw Error("Demo unavailable");
  return {started:row.started===true,left:Number(row.left_ms),protected:row.protected===true,
    hold:row.hold==="paused" || row.hold==="busy" ? String(row.hold) : undefined};
}

// Enforce a fixed window using one atomic upsert. Use distinct HMAC namespaces
// per purpose and period. Neither addresses nor credentials enter SQL or logs.
export async function admit(feature: Feature, ip: string, subject = "", units = 1) {
  const secret = process.env.ADMIN_PASSWORD ?? "";
  if (!secret) throw new Error("Request limits unavailable");
  const [burst, seconds, cap, period] = rules[feature];
  const now = Math.floor(Date.now()/1000);
  const day = Math.floor(now/86400);
  function key(kind:string, id:string, length:number) {
    return createHmac("sha256",secret)
      .update(JSON.stringify(["limits-v1",feature,kind,Math.floor(now/length),id])).digest("hex");
  }
  const until = (length:number) => now - now % length + length;
  const useSecond = Boolean(cap && subject);
  const daily = budgets[feature] ?? 0;
  const sql = database();
  const [result] = await sql`
    WITH network_limit AS (
      INSERT INTO bodee_stats.guard_windows AS w VALUES
        (${key("network",ip,seconds)},1,to_timestamp(${until(seconds)}))
      ON CONFLICT(bucket) DO UPDATE SET used=w.used+1 WHERE w.used < ${burst} RETURNING 1
    ), subject_limit AS (
      INSERT INTO bodee_stats.guard_windows AS w
        SELECT ${key("subject",subject,period || 60)},1,to_timestamp(${until(period || 60)})
        FROM network_limit WHERE ${useSecond}::boolean
      ON CONFLICT(bucket) DO UPDATE SET used=w.used+1 WHERE w.used < ${cap} RETURNING 1
    ), eligible AS (
      SELECT 1 FROM network_limit WHERE NOT ${useSecond}::boolean OR EXISTS (SELECT FROM subject_limit)
    ), budget AS (
      INSERT INTO bodee_stats.guard_windows AS w
        SELECT ${key("budget","global",86400)},${units}::int,to_timestamp(${until(86400)})
        FROM eligible WHERE ${daily}::int >= ${units}::int
      ON CONFLICT(bucket) DO UPDATE SET used=w.used+excluded.used
        WHERE w.used + excluded.used <= ${daily} RETURNING 1
    ), decision AS (
      SELECT EXISTS(SELECT FROM eligible) AND
        (${daily}::int = 0 OR EXISTS(SELECT FROM budget)) AS ok
    ), record AS (
      INSERT INTO bodee_stats.guard_totals AS t(day,feature,allowed,blocked,units)
        SELECT date '1970-01-01' + ${day}::int,${feature},ok::int,(NOT ok)::int,
          CASE WHEN ok THEN ${units}::int ELSE 0 END FROM decision
      ON CONFLICT(day,feature) DO UPDATE SET allowed=t.allowed+excluded.allowed,
        blocked=t.blocked+excluded.blocked,units=t.units+excluded.units,updated_at=now()
    ), cleanup AS (
      DELETE FROM bodee_stats.guard_windows WHERE bucket IN (
        SELECT bucket FROM bodee_stats.guard_windows WHERE expires_at < now()-interval '5 minutes'
        ORDER BY expires_at LIMIT 32 FOR UPDATE SKIP LOCKED
      )
    )
    SELECT ok FROM decision`;
  return result.ok === true;
}

// Count bytes on the stream too, even with no Content-Length.
export async function boundedBody(req:Request, max:number) {
  if (Number(req.headers.get("content-length")) > max) return null;
  const reader = req.body?.getReader();
  if (!reader) return "";
  let bytes = 0, text = "";
  const decoder = new TextDecoder();
  for (;;) {
    const {done,value} = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > max) { await reader.cancel(); return null; }
    text += decoder.decode(value,{stream:true});
  }
}
