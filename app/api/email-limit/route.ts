import { admit, boundedBody, network } from "@/shared/abuse";
import { BOOKS_ORIGIN, GUARD_ORIGIN } from "@/shared/guard-domain";

function reply(status:number) {
  return new Response(null,{status,headers:{"Cache-Control":"private, no-store"}});
}

// No account lookup. Clerk separately protects calls to its own authentication API.
export async function POST(req:Request) {
  const origin = req.headers.get("origin");
  if ((origin !== GUARD_ORIGIN && origin !== BOOKS_ORIGIN) ||
      req.headers.get("sec-fetch-site") !== "same-origin" ||
      !req.headers.get("content-type")?.startsWith("application/json")) return reply(403);
  try {
    const body = await boundedBody(req,1024);
    if (!body) return reply(400);
    const {email} = JSON.parse(body) ?? {};
    if (typeof email !== "string" || email.length > 320 || !/^[^@\s]+@[^@\s]+$/.test(email)) return reply(400);
    const address = email.trim().toLowerCase();
    const ip = network(req);
    if (!await admit("email",ip,address) || !await admit("emailHour",ip,address)) return reply(429);
    return reply(204);
  } catch (error) { return reply(error instanceof SyntaxError ? 400 : 503); }
}
