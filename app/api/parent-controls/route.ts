import { auth, reverificationErrorResponse } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";
import { cloudApi, CloudApiError } from "@/app/guard/dashboard/cloud-api";
import { admit, boundedBody, network } from "@/shared/abuse";
import { BOOKS_ORIGIN, GUARD_ORIGIN } from "@/shared/guard-domain";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const send = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || ![BOOKS_ORIGIN, GUARD_ORIGIN].includes(origin) || origin !== new URL(request.url).origin ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    return send({ error: "Open parent controls on BodeeBooks or BodeeGuard." }, 403);
  try {
    if (!(await auth()).isAuthenticated) return send({ error: "Please sign in as a parent." }, 401);
    const { mode, value, currentPin, code, rememberDashboard } = JSON.parse(await boundedBody(request, 256) || "{}") ?? {};
    const fourDigits = (v:unknown) => typeof v === "string" && /^[0-9]{4}$/.test(v);
    const needsPin = ["unlock","setup","change","reset"].includes(mode);
    const confirm = mode === "remove" || mode === "change";
    const remember = origin === GUARD_ORIGIN && (mode === "unlock" || mode === "setup") && rememberDashboard === true;
    if (!["status","lock","setup","unlock","change","remove","request-reset","reset"].includes(mode) ||
        (needsPin && !fourDigits(value)) || (confirm && !fourDigits(currentPin)))
      return send({ error: "Use a four-digit parent PIN." }, 400);
    if (mode === "reset" && (typeof code !== "string" || !/^[0-9]{6}$/.test(code)))
      return send({ error: "Enter the six-digit code from your email." }, 400);
    const feature = mode === "status" ? "family" : mode === "request-reset" ? "email" : "pairing";
    if (!await admit(feature,network(request)))
      return send({ error: "Please wait a minute before trying again." },429);
    // The account service resolves the verified primary address itself.
    const result = await cloudApi<{pin?:boolean; unlocked?:boolean; locked?:boolean; remaining?:number;
      dashboardRemaining?:number; recovery?:boolean; needsRecovery?:boolean; sent?:boolean; notified?:boolean}>("/games/family-account",{
      method:"POST", body:JSON.stringify({operation:"parent-access",mode,
        ...(remember ? {rememberDashboard:true} : {}),
        ...(needsPin ? {value} : {}), ...(confirm ? {currentPin} : {}), ...(mode==="reset" ? {code} : {})}),
    });
    const {pin,unlocked,locked,remaining,recovery,needsRecovery,sent,notified} = result;
    return send({pin,unlocked,locked,remaining,recovery,needsRecovery,sent,notified,
      dashboardRemaining:origin===GUARD_ORIGIN ? result.dashboardRemaining : undefined});
  } catch (e) {
    if (e instanceof SyntaxError) return send({error:"Invalid request."},400);
    if (e instanceof CloudApiError && e.status === 412)
      return reverificationErrorResponse({level:"first_factor",afterMinutes:5});
    if (e instanceof CloudApiError && e.status < 500) return send({error:e.message},e.status);
    return send({error:"Couldn’t check your PIN. Please try again."},503);
  }
}
