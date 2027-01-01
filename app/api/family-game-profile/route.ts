import { admit, boundedBody, familyFeature, network, demoNetwork, guestState, guestSetup } from "@/shared/abuse";
import { gameTimeChanged } from "../../../shared/family-events.js";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { bindConsent } from "@/shared/parent-updates";
import { database } from "@/shared/stats-db";
import { NextRequest, NextResponse } from "next/server";
import { cloudApi, CloudApiError } from "@/app/guard/dashboard/cloud-api";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";
import { invitedParent, paintballPass } from "@/shared/paintball-access";
import { lobbyURL, type HomeGame } from "@/shared/home-lan";

const PLAY = "https://play.bodeebooks.com";
const HUB = "https://games.bodeebooks.com";
const FIT = "https://fit.bodeebooks.com";
const familyEnabled = () => process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true";
const companion = (origin: string | null) => familyEnabled() && (origin === HUB || origin === FIT);
const COOKIE = "__Host-bodee-game-profile";
// Non-identifying hint used only to suppress analytics, never for authorization.
const PRIVATE = "__Host-bodee-private";
const MANAGED = "__Host-bodee-managed";
const FRESH = "__Host-bodee-refreshed";
const RELEASED = "__Host-bodee-released";
const BROWSER_SECONDS = 400 * 86400;
const GAMES = {
  "family-paintball": { ledger: "family-paintball-showdown", secret: "PAINTBALL_LAUNCH_KEY", origin: "PAINTBALL_GAME_ORIGIN" },
  "tank-battle": { ledger: "tank-battle", secret: "TANK_BATTLE_LAUNCH_KEY", origin: "TANK_BATTLE_GAME_ORIGIN" },
} as const;
// Bikes shares Tank's discovery infrastructure, not its game assets, directory
// namespace or allowance key. Keep the regular browser launch allowlist separate.
const LAN_GAMES = {
  ...GAMES,
  "family-bikes": { ...GAMES["tank-battle"], ledger: "bodee-bikes" },
} as const;
type Grant = { id: string; availableSeconds: number; remainingSeconds: number };
type Pairing = { credential: string; expiresIn: number };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const cookie = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

// A browser can outlive many parent sessions. Compare the actual connection
// against household membership, never an email, nickname or client-supplied ID.
// This is an additional restriction. The game service still authorizes every use.
async function browserConflict(request: NextRequest, credential: string) {
  const { userId } = await auth();
  if (!userId) {
    // A stale Clerk session on a static companion site can look signed out.
    // Only a verified session may identify a parent. This hint can only pause use.
    const pending = request.cookies.getAll().some(({name,value}) =>
      /^__client_uat(?:_|$)/.test(name) && Number(value) > 0);
    return pending ? "check_parent" : undefined;
  }
  const [household, device, secret, ...extra] = credential.split(".");
  if (!uuid.test(household) || !uuid.test(device) || !/^[a-f0-9]{64}$/.test(secret) || extra.length)
    return "choose_player";
  const hash = createHash("sha256").update(secret).digest("hex");
  const [row] = await database()`
    SELECT EXISTS (
      SELECT 1 FROM commercial_household_members m
      WHERE m.household_id = p.household_id AND m.clerk_user_id = ${userId}
    ) AS matches
    FROM cloud_browser_game_profiles p
    WHERE p.household_id = ${household}::uuid AND p.id = ${device}::uuid
      AND p.token_hash = ${hash} AND p.expires_at > now()`;
  if (!row) return "choose_player";
  return row.matches === true ? undefined : "different_family";
}

