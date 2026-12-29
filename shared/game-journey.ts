// Coarse counters only. No arbitrary campaign values or visitor identifiers.
import { gamesForStats, type GameStep } from "./site-stats";

export function campaignStep(game:string, step:GameStep) {
  try {
    if(location.hostname!=="www.bodeebooks.com" || window!==window.top ||
        navigator.doNotTrack==="1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl ||
        !gamesForStats.includes(game)) return;
    const cookies=document.cookie.split(/;\s*/);
    if(cookies.includes("__Host-bodee-private=1") || !cookies.includes("bb_entry_v1=x")) return;
    if(!cookies.some(c=>c.startsWith("__Host-bb-game=")))
      document.cookie="__Host-bb-game="+game+"; Path=/; Max-Age=1800; SameSite=Lax; Secure";
    if(!document.cookie.split(/;\s*/).includes("__Host-bb-game="+game)) return;
    const key="bb:x:"+game+":"+step;
    const last=Number(sessionStorage.getItem(key));
    if(last>0 && Date.now()>=last && Date.now()-last<1800000) return;
    sessionStorage.setItem(key,String(Date.now()));
    void fetch("/api/analytics/",{method:"POST",keepalive:true,credentials:"omit",cache:"no-store",
      referrerPolicy:"no-referrer",redirect:"error",body:JSON.stringify({kind:"x-game",game,step})}).catch(()=>{});
  } catch { /* Never interrupt play when measurement is unavailable. */ }
}
