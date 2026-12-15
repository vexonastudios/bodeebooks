import { currentUser } from "@clerk/nextjs/server";
import { gameOrigin, tankBattlePass } from "@/shared/tank-battle-access";
import { invitedParent } from "@/shared/paintball-access";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: Request) {
  const key = process.env.TANK_BATTLE_LAUNCH_KEY;
  // Both games use the same verified parent and guest list on Bodee Books.
  // Only the dedicated Tank Battle key signs a game pass.
  const invited = process.env.PAINTBALL_PREVIEW_INVITES;
  const inviteKey = process.env.PAINTBALL_LAUNCH_KEY;
  const origin = gameOrigin(process.env.TANK_BATTLE_GAME_ORIGIN);
  if (!origin || !key || key.length < 32 || !inviteKey || !invited?.trim()) return new Response(null, { status: 503, headers });
  if (request.headers.get("origin") !== BOOKS_ORIGIN)
    return new Response(null, { status: 403, headers });
  const parent = await currentUser();
  if (!parent) return new Response(null, { status: 401, headers });
  if (!invitedParent(parent, invited, inviteKey, process.env)) return new Response(null, { status: 403, headers });
  if (new URL(request.url).searchParams.get("mode") === "lan") {
    return Response.json({ pass: tankBattlePass(key, "lan"), action: origin + "/tank-battle/lan/find" }, { headers });
  }
  return Response.json({ pass: tankBattlePass(key), action: origin + "/tank-battle/start" }, { headers });
}
