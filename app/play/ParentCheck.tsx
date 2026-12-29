"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ShieldCheck, UserRoundCheck } from "lucide-react";
import styles from "./family-game-profile.module.css";

import { askParent } from "../family/parent-unlock";

export type SwitchOptions = { parentPin?: boolean; pin: boolean; password: boolean; locked: boolean; canSetPin: boolean };
type Approval = { token: string; profiles: { id: string; name: string }[] };
class GameError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
export const gameOpen = "A game is already open for this player.";

export async function api<T>(action: string, input = {}, signal?: AbortSignal): Promise<T> {
  const send = () => fetch("/api/family-game-profile/", {
    method: "POST", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...input }),
  });
  let response = await send();
  // The API returns 428 only before a protected change has been applied.
  if (response.status === 428 && ["family","pair","forget"].includes(action)) {
    if (!await askParent() || signal?.aborted) throw new Error("The original request wasn’t approved. Try again to continue.");
    response = await send();
  }
  const result = await response.json();
  if (!response.ok) {
    if (action === "status" && response.status === 401) return { profile: null } as T;
    if ((action === "start" || action === "bikes-start") && response.status === 409 &&
        /close the other game/i.test(result.error)) throw new Error(gameOpen);
    throw new GameError(result.error || "Could not reach BodeeGuard. Please try again.", response.status);
  }
  return result;
}

export function ParentCheck({ options, cancel, signIn, switched }: {
  options: SwitchOptions; cancel: () => void; signIn: () => void; switched: () => void;
}) {
  const [usePin, setUsePin] = useState(options.pin);
  const [approval, setApproval] = useState<Approval | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!approval) return;
    function clear() {
      setApproval(null);
      setError("Confirm again to choose a player.");
    }
    const timer = window.setTimeout(clear, options.parentPin ? 300000 : 60000);
    const hide = () => { if (document.hidden) clear(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", clear);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", clear);
    };
  }, [approval, options.parentPin]);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !field.current) return;
    const value = field.current.value;
    field.current.value = "";
    setBusy(true);
    setError("");
    try {
      const result = await api<Approval>("switch-unlock", { value });
      if (!document.hidden) setApproval(result);
    } catch (e) {
      if (e instanceof GameError && [401, 429].includes(e.status)) setNeedsLogin(true);
      setError(e instanceof Error ? e.message : "Could not check your details.");
      field.current?.focus();
    } finally { setBusy(false); }
  }

  async function choose(studentId: string) {
    if (!approval || busy) return;
    setBusy(true);
    try {
      await api("switch-player", { token: approval.token, studentId });
      switched();
    } catch (e) {
      setApproval(null);
      if (e instanceof GameError && [401, 429].includes(e.status)) setNeedsLogin(true);
      setError(e instanceof Error ? e.message : "Could not switch players.");
    } finally { setBusy(false); }
  }

  let signInLabel = "Sign in as a parent";
  if (options.parentPin && options.pin) signInLabel = "Forgot PIN? Sign in as a parent";
  if (!options.parentPin && !needsLogin && options.canSetPin)
    signInLabel = options.pin ? "Sign in to reset PIN" : "Sign in to set a PIN";

  return <>
    <h2>{approval ? "Who’s playing next?" : "Switch player"}</h2>
    {approval ? <div className={styles.picker}>
      {approval.profiles.length === 0 && <p>No other active children on this family account.</p>}
      {approval.profiles.map(child => <button type="button" key={child.id} disabled={busy}
        onClick={() => choose(child.id)}><UserRoundCheck size={19} aria-hidden />Use {child.name}’s profile</button>)}
    </div> : !needsLogin && <>
      <p>{options.parentPin ? "Enter your parent PIN. You have five minutes to choose one player." : "Parents can approve one switch here."} Your dashboard stays signed out.</p>
      <form onSubmit={confirm} className={styles.check} autoComplete="off">
        <label htmlFor="switch-secret">{usePin ? (options.parentPin ? "Parent PIN" : "Family Games PIN") : "BodeeGuard parent password"}</label>
        <input key={String(usePin)} ref={field} id="switch-secret" type="password" required
          inputMode={usePin ? "numeric" : "text"} pattern={usePin ? "[0-9]{4}" : undefined}
          minLength={usePin ? 4 : 6} maxLength={usePin ? 4 : 64} autoComplete="off" readOnly={busy}
          placeholder={usePin ? "4 digits" : "Parent password"} aria-describedby="switch-help" />
        <p id="switch-help">{usePin ? "Use the same four digits as your family settings." :
          "Use the password you enter to exit BodeeGuard on your child’s computer."}</p>
        <button disabled={busy}><ShieldCheck size={19} aria-hidden />{busy ? "Checking…" : "Choose player"}</button>
      </form>
    </>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.links}>
      {!approval && !needsLogin && options.pin && options.password && <button type="button" disabled={busy}
        onClick={() => { setUsePin(!usePin); setError(""); }}>
        {usePin ? "Use parent password" : "Use Family Games PIN"}
      </button>}
      {!approval && <button type="button" disabled={busy} onClick={signIn}>
        {signInLabel}
      </button>}
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
    </div>
  </>;
}
