import { timingSafeEqual } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { configured, deliverBatch } from "@/shared/parent-updates";

export const maxDuration=120;
// Leave the external schedule disconnected until the sender is verified.
export async function GET(req:Request) {
  const reply=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
  if(!configured()) return reply(404);
  const expected=Buffer.from("Bearer "+process.env.CRON_SECRET);
  const actual=Buffer.from(req.headers.get("authorization")??"");
  if(expected.length!==actual.length || !timingSafeEqual(expected,actual)) return reply(403);
  try {
    const clerk=await clerkClient();
    await deliverBatch(async userId=>{
      const user=await clerk.users.getUser(userId);
      const email=user.primaryEmailAddress;
      if(!user.banned && !user.locked && email?.verification?.status==="verified") return email.emailAddress;
    });
    return reply(204);
  } catch {return reply(503);}
}
