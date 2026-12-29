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
    const { mode, value } = JSON.parse(await boundedBody(request, 256) || "{}") ?? {};
    if (!["status","lock","setup","unlock","change","remove"].includes(mode) ||
      (["unlock","setup","change"].includes(mode) && (typeof value !== "string" || !/^[0-9]{4}$/.test(value))))
      return send({ error: "Use a four-digit parent PIN." }, 400);
    if (!await admit(mode === "status" ? "family" : "pairing",network(request)))
      return send({ error: "Please wait a minute before trying again." },429);
    const result = await cloudApi<{pin?:boolean; unlocked?:boolean; locked?:boolean; remaining?:number}>("/games/family-account",{
      method:"POST", body:JSON.stringify({operation:"parent-access",mode,value}),
    });
    const {pin,unlocked,locked,remaining} = result;
    return send({pin,unlocked,locked,remaining});
  } catch (e) {
    if (e instanceof SyntaxError) return send({error:"Invalid request."},400);
    if (e instanceof CloudApiError && e.status === 412)
      return reverificationErrorResponse({level:"first_factor",afterMinutes:5});
    if (e instanceof CloudApiError && e.status < 500) return send({error:e.message},e.status);
    return send({error:"Couldn’t check your PIN. Please try again."},503);
  }
}
