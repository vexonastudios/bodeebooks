"use client";

import { useReverification } from "@clerk/nextjs";
import { LockKeyhole, LockKeyholeOpen, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { askParent } from "./parent-unlock";
import styles from "./parent-pin.module.css";

type Mode = "unlock" | "setup" | "change" | "remove";
type State = { pin?: boolean; locked?: boolean; unlocked?: boolean; remaining?: number; error?: string };
const post = (mode: Mode | "status" | "lock", value?: string) => fetch("/api/parent-controls/", {
  method:"POST", credentials:"same-origin", redirect:"error", cache:"no-store",
  headers:{"Content-Type":"application/json"}, body:JSON.stringify({mode,value}),
});
async function read(response: Response) {
  const result: State = await response.json();
  if (!response.ok) throw new Error(result.error || "Couldn’t verify your parent account. Please try again.");
  return result;
}

export default function ParentPin({compact, guard, account}: {compact?:boolean; guard?:boolean; account?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<((success:boolean)=>void) | null>(null);
  const generation = useRef(0);
  const [mode,setMode] = useState<Mode | null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [until,setUntil] = useState(0);
  const [seconds,setSeconds] = useState(0);
  const verifySetup = useReverification(async (value:string):Promise<State> => {
    const response = await post("setup",value);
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
    const ms = s.unlocked ? Math.min(300000,s.remaining || 0) : 0;
    setUntil(ms ? Date.now()+ms : 0);
    setSeconds(Math.ceil(ms/1000));
  },[]);
  useEffect(()=>{
    if (!until) return;
    const id = window.setInterval(()=>{
      const left = Math.max(0,Math.ceil((until-Date.now())/1000));
      setSeconds(left);
      if (!left) { setUntil(0); setMessage(""); }
    },1000);
    return ()=>window.clearInterval(id);
  },[until]);

  const begin = useCallback(async (resolve:(ok:boolean)=>void, action?:Mode) => {
    if (pending.current) return resolve(false);
    pending.current = resolve;
    const run = ++generation.current;
    setMessage(""); setError(""); setMode(null); setBusy(true);
    try {
      const state = await read(await post("status"));
      if (generation.current !== run) return;
      sync(state);
      if (state.unlocked && !action) return close(true);
      if (state.locked) throw new Error("Too many incorrect attempts. Wait 15 minutes after the last attempt and try again.");
      setMode(state.unlocked && action ? action : state.pin ? "unlock" : "setup");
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
      if (document.hidden || pending.current) return;
      const run=++generation.current;
      void post("status").then(read).then(state=>{ if (generation.current===run) sync(state); })
        .catch(()=>{ if (generation.current===run) sync({}); });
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
    if (mode && !busy) dialog.current?.querySelector("input")?.focus();
  },[mode,busy]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !mode) return;
    const form=event.currentTarget;
    const data = new FormData(form);
    const value = String(data.get("value") || "");
    form.reset();
    if ((mode==="setup" || mode==="change") && value!==data.get("repeat")) {
      setError("Those PINs didn’t match. Enter the same four digits twice.");
      form.querySelector("input")?.focus();
      return;
    }
    setBusy(true); setError("");
    const run=generation.current;
    try {
      // Leave the top layer free for Clerk's own verification dialog.
      if (mode==="setup") dialog.current?.close();
      const result = mode==="setup" ? await verifySetup(value) : await post(mode,value).then(response=>{
        if (response.status===428) {sync({});setMode("unlock");}
        return read(response);
      });
      if (!result) throw new Error("Parent verification canceled. No changes were made.");
      if (result.error) throw new Error(result.error);
      if (run!==generation.current) return;
      sync(result);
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
    if (busy) return;
    setBusy(true);setMessage("");
    const run=++generation.current;
    try {
      await read(await post("lock"));
      if (generation.current===run) sync({});
    } catch {setMessage("Couldn’t lock. Try again or sign out.");}
    finally {setBusy(false);}
  }
  const creating=mode==="setup"||mode==="change";
  return <>
    {(!guard || seconds>0 || message) && <div className={styles.bar} data-floating={guard || undefined} data-compact={compact || undefined}>
      <span>{seconds ? <LockKeyholeOpen size={16} aria-hidden/> : <LockKeyhole size={16} aria-hidden/>}
        {seconds ? "Parent controls open · "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0") : "Parent controls locked"}</span>
      {seconds ? <>
        {!compact && !guard && !account && <>
          <button type="button" disabled={busy} onClick={()=>void begin(()=>{}, "change")}>Change PIN</button>
          <button type="button" disabled={busy} onClick={()=>void begin(()=>{}, "remove")}>Remove PIN</button>
        </>}
        <button type="button" disabled={busy} onClick={lock}>Lock now</button>
      </> : !guard && <button type="button" disabled={busy} onClick={()=>void askParent()}>Unlock</button>}
      {message && <span role="status">{message}</span>}
    </div>}
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="pin-heading" onCancel={e=>{e.preventDefault();if(!busy)close(false);}}>
      <form onSubmit={submit} autoComplete="off">
        <ShieldCheck size={29} color="#166340" aria-hidden/>
        <h2 id="pin-heading">{mode==="setup"?"Set your parent PIN":mode==="remove"?"Remove parent PIN?":mode==="change"?"Change parent PIN":"Unlock parent controls"}</h2>
        {mode && <p>{mode==="remove"?"This removes the PIN for the whole family and locks all sessions. You’ll need to verify your sign-in and set a new PIN before changing settings or switching players.":
          mode==="change"?"This changes the PIN for your family and locks all sessions.":
          (creating?"Choose four digits only parents know. You may need to verify your sign-in. ":"Use your four-digit Family Games PIN. ")+
          "Controls stay open for five minutes or until you hand this browser to a player."}</p>}
        {mode && mode!=="remove" && (creating?["value","repeat"]:["value"]).map(name=>
          <label key={mode+name}>{name==="repeat"?"Confirm new PIN":creating?"New parent PIN":"Parent PIN"}
            <input name={name} type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4}
              disabled={busy} autoComplete="off" required aria-describedby="pin-message"/>
          </label>)}
        <div role="alert" id="pin-message">{error}</div>
        <div className={styles.actions}>
          <button disabled={busy} type="button" onClick={()=>close(false)}>Cancel</button>
          {mode && <button type="submit" disabled={busy}>{busy?"Checking…":mode==="setup"?"Set PIN and continue":mode==="change"?"Save PIN":mode==="remove"?"Remove PIN":"Unlock and continue"}</button>}
        </div>
      </form>
    </dialog>
  </>;
}
