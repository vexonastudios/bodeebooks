import { NextRequest, NextResponse } from "next/server";
import { adminHeaders, authorized } from "@/shared/admin-session";
import { report } from "@/shared/stats-db";
import { windows, type Days } from "@/shared/site-stats";

export async function GET(req: NextRequest) {
  const headers = adminHeaders;
  try {
    if (!await authorized(req)) return NextResponse.json({error:"Please sign in."}, {status:401,headers});
    const days = Number(req.nextUrl.searchParams.get("days") || 30) as Days;
    if (!windows.includes(days)) return NextResponse.json({error:"Invalid dates."}, {status:400,headers});
    return NextResponse.json(await report(days), {headers});
  } catch {
    return NextResponse.json({error:"Site totals are unavailable. Try again shortly."}, {status:503,headers});
  }
}
