import { admit, boundedBody, network } from "@/shared/abuse";
import { adminHeaders, authorized } from "@/shared/admin-session";
import { database } from "@/shared/stats-db";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGINS = [
  "https://bodeebooks.com",
  "https://www.bodeebooks.com",
  "https://fit.bodeebooks.com",
  "https://guard.bodeebooks.com",
  "https://games.bodeebooks.com",
];

function corsHeaders(origin: string | null) {
  const allowed =
    origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

// ── OPTIONS (CORS preflight) ──────────────────────────────────────────────
export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin");
  return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}

// ── POST — Receive & store a new feedback submission ─────────────────────
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  try {
    if (!origin || !ALLOWED_ORIGINS.includes(origin)) return new NextResponse(null,{status:403,headers});
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return new NextResponse(null,{status:415,headers});
    const raw = await boundedBody(req, 52000);
    if (raw === null) return new NextResponse(null,{status:413,headers});
    const body = JSON.parse(raw) ?? {};
    const { source, type, name, email, message, submittedAt, appVersion, userAgent } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400, headers }
      );
    }

    const clean = (s: unknown, max: number) => typeof s === "string" ? s.trim().slice(0,max) : "";
    if (message.length>12000) return NextResponse.json({error:"Message too long."},{status:413,headers});
    const ip = network(req);
    const normalized = message.trim().toLowerCase().replace(/\s+/g," ");
    if (!await admit("feedback",ip,ip + ":" + normalized)) {
      return NextResponse.json({error:"Please wait before sending more feedback."},{status:429,headers});
    }
    const submission = {
      source:clean(source,120) || "Unknown", type:clean(type,80) || "General",
      name:clean(name,160) || "Anonymous", email:clean(email,320), message:message.trim(),
      submittedAt:clean(submittedAt,40) || new Date().toISOString(), appVersion:clean(appVersion,40),
      userAgent:clean(userAgent,480), receivedAt:new Date().toISOString()
    };
    await database()`INSERT INTO bodee_stats.feedback (details) VALUES (${JSON.stringify(submission)}::jsonb)`;

    return NextResponse.json({ ok: true }, { status: 200, headers });
  } catch (error) {
    if (error instanceof SyntaxError) return new NextResponse(null,{status:400,headers});
    console.error("[feedback POST] request failed");
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500, headers }
    );
  }
}

// ── GET — List all feedback (admin only) ─────────────────────────────────
export async function GET(req: NextRequest) {
  const headers = adminHeaders;
  try {
    if (!await authorized(req)) return NextResponse.json({error:"Please sign in."},{status:401,headers});
    const rows = await database()`
      SELECT id, details, submitted_at FROM bodee_stats.feedback WHERE archived_at IS NULL
      UNION ALL
      SELECT id, content::jsonb, uploaded_at FROM bodee_stats.legacy_archive
        WHERE pathname LIKE 'feedback/%' AND archived_at IS NULL
      ORDER BY submitted_at DESC`;
    const items = rows.map(row => ({ ...row.details, id: row.id }));
    return NextResponse.json({ items, total: items.length }, { status: 200, headers });
  } catch {
    console.error("[feedback GET] request failed");
    return NextResponse.json(
      { error: "Failed to load feedback." },
      { status: 500, headers }
    );
  }
}

// ── PATCH — Archive feedback ─────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  const headers = adminHeaders;
  try {
    if (!await authorized(req)) return NextResponse.json({error:"Please sign in."},{status:401,headers});
    const { id, action } = await req.json();
    if (action !== "archive" || typeof id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
      return NextResponse.json({error:"Invalid request."},{status:400,headers});
    }
    const changed = await database()`
      WITH current_item AS (
        UPDATE bodee_stats.feedback SET archived_at=now()
        WHERE id=${id}::uuid AND archived_at IS NULL RETURNING id
      ), earlier_item AS (
        UPDATE bodee_stats.legacy_archive SET archived_at=now()
        WHERE id=${id}::uuid AND pathname LIKE 'feedback/%' AND archived_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM current_item) RETURNING id
      )
      SELECT id FROM current_item UNION ALL SELECT id FROM earlier_item`;
    if (!changed.length) return NextResponse.json({error:"Unknown submission."},{status:404,headers});
    return NextResponse.json({ ok: true }, { status: 200, headers });
  } catch {
    console.error("[feedback PATCH] request failed");
    return NextResponse.json(
      { error: "Internal server error during archive." },
      { status: 500, headers }
    );
  }
}
