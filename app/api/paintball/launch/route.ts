import { currentUser } from "@clerk/nextjs/server";
import { gameOrigin, invitedParent, paintballPass } from "@/shared/paintball-access";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: Request) {
  const key = process.env.PAINTBALL_LAUNCH_KEY;
  const invited = process.env.PAINTBALL_PREVIEW_INVITES;
  const origin = gameOrigin(process.env.PAINTBALL_GAME_ORIGIN);
  if (!origin || !key || key.length < 32 || !invited?.trim()) return new Response(null, { status: 503, headers });
  if (request.headers.get("origin") !== BOOKS_ORIGIN)
    return new Response(null, { status: 403, headers });
  const parent = await currentUser();
  if (!parent) return new Response(null, { status: 401, headers });
  if (!invitedParent(parent, invited, key, process.env)) return new Response(null, { status: 403, headers });
  if (new URL(request.url).searchParams.get("mode") === "lan") {
    return Response.json({ pass: paintballPass(key, "lan"), action: origin + "/family-paintball/lan/find" }, { headers });
  }
  return Response.json({ pass: paintballPass(key), action: origin + "/family-paintball/start" }, { headers });
}
