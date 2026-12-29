import { Webhook } from "standardwebhooks";
import { addressKey } from "@/shared/parent-updates";
import { boundedBody } from "@/shared/abuse";
import { database } from "@/shared/stats-db";

export async function POST(req:Request) {
  const reply=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
  const secret=process.env.BODEE_RESEND_WEBHOOK_SECRET;
  if(!secret) return reply(404);
  const raw=await boundedBody(req,65536).catch(()=>null);
  if(!raw) return reply(400);
  let event;
  try {
    event=new Webhook(secret).verify(raw,{
      "webhook-id":req.headers.get("svix-id")??"",
      "webhook-signature":req.headers.get("svix-signature")??"",
      "webhook-timestamp":req.headers.get("svix-timestamp")??""
    }) as {type:string;data?:{to?:string[];email_id?:string}};
  } catch {return reply(401);}
  if(!["email.bounced","email.complained","email.suppressed"].includes(event?.type)) return reply(204);
  const to=event.data?.to;
  if(!Array.isArray(to) || to.length!==1 || typeof to[0]!=="string" || !event.data?.email_id) return reply(400);
  try {
    const key=addressKey(to[0]);
    await database()`WITH stopped AS (
        INSERT INTO bodee_stats.update_suppression(address_key) VALUES(${key})
        ON CONFLICT(address_key) DO UPDATE SET stopped_at=now() RETURNING address_key
      ) UPDATE cloud_parent_updates u SET subscribed=false,changed_at=now()
        FROM bodee_stats.update_consent c JOIN stopped USING(address_key)
        WHERE c.household_id=u.household_id AND c.user_id=u.user_id AND c.changed_at=u.changed_at AND u.subscribed`;
    return reply(204);
  } catch {return reply(503);}
}
