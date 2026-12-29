import { timingSafeEqual } from "node:crypto";
import { admit, boundedBody } from "@/shared/abuse";

const reply = (status:number) => new Response(null,{status,headers:{"Cache-Control":"private, no-store"}});

// Only the BodeeFit server can reserve units. It sends a daily network digest,
// never a prompt, workout, student name, credential or raw address.
export async function POST(req:Request) {
  const key = process.env.BODEE_FIT_QUOTA_TOKEN?.trim();
  if (!key || key.length < 32) return reply(503);
  const token = Buffer.from(req.headers.get("authorization") || "");
  const expected = Buffer.from("Bearer "+key);
  if (token.length !== expected.length || !timingSafeEqual(token,expected)) return reply(403);
  const body = await boundedBody(req,300);
  if (!body) return reply(400);
  try {
    const {feature,tag,units} = JSON.parse(body);
    if (typeof tag !== "string" || !/^[a-f0-9]{64}$/.test(tag) ||
        !Number.isInteger(units) || units < 1 ||
        !(feature === "fitVoice" && units <= 1000 || feature === "fitPlan" && units === 1)) return reply(400);
    return reply(await admit(feature, tag, tag, units) ? 204 : 429);
  } catch (error) { return reply(error instanceof SyntaxError ? 400 : 503); }
}
