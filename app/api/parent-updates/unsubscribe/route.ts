import { stopUpdates } from "@/shared/parent-updates";

// Mail scanners often follow GET links. Changing consent requires an explicit POST.
function page(message:string,status=200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>BodeeBooks parent emails</title>
    <style>body{background:#f5f8f3;color:#173d32;font:18px/1.55 system-ui;padding:10vh 6%;max-width:36rem;margin:auto}
    button{font:inherit;padding:12px 20px;background:#216747;color:white;border:0;border-radius:10px;cursor:pointer}</style>
    <main><strong>BodeeBooks</strong>${message}<p>Account and security messages are separate.</p></main></html>`,
    {status,headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
      "X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}});
}
export function GET(){
  return page('<h1>Stop parent updates?</h1><form method="post"><button>Unsubscribe</button></form>');
}
export async function POST(request:Request) {
  try {
    const ok=await stopUpdates(new URL(request.url).searchParams.get("token")??"");
    return ok ? page("<h1>Request received</h1><p>Updates have been stopped for the matching subscription.</p>") :
      page("<p>Use the link in your latest email or change your preference in Family settings.</p>",400);
  } catch {return page("<p>Please try again or turn off updates in Family settings.</p>",503);}
}
