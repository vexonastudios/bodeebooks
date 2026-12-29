import { admit, boundedBody, network } from "@/shared/abuse";
import { NextRequest, NextResponse } from "next/server";
import { adminHeaders, authorized } from "@/shared/admin-session";
import { database, increment } from "@/shared/stats-db";
import { parseStep } from "@/shared/onboarding";
import { knownOrigin, parseJourney, parseArrival, parseCount } from "@/shared/site-stats";

function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  return knownOrigin(origin) ? new NextResponse(null, {status:204, headers:cors(origin)}) : new NextResponse(null, {status:403});
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  if (!knownOrigin(origin)) return new NextResponse(null, {status:403});
  const headers = cors(origin);
  const respond = (status: number) => new NextResponse(null, {status, headers});
  if (req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1") return respond(204);
  if (!/^(?:text\/plain|application\/json)(?:;|$)/i.test(req.headers.get("content-type") || "")) return respond(415);
  if (Number(req.headers.get("content-length"))>200) return respond(413);
  const raw = await boundedBody(req,200).catch(() => "");
  if (!raw || raw.length>200) return respond(400);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return respond(400); }
  const arrival = parseArrival(origin,body);
  const milestone = parseStep(origin,body);
  const event = parseCount(origin,body);
  const journey=parseJourney(origin,body);
  if (!journey && !arrival && !milestone && !event) return respond(400);
  try { if (!await admit("analytics",network(req))) return respond(429); }
  catch { return respond(503); }
  if(journey) {
    try {
      await database()`INSERT INTO bodee_stats.x_games AS x (game,step,hits)
        VALUES (${journey.game},${journey.step},1)
        ON CONFLICT(day,game,step) DO UPDATE SET hits=x.hits+1`;
      return respond(204);
    } catch {return respond(503);}
  }
  if (arrival) {
    try {
      await database()`INSERT INTO bodee_stats.arrivals AS a (site,source,starts)
        VALUES (${arrival.site},${arrival.source},1)
        ON CONFLICT(day,site,source) DO UPDATE SET starts=a.starts+1`;
      return respond(204);
    } catch { return respond(503); }
  }
  if (milestone) {
    try {
      await database()`INSERT INTO bodee_stats.onboarding AS o(day,step,attempts)
        VALUES (${milestone.day}::date,${milestone.step},1)
        ON CONFLICT(day,step) DO UPDATE SET attempts=o.attempts+1`;
      return respond(204);
    } catch { return respond(503); }
  }
  if (!event) return respond(400);
  try { await increment(event); return respond(204); }
  catch { return respond(503); }
}

// Previous reports are read-only. Never append browser data to public files.
type GameStats = {
  sessions: number;
  totalMs: number;
  avgMs: number;
};

type SiteStats = {
  pageViews: number;
  sessions: number;
};

type DailyAggregate = {
  date: string;
  totalPageViews: number;
  totalGameSessions: number;
  totalPlayTimeMs: number;
  uniqueVisitors: string[];
  games: Record<string, GameStats>;
  sites: Record<string, SiteStats>;
  devices: Record<string, number>;
  recentEvents: Array<{
    event: string;
    site: string;
    game: string;
    timestamp: string;
    device: string;
    duration?: number;
    visitorId?: string;
  }>;
};

function emptyAggregate(date: string): DailyAggregate {
  return {
    date,
    totalPageViews: 0,
    totalGameSessions: 0,
    totalPlayTimeMs: 0,
    uniqueVisitors: [],
    games: {},
    sites: {},
    devices: {},
    recentEvents: [],
  };
}

