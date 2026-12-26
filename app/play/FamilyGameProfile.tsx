"use client";

import { SignIn, useAuth, useClerk, UserButton } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { launchBikes } from "../../public/play/bodee-bikes/bikes-launch.js";
import "../../public/play/bodee-bikes/bikes-launch.css";
import HomeLanGames from "@/components/HomeLanGames";
import styles from "./family-game-profile.module.css";

type Game = "family-paintball" | "tank-battle" | "family-bikes";
type Profile = { name: string; allowed: boolean; reason: string; remainingSeconds: number; usedSeconds: number; dailyMinutes: number };
type Student = Profile & { id: string };
type SwitchOptions = { pin: boolean; password: boolean; locked: boolean; canSetPin: boolean };
type Approval = { token: string; profiles: Pick<Student, "id" | "name">[] };
class GameError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
const stamp = (seconds: number) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;

async function api<T>(action: string, input = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/family-game-profile/", {
    method: "POST", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...input }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (action === "status" && response.status === 401) return { profile: null } as T;
    throw new GameError(result.error || "Could not reach BodeeGuard. Please try again.", response.status);
  }
  return result;
}

function ParentCheck({ options, cancel, signIn, switched }: {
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
    const timer = window.setTimeout(clear, 60000);
    const hide = () => { if (document.hidden) clear(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", clear);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", clear);
    };
  }, [approval]);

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

  return <>
    <h2>{approval ? "Who’s playing next?" : "Switch player"}</h2>
    {approval ? <div className={styles.picker}>
      {approval.profiles.length === 0 && <p>No other active children on this family account.</p>}
      {approval.profiles.map(child => <button type="button" key={child.id} disabled={busy}
        onClick={() => choose(child.id)}>Play as {child.name}</button>)}
    </div> : !needsLogin && <>
      <p>Parents can approve one switch here. Your dashboard stays signed out.</p>
      <form onSubmit={confirm} className={styles.check} autoComplete="off">
        <label htmlFor="switch-secret">{usePin ? "Family Games PIN" : "BodeeGuard parent password"}</label>
        <input key={String(usePin)} ref={field} id="switch-secret" type="password" required
          inputMode={usePin ? "numeric" : "text"} pattern={usePin ? "[0-9]{4}" : undefined}
          minLength={usePin ? 4 : 6} maxLength={usePin ? 4 : 64} autoComplete="off" readOnly={busy}
          placeholder={usePin ? "4 digits" : "Parent password"} aria-describedby="switch-help" />
        <p id="switch-help">{usePin ? "Enter the four digits you chose for Family Games." :
          "Use the password you enter to exit BodeeGuard on your child’s computer."}</p>
        <button disabled={busy}>{busy ? "Checking…" : "Choose player"}</button>
      </form>
    </>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.links}>
      {!approval && !needsLogin && options.pin && options.password && <button type="button" disabled={busy}
        onClick={() => { setUsePin(!usePin); setError(""); }}>
        {usePin ? "Use parent password" : "Use Family Games PIN"}
      </button>}
      {!approval && <button type="button" disabled={busy} onClick={signIn}>
        {options.canSetPin ? options.pin ? "Sign in to reset PIN" : "Sign in to set a PIN" : "Sign in as a parent"}
      </button>}
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
    </div>
  </>;
}

