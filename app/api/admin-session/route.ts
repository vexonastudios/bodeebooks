import { boundedBody } from "@/shared/abuse";
import { NextRequest, NextResponse } from "next/server";
import { authorized, cookieName, cookieOptions, adminHeaders, endSession, lifetime, localRequest, login } from "@/shared/admin-session";

function reply(status: number) {
  return NextResponse.json({ok:status===200},{status, headers:adminHeaders});
}
export async function GET(req: NextRequest) {
  try { return reply(await authorized(req) ? 200 : 401); }
  catch { return reply(503); }
}
export async function POST(req: NextRequest) {
  if (!localRequest(req) || !req.headers.get("content-type")?.startsWith("application/json")) return reply(403);
  if (Number(req.headers.get("content-length")) > 1024) return reply(413);
  const raw = await boundedBody(req,1024).catch(()=>null);
  if (!raw) return reply(400);
  let password: unknown;
  try { password = JSON.parse(raw)?.password; } catch { return reply(400); }
  if (typeof password !== "string" || !password || password.length>512) return reply(400);
  try {
    const {status, token} = await login(req,password);
    const res = reply(status);
    if (token) res.cookies.set(cookieName, token, {...cookieOptions, maxAge:lifetime});
    return res;
  } catch { return reply(503); }
}
export async function DELETE(req: NextRequest) {
  if (!localRequest(req)) return reply(403);
  let status = 200;
  try { await endSession(req); } catch { status=503; }
  const res = reply(status);
  res.cookies.set(cookieName, "", {...cookieOptions,maxAge:0});
  return res;
}
