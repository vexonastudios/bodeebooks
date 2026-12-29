"use client";

import { Play, UsersRound, ChevronRight, Timer, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./family-game-profile.module.css";

type Props = {game:"family-bikes"|"family-paintball"|"tank-battle"; account:string};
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

export default function GameDemo({game,account}:Props) {
  const [busy,setBusy]=useState(false);
  const [left,setLeft]=useState<number>();
  const [hold,setHold]=useState<"paused"|"busy">();
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const reason=new URLSearchParams(window.location.search).get("demo");
  useEffect(()=>{
    const controller=new AbortController();
    let timer: ReturnType<typeof setInterval> | undefined;
    setError("");
    setLeft(undefined);
    setHold(undefined);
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
  },[game,retry,reason]);
  useEffect(()=>{
    const restore=(event:PageTransitionEvent)=>{
      if(event.persisted){setBusy(false);setRetry(n=>n+1);}
    };
    window.addEventListener("pageshow",restore);
    return ()=>window.removeEventListener("pageshow",restore);
  },[]);
  async function launch() {
    if(busy || !left) return;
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
  const underway=left!==undefined && left>0 && left<300000;
  const seconds=Math.ceil((left??0)/1000);
  const stamp=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  const note=reason==="duplicate"?"Your demo is already open in another tab.":
    reason==="connection"?"We lost the connection. Check your internet and try again.":
    reason==="game-error"?"The game couldn’t load. Check your connection and try again.":"";
  return <div className={styles.demo}>
    {hold ? <>
      <h2>{hold==="paused"?"Guest demos are paused":"Guest demos are busy"}</h2>
      <p role="status">No new trial started. A parent can sign in or create a free family account to play.</p>
      <div className={styles.links}><button type="button" onClick={()=>setRetry(n=>n+1)}>Check again</button></div>
    </> : <>
    <h2>{ended?"Keep playing for free":underway?"Your guest trial is running":"Try five minutes free"}</h2>
    <p>{ended?"This browser or network has used its free trial. A parent can sign in or create a free family account to keep playing.":intro[game]}</p>
    {note && !ended && <p role="status">{note}</p>}
    {error ? <p role="alert">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>Check again</button></p> :
      !ended && <>
        <button className={styles.demoPlay} type="button" disabled={!left || busy} onClick={launch}>
          {busy || left===undefined?<LoaderCircle className={styles.spin} size={20} aria-hidden/>:<Play fill="currentColor" size={19} aria-hidden/>}
          {busy?"Opening…":left===undefined?"Checking demo…":underway?"Continue as guest":"Play as guest"}
        </button>
        <small><Timer size={16} aria-hidden/>{underway?stamp+" left across all three games":"No account needed to try it"}</small>
        <p className={styles.demoRule}>{underway?"Time keeps running when you leave or switch games.":"Bodee Bikes, Family Paintball and Tank Battle share one trial. The clock starts when you first play."} After five minutes, you’ll need a free family account.</p>
      </>}
    {!ended && game!=="family-bikes" && <p className={styles.demoRule}>An adult needs to review the game license before first play.{!underway && " Your trial won’t start during setup."}</p>}
    </>}
    <a className={ended || hold?styles.demoPlay:styles.demoAccount} href={account}>
      <UsersRound size={20} aria-hidden/>Create a free family account<ChevronRight size={18} aria-hidden/>
    </a>
    <p className={styles.demoRule}>Use Google or email. Choose a profile for each child and set daily game limits.</p>
    <div className={styles.links}><a href={account}>Already have an account? Sign in</a><a href="/privacy/">Privacy</a></div>
  </div>;
}
