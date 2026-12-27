import { adminHeaders, authorized } from "@/shared/admin-session";
import { database } from "@/shared/stats-db";
import { list, del } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_ORIGINS = [
  "https://bodeebooks.com",
  "https://www.bodeebooks.com",
  "https://fit.bodeebooks.com",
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
    const body = await req.json();
    const { source, type, name, email, message, submittedAt, appVersion, userAgent } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400, headers }
      );
    }

    const clean = (s: unknown, max: number) => typeof s === "string" ? s.trim().slice(0,max) : "";
    if (message.length>12000) return NextResponse.json({error:"Message too long."},{status:413,headers});
    const submission = {
      source:clean(source,120) || "Unknown", type:clean(type,80) || "General",
      name:clean(name,160) || "Anonymous", email:clean(email,320), message:message.trim(),
      submittedAt:clean(submittedAt,40) || new Date().toISOString(), appVersion:clean(appVersion,40),
      userAgent:clean(userAgent,480), receivedAt:new Date().toISOString()
    };
    await database()`INSERT INTO bodee_stats.feedback (details) VALUES (${JSON.stringify(submission)}::jsonb)`;

    return NextResponse.json({ ok: true }, { status: 200, headers });
  } catch {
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
    const { blobs } = await list({ prefix: "feedback/" });

    // Fetch each blob's content
    const feedbackItems = await Promise.all(
      blobs
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
        .map(async (blob) => {
          try {
            const res = await fetch(blob.url);
            const data = await res.json();
            return { ...data, _blobUrl: blob.url, _blobName: blob.pathname };
          } catch {
            return null;
          }
        })
    );

    const current = await database()`SELECT id, details FROM bodee_stats.feedback WHERE archived_at IS NULL ORDER BY submitted_at DESC`;
    const items = [
      ...current.map(row => ({...row.details, _blobUrl:row.id, _blobName:"private"})),
      ...feedbackItems.filter(Boolean),
    ];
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
    const body = await req.json();
    const { blobUrl, blobName, action } = body;

    if (!blobUrl || !blobName || action !== "archive") {
      return NextResponse.json(
        { error: "Invalid request. Missing blobUrl, blobName, or action." },
        { status: 400, headers }
      );
    }

    if (blobName === "private" && typeof blobUrl === "string" && /^[a-f0-9-]{36}$/.test(blobUrl)) {
      await database()`UPDATE bodee_stats.feedback SET archived_at=now() WHERE id=${blobUrl}::uuid`;
    } else {
      if (typeof blobName !== "string" || !/^feedback\/[\w.-]+\.json$/.test(blobName))
        return NextResponse.json({error:"Unknown submission."},{status:400,headers});
      const { blobs } = await list({prefix:blobName});
      const existing = blobs.find(b => b.pathname===blobName && b.url===blobUrl);
      if (!existing) return NextResponse.json({error:"Unknown submission."},{status:404,headers});
      const legacy = await fetch(existing.url, {cache:"no-store"});
      if (!legacy.ok) throw new Error("Archive unavailable");
      const details = await legacy.json();
      await database()`INSERT INTO bodee_stats.feedback(details,archived_at) VALUES(${JSON.stringify(details)}::jsonb,now())`;
      await del(existing.url);
    }

    return NextResponse.json({ ok: true }, { status: 200, headers });
  } catch {
    console.error("[feedback PATCH] request failed");
    return NextResponse.json(
      { error: "Internal server error during archive." },
      { status: 500, headers }
    );
  }
}