const guidance = {
  different_family: "This browser is connected to another family. Ask the parent who connected it to disconnect it first.",
  check_parent: "Open your family account to confirm who’s signed in.",
  choose_player: "Choose a child in your family account to reconnect this browser.",
};
function remember(response: NextResponse, { credential, expiresIn }: Pairing) {
  if (!credential || !Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > BROWSER_SECONDS) throw new Error();
  response.cookies.set(COOKIE, credential, { ...cookie, maxAge: expiresIn });
  response.cookies.set(PRIVATE, "1", { ...cookie, httpOnly: false, maxAge: expiresIn });
  response.cookies.set(MANAGED, "1", { ...cookie, maxAge: BROWSER_SECONDS });
  response.cookies.set("__Host-bodee-bike-demo", "", { ...cookie, maxAge: 0 });
  response.cookies.set("__Host-bodee-demo", "", { ...cookie, maxAge: 0 });
  response.cookies.set("__Host-bodee-last-demo", "", { ...cookie, maxAge: 0 });
  response.cookies.set(FRESH, "1", { ...cookie, maxAge: Math.min(86400, expiresIn) });
  response.cookies.set(RELEASED, "", { ...cookie, maxAge: 0 });
  return response;
}
const isEnabled = () => familyEnabled() || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true";
const headers = (origin: string | null) => ({
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "Vary": "Origin",
  ...(origin && (origin === PLAY || companion(origin)) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true" } : {}),
});

async function parent() {
  const user = await currentUser();
  const key = process.env.PAINTBALL_LAUNCH_KEY;
  const invites = process.env.PAINTBALL_PREVIEW_INVITES;
  if (!user) throw new CloudApiError("Ask a parent to sign in first.", 401);
  if (familyEnabled()) {
    if (user.primaryEmailAddress?.verification?.status !== "verified")
      throw new CloudApiError("Verify your parent email address before continuing.", 403);
    return user;
  }
  if (!key || !invites || !invitedParent(user, invites, key, process.env))
    throw new CloudApiError("This parent is not on the private preview guest list.", 403);
}

async function child<T>(credential: string | undefined, body: object, endpoint: "browser" | "browser-link" = "browser"): Promise<T> {
  if (!credential) throw new CloudApiError("Ask a parent to choose your profile first.", 401);
  const base = new URL(process.env.BODEEGUARD_COMMERCIAL_API_URL || "");
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) throw new Error();
  const response = await fetch(base.href.replace(/\/$/, "") + "/v1/cloud/games/" + endpoint, {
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

// Static apps don't mount Clerk. Its middleware can refresh an expired
// parent session on GET, before a single retry of the original denied POST.
// No player, family data or new browser pairing is returned here.
export async function GET(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!companion(origin)) return new Response(null, { status: 403 });
  const { userId } = await auth();
  return new Response(null, { status: userId ? 204 : 401, headers: headers(origin) });
}

export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!isEnabled() || (origin !== PLAY && !companion(origin)) ||
      request.headers.get("access-control-request-method") !== "POST") return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { ...headers(origin), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  let action: string | undefined;
  const send = (data: object, status = 200) => {
    const response = NextResponse.json(data, { status, headers: headers(origin) });
    if (status === 200 && action && ["start", "renew", "finish", "bikes-start", "bikes-renew", "bikes-finish"].includes(action)) {
      gameTimeChanged(response);
    }
    return response;
  };
  if (!isEnabled()) return send({ error: "Family profiles are not enabled." }, 404);
  if ((![BOOKS_ORIGIN, PLAY].includes(origin ?? "") && !companion(origin)) || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return send({ error: "Open Family Games to continue." }, 403);
  try {
    const raw = await boundedBody(request,4096);
    if (!raw) return send({error:"Invalid request."},400);
    if (raw.length > 1024) return send({ error: "Invalid request." }, 400);
    const input = JSON.parse(raw);
    action = input?.action;
    const paired = request.cookies.get(COOKIE)?.value;
    // Public Hub and game-page lookups must not spend a family's request
    // allowance, even when many visitors share a public address.
    const guestLookup = (origin===HUB && action==="player") || (origin===BOOKS_ORIGIN && action==="status");
    if (guestLookup && familyEnabled() &&
        ![COOKIE,PRIVATE,MANAGED,FRESH,"__Host-bodee-link"].some(name=>request.cookies.has(name)) &&
        !request.cookies.getAll().some(c=>/^__client_uat(?:_|$)/.test(c.name) && Number(c.value)>0) &&
        !(await auth()).userId) {
      const ip=network(request);
      const released=request.cookies.get(RELEASED)?.value==="1";
      const empty=(busy=false)=>send({player:null,...(released?{disconnected:true}:{}),...(busy?{demoBusy:true}:{})});
      const status=(allowed:boolean)=>send({profile:null,demoEligible:allowed,disconnected:released});
      return await guestSetup(async()=>{
        if(!await admit("demoLookup",ip))
          return send({error:"Please wait a minute and try again."},429);
        if(origin!==HUB) return status(await demoNetwork(ip));
        const trial=await guestState(request.cookies.get("__Host-bodee-demo")?.value,ip,
          request.cookies.has("__Host-bodee-tried"));
        if(trial.protected || !trial.left) return empty();
        if(trial.hold) return empty(trial.hold==="busy");
        return send({player:null,demoEligible:true,...(trial.started?{demoRunning:true}:{}),
          ...(released?{disconnected:true}:{})});
      // Only capacity pressure merits a retry. Never advertise a trial on a
      // failed lookup, and don't send anonymous clients polling a failed DB.
      }).catch(()=>origin===HUB ? empty() : send({error:"Couldn’t confirm game access. Please check again."},503)) ??
        (origin===HUB ? empty(true) : send({profile:null,demoEligible:false,demoBusy:true,disconnected:released}));
    }
    const feature = familyFeature(action, input?.operation);
    if (!await admit(feature, network(request), paired)) {
      const response = send({error:"Too many requests. Please wait a minute and try again."},429);
      response.headers.set("Retry-After","60");
      return response;
    }
    const progress = familyEnabled() && process.env.BODEE_FAMILY_PROGRESS_ENABLED === "true";
    const guardNetwork = async () => {
      // We already verified a live pairing. A failure here must not break
      // the family's own access. Guest checks fail closed if unavailable.
      if (familyEnabled()) await demoNetwork(network(request),true).catch(()=>false);
    };
    // Keep parent management and closing an outstanding receipt available.
    // A missing/revoked grant can be replaced, an active foreign one cannot.
    const management = origin === BOOKS_ORIGIN && (action === "family" || action === "profiles");
    const childAction = action && ["player", "status", "reader", "progress", "start", "renew", "bikes-start",
      "bikes-renew", "switch-unlock", "switch-player", "lan-find", "lan-prepare", "tutor-launch", "math-practice"].includes(action);
    const managingBrowser = origin === BOOKS_ORIGIN && (action === "pair" || action === "forget");
    const conflict = familyEnabled() && paired && (management || childAction || managingBrowser)
      ? await browserConflict(request, paired) : undefined;
    if (conflict === "different_family") await guardNetwork();
    if (conflict && !management && !(managingBrowser && conflict === "choose_player")) {
      return send({ code: conflict, error: guidance[conflict] }, 403);
    }
    const browserInfo = conflict === "different_family" ? { differentFamily: true } : {};
    // Refresh only after verifying a live child connection. A parent login,
    // progress save, time receipt or switch approval never extends this cookie.
    async function playerResponse(data: object, remembered?: boolean) {
      await guardNetwork();
      const response = send(data);
      if (paired && remembered && !request.cookies.has(FRESH)) {
        remember(response, { credential: paired, expiresIn: BROWSER_SECONDS });
      }
      return response;
    }
    if (progress && origin === BOOKS_ORIGIN && action === "device-link") {
      const key = process.env.BODEE_FAMILY_LINK_SECRET;
      if (!key || key.length < 32) return send({ error: "Device connections are unavailable." }, 404);
      if (await currentUser()) return send({ error: "Sign out before connecting this browser." }, 409);
      if (paired) {
        try {
          await child(paired, { action: "status" });
          return send({ error: "Already connected. Ask a parent to change players." }, 409);
        } catch (e) { if (!(e instanceof CloudApiError) || e.status !== 401) throw e; }
      }
      const name = "__Host-bodee-link";
      if (input.operation === "request") {
        const existing = request.cookies.get(name)?.value;
        const proof = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : randomBytes(32).toString("hex");
        // Only the trusted server sets this expiring quota tag. Never forward a client address.
        const network = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
        const bucket = createHmac("sha256",key).update("device-quota:" + Math.floor(Date.now()/300000) + ":" + network).digest("hex");
        const result = await child<{code: string; expiresAt: string}>(key, { operation: "request", proof, bucket }, "browser-link");
        const response = send({ code: result.code, expiresAt: result.expiresAt });
        response.cookies.set(name, proof, { ...cookie, maxAge: 300 });
        return response;
      }
      const proof = request.cookies.get(name)?.value;
      if (input.operation !== "claim" || !proof || !/^[a-f0-9]{64}$/.test(proof) ||
        typeof input.confirmation !== "string" || !/^\d{6}$/.test(input.confirmation))
        return send({ error: "Request a code here, then enter the confirmation from your parent." }, 400);
      const link = await child<Pairing>(key, { operation: "claim", proof, confirmation: input.confirmation }, "browser-link");
      const response = send({ paired: true });
      response.cookies.set(name, "", { ...cookie, maxAge: 0 });
      await guardNetwork();
      remember(response, link);
      gameTimeChanged(response);
      return response;
    }
    if (progress && action === "progress") {
      const area = origin === HUB ? "games" : origin === FIT ? "fit" : origin === BOOKS_ORIGIN ? "books" : null;
      if (!area || input.area !== area) return send({ error: "Open the matching family activity." }, 403);
      if (!paired) return send({ enabled: false });
      const { playerKey, operation, item, amount, revision, version, elapsed } = input;
      if (typeof playerKey !== "string" || !/^[a-f0-9]{32}$/.test(playerKey) || !["read", "save"].includes(operation))
        return send({ error: "Reopen this activity." }, 400);
      if (area === "books" && (typeof item !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(item)))
        return send({ error: "Choose an audiobook." }, 400);
      const result = await child<{ enabled: boolean; version?: number; amount?: number; revision?: number;
        games?: {key:string;name:string;sessions:number;seconds:number;week:number;best?:number;unit?:string}[];
        entries?: { item: string; amount: number; savedAt: string }[] }>(paired,
        { action, operation, playerKey, area, item, amount, revision, version, elapsed,
          ...(area === "games" && operation === "read" && input.summary === true ? {summary:true} : {}) });
      if (!result.enabled) return send({ enabled: false });
      return send({ enabled: true, version: result.version, amount: result.amount, revision: result.revision,
        games: result.games?.map(({key,name,sessions,seconds,week,best,unit})=>({key,name,sessions,seconds,week,best,unit})),
        entries: result.entries?.map(({ item, amount, savedAt }) => ({ item, amount, savedAt })) });
    }
    if (origin === BOOKS_ORIGIN && familyEnabled() && action === "reader") {
      if (!paired) return send({ player: null });
      const result = await child<{ playerKey: string; remembered?: boolean }>(paired, { action: "status" });
      if (!/^[a-f0-9]{32}$/.test(result.playerKey)) throw new Error();
      return playerResponse({ player: { key: result.playerKey, progress } }, result.remembered);
    }
    // Companion sites get one nickname and an opaque local-save namespace.
    // They never dispatch a parent request, list siblings or receive a pairing.
    if (companion(origin)) {
      if (action === "player") {
        if (!paired) {
          if (request.cookies.has(PRIVATE) || request.cookies.has(MANAGED)) return send({error:"Ask a parent to reconnect this browser."},401);
          const released = request.cookies.get(RELEASED)?.value === "1";
          return send({ player: null, ...(released ? { disconnected: true } : {}) });
        }
        const extras = progress && origin === HUB && process.env.BODEE_GAME_EXTRAS_ENABLED === "true";
        const { profile, playerKey, orchardOutfit, remembered } = await child<{ profile: { name: string; allowed: boolean; remainingSeconds: number };
          playerKey: string; orchardOutfit?: boolean; remembered?: boolean }>(paired, { action: "status", ...(extras ? { includeExtras: true } : {}) });
        if (!/^[a-f0-9]{32}$/.test(playerKey)) throw new Error();
        return playerResponse({ player: { key: playerKey, name: profile.name, ...(progress ? { progress: true } : {}), ...(origin === HUB ?
          { remainingSeconds: profile.remainingSeconds, allowed: profile.allowed, ...(extras && orchardOutfit === true ? { orchardOutfit: true } : {}) } : {}) } }, remembered);
      }
      if (origin !== HUB || !action || !["start", "renew", "finish"].includes(action))
        return send({ error: "Open the family account to continue." }, 403);
      if (action !== "start" && (typeof input.id !== "string" || !uuid.test(input.id)))
        return send({ error: "Invalid game session." }, 400);
      if (action === "start" && (typeof input.playerKey !== "string" || !/^[a-f0-9]{32}$/.test(input.playerKey)))
        return send({ error: "Reopen the game for this player." }, 400);
      const grant = await child<Grant>(paired, { action, gameKey: "game-hub",
        ...(action === "start" ? { id: randomUUID(), playerKey: input.playerKey,
          ...(progress && typeof input.title === "string" && /^[a-z0-9-]{1,32}$/.test(input.title) ? {title:input.title} : {}) } : { id: input.id }) });
      if (action === "start") await guardNetwork();
      return send(action === "finish" ? { finished: true } : { id: grant.id, remainingSeconds: grant.remainingSeconds, availableSeconds: grant.availableSeconds });
    }
    if (origin === BOOKS_ORIGIN && action === "family" && familyEnabled()) {
      const account=await parent();
      const { operation, studentId, revision, name, dailyMinutes, timeZone, enabled, remove, notice, code, deviceId } = input;
      // A label can help the original parent find this browser on another
      // device. Never accept it as proof of ownership or return the full ID.
      const browserLabel = paired && (conflict === "different_family" || !conflict)
        ? paired.split(".")[1]?.slice(0, 8).toUpperCase() : undefined;
      if (operation === "browser-help") {
        if (conflict !== "different_family" || !browserLabel || input.browserLabel !== browserLabel)
          return send({ error: "This connection has changed. Check again before requesting help." }, 409);
        const email = account?.primaryEmailAddress?.emailAddress;
        if (!email) return send({ error: "Verify your email before requesting help." }, 403);
        if (!await admit("feedback", network(request), "browser-help:" + browserLabel))
          return send({ error: "Please wait a few minutes before requesting help again." }, 429);
        const requestDetails = {
          source: "BodeeBooks Family", type: "Browser connection", name: "Signed-in parent", email,
          message: "Help me identify or disconnect Browser " + browserLabel +
            ". Verify the original family’s approval before making any changes.",
          receivedAt: new Date().toISOString(),
        };
        await database()`INSERT INTO bodee_stats.feedback (details) VALUES (${JSON.stringify(requestDetails)}::jsonb)`;
        return send({ requested: true });
      }
      if (!progress && !["read", "add", "minutes"].includes(operation)) return send({error:"Feature not enabled."}, 404);
      const family = await cloudApi<{options?: {pairing:boolean;updates?:boolean}}>("/games/family-account", {
        method: "POST", body: JSON.stringify({ operation, studentId, revision, name, dailyMinutes, timeZone, enabled, remove, notice, code, deviceId,
          ...(progress && operation === "add" && input.sync === true ? {sync:true, syncRevision:input.syncRevision} : {}) }),
      });
      if (operation==="updates" && enabled===true && family.options?.updates===true) {
        const address=account?.primaryEmailAddress?.emailAddress;
        if (!address || !await bindConsent(account.id,address)) {
          await cloudApi("/games/family-account",{method:"POST",body:JSON.stringify({operation,enabled:false,notice})});
          return send({error:"Couldn’t enroll this address. You can continue without emails."},409);
        }
      }
      if (!progress) delete family.options;
      if (family.options && (process.env.BODEE_FAMILY_LINK_SECRET?.length ?? 0) < 32) family.options.pairing = false;
      // Only a current pairing verified for this parent can offer a local disconnect.
      const result = send({ ...family, ...browserInfo, browserLabel, connectedHere: !!paired && !conflict });
      if (["sync", "disconnect", "minutes", "add"].includes(operation)) gameTimeChanged(result);
      return result;
    }
    if (origin === BOOKS_ORIGIN && familyEnabled() && action === "tutor-plan") {
      await parent();
      if (!["read", "checkout", "manage"].includes(input.operation))
        return send({ error: "Choose a plan option." }, 400);
      const result = await cloudApi<{ url?: string }>("/games/tutor-plan", {
        method: "POST", body: JSON.stringify({ operation: input.operation }),
      });
      if (input.operation !== "read") {
        const url = new URL(result.url ?? "");
        const host = input.operation === "checkout" ? "https://checkout.stripe.com" : "https://billing.stripe.com";
        if (url.origin !== host || url.username || url.password) throw new Error();
        return send({ url: url.href });
      }
      return send(result);
    }
    if (origin === BOOKS_ORIGIN && familyEnabled() && (action === "tutor-launch" || action === "math-practice")) {
      const { ticket } = await child<{ ticket: string }>(paired, { action });
      if (!ticket) throw new Error();
      return send({ ticket });
    }
    if (!action || !["status", "profiles", "pair", "switch-unlock", "switch-player", "forget", "start", "renew", "finish", "lan-find", "lan-prepare", "bikes-start", "bikes-renew", "bikes-finish"].includes(action))
      return send({ error: "Choose a supported action." }, 400);
    if ((origin === PLAY) !== (action === "renew" || action === "finish"))
      return send({ error: "Open Family Games to continue." }, 403);
    if (action.startsWith("bikes-")) {
      if (typeof input.id !== "string" || !uuid.test(input.id)) return send({ error: "Invalid race session." }, 400);
      const result = await child<object>(paired, { action: action.slice(6), id: input.id, gameKey: "bodee-bikes" });
      if (action === "bikes-start") await guardNetwork();
      return send(result);
    }
    if (action === "profiles") {
      await parent();
      const profiles = await cloudApi<object>("/games/browser-profiles", { method: "POST", body: "{}" });
      return send({ ...profiles, ...browserInfo });
    }
    if (action === "switch-unlock") {
      if (typeof input.value !== "string" || !(/^[0-9]{4}$/.test(input.value) || (input.value.length >= 6 && input.value.length <= 64)))
        return send({ error: "Enter your Family Games PIN or BodeeGuard parent password." }, 400);
      const result = await child<{ token: string; profiles: { id: string; name: string }[] }>(paired, { action, value: input.value });
      return send({ token: result.token, profiles: result.profiles.map(({ id, name }) => ({ id, name })) });
    }
    if (action === "pair" || action === "switch-player") {
      if (typeof input.studentId !== "string" || !uuid.test(input.studentId)) return send({ error: "Choose a child profile." }, 400);
      let result: Pairing;
      if (action === "pair") {
        await parent();
        if (input.pin !== undefined && input.pin !== null && (typeof input.pin !== "string" || !/^[0-9]{4}$/.test(input.pin)))
          return send({ error: "Choose a four-digit Family Games PIN." }, 400);
        result = await cloudApi<Pairing>("/games/browser-pair", {
          method: "POST", body: JSON.stringify({ studentId: input.studentId, previous: paired, pin: input.pin }),
        });
      } else {
        if (typeof input.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token))
          return send({ error: "Confirm again to switch players." }, 400);
        result = await child<Pairing>(paired, { action, token: input.token, studentId: input.studentId });
      }
      await guardNetwork();
      const response = remember(send({ paired: true }), result);
      gameTimeChanged(response);
      return response;
    }
    if (action === "status" && !paired) return send({ profile: null,
      demoEligible: false,
      disconnected: request.cookies.has(RELEASED) });
    if (action === "status") {
      const { remembered, ...data } = await child<{ remembered?: boolean }>(paired, { action });
      return playerResponse(data, remembered);
    }
    if (action === "forget") {
      if (familyEnabled()) await parent();
      if (progress && paired) {
        await cloudApi("/games/family-account", {
          method: "POST", body: JSON.stringify({ operation:"disconnect-browser", previous:paired }),
        });
      } else if (paired) try { await child(paired, { action }); } catch (error) {
        if (!(error instanceof CloudApiError) || error.status !== 401) throw error;
      }
      const response = send({ forgotten: true });
      response.cookies.set(COOKIE, "", { ...cookie, maxAge: 0 });
      response.cookies.set(PRIVATE, "", { ...cookie, httpOnly: false, maxAge: 0 });
      response.cookies.set(MANAGED, "", { ...cookie, maxAge: 0 });
      response.cookies.set(FRESH, "", { ...cookie, maxAge: 0 });
      if (familyEnabled()) response.cookies.set(RELEASED, "1", { ...cookie, maxAge: BROWSER_SECONDS });
      gameTimeChanged(response);
      return response;
    }
    if (action === "lan-find" || action === "lan-prepare") {
      if (process.env.BODEE_GAMES_TIMED_LAN_ENABLED !== "true") return send({ error: "Timed LAN is not enabled." }, 404);
      if (typeof input.game !== "string" || !Object.hasOwn(LAN_GAMES, input.game)) return send({ error: "Choose a supported game." }, 400);
      const gameId = input.game as HomeGame, config = LAN_GAMES[gameId];
      const key = process.env[config.secret];
      if (!key || key.length < 32 || process.env[config.origin] !== PLAY)
        return send({ error: "The timed LAN preview is not configured for this game." }, 503);
      if (action === "lan-find") {
        const state = await child<{ profile: { allowed: boolean; reason: string } }>(paired, { action: "status" });
        if (!state.profile.allowed) return send({ error: state.profile.reason }, 403);
        const bikes = gameId === "family-bikes";
        return send({ pass: paintballPass(key, bikes ? "bikes-lan" : "lan"),
          action: PLAY + "/" + (bikes ? "tank-battle" : gameId) + "/lan/find" });
      }
      const address = lobbyURL(gameId, input.address, input.roomId);
      if (!address) return send({ error: "Choose a Windows lobby on your home network." }, 400);
      const seat = await child<{ invitation: string }>(paired, { action, gameKey: config.ledger, roomId: input.roomId });
      return send({ handoff: address + "timed/" + input.roomId + "/", invitation: seat.invitation });
    }
    const game = typeof input.game === "string" && Object.hasOwn(GAMES, input.game) ? GAMES[input.game as keyof typeof GAMES] : null;
    if (!game || (action !== "start" && (typeof input.id !== "string" || !uuid.test(input.id))))
      return send({ error: "Choose Paintball or Tank Battle." }, 400);
    if (action !== "start") return send(await child<object>(paired, { action, gameKey: game.ledger, id: input.id }));
    const key = process.env[game.secret];
    if (!key || key.length < 32 || process.env[game.origin] !== PLAY)
      return send({ error: "This game’s family preview is not configured." }, 503);
    const grant = await child<Grant>(paired, { action, gameKey: game.ledger, id: randomUUID() });
    await guardNetwork();
    const signed = `browser-launch.${Math.floor(Date.now() / 1000) + 60}.${grant.id.replaceAll("-", "")}`;
    return send({
      pass: signed + "." + createHmac("sha256", key).update(signed).digest("hex"),
      action: PLAY + "/" + input.game + "/start",
    });
  } catch (error) {
    if (error instanceof SyntaxError) return send({ error: "Invalid request." }, 400);
    if (error instanceof CloudApiError) {
      // A stale tab must never erase a newer pairing or return a child to guest play.
      return send({ error: "BodeeGuard: " + error.message }, error.status);
    }
    return send({ error: "BodeeGuard could not be reached. Try again shortly." }, 503);
  }
}
