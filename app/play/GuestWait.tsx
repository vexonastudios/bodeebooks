"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import styles from "./family-game-profile.module.css";

// Only a confirmed capacity hold may recheck. The caller provides a read,
// never the launch action. Keep a shared budget across both setup stages.
export function GuestWait({attempt, check}:{attempt:number;check:()=>void}) {
  const latest = useRef(check);
  const [delay] = useState(() => ([15,30,60][attempt] ?? 0) + Math.floor(Math.random()*11));
  useEffect(()=>{ latest.current=check; });
  useEffect(()=>{
    if(attempt>=3) return;
    let timer:number|undefined;
    const schedule=()=>{
      window.clearTimeout(timer);
      if(!document.hidden) timer=window.setTimeout(()=>{ if(!document.hidden) latest.current(); },delay*1000);
    };
    schedule();
    document.addEventListener("visibilitychange",schedule);
    return ()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",schedule);};
  },[attempt,delay]);
  return <>
    <h2>Guest demos are busy</h2>
    <p role="status">No new trial started. {attempt<3 ? "We’ll check again in about "+delay+" seconds while this tab is open." : "Check again later or sign in to play for free."}</p>
    <div className={styles.links}><button type="button" onClick={check}><RefreshCw size={16} aria-hidden/> Check again</button></div>
  </>;
}