export default function FamilyGameProfile({ game, timedLan = false }: { game: Game; timedLan?: boolean }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const preview = `/play/${game}/?profiles=1`;
  const closeRace = useRef<null | (() => void)>(null);
  useEffect(() => () => { closeRace.current?.(); }, []);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<Student[]>([]);
  const [selected, setSelected] = useState("");
  const [switching, setSwitching] = useState<"check" | "login" | null>(null);
  const [options, setOptions] = useState<SwitchOptions>();
  const [pinAction, setPinAction] = useState<"keep" | "set" | "remove">("keep");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoaded) return;
    const controller = new AbortController();
    const update = async () => {
      setLoading(true);
      setError("");
      setSwitching(null);
      setPinAction("keep");
      setProfile(null);
      setChildren([]);
      try {
        if (isSignedIn) {
          const { profiles, switching } = await api<{ profiles: Student[]; switching?: SwitchOptions }>("profiles", {}, controller.signal);
          if (controller.signal.aborted) return;
          setOptions(switching);
          setChildren(profiles);
          setSelected(value => profiles.some(p => p.id === value) ? value : profiles[0]?.id ?? "");
        } else {
          const { profile, switching } = await api<{ profile: Profile | null; switching?: SwitchOptions }>("status", {}, controller.signal);
          if (controller.signal.aborted) return;
          setOptions(switching);
          setProfile(profile);
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load profiles.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void update();
    return () => controller.abort();
  }, [isLoaded, isSignedIn, refresh]);

  async function pair(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = new FormData(event.currentTarget);
    const pin = pinAction === "set" ? form.get("pin") : pinAction === "remove" ? null : undefined;
    if (pinAction === "set" && (!pin || pin !== form.get("repeatPin"))) {
      setError("The PINs didn’t match. Enter the same four digits twice.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("pair", { studentId: selected, pin });
      setPinAction("keep");
      // End the adult login before handing the device to the child.
      await signOut({ redirectUrl: preview });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set up the profile.");
    } finally { setBusy(false); }
  }

  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (game === "family-bikes") {
        closeRace.current = launchBikes({
          request: (action: string, id: string) => api("bikes-" + action, { id }),
          finished: (reason: string) => {
            closeRace.current = null;
            setBusy(false);
            if (reason) setError(reason);
            else setRefresh(value => value + 1);
          },
        });
        return;
      }
      const { action, pass } = await api<{ action: string; pass: string }>("start", { game });
      if (action !== `https://play.bodeebooks.com/${game}/start`) throw new Error("Unrecognized game address.");
      const form = document.createElement("form");
      form.method = "POST";
      form.action = action;
      const field = document.createElement("input");
      field.type = "hidden";
      field.name = "pass";
      field.value = pass;
      form.append(field);
      document.body.append(form);
      form.submit();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the game.");
      setBusy(false);
    }
  }

  if (!isLoaded || loading) return <p role="status">Checking your family’s game time…</p>;
  const status = new URLSearchParams(window.location.search).get("session");
  return <>
    <section className={styles.card} aria-label="Shared Family Games time">
      <p className={styles.eyebrow}>BodeeGuard · Family Games</p>
      {status && !isSignedIn && <p role="status">{status === "ended" ? "Game time ended or play was paused. Check your time below." :
        status === "connection" ? "The game closed because it couldn’t check your time. Try again when you’re connected." :
        status === "game-error" ? "The game couldn’t load. Your session was closed." :
        status === "lan-join" ? "That timed LAN invitation can’t be reopened. Choose the Windows game again." :
        status === "duplicate" ? "This game is already open in another tab." : "Your game is closed."}</p>}
      {isSignedIn ? <>
        <div className={styles.row}><h2>Who’s playing?</h2><UserButton /></div>
        {children.length > 0 && <form className={styles.check} onSubmit={pair} autoComplete="off">
          <label htmlFor="game-child">Child profile</label>
          <select id="game-child" value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}>
            {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
          </select>
          <p>We’ll sign you out before handing this device to your child.</p>
          {options?.canSetPin && <>
            <label htmlFor="pin-action">Switching players</label>
            <select id="pin-action" value={pinAction} disabled={busy}
              onChange={e => { setPinAction(e.target.value as typeof pinAction); setError(""); }}>
              <option value="keep">{options.pin ? "Keep Family Games PIN" : options.password ? "Use BodeeGuard parent password" : "Sign in each time"}</option>
              <option value="set">{options.pin ? "Change four-digit PIN" : "Set a four-digit PIN"}</option>
              {options.pin && <option value="remove">Remove Family Games PIN</option>}
            </select>
            {pinAction === "set" && <>
              <p>One PIN for switching players across your family’s paired browsers. Your BodeeGuard password stays the same.</p>
              <div className={styles.pinRow}>
                {["pin", "repeatPin"].map((name, i) => <label key={name}>{i ? "Confirm PIN" : "New PIN"}
                  <input name={name} type="password" inputMode="numeric" pattern="[0-9]{4}" required
                    minLength={4} maxLength={4} autoComplete="new-password" disabled={busy} />
                </label>)}
              </div>
            </>}
            {pinAction === "remove" && <p>This removes the PIN from all your family’s paired browsers.</p>}
          </>}
          <button type="submit" disabled={busy}>{busy ? "Setting up…" : pinAction === "keep" ? "Use this profile" : "Save and use this profile"}</button>
        </form>}
        {children.length === 0 && !error && <p>Add a child in BodeeGuard first, then come back to play.</p>}
      </> : profile && !switching ? <>
        <h2>Playing as {profile.name}</h2>
        <p className={styles.clock}>{stamp(profile.remainingSeconds)} <span>left today</span></p>
        <p>{stamp(profile.usedSeconds)} used · {profile.dailyMinutes} min daily allowance, plus any time you’ve earned.</p>
        <p>Racing, Paintball and Tank Battle share your BodeeGuard Family Games time.</p>
        {!profile.allowed && <p className={styles.error}>{profile.reason}</p>}
        <button type="button" disabled={busy || !profile.allowed} onClick={start}>{busy ? "Opening…" : "Play →"}</button>
        {game !== "family-bikes" && timedLan && profile.allowed && <details className={styles.legacy}>
          <summary>Join LAN with BodeeGuard</summary>
          <p>Counts towards your daily allowance. Ask the Windows host to turn on Browser Play.</p>
          <HomeLanGames game={game} className={styles.legacyRoom} timed />
        </details>}
        <div className={styles.links}>
          {game !== "family-bikes" && <a href="/play/family-bikes/">Play Bodee Bikes</a>}
          {game === "family-bikes" && <a href="/play/family-paintball/?profiles=1">Play Paintball instead</a>}
          <a href={game === "tank-battle" ? "/play/family-paintball/?profiles=1" : "/play/tank-battle/?profiles=1"}>{game === "tank-battle" ? "Play Paintball instead" : "Play Tank Battle instead"}</a>
          <button type="button" disabled={busy} onClick={() => {
            setError("");
            setSwitching(options && !options.locked && (options.pin || options.password) ? "check" : "login");
          }}>Switch player (parent)</button>
          <button type="button" onClick={() => setRefresh(value => value + 1)}>Refresh time</button>
        </div>
      </> : profile && switching === "check" && options ? <ParentCheck options={options}
        cancel={() => setSwitching(null)} signIn={() => setSwitching("login")}
        switched={() => { setLoading(true); setRefresh(value => value + 1); }} /> : <>
        <h2>{switching ? "Switch player" : "Set up this device"}</h2>
        <p>{switching && options?.locked ? "Too many attempts. Sign in as a parent to switch players and restore quick switching." :
          "An invited parent signs in to choose a child and manage the Family Games PIN. The child won’t get access to the parent account."}</p>
        <SignIn routing="hash" forceRedirectUrl={preview} />
        {switching && <div className={styles.links}><button type="button" onClick={() => setSwitching(null)}>Cancel</button></div>}
      </>}
      {error && <div role="alert" className={styles.error}>{error}{" "}
        {!busy && <button type="button" onClick={() => setRefresh(value => value + 1)}>Check again</button>}
      </div>}
    </section>
    {game !== "family-bikes" && isSignedIn && children.length > 0 && <details className={styles.legacy}>
      <summary>Parent tools: direct LAN play</summary>
      <p>Direct LAN joins don’t use the shared game clock. Use a child profile above for timed play.</p>
      <HomeLanGames game={game} className={styles.legacyRoom} />
    </details>}
  </>;
}
