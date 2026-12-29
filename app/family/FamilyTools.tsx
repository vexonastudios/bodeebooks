"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Activity, BookOpen, Gamepad2, Mail, MonitorSmartphone } from "lucide-react";
import { api } from "../play/ParentCheck";
import { deviceApproved, track, startAccess } from "./onboarding";
import styles from "./family.module.css";

export type FamilyOptions = {
  pairing: boolean; sync: boolean; revision: number; updates?: boolean;
  notice?: string; plan: "free" | "guard" | "plus";
};
export type ActivitySummary = {
  week?: { gameSeconds: number; sessions: number; workouts?: number; peSeconds?: number; listeningSeconds?: number };
  games?: {key:string; name:string; week:number; seconds:number; sessions:number; best?:number; unit?:string}[];
  records?: { harvest?: number; fence?: number };
  devices?: { id: string; expiresAt: string | null }[];
};
export function duration(value: number) {
  const sec = Math.max(0, Math.floor(value));
  if (sec >= 3600) return Math.floor(sec / 3600) + "h " + Math.floor(sec % 3600 / 60) + "m";
  if (sec === 0 || sec % 60 === 0) return sec / 60 + " min";
  return sec < 60 ? sec + "s" : Math.floor(sec / 60) + "m " + sec % 60 + "s";
}

export function Week({ child }: {child: ActivitySummary}) {
  const week = child.week;
  if (!week) return null;
  return <section className={styles.week} aria-label="Last seven days">
    <strong>Last 7 days</strong>
    <div><Gamepad2 size={17} aria-hidden />Game time <b>{duration(week.gameSeconds)}</b></div>
    <div><MonitorSmartphone size={17} aria-hidden />Timed sessions <b>{week.sessions}</b></div>
    {week.workouts !== undefined && <>
      <div><Activity size={17} aria-hidden />PE workouts <b>{week.workouts} · {duration(week.peSeconds ?? 0)}</b></div>
      <div><BookOpen size={17} aria-hidden />Listening <b>{duration(week.listeningSeconds ?? 0)}</b></div>
    </>}
    {child.games && child.games.length > 0 && <details className={styles.gameReport}>
      <summary>Progress by game ({child.games.length})</summary>
      <p>Game time includes all timed play. The list below starts when you turn on sync. Returning to a game after switching tabs can count as a new session.</p>
      {child.games.map(game => <div key={game.key}>
        <b>{game.name}</b>
        <span>{duration(game.week)} in the last 7 days · {duration(game.seconds)} total · {game.sessions} {game.sessions === 1 ? "session" : "sessions"}</span>
        {game.best != null && <span>Best {game.best.toLocaleString()} {game.unit}</span>}
      </div>)}
    </details>}
    {!child.games && <>
    {(child.records?.harvest != null || child.records?.fence != null) && <strong>Personal bests</strong>}
    {child.records?.harvest != null && <div>Harvest Dash <b>Level {child.records.harvest} cleared</b></div>}
    {child.records?.fence != null && <div>Fence Busters <b>Best {child.records.fence.toLocaleString()}</b></div>}
      </>}
  </section>;
}

type Commit = (input: Record<string, unknown>, message: string) => Promise<void>;

export function Preferences({ options, commit, busy, hideUpdates }: {options: FamilyOptions; commit: Commit; busy: boolean; hideUpdates?:boolean}) {
  return <div id="preferences" className={styles.tools}>
    <div className={styles.option}>
      <h3>Family progress</h3>
      <p>{options.sync ? "Sync is on for all children." : "Sync is off. Game limits still work across connected browsers."}</p>
      <p>Save playtime by game, supported scores and levels, audiobook bookmarks and listening time, and completed PE workouts. Detailed saves stay on each device.</p>
      <a href="/privacy/">How we protect your family’s data</a>
      <div className={styles.actions}>
        <button type="button" className={options.sync ? styles.remove : undefined} disabled={busy} onClick={() => {
          if (options.sync && !window.confirm("Turn off sync and delete all children’s cloud bookmarks, listening totals, workout summaries and game records? Local saves and game limits will stay.")) return;
          commit({operation:"sync", enabled:!options.sync, remove:options.sync, revision:options.revision},
            options.sync ? "Sync is off. Cloud progress was removed." : "Sync is on. Reopen activities to start syncing.");
        }}>{options.sync ? "Turn off and delete cloud progress" : "Enable family sync"}</button>
      </div>
    </div>
    {!hideUpdates && <ParentUpdates options={options} busy={busy} commit={commit}/>}
  </div>;
}

export function ParentUpdates({options,commit,busy}: {options: FamilyOptions; commit: Commit; busy:boolean}) {
  const [requested,setRequested]=useState<boolean>();
  const saving=requested!==undefined;
  return <div aria-busy={busy}>
    {typeof options.updates === "boolean" && <div className={styles.option} id="parent-updates">
      <h3><Mail size={18} aria-hidden /> Parent emails</h3>
      <p>Vexona Studios may send up to five tips in your first month, then occasional news about audiobooks, family games, PE and BodeeGuard offers. Your choice won’t affect account or security email.</p>
      <label className={styles.check}>
        <input type="checkbox" checked={saving ? requested : options.updates} disabled={busy} onChange={event => {
          const enabled = event.currentTarget.checked;
          setRequested(enabled);
          void commit({operation:"updates", enabled, notice:options.notice}, enabled ? "Subscribed to parent updates." : "Unsubscribed from parent updates.")
            .finally(()=>setRequested(undefined));
        }} />
        Send updates to my verified parent email
      </label>
      <small aria-live="polite">{saving ? "Saving your choice…" : "Optional. Uncheck to unsubscribe at any time."}</small>
    </div>}
  </div>;
}

