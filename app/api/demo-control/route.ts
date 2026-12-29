import { NextRequest, NextResponse } from "next/server";
import { adminHeaders, authorized } from "@/shared/admin-session";
import { boundedBody } from "@/shared/abuse";
import { database } from "@/shared/stats-db";

const reply=(data:object,status=200)=>NextResponse.json(data,{status,headers:adminHeaders});
const unavailable=()=>reply({error:"Couldn’t verify guest access."},503);

export async function GET(req:NextRequest) {
  try {
    if(!await authorized(req)) return reply({error:"Please sign in."},401);
    const [row]=await database()`SELECT paused,revision,occupied,max_slots AS capacity,
      starts_per_second AS rate FROM bodee_stats.demo_capacity`;
    return row ? reply(row) : unavailable();
  } catch {return unavailable();}
}

export async function POST(req:NextRequest) {
  try {
    if(!await authorized(req)) return reply({error:"Please sign in."},401);
    if(req.headers.get("content-type")?.split(";")[0]!=="application/json")
      return reply({error:"Expected JSON."},415);
    const body=await boundedBody(req,160);
    const {paused,revision}=body ? JSON.parse(body) ?? {} : {};
    if(typeof paused!=="boolean" || !Number.isSafeInteger(revision) || revision<0 || revision>=2147483647)
      return reply({error:"Invalid change."},400);
    // A stale tab cannot undo a pause set by another administrator.
    const [row]=await database()`UPDATE bodee_stats.demo_control
      SET paused=${paused}, revision=revision+1
      WHERE singleton AND revision=${revision} RETURNING paused,revision`;
    return row ? reply(row) : reply({error:"Guest access changed. Refresh the status."},409);
  } catch(error) {return error instanceof SyntaxError ? reply({error:"Invalid change."},400) : unavailable();}
}
