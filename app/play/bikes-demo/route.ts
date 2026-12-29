import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BOOKS_ORIGIN } from "@/shared/guard-domain";

// Build the solo shell from the verified Bikes archive without changing
// the installed app's managed build, export pin or networking modules.
export async function GET(req: NextRequest) {
  const back = () => new Response(null,{status:303,headers:{"Cache-Control":"private, no-store",Location:BOOKS_ORIGIN+"/play/family-bikes/"}});
  const receipt = req.cookies.get("__Host-bodee-bike-demo")?.value;
  if (process.env.BODEE_FAMILY_ACCOUNTS_ENABLED!=="true" || req.nextUrl.origin!==BOOKS_ORIGIN ||
      !receipt || !/^[0-9a-f]{8}-[0-9a-f]{4}-8ded-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(receipt) ||
      !req.cookies.has("__Host-bodee-demo") ||
      ["__Host-bodee-managed","__Host-bodee-game-profile","__Host-bodee-private","__Host-bodee-refreshed","__Host-bodee-link"].some(name=>req.cookies.has(name)) ||
      (await auth()).userId) return back();
  const params=req.nextUrl.searchParams;
  if ([...params.keys()].some(k=>!["race","course","cup"].includes(k))) return back();
  const race=params.has("race");
  const entry=race?"race-view":"ride";
  const file=join(process.cwd(),"public/play/bodee-bikes",race?"race.html":"index.html");
  const html=await readFile(file,"utf8");
  const boot='<script type="module" src="menu-start.js" data-entry="'+entry+'.js"></script>';
  const script='<script type="module" src="'+entry+'.js"></script>';
  if(!html.includes(boot) || !html.includes(script) || !html.includes('id="'+(race?"hud":"intro")+'"')) return back();
  const page=html.replace(/ data-race-server="[^"]*"/g,"")
    .replace("<head>",'<head><base href="/play/bodee-bikes/"><style>.familyLaunch,#familyOpen,#familyCreate,a[href*="couch.html"],.profile{display:none!important}</style>')
    .replace(boot,'<script src="/game-demo-clock.js?v=2" data-receipt="'+receipt+'" data-game="family-bikes"></script>')
    .replace(script,"")
    .replace(/href="race\.html(?:\?([^"]*))?"/g,(_,query)=>'href="/play/bikes-demo/?race=1'+(query?'&amp;'+query:'')+'"')
    .replaceAll('href="./"','href="/play/bikes-demo/"')
    .replace(/<a [^>]*href="[^"]*couch\.html"[^>]*>[\s\S]*?<\/a>/g,"")
    .replace(/<a [^>]*href="[^"]*\&amp;family"[^>]*>[\s\S]*?<\/a>/g,"");
  return new Response(page,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
    "Content-Security-Policy":"frame-ancestors 'none'; connect-src 'self' blob: data:; form-action 'none'",
    "X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"same-origin"}});
}