export async function GET(req: NextRequest) {
  const headers = adminHeaders;
  try {
    if (!await authorized(req)) return NextResponse.json({error:"Please sign in."},{status:401,headers});
    const url = req.nextUrl;
    const range = url.searchParams.get("range") || "7"; // days
    const daysBack = Math.max(1, Math.min(parseInt(range, 10) || 7, 365));

    // Generate date keys for the range
    const dates: string[] = [];
    const now = new Date();
    for (let i = 0; i < daysBack; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split("T")[0]);
    }

    // The original JSON is retained privately. Filter by its indexed storage key.
    const keys = dates.map(day => "analytics/" + day + ".json");
    const saved = await database()`SELECT content FROM bodee_stats.legacy_archive
      WHERE pathname = ANY(${keys}::text[]) ORDER BY pathname DESC`;
    const dailyData = saved.map(row => JSON.parse(row.content) as DailyAggregate);

    // Also fill in empty days
    const loadedDates = new Set(dailyData.map((d) => d.date));
    for (const date of dates) {
      if (!loadedDates.has(date)) {
        dailyData.push(emptyAggregate(date));
      }
    }

    // Sort by date descending
    dailyData.sort((a, b) => b.date.localeCompare(a.date));

    // Compute totals across the range
    const allVisitors = new Set<string>();
    let totalPageViews = 0;
    let totalGameSessions = 0;
    let totalPlayTimeMs = 0;
    const allGames: Record<string, GameStats> = Object.create(null);
    const allSites: Record<string, SiteStats> = Object.create(null);
    const allDevices: Record<string, number> = Object.create(null);
    const allRecentEvents: DailyAggregate["recentEvents"] = [];

    for (const day of dailyData) {
      totalPageViews += day.totalPageViews;
      totalGameSessions += day.totalGameSessions;
      totalPlayTimeMs += day.totalPlayTimeMs;

      for (const v of day.uniqueVisitors || []) allVisitors.add(v);

      for (const [game, stats] of Object.entries(day.games || {})) {
        if (!allGames[game]) allGames[game] = { sessions: 0, totalMs: 0, avgMs: 0 };
        allGames[game].sessions += stats.sessions;
        allGames[game].totalMs += stats.totalMs;
      }

      for (const [site, stats] of Object.entries(day.sites || {})) {
        if (!allSites[site]) allSites[site] = { pageViews: 0, sessions: 0 };
        allSites[site].pageViews += stats.pageViews;
        allSites[site].sessions += stats.sessions;
      }

      for (const [device, count] of Object.entries(day.devices || {})) {
        allDevices[device] = (allDevices[device] || 0) + count;
      }

      allRecentEvents.push(...(day.recentEvents || []));
    }

    // Compute avg for allGames
    for (const game of Object.values(allGames)) {
      if (game.sessions > 0) {
        game.avgMs = Math.round(game.totalMs / game.sessions);
      }
    }

    // Sort recent events by timestamp
    allRecentEvents.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    const consolidatedEvents: (DailyAggregate["recentEvents"][number] & {
      _lastMergedTimestamp?: string;
    })[] = [];

    for (const evt of allRecentEvents) {
      let merged = false;
      if (evt.event === "heartbeat") {
        const mergeTarget = consolidatedEvents.find((c) => {
          if (c.event !== "heartbeat") return false;
          const sameSession = c.visitorId && evt.visitorId
            ? c.visitorId === evt.visitorId && c.game === evt.game
            : c.game === evt.game && c.site === evt.site && c.device === evt.device;
          if (!sameSession) return false;

          const targetTime = c._lastMergedTimestamp || c.timestamp;
          const timeDiffMs = new Date(targetTime).getTime() - new Date(evt.timestamp).getTime();
          return timeDiffMs >= 0 && timeDiffMs < 30 * 60 * 1000;
        });

        if (mergeTarget) {
          mergeTarget.duration = (mergeTarget.duration || 0) + (evt.duration || 0);
          mergeTarget._lastMergedTimestamp = evt.timestamp;
          merged = true;
        }
      }
      if (!merged) {
        consolidatedEvents.push({ ...evt, _lastMergedTimestamp: evt.timestamp });
      }
    }

    const recentEvents = consolidatedEvents.slice(0, 30).map((evt) => ({
      event: evt.event,
      site: evt.site,
      game: evt.game,
      timestamp: evt.timestamp,
      device: evt.device,
      duration: evt.duration,
    }));

    return NextResponse.json(
      {
        range: daysBack,
        summary: {
          totalPageViews,
          totalGameSessions,
          totalPlayTimeMs,
          uniqueVisitors: allVisitors.size,
        },
        daily: dailyData.map((d) => ({
          date: d.date,
          pageViews: d.totalPageViews,
          sessions: d.totalGameSessions,
          playTimeMs: d.totalPlayTimeMs,
          visitors: d.uniqueVisitors?.length || 0,
        })),
        games: Object.entries(allGames)
          .map(([name, stats]) => ({ name, ...stats }))
          .sort((a, b) => b.sessions - a.sessions),
        sites: allSites,
        devices: allDevices,
        recentEvents,
      },
      { status: 200, headers }
    );
  } catch {
    console.error("Legacy statistics are unavailable.");
    return NextResponse.json(
      { error: "Failed to load analytics." },
      { status: 500, headers }
    );
  }
}
