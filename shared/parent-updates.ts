import { createHmac } from "node:crypto";
import { emailLayout } from "./emailLayout";
import { database } from "./stats-db";

export const notice = "books-games-pe-guard-2026-12";
export const messages = [
  [0, "Welcome to BodeeBooks", "Try your first game", "Choose a player and a daily game limit. You can use a parent PIN to switch players on a shared device.", "https://games.bodeebooks.com/"],
  [3, "A story for your next drive", "Find an audiobook", "Listen to one chapter together and ask everyone what they think happens next.", "https://www.bodeebooks.com/books/"],
  [7, "Set up a second device", "Open family settings", "Open Family on the other device and request a device code. Approve it from your phone so each browser remembers the right player.", "https://www.bodeebooks.com/family/"],
  [14, "Time for a movement break", "Try BodeeFit", "Choose a routine for your space and equipment. PE leaves your family's game minutes untouched.", "https://fit.bodeebooks.com/"],
  [28, "A calmer school day with BodeeGuard", "Explore BodeeGuard", "Choose which apps open during lessons on your children's Windows computers. BodeeGuard is optional. Your free BodeeBooks account works without a subscription.", "https://www.bodeebooks.com/guard/"],
] as const;

export function addressKey(email:string) {
  const key=process.env.BODEE_FAMILY_LINK_SECRET;
  if(!key || key.length<32 || !email.trim()) throw Error("Email verification unavailable");
  return createHmac("sha256",key).update("updates-v1:"+email.trim().toLowerCase()).digest("hex");
}

// Only invoked after the authenticated account service confirms a new opt-in.
// An address change, a later preference write or a lost membership breaks the binding.
export async function bindConsent(userId:string, email:string) {
  const key=addressKey(email);
  const result=await database()`INSERT INTO bodee_stats.update_consent AS c(household_id,user_id,changed_at,address_key)
    SELECT u.household_id,u.user_id,u.changed_at,${key} FROM cloud_parent_updates u
    JOIN commercial_households h ON h.id=u.household_id
    JOIN commercial_household_members m ON m.household_id=u.household_id AND m.clerk_user_id=u.user_id
    WHERE u.user_id=${userId} AND u.subscribed AND u.notice=${notice} AND m.role='owner'
      AND h.clerk_organization_id='clerk-user:'||u.user_id AND u.changed_at BETWEEN now()-interval '1 minute' AND now()+interval '10 seconds'
      AND NOT EXISTS(SELECT 1 FROM bodee_stats.update_suppression WHERE address_key=${key})
    ON CONFLICT(household_id,user_id) DO UPDATE SET changed_at=excluded.changed_at,address_key=excluded.address_key,
      token=CASE WHEN c.address_key=excluded.address_key THEN c.token ELSE gen_random_uuid() END
    WHERE c.changed_at<=excluded.changed_at RETURNING 1`;
  return result.length===1;
}

export async function stopUpdates(token:string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token)) return false;
  await database()`UPDATE cloud_parent_updates u SET subscribed=false,changed_at=now()
    FROM bodee_stats.update_consent c WHERE c.token=${token}::uuid AND u.household_id=c.household_id
      AND u.user_id=c.user_id AND u.changed_at=c.changed_at AND u.subscribed`;
  return true;
}

export function draft(step:number,token:string,footer:string) {
  const entry=messages.find(m=>m[0]===step);
  if(!entry || !footer.trim()) throw Error("Missing update details");
  const [,subject,action,copy,url]=entry;
  const stop="https://www.bodeebooks.com/api/parent-updates/unsubscribe/?token="+encodeURIComponent(token);
  const html=emailLayout({
    label:"Family updates",title:subject,preview:copy,copy,action:{label:action,url},
    reason:"You chose to receive BodeeBooks updates from Vexona Studios.",
    unsubscribe:{url:stop,address:footer.trim()}
  });
  return {subject, html, text:[copy,action+" — "+url,"You chose BodeeBooks updates from Vexona Studios.",
    "Unsubscribe — "+stop,"Vexona Studios · "+footer.trim()].join("\n\n"),
    headers:{"List-Unsubscribe":"<"+stop+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}};
}

export function configured() {
  const env=process.env;
  return env.BODEE_PARENT_DELIVERY==="enabled" && !!env.BODEE_MAIL_FOOTER?.trim() &&
    !!env.RESEND_API_KEY && !!env.BODEE_RESEND_WEBHOOK_SECRET && !!env.CLERK_SECRET_KEY &&
    (env.CRON_SECRET?.length??0)>=32 && (env.BODEE_FAMILY_LINK_SECRET?.length??0)>=32;
}

export async function deliverBatch(verified:(userId:string)=>Promise<string|undefined>) {
  if(!configured()) return 0;
  const sql=database();
  // No historical catch-up. At most one message per consent per scheduled day.
  const due=await sql`SELECT c.token,c.user_id,c.address_key,
      floor(extract(epoch FROM now()-c.changed_at)/86400)::int AS step
    FROM bodee_stats.update_consent c JOIN cloud_parent_updates u USING(household_id,user_id,changed_at)
    JOIN commercial_household_members m ON m.household_id=u.household_id AND m.clerk_user_id=u.user_id
    WHERE u.subscribed AND u.notice=${notice} AND m.role='owner'
      AND floor(extract(epoch FROM now()-c.changed_at)/86400) IN (0,3,7,14,28)
      AND NOT EXISTS(SELECT 1 FROM bodee_stats.update_suppression s WHERE s.address_key=c.address_key)
      AND NOT EXISTS(SELECT 1 FROM bodee_stats.update_delivery d WHERE d.token=c.token
        AND d.step=floor(extract(epoch FROM now()-c.changed_at)/86400))
    ORDER BY c.changed_at LIMIT 10`;
  let sent=0;
  for(const row of due) {
    const to=await verified(row.user_id);
    if(!to || addressKey(to)!==row.address_key) continue;
    const message=draft(row.step,row.token,process.env.BODEE_MAIL_FOOTER!);
    const claimed=await sql`INSERT INTO bodee_stats.update_delivery(token,step)
      SELECT c.token,${row.step} FROM bodee_stats.update_consent c
      JOIN cloud_parent_updates u USING(household_id,user_id,changed_at)
      JOIN commercial_household_members m ON m.household_id=u.household_id AND m.clerk_user_id=u.user_id
      WHERE c.token=${row.token}::uuid AND c.address_key=${row.address_key} AND m.role='owner'
        AND u.subscribed AND u.notice=${notice}
        AND floor(extract(epoch FROM now()-c.changed_at)/86400)=${row.step}::int
        AND NOT EXISTS(SELECT 1 FROM bodee_stats.update_suppression s WHERE s.address_key=c.address_key)
      ON CONFLICT DO NOTHING RETURNING 1`;
    if(!claimed.length) continue;
    // Keep uncertain sends claimed. A timeout must never cause a duplicate.
    const res=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(7000),
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.RESEND_API_KEY,
        "Idempotency-Key":"books-"+row.token+"-"+row.step},
      body:JSON.stringify({from:"BodeeBooks Updates <contact@bodeebooks.com>",to:[to],...message})});
    if(!res.ok) throw Error("Delivery unavailable");
    const {id}=await res.json();
    if(typeof id!=="string" || !id) throw Error("Missing delivery receipt");
    await sql`UPDATE bodee_stats.update_delivery SET provider_id=${id} WHERE token=${row.token}::uuid AND step=${row.step}`;
    sent++;
  }
  return sent;
}
