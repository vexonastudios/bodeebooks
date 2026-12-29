import { createHmac } from "node:crypto";
import { admit, network } from "@/shared/abuse";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { gamesForStats, validSource } from "@/shared/site-stats";
import { database } from "@/shared/stats-db";
import { BOOKS_ORIGIN, GUARD_ORIGIN } from "@/shared/guard-domain";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const done = (status=204) => new NextResponse(null,{status,headers:{"Cache-Control":"private, no-store"}});
  if (origin !== req.nextUrl.origin || (origin !== BOOKS_ORIGIN && origin !== GUARD_ORIGIN) ||
      req.headers.get("sec-fetch-site") !== "same-origin") return done(403);
  if (req.body || req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1" ||
      req.cookies.has("__Host-bodee-private")) return done();
  const source = req.cookies.get("bb_entry_v1")?.value;
  const demo = req.cookies.get("__Host-bodee-last-demo")?.value;
  const secret = process.env.BODEE_FAMILY_LINK_SECRET;
  const eligible = demo && /^[a-f0-9]{8}-[a-f0-9]{4}-8ded-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(demo);
  if (!validSource(source) && !eligible) return done();
  try {
    const {userId} = await auth();
    if (!userId) return done();
    if (!await admit("attribution",network(req))) return done(429);
    // The browser never supplies a household or a sign-up count.
    if (eligible && secret && secret.length>=32) {
      const tag=createHmac("sha256",secret).update("demo-owner:"+userId).digest("hex");
      await database()`INSERT INTO bodee_stats.demo_signup(account_tag,receipt)
        SELECT ${tag},d.receipt FROM bodee_stats.game_demos d
        JOIN commercial_households h ON h.created_at BETWEEN d.started_at AND d.started_at+interval '30 minutes'
        JOIN commercial_household_members m ON m.household_id=h.id AND m.role='owner'
        WHERE m.clerk_user_id=${userId} AND h.clerk_organization_id='clerk-user:' || ${userId}
          AND d.receipt=${demo}::uuid AND d.measure AND d.started_at >= now()-interval '30 minutes'
        ON CONFLICT DO NOTHING`;
    }
    const first=req.cookies.get("__Host-bb-game")?.value;
    const game=source==="x" && first && gamesForStats.includes(first) ? first : null;
    if (validSource(source)) await database()`INSERT INTO bodee_stats.signup_sources (household_id,source,x_game)
      SELECT h.id,${source},${game} FROM commercial_households h
      JOIN commercial_household_members m ON m.household_id=h.id
      WHERE m.clerk_user_id=${userId} AND m.role='owner'
        AND h.clerk_organization_id='clerk-user:' || ${userId}
        AND h.created_at BETWEEN now()-interval '30 minutes' AND now()
      ON CONFLICT (household_id) DO NOTHING`;
    return done();
  } catch { return done(503); }
}
