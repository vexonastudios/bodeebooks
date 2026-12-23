"use client";

import { SignIn, useAuth, useClerk, UserButton } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { launchBikes } from "../../public/play/bodee-bikes/bikes-launch.js";
import "../../public/play/bodee-bikes/bikes-launch.css";
import HomeLanGames from "@/components/HomeLanGames";
import styles from "./family-game-profile.module.css";

type Game = "family-paintball" | "tank-battle" | "family-bikes";
type Profile = { name: string; allowed: boolean; reason: string; remainingSeconds: number; usedSeconds: number; dailyMinutes: number };
type Student = Profile & { id: string };
const stamp = (seconds: number) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;

async function api<T>(action: string, input = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/family-game-profile/", {
    method: "POST", cache: "no-store", signal,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...input }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (action === "status" && response.status === 401) return { profile: null } as T;
    throw new Error(result.error || "Could not reach BodeeGuard. Please try again.");
  }
  return result;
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
  const [switching, setSwitching] = useState(false);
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
      try {
        if (isSignedIn) {
          const { profiles } = await api<{ profiles: Student[] }>("profiles", {}, controller.signal);
          setChildren(profiles);
          setSelected(value => profiles.some(p => p.id === value) ? value : profiles[0]?.id ?? "");
        } else {
          const { profile } = await api<{ profile: Profile | null }>("status", {}, controller.signal);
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

  async function pair() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      await api("pair", { studentId: selected });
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
        {children.length > 0 && <>
          <label htmlFor="game-child">Child profile</label>
          <select id="game-child" value={selected} onChange={event => setSelected(event.target.value)}>
            {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
          </select>
          <p>Use your existing BodeeGuard profiles. No child email is needed.</p>
          <button type="button" disabled={busy} onClick={pair}>{busy ? "Setting up…" : "Use this profile"}</button>
        </>}
        {children.length === 0 && !error && <p>Add a child in BodeeGuard first, then come back to play.</p>}
      </> : profile && !switching ? <>
        <h2>Playing as {profile.name}</h2>
        <p className={styles.clock}>{stamp(profile.remainingSeconds)} <span>left today</span></p>
        <p>{stamp(profile.usedSeconds)} used · {profile.dailyMinutes} min daily allowance, plus any time you’ve earned.</p>
        <p>Paintball and Tank Battle use the same time as Family Games in BodeeGuard.</p>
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
          <button type="button" onClick={() => setSwitching(true)}>Switch player (parent)</button>
          <button type="button" onClick={() => setRefresh(value => value + 1)}>Refresh time</button>
        </div>
      </> : <>
        <h2>{switching ? "Switch player" : "Set up this device"}</h2>
        <p>An invited parent signs in to choose which child is playing. The child won’t get access to the parent account.</p>
        <SignIn routing="hash" forceRedirectUrl={preview} />
        {switching && <div className={styles.links}><button type="button" onClick={() => setSwitching(false)}>Cancel</button></div>}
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
