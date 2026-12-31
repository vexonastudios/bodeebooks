"use client";

import { useReverification } from "@clerk/nextjs";
import { LockKeyhole, LockKeyholeOpen, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { askParent } from "./parent-unlock";
import DashboardLock from "./DashboardLock";
import styles from "./parent-pin.module.css";

type Mode = "unlock" | "setup" | "change" | "remove" | "request-reset" | "reset";
const titles:Record<Mode,string> = {
  unlock:"Unlock parent controls",setup:"Set your parent PIN",change:"Change parent PIN",remove:"Remove parent PIN?",
  "request-reset":"Forgot your PIN?", reset:"Reset your parent PIN",
};
const submitLabels:Record<Mode,string> = {
  unlock:"Unlock and continue",setup:"Set PIN and continue",change:"Save PIN",remove:"Remove PIN",
  "request-reset":"Email me a code",reset:"Reset PIN",
};
type State = { needsRecovery?: boolean; recovery?: boolean; sent?: boolean; notified?: boolean; pin?: boolean; locked?: boolean; unlocked?: boolean; remaining?: number; dashboardRemaining?:number; error?: string };
const post = (mode: Mode | "status" | "lock", value?: string, verification?:{code?:string;currentPin?:string;rememberDashboard?:boolean}) => fetch("/api/parent-controls/", {
  method:"POST", credentials:"same-origin", redirect:"error", cache:"no-store",
  headers:{"Content-Type":"application/json"}, body:JSON.stringify({mode,value,...verification}),
});
async function read(response: Response) {
  const result: State = await response.json();
  if (!response.ok) throw new Error(result.error || "Couldn’t verify your parent account. Please try again.");
  return result;
}

export default function ParentPin({compact, guard, account}: {compact?:boolean; guard?:boolean; account?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<((success:boolean)=>void) | null>(null);
  const locking = useRef(false);
  const generation = useRef(0);
  const [mode,setMode] = useState<Mode | null>(null);
  const [busy,setBusy] = useState(false);
  const [recovery,setRecovery] = useState(false);
  const [resetNotice,setResetNotice] = useState("");
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [until,setUntil] = useState(0);
  const [seconds,setSeconds] = useState(0);
  const [remember,setRemember] = useState(false);
  const [remembered,setRemembered] = useState(false);
  const verifySetup = useReverification(async (value:string, rememberDashboard:boolean):Promise<State> => {
    const response = await post("setup",value,rememberDashboard ? {rememberDashboard} : undefined);
    // Clerk retries the setup request after a fresh sign-in check.
    if (response.status===403) return response.json();
    return read(response);
  });

  const close = useCallback((success:boolean) => {
    generation.current++;
    dialog.current?.close();
    setMode(null);
    setBusy(false);
    const resolve = pending.current;
    pending.current = null;
    resolve?.(success);
  },[]);
  const sync = useCallback((s:State)=>{
    // Only a server response can mark this browser remembered. This drives
    // the lock button, never authorization for a pending request.
    const dashboardMs = guard || account ? Math.max(0,s.dashboardRemaining || 0) : 0;
    setRemembered(dashboardMs > 0);
    const ms = dashboardMs || (s.unlocked ? Math.min(300000,s.remaining || 0) : 0);
    setUntil(ms ? Date.now()+ms : 0);
    setSeconds(Math.ceil(ms/1000));
  },[guard,account]);
  useEffect(()=>{
    if (!until) return;
    // Only the standalone family controls show a countdown. Re-arm long
    // timeouts daily so a 30-day period cannot overflow the browser timer.
    const showCountdown = !guard && !account;
    const interval = showCountdown ? 1000 : 86400000;
    let id:number;
    function update() {
      const left = until-Date.now();
      if (left<=0) { setSeconds(0); setRemembered(false); setUntil(0); setMessage(""); return; }
      if (showCountdown) setSeconds(Math.ceil(left/1000));
      id=window.setTimeout(update,Math.min(left,interval));
    }
    id=window.setTimeout(update,Math.min(Math.max(0,until-Date.now()),interval));
    return ()=>window.clearTimeout(id);
  },[until,guard,account]);

  const begin = useCallback(async (resolve:(ok:boolean)=>void, action?:Mode) => {
    if (pending.current || locking.current) return resolve(false);
    pending.current = resolve;
    setRemember(false);
    const run = ++generation.current;
    setMessage(""); setError(""); setMode(null); setBusy(true);setRecovery(false);setResetNotice("");
    try {
      const state = await read(await post("status"));
      if (generation.current !== run) return;
      sync(state);
      setRecovery(state.recovery===true);
      if (state.unlocked && !action) return close(true);
      if (state.needsRecovery) {
        if (!state.recovery) throw new Error("Your old PIN expired. Please contact BodeeBooks support to recover access.");
        setMode("request-reset");
        setError("Your old PIN expired after a parent password change. Reset it by email to continue.");
      } else if (state.locked) throw new Error("Too many incorrect attempts. Wait 15 minutes after the last attempt and try again.");
      else setMode(state.unlocked && action ? action : state.pin ? "unlock" : "setup");
    } catch (e) {
      if (run !== generation.current) return;
      setError(e instanceof Error ? e.message : "Couldn’t check parent controls.");
    }
    if (run !== generation.current) return;
    setBusy(false);
    dialog.current?.showModal();
  },[close,sync]);

  useEffect(()=>{
    function onRequest(event:Event) {
      if (event.defaultPrevented) return;
      event.preventDefault();
      void begin((event as CustomEvent<(ok:boolean)=>void>).detail);
    }
    window.addEventListener("bodee-parent-unlock",onRequest);
    function onFrame(event:MessageEvent) {
      if (event.origin !== location.origin || event.data !== "guard-parent-unlock" ||
          !event.ports[0] || !event.source || event.source !== document.querySelector<HTMLIFrameElement>('iframe[title="BodeeGuard Parent Dashboard"]')?.contentWindow) return;
      void begin(ok=>{ event.ports[0].postMessage(ok); event.ports[0].close(); });
    }
    if (guard) window.addEventListener("message",onFrame);
    function onRemove(event:SubmitEvent) {
      const form=event.target;
      if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-confirm-parent")) return;
      if (form.dataset.confirmParent==="approved") { form.dataset.confirmParent=""; return; }
      event.preventDefault();
      event.stopPropagation();
      void begin(ok=>{
        if (ok && form.isConnected) {
          form.dataset.confirmParent="approved";
          try { form.requestSubmit(); } finally { form.dataset.confirmParent=""; }
        }
      });
    }
    if (account) document.addEventListener("submit",onRemove,true);
    const refresh=()=>{
      if (document.hidden || pending.current || locking.current) return;
      const run=++generation.current;
      void post("status").then(read).then(state=>{ if (generation.current===run) sync(state); })
        .catch(()=>{ /* Keep Lock now available until the last verified expiry. */ });
    };
    refresh();
    window.addEventListener("focus",refresh);
    const hide=()=>close(false);
    window.addEventListener("pagehide",hide);
    return ()=>{
      window.removeEventListener("bodee-parent-unlock",onRequest);
      window.removeEventListener("message",onFrame);
      document.removeEventListener("submit",onRemove,true);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("pagehide",hide);
      hide();
    };
  },[begin,close,sync,guard,account]);
  useEffect(()=>{
    if (resetNotice) dialog.current?.querySelector("button")?.focus();
    else if (mode && !busy) dialog.current?.querySelector("input")?.focus();
  },[mode,busy,resetNotice]);

  const creating=mode==="setup"||mode==="change"||mode==="reset";
  const confirming=mode==="change"||mode==="remove";
  function go(next:Mode) {
    dialog.current?.querySelector("form")?.reset();
    setMode(next); setError("");
  }

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !mode) return;
    const form=event.currentTarget;
    const data = new FormData(form);
    const value = String(data.get("value") || "");
    form.reset();
    if (creating && value!==data.get("repeat")) {
      setError("Those PINs didn’t match. Enter the same four digits twice.");
      form.querySelector("input")?.focus();
      return;
    }
    setBusy(true); setError("");
    const run=generation.current;
    try {
      // Leave the top layer free for Clerk's own verification dialog.
      if (mode==="setup") dialog.current?.close();
      const saveBrowser = !!guard && !remembered && remember;
      const verification = mode==="reset" ? {code:String(data.get("code") || "")}
        : confirming ? {currentPin:String(data.get("currentPin") || "")}
        : mode==="unlock" && saveBrowser ? {rememberDashboard:true} : undefined;
      const result = mode==="setup" ? await verifySetup(value,saveBrowser) : await post(mode,value || undefined,verification).then(response=>{
        if (response.status===410 && mode==="reset") setMode("request-reset");
        if (response.status===428) {sync({});setMode("unlock");}
        return read(response);
      });
      if (!result) throw new Error("Parent verification canceled. No changes were made.");
      if (result.error) throw new Error(result.error);
      if (run!==generation.current) return;
      if (mode==="request-reset") {
        if (!result.sent) throw new Error("The code couldn’t be sent. Please try again later.");
        go("reset");setBusy(false);return;
      }
      sync(result);
      if (mode==="reset") {
        if (result.pin!==true || result.unlocked!==false) throw new Error("Couldn’t confirm your PIN reset.");
        setResetNotice("Parent controls are locked on all devices. Retry your original request and enter your new PIN to continue."+
          (result.notified===false?" We couldn’t send the confirmation email.":""));
        // Recovery never approves the action which originally opened the prompt.
        setBusy(false);return;
      }
      if (!result.unlocked && (mode==="setup" || mode==="unlock")) throw new Error("Please verify your PIN again.");
      if (mode==="change" || mode==="remove") setMessage(mode==="change" ? "PIN changed. Controls are locked." : "PIN removed. Set a new PIN before making changes.");
      close(true);
    } catch(e) {
      if (run!==generation.current) return;
      setError(e instanceof Error ? e.message : "Couldn’t confirm your PIN. Please try again.");
      setBusy(false);
      if (!dialog.current?.open) dialog.current?.showModal();
    }
  }
  async function lock() {
    if (busy || locking.current || pending.current) return;
    locking.current=true;
    setBusy(true);setMessage("");
    const run=++generation.current;
    try {
      await read(await post("lock"));
      if (generation.current===run) sync({});
    } catch {setMessage("Couldn’t lock. Try again or sign out.");}
    finally {locking.current=false;setBusy(false);}
  }
  const status = remembered ? "Dashboard remembered in this browser"
    : !seconds ? "Parent controls locked"
    : account ? "Parent controls unlocked"
    : "Parent controls open · "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  return <>
    {guard && seconds>0 && <DashboardLock busy={busy} lock={lock} message={message}/>}
    {!guard && <div className={styles.bar} data-compact={compact || undefined}>
      <span>{seconds ? <LockKeyholeOpen size={16} aria-hidden/> : <LockKeyhole size={16} aria-hidden/>}
        {status}</span>
      {seconds ? <>
        {!compact && !account && <>
          <button type="button" disabled={busy} onClick={()=>void begin(()=>{}, "change")}>Change PIN</button>
          <button type="button" disabled={busy} onClick={()=>void begin(()=>{}, "remove")}>Remove PIN</button>
        </>}
        <button type="button" disabled={busy} onClick={lock}>Lock now</button>
      </> : <button type="button" disabled={busy} onClick={()=>void askParent()}>Unlock</button>}
      {message && <span role="status">{message} <button type="button" onClick={()=>setMessage("")}>Dismiss</button></span>}
    </div>}
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="pin-heading" onCancel={e=>{e.preventDefault();if(!busy)close(false);}}>
      {resetNotice ? <form onSubmit={event=>{event.preventDefault();close(false);}}>
        <ShieldCheck size={29} color="#166340" aria-hidden/>
        <h2 id="pin-heading">Your parent PIN has been reset</h2>
        <p role="status">{resetNotice}</p>
        <div className={styles.actions}><button type="submit">Done</button></div>
      </form> : <form onSubmit={submit} autoComplete="off">
        <ShieldCheck size={29} color="#166340" aria-hidden/>
        <h2 id="pin-heading">{mode ? titles[mode] : "Parent controls"}</h2>
        {mode==="request-reset" ? <>
          <p>We’ll send a six-digit code to your verified parent email. Keep the code private.</p>
          <p>Open your email on a device your child can’t access. Enter the code here within 10 minutes.</p>
          <button type="button" className={styles.link} disabled={busy} onClick={()=>go("reset")}>I already have a code</button>
        </> : mode==="reset" ? <>
          <p>Use the latest code sent to your verified parent email. It expires after 10 minutes and works only in this signed-in browser.</p>
          <p>Resetting the PIN locks parent controls everywhere. You’ll need to retry any pending change.</p>
          <label>Six-digit email code
            <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6}
              disabled={busy} autoComplete="one-time-code" required aria-describedby="pin-message"/>
          </label>
        </> : mode && <p>{mode==="remove"?"Confirm your current PIN to remove it for your family. You’ll need to verify your sign-in and set a new PIN before making changes.":
          mode==="change"?"Enter your current PIN again. Saving a new PIN locks parent controls on every device.":
          (creating?"Choose four digits only parents know. You may need to verify your sign-in. ":"Use the same four-digit PIN as Family Games. ")+
          (remembered ? "This change needs a fresh PIN, even on your personal device." : guard ? "On shared devices, controls lock again after five minutes."
            : "Controls stay open for five minutes or until you hand this browser to a player.")}</p>}
        {confirming && <label>Current parent PIN
          <input name="currentPin" type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4}
            disabled={busy} autoComplete="off" required aria-describedby="pin-message"/>
        </label>}
        {(creating || mode==="unlock") && (creating?["value","repeat"]:["value"]).map(name=>
          <label key={mode+name}>{name==="repeat"?"Confirm new PIN":creating?"New parent PIN":"Parent PIN"}
            <input name={name} type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4}
              disabled={busy} autoComplete="off" required aria-describedby="pin-message"/>
          </label>)}
        {guard && !remembered && (mode==="unlock" || mode==="setup") &&
          <label className={styles.remember}>
            <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={busy}/>
            <span>Remember this browser for 30 days
              <small>Skip the PIN for everyday changes while signed in. Only choose this on your own device. Lock parent controls or sign out before sharing.</small>
            </span>
          </label>}
        <div role="alert" id="pin-message">{error}</div>
        {recovery && (mode==="unlock" || confirming || !mode) &&
          <button type="button" disabled={busy} className={styles.link} onClick={()=>go("request-reset")}>Forgot PIN?</button>}
        {mode==="reset" && <button type="button" disabled={busy} className={styles.link}
          onClick={()=>go("request-reset")}>Need a new code?</button>}
        <div className={styles.actions}>
          <button disabled={busy} type="button" onClick={()=>close(false)}>Cancel</button>
          {mode && <button type="submit" disabled={busy}>{busy?mode==="request-reset"?"Sending…":"Checking…":submitLabels[mode]}</button>}
        </div>
      </form>}
    </dialog>
  </>;
}
