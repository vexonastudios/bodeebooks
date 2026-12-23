import { createHmac, randomUUID } from "node:crypto";
import { currentUser } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { cloudApi, CloudApiError } from "@/app/guard/dashboard/cloud-api";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";
import { invitedParent } from "@/shared/paintball-access";

const PLAY = "https://play.bodeebooks.com";
const COOKIE = "__Host-bodee-game-profile";
const GAMES = {
  "family-paintball": { ledger: "family-paintball-showdown", secret: "PAINTBALL_LAUNCH_KEY", origin: "PAINTBALL_GAME_ORIGIN" },
  "tank-battle": { ledger: "tank-battle", secret: "TANK_BATTLE_LAUNCH_KEY", origin: "TANK_BATTLE_GAME_ORIGIN" },
} as const;
type Grant = { id: string; availableSeconds: number; remainingSeconds: number };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const cookie = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
const isEnabled = () => process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true";
const headers = (origin: string | null) => ({
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "Vary": "Origin",
  ...(origin === PLAY ? { "Access-Control-Allow-Origin": PLAY, "Access-Control-Allow-Credentials": "true" } : {}),
});

async function parent() {
  const user = await currentUser();
  const key = process.env.PAINTBALL_LAUNCH_KEY;
  const invites = process.env.PAINTBALL_PREVIEW_INVITES;
  if (!user) throw new CloudApiError("Ask a parent to sign in first.", 401);
  if (!key || !invites || !invitedParent(user, invites, key, process.env))
    throw new CloudApiError("This parent is not on the private preview guest list.", 403);
}

async function child<T>(credential: string | undefined, body: object): Promise<T> {
  if (!credential) throw new CloudApiError("Ask a parent to choose your profile first.", 401);
  const base = new URL(process.env.BODEEGUARD_COMMERCIAL_API_URL || "");
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) throw new Error();
  const response = await fetch(base.href.replace(/\/$/, "") + "/v1/cloud/games/browser", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
    headers: { Authorization: "Bearer " + credential, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!result) throw new CloudApiError("BodeeGuard returned no game status.", 503);
  if (!response.ok) throw new CloudApiError(response.status < 500 && typeof result.error === "string" ?
    result.error.slice(0, 240) : "BodeeGuard is temporarily unavailable.", response.status);
  return result;
}

export async function OPTIONS(request: NextRequest) {
  if (!isEnabled() || request.headers.get("origin") !== PLAY ||
      request.headers.get("access-control-request-method") !== "POST") return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { ...headers(PLAY), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" } });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const send = (data: object, status = 200) => NextResponse.json(data, { status, headers: headers(origin) });
  if (!isEnabled()) return send({ error: "Family profiles are not enabled." }, 404);
  if (![BOOKS_ORIGIN, PLAY].includes(origin ?? "") || !request.headers.get("content-type")?.startsWith("application/json"))
    return send({ error: "Open Family Games to continue." }, 403);
  let action: string | undefined;
  try {
    const raw = await request.text();
    if (raw.length > 1024) return send({ error: "Invalid request." }, 400);
    const input = JSON.parse(raw);
    action = input?.action;
    if (!action || !["status", "profiles", "pair", "forget", "start", "renew", "finish"].includes(action))
      return send({ error: "Choose a supported action." }, 400);
    if ((origin === PLAY) !== (action === "renew" || action === "finish"))
      return send({ error: "Open Family Games to continue." }, 403);
    const paired = request.cookies.get(COOKIE)?.value;
    if (action === "profiles") {
      await parent();
      return send(await cloudApi<object>("/games/browser-profiles", { method: "POST", body: "{}" }));
    }
    if (action === "pair") {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return send({ error: "Choose a child profile." }, 400);
      await parent();
      const result = await cloudApi<{ credential: string; expiresIn: number }>("/games/browser-pair", {
        method: "POST", body: JSON.stringify({ studentId: input.studentId, previous: paired }),
      });
      const response = send({ paired: true });
      response.cookies.set(COOKIE, result.credential, { ...cookie, maxAge: result.expiresIn });
      return response;
    }
    if (action === "status" && !paired) return send({ profile: null });
    if (action === "status") return send(await child<object>(paired, { action }));
    if (action === "forget") {
      if (paired) try { await child(paired, { action }); } catch (error) {
        if (!(error instanceof CloudApiError) || error.status !== 401) throw error;
      }
      const response = send({ forgotten: true });
      response.cookies.set(COOKIE, "", { ...cookie, maxAge: 0 });
      return response;
    }
    const game = typeof input.game === "string" && Object.hasOwn(GAMES, input.game) ? GAMES[input.game as keyof typeof GAMES] : null;
    if (!game || (action !== "start" && (typeof input.id !== "string" || !uuid.test(input.id))))
      return send({ error: "Choose Paintball or Tank Battle." }, 400);
    if (action !== "start") return send(await child<object>(paired, { action, gameKey: game.ledger, id: input.id }));
    const key = process.env[game.secret];
    if (!key || key.length < 32 || process.env[game.origin] !== PLAY)
      return send({ error: "This game’s family preview is not configured." }, 503);
    const grant = await child<Grant>(paired, { action, gameKey: game.ledger, id: randomUUID() });
    const signed = `browser-launch.${Math.floor(Date.now() / 1000) + 60}.${grant.id.replaceAll("-", "")}`;
    return send({
      pass: signed + "." + createHmac("sha256", key).update(signed).digest("hex"),
      action: PLAY + "/" + input.game + "/start",
    });
  } catch (error) {
    if (error instanceof SyntaxError) return send({ error: "Invalid request." }, 400);
    if (error instanceof CloudApiError) {
      const response = send({ error: "BodeeGuard: " + error.message }, error.status);
      if (origin === BOOKS_ORIGIN && error.status === 401 && (action === "status" || action === "start"))
        response.cookies.set(COOKIE, "", { ...cookie, maxAge: 0 });
      return response;
    }
    return send({ error: "BodeeGuard could not be reached. Try again shortly." }, 503);
  }
}