function useExpiry(until?: string) {
  const [time,setTime] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const timer = window.setInterval(() => setTime(Date.now()),1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const seconds = until ? Math.max(0,Math.ceil((Date.parse(until)-time)/1000)) : 0;
  return seconds ? duration(seconds) : "";
}

export function PairChild({ destination }: { destination: string }) {
  const [link,setLink] = useState<{code:string; expiresAt:string}>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const left = useExpiry(link?.expiresAt);
  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const confirmation = event ? new FormData(event.currentTarget).get("confirmation") : null;
    setBusy(true); setError("");
    try {
      if (event) {
        track("code","code_submit");
        await api("device-link",{operation:"claim",confirmation});
        track("code","code_connected");
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("family-games-player");
          channel.postMessage("changed");
          channel.close();
        }
        window.location.replace(destination);
      } else {
        startAccess("code");
        setLink(await api<{code:string; expiresAt:string}>("device-link",{operation:"request"}));
        track("code","code_shown");
      }
    } catch (e) {
      track("code","code_error");
      setError(e instanceof Error ? e.message : "Try connecting again.");
    }
    finally { setBusy(false); }
  }
  return <div className={styles.pair}>
    {!link || !left ? <>
      <div className={styles.actions}><strong>On a child’s device?</strong>
        <button type="button" disabled={busy} onClick={() => void submit()}>Get a device code</button>
      </div>
      <small>{link ? "The code expired. Request a new one." : "A parent can approve this browser from their phone."}</small>
    </> : <>
      <h3>Connect a child’s device</h3>
      <p>On your phone, open <strong>www.bodeebooks.com/family/</strong>, sign in as a parent and choose <strong>Connect a device</strong> under the child’s name. This browser will remember that child until you disconnect it.</p>
      <output className={styles.code} aria-label="Device code">{link.code}</output>
      <small>Expires in {left}. Only share it with your parent.</small>
      <form autoComplete="off" className={styles.editor} onSubmit={submit}>
        <label>Confirmation from parent<input name="confirmation" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
        <div className={styles.actions}>
          <button disabled={busy}>Connect this browser</button>
          <button disabled={busy} type="button" className={styles.link} onClick={()=>{setLink(undefined);setError("");}}>Cancel</button>
        </div>
      </form>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function Devices({child, pairing, commit, busy}: {
  child: ActivitySummary & {id:string;name:string}; pairing:boolean; commit:Commit; busy:boolean;
}) {
  const [confirmation,setConfirmation] = useState<{confirmation:string;expiresAt:string}>();
  const [sending,setSending] = useState(false);
  const [error,setError] = useState("");
  const left = useExpiry(confirmation?.expiresAt);
  async function approve(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || busy) return;
    const code = new FormData(event.currentTarget).get("code");
    setSending(true); setError("");
    try {
      track("setup","device_submit");
      setConfirmation(await api<{confirmation:string;expiresAt:string}>("family",{operation:"approve-device",studentId:child.id,code}));
      deviceApproved(false);
    } catch(e) {
      track("setup","device_error");
      setError(e instanceof Error ? e.message : "Check the device code.");
    }
    finally {setSending(false);}
  }
  if (!pairing && !child.devices?.length) return null;
  return <details data-connect className={styles.devices}>
    <summary>{pairing ? "Connect a device" : "Connected browsers"} · {child.devices?.length || 0} connected</summary>
    {pairing && (confirmation && left ? <>
      <p>Enter this confirmation on <strong>{child.name}’s device</strong>. Keep it private.</p>
      <output className={styles.code} aria-label="Parent confirmation">{confirmation.confirmation}</output>
      <small>Expires in {left}. Refresh profiles after connecting.</small>
      <button className={styles.link} type="button" onClick={()=>setConfirmation(undefined)}>Done</button>
    </> : <form className={styles.editor} autoComplete="off" onSubmit={approve}>
      <p>On the other browser, open Family account and choose Get a device code. Use only a code you see on {child.name}’s device.</p>
      <label>Device code<input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} /></label>
      <div className={styles.actions}><button disabled={busy || sending}>Approve for {child.name}</button></div>
    </form>)}
    {error && <p role="alert">{error}</p>}
    {child.devices?.map(device=><div key={device.id} className={styles.deviceRow}>
      <span>Browser {device.id.slice(0,8).toUpperCase()} · {device.expiresAt ? "Reconnect by " + new Date(device.expiresAt).toLocaleDateString() : "Remembered"}</span>
      <button type="button" className={styles.link} disabled={busy} onClick={()=>{
        if (window.confirm("Disconnect Browser " + device.id.slice(0,8).toUpperCase() + " and end its current game?")) commit({operation:"disconnect",deviceId:device.id,studentId:child.id},"Browser disconnected.");
      }}>Disconnect</button>
    </div>)}
  </details>;
}
