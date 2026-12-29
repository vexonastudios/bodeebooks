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
  if(!res.ok) throw Error(res.status===403?"Choose a family profile to play on this browser.":
    res.status===429?"Please wait a minute before trying again.":"Couldn’t check the demo. Please try again.");
  return await res.json();
}

export default function GameDemo({game,account}:Props) {
  const [busy,setBusy]=useState(false);
  const [left,setLeft]=useState<number>();
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const reason=new URLSearchParams(window.location.search).get("demo");
  useEffect(()=>{
    const controller=new AbortController();
    setError("");
    request(game,"check",controller.signal).then(data=>{
      if(!controller.signal.aborted && Number.isInteger(data.left))setLeft(reason==="complete" && data.left<3000?0:data.left);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[game,retry,reason]);
  async function launch() {
    if(busy || !left) return;
    setBusy(true);
    try {
      const data=await request(game,"launch");
      if(data.left===0){setLeft(0);setBusy(false);return;}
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
  const note=reason==="duplicate"?"Your demo is already open in another tab.":
    reason==="connection"?"We lost the connection. Check your internet and try again.":
    reason==="game-error"?"The game couldn’t load. Check your connection and try again.":"";
  return <div className={styles.demo}>
    <h2>{ended?"Keep playing for free":underway?"Your demo is still running":"Try it before you sign up"}</h2>
    <p>{ended?"Today’s five-minute demo is over. A parent can create a free account to keep playing.":intro[game]}</p>
    {note && !ended && <p role="status">{note}</p>}
    {error ? <p role="alert">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>Check again</button></p> :
      !ended && <>
        <button className={styles.demoPlay} type="button" disabled={!left || busy} onClick={launch}>
          {busy || left===undefined?<LoaderCircle className={styles.spin} size={20} aria-hidden/>:<Play fill="currentColor" size={19} aria-hidden/>}
          {busy?"Opening…":left===undefined?"Checking demo…":underway?"Resume demo":"Play free demo"}
        </button>
        <small><Timer size={16} aria-hidden/>{underway?"Time keeps running until the five minutes are up.":"5 minutes · No account needed"}</small>
        {!underway && <p className={styles.demoRule}>One demo per game each day. Your five minutes start when play begins.</p>}
      </>}
    {!ended && game!=="family-bikes" && <p className={styles.demoRule}>An adult needs to review the game license before first play. This won’t use demo time.</p>}
    <a className={ended?styles.demoPlay:styles.demoAccount} href={account}>
      <UsersRound size={20} aria-hidden/>Create a free family account<ChevronRight size={18} aria-hidden/>
    </a>
    <p className={styles.demoRule}>Use Google or email. Choose a profile for each child and set daily game limits.</p>
    <div className={styles.links}><a href={account}>Already have an account? Sign in</a><a href="/privacy/">Privacy</a></div>
  </div>;
}
