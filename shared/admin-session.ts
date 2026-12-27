import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { database } from "./stats-db";

export const adminHeaders = {"Cache-Control":"private, no-store", "X-Robots-Tag":"noindex", "Vary":"Cookie"};
export const cookieName = "__Host-bb-staff";
export const cookieOptions = {httpOnly:true, sameSite:"strict", secure:true, path:"/"} as const;
export const lifetime = 60 * 30;

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}
function key(value: string) {
  return createHmac("sha256", process.env.ADMIN_PASSWORD!).update(value).digest("hex");
}

export function localRequest(req: NextRequest) {
  const origin = req.headers.get("origin");
  return (req.method === "GET" && !origin || origin === req.nextUrl.origin) &&
    !["cross-site","same-site"].includes(req.headers.get("sec-fetch-site") || "");
}
export async function authorized(req: NextRequest) {
  const token = req.cookies.get(cookieName)?.value;
  if (!localRequest(req) || !process.env.ADMIN_PASSWORD || !token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const rows = await database()`SELECT 1 FROM bodee_stats.admin_sessions WHERE digest=${key(token)} AND expires_at>now()`;
  return rows.length === 1;
}
export async function endSession(req: NextRequest) {
  const token = req.cookies.get(cookieName)?.value;
  if (token && process.env.ADMIN_PASSWORD) {
    await database()`DELETE FROM bodee_stats.admin_sessions WHERE digest=${key(token)}`;
  }
}
export async function login(req: NextRequest, password: string) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return { status: 503 };
  const sql = database();
  const bucket = key("admin:" + (req.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "local"));
  const [, , attempts] = await sql.transaction([
    sql`DELETE FROM bodee_stats.login_windows WHERE expires_at <= now()`,
    sql`DELETE FROM bodee_stats.admin_sessions WHERE expires_at <= now()`,
    sql`INSERT INTO bodee_stats.login_windows AS w VALUES (${bucket},1,now()+interval '10 minutes')
      ON CONFLICT (bucket) DO UPDATE SET attempts=w.attempts+1 WHERE w.attempts<10 RETURNING attempts`,
  ]);
  if (!attempts.length) return {status:429};
  if (!timingSafeEqual(digest(password), digest(secret))) return {status:401};
  const token = randomBytes(32).toString("hex");
  await endSession(req);
  await sql.transaction([
    sql`INSERT INTO bodee_stats.admin_sessions VALUES (${key(token)}, now()+${lifetime}::int*interval '1 second')`,
    sql`DELETE FROM bodee_stats.login_windows WHERE bucket=${bucket}`
  ]);
  return { status:200, token };
}
