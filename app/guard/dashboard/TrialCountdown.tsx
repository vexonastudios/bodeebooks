"use client";

import { useEffect, useState } from "react";
import { Clock3, ChevronRight } from "lucide-react";
import styles from "./workspace.module.css";

export function timeLeft(ms:number) {
  if (ms <= 0) return "Trial ended";
  const [size,unit] = ms > 86400000 ? [86400000,"day"] as const :
    ms > 3600000 ? [3600000,"hour"] as const : [60000,"minute"] as const;
  const n = Math.ceil(ms / size);
  return n+" "+unit+(n===1?"":"s")+" left";
}

export default function TrialCountdown({end,serverTime}:{end:string;serverTime:string}) {
  const [elapsed,setElapsed] = useState(0);
  useEffect(()=>{
    const start = Date.now();
    const tick = () => setElapsed(Math.max(0,Date.now()-start));
    tick();
    const timer = window.setInterval(tick,30000);
    document.addEventListener("visibilitychange",tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",tick);
    };
  },[serverTime]);
  const left = Date.parse(end)-Date.parse(serverTime)-elapsed;
  if (!Number.isFinite(left)) return null;
  const date = new Intl.DateTimeFormat("en-US",{
    month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",
    timeZone:"America/Chicago",timeZoneName:"short"
  }).format(new Date(end));
  return <aside className={styles.trialBanner} data-trial-banner="" aria-label="BodeeGuard free trial">
    <Clock3 size={17} aria-hidden="true"/>
    <div>
      <strong>{left>0 && "Free trial · "}{timeLeft(left)}</strong>
      <span>{left>0?"Ends":"Ended"} <time dateTime={end}>{date}</time></span>
    </div>
    <a href="/guard/account/#account-billing">View plan <ChevronRight aria-hidden="true" size={16}/></a>
  </aside>;
}
