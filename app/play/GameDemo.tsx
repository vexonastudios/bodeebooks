"use client";

import { Play, UsersRound, ChevronRight, Timer, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { GuestWait } from "./GuestWait";
import { campaignStep } from "@/shared/game-journey";
import styles from "./family-game-profile.module.css";

type Props = {game:"family-bikes"|"family-paintball"|"tank-battle"; account:string; waiting:boolean; attempt:number; retryStatus:()=>void};
const intro = {
  "family-bikes":"Hit the ramps in Street Ride or race the computer on a course of your choice.",
  "family-paintball":"Choose practice to play against bots, or explore Kestrel Island solo.",
  "tank-battle":"Pick a vehicle and practice against bots, or try a solo mission.",
};

async function request(game:string,action:"check"|"launch",signal?:AbortSignal) {
  const res=await fetch("/api/game-demo/",{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({game,action}),signal});
  if(res.status===410) return {left:0};
  if(res.status===503) {
    const {hold}=await res.json();
    if(hold==="busy" || hold==="paused") return {hold};
  }
  if(!res.ok) throw Error(res.status===403?"Choose a family profile to play on this browser.":
    res.status===429?"Please wait a minute before trying again.":"Couldn’t check the demo. Please try again.");
  return await res.json();
}

export default function GameDemo({game,account,waiting,attempt,retryStatus}:Props) {
  const [busy,setBusy]=useState(false);
  const [left,setLeft]=useState<number>();
  const [hold,setHold]=useState<"paused"|"busy">();
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const checkAgain=useCallback(()=>{
    setError("");setHold(undefined);setLeft(undefined);setRetry(n=>n+1);
  },[]);
  const reason=new URLSearchParams(window.location.search).get("demo");
  useEffect(()=>{
    if(waiting) return;
    const controller=new AbortController();
    let timer: ReturnType<typeof setInterval> | undefined;
    request(game,"check",controller.signal).then(data=>{
      if(controller.signal.aborted) return;
      if(data.hold){setHold(data.hold);return;}
      if(!Number.isInteger(data.left) || data.left<0 || data.left>300000) throw Error("Please try again.");
      const ms=reason==="complete" && data.left<3000?0:data.left;
      setLeft(ms);
      if(ms>0 && data.started) {
        const deadline=Date.now()+ms;
        timer=setInterval(()=>{
          const remaining=Math.max(0,deadline-Date.now());
          setLeft(remaining);
          if(!remaining)clearInterval(timer);
        },1000);
      }
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>{controller.abort();clearInterval(timer);};
  },[game,retry,reason,waiting]);
  const outcome=waiting || hold==="busy" ? "busy" : hold==="paused" ? "paused" : error ? "unavailable" : left===undefined ? undefined : left>0 ? "offered" : "used";
  useEffect(()=>{ if(outcome) campaignStep(game,outcome); },[game,outcome]);
  useEffect(()=>{
    const restore=(event:PageTransitionEvent)=>{
      if(event.persisted){setBusy(false);checkAgain();}
    };
    window.addEventListener("pageshow",restore);
    return ()=>window.removeEventListener("pageshow",restore);
  },[checkAgain]);
  async function launch() {
    if(busy || !left) return;
    campaignStep(game,"launch");
    setBusy(true);
    try {
      const data=await request(game,"launch");
      if(data.hold){setHold(data.hold);setBusy(false);return;}
      if(data.left===0){setLeft(0);setBusy(false);setRetry(n=>n+1);return;}
      if(game==="family-bikes") {location.assign("/play/bikes-demo/");return;}
      if(typeof data.pass!=="string")throw Error("Couldn’t open the demo.");
      const form=document.createElement("form");
      form.method="POST";
      form.action="https://play.bodeebooks.com/"+game+"/start";
      const field=document.createElement("input");
      field.type="hidden";field.name="pass";field.value=data.pass;
      form.append(field);document.body.append(form);form.submit();
    } catch(e) {setBusy(false);setError(e instanceof Error?e.message:"Couldn’t open the demo.");}
  }
  const ended=left===0;
  const congested=waiting || hold==="busy";
  const underway=left!==undefined && left>0 && left<300000;
  const seconds=Math.ceil((left??0)/1000);
  const stamp=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  const note=reason==="duplicate"?"Your demo is already open in another tab.":
    reason==="connection"?"We lost the connection. Check your internet and try again.":
    reason==="game-error"?"The game couldn’t load. Check your connection and try again.":"";
  return <div className={styles.demo}>
    {congested ? <GuestWait key={attempt+retry} attempt={attempt+retry} check={waiting?retryStatus:checkAgain}/> : hold ? <>
      <h2>Guest demos are paused</h2>
      <p role="status">No new trial started. A parent can sign in or create a free family account to play.</p>
      <div className={styles.links}><button type="button" onClick={checkAgain}>Check again</button></div>
    </> : <>
    <h2>{ended?"Keep playing for free":underway?"Your guest trial is running":"Try five minutes free"}</h2>
    <p>{ended?"The shared trial has ended or was used on this network. Set up a free player to keep playing. No card needed.":intro[game]}</p>
    {note && !ended && <p role="status">{note}</p>}
    {error ? <p role="alert">{error} <button type="button" onClick={checkAgain}>Check again</button></p> :
      !ended && <>
        {!underway && game!=="family-bikes" && <p className={styles.demoRule}>First load · {game==="tank-battle"?"150 MiB":"87 MB"}. An adult reviews the license first. Setup uses no trial time.</p>}
        <button className={styles.demoPlay} type="button" disabled={!left || busy} onClick={launch}>
          {busy || left===undefined?<LoaderCircle className={styles.spin} size={20} aria-hidden/>:<Play fill="currentColor" size={19} aria-hidden/>}
          {busy?"Opening…":left===undefined?"Checking demo…":underway?"Continue as guest":"Play as guest"}
        </button>
        <small><Timer size={16} aria-hidden/>{underway?stamp+" left across all three games":"No account needed to try it"}</small>
        <p className={styles.demoRule}>{underway?"Time keeps running when you leave or switch games.":"Bodee Bikes, Family Paintball and Tank Battle share one trial. The clock starts when you first play."} After five minutes, you’ll need a free family account.</p>
      </>}
    </>}
    <a onClick={()=>campaignStep(game,"account")} className={ended || hold || waiting?styles.demoPlay:styles.demoAccount} href={account}>
      <UsersRound size={20} aria-hidden/>Create a free family account<ChevronRight size={18} aria-hidden/>
    </a>
    <p className={styles.demoRule}>Use Google or email. Play yourself or set daily limits for each child.</p>
    <div className={styles.links}><a href={account} onClick={()=>campaignStep(game,"account")}>Already have an account? Sign in</a><a href="/privacy/">Privacy</a></div>
  </div>;
}
