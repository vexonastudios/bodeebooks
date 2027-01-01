"use client";

import { onGameTimeChange, onParentExit, parentSignedOut, watchBrowserConflict } from "../../shared/family-events.js";
import { useAuth, useClerk, UserButton } from "@clerk/nextjs";
import { Bike, ChevronRight, CircleUserRound, Clock, Crosshair, LoaderCircle, LockKeyhole, LogOut, Play, RefreshCw, ShieldCheck, SlidersHorizontal, Swords, UserRoundCheck, UsersRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { launchBikes } from "../../public/play/bodee-bikes/bikes-launch.js";
import "../../public/play/bodee-bikes/bikes-launch.css";
import HomeLanGames from "@/components/HomeLanGames";
import GuardParentSignIn from "@/components/GuardParentSignIn";
import ParentPin from "../family/ParentPin";
import { ParentCheck, api, gameOpen, type SwitchOptions } from "./ParentCheck";
import { familyAccountUrl } from "../family/activities";
import { gameRestriction } from "./game-restriction";
import { campaignStep } from "@/shared/game-journey";
import GameDemo from "./GameDemo";
import styles from "./family-game-profile.module.css";

type Game = "family-paintball" | "tank-battle" | "family-bikes";
type Profile = { name: string; allowed: boolean; reason: string; remainingSeconds: number; usedSeconds: number; dailyMinutes: number };
type Student = Profile & { id: string };
function stamp(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
const games = {
  "family-bikes": { name: "Bodee Bikes", icon: Bike, href: "/play/family-bikes/" },
  "family-paintball": { name: "Paintball", icon: Crosshair, href: "/play/family-paintball/?profiles=1" },
  "tank-battle": { name: "Tank Battle", icon: Swords, href: "/play/tank-battle/?profiles=1" },
};

function GameLock({ reason, parent = false }: { reason: string; parent?: boolean }) {
  const { title, detail } = gameRestriction(reason, parent);
  return <div className={styles.lock} role="status">
    <strong><LockKeyhole size={20} aria-hidden />{title}</strong>
    <p>{detail}</p>
  </div>;
}

type GameProps = { game: Game; timedLan?: boolean; publicFamily?: boolean };

// A collapsed details element still mounts its children. Only start looking
// for a Windows lobby when someone actually opens the LAN section.
function LanOptions({ game, timed = false }: { game: Game; timed?: boolean }) {
  const [open, setOpen] = useState(() => timed && typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("lan") === "1");
  return <details open={open} className={timed ? styles.timedLan : styles.legacy} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{timed ? <><UsersRound size={20} aria-hidden />Join LAN Game<ChevronRight size={20} aria-hidden /></> : "Parent tools for direct LAN play"}</summary>
    <p>{timed ? <>Uses your BodeeGuard game time. {game === "family-bikes" ?
      "On Windows, open START-FAMILY-LAN.cmd. The first rider hosts the race. LAN bike and outfit changes stay on this device." :
      "Turn on Browser Play in the Windows lobby."}</> :
      "Direct LAN joins don’t use the shared game clock. Use a child profile above for timed play."}</p>
    {open && <HomeLanGames game={game} className={styles.legacyRoom} timed={timed} />}
  </details>;
}

export default function FamilyGameProfile(props: GameProps) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  useEffect(() => {
    if (isSignedIn) return onParentExit(() => window.location.reload());
  }, [isSignedIn]);
  if (!isLoaded) return <p role="status">Checking your family’s game time…</p>;
  // A new adult session must load its own roster. Signing out after pairing
  // must also discard the previous child's switch screen, even without a reload.
  return <ProfileCard key={isSignedIn ? `parent-${sessionId}` : "child"} {...props} isSignedIn={isSignedIn} />;
}

function ProfileCard({ game, timedLan = false, publicFamily, isSignedIn }: GameProps & { isSignedIn: boolean }) {
  const { signOut, user } = useClerk();
  const signedInAs = user?.primaryEmailAddress?.emailAddress;
  const familyAccount = familyAccountUrl("/play/" + game);
  const preview = `/play/${game}/?profiles=1` as const;
  const closeRace = useRef<null | (() => void)>(null);
  const playerChannel = useRef<BroadcastChannel | null>(null);
  useEffect(() => () => { closeRace.current?.(); }, []);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<Student[]>([]);
  const [differentFamily, setDifferentFamily] = useState(false);
  const [selected, setSelected] = useState("");
  const [switching, setSwitching] = useState<"check" | "login" | null>(null);
  const [options, setOptions] = useState<SwitchOptions>();
  const [pinAction, setPinAction] = useState<"keep" | "set" | "remove">("keep");
  const [paired, setPaired] = useState(false);
  const [waiting,setWaiting] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [demoEligible, setDemoEligible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [playError, setPlayError] = useState("");
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    // The cookie is shared across games. Never broadcast names, PINs or credentials.
    const reload = () => {
      closeRace.current?.();
      closeRace.current = null;
      setBusy(false);
      setChecking(false);
      setFeedback("");
      setLoading(true);
      setPlayError("");
      setRefresh(value => value + 1);
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) reload(); };
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("family-games-player");
    playerChannel.current = channel;
    if (channel && !isSignedIn) channel.onmessage = reload;
    if (!isSignedIn) window.addEventListener("pageshow", restore);
    return () => {
      playerChannel.current = null;
      channel?.close();
      window.removeEventListener("pageshow", restore);
    };
  }, [isSignedIn]);

  useEffect(() => {
    const controller = new AbortController();
    const update = async () => {
      setLoading(true);
      setError("");
      setSwitching(null);
      setPinAction("keep");
      setProfile(null);
      setDemoEligible(false);
      setWaiting(false);
      setChildren([]);
      setDifferentFamily(false);
      try {
        if (isSignedIn) {
          const { profiles, switching, differentFamily } = await api<{ profiles: Student[]; switching?: SwitchOptions; differentFamily?: boolean }>("profiles", {}, controller.signal);
          if (controller.signal.aborted) return;
          if (differentFamily) { setDifferentFamily(true); return; }
          setOptions(switching);
          setChildren(profiles);
          setSelected(value => profiles.some(p => p.id === value) ? value : profiles.length === 1 ? profiles[0].id : "");
        } else {
          const { profile, switching, demoEligible, demoBusy, disconnected } = await api<{ profile: Profile | null; switching?: SwitchOptions; demoEligible?:boolean; demoBusy?:boolean; disconnected?:boolean }>("status", {}, controller.signal);
          if (controller.signal.aborted) return;
          setOptions(switching);
          setProfile(profile);
          // A remembered pairing remains managed after a remote disconnect.
          // Only a local parent release can clear this additional browser hint.
          try {
            if (profile) localStorage.setItem("bb_family_managed","1");
            else if (disconnected) localStorage.removeItem("bb_family_managed");
            if(!profile && !demoBusy && !demoEligible && !localStorage.getItem("bb_family_managed")) campaignStep(game,"unavailable");
            setWaiting(profile===null && demoBusy===true && !localStorage.getItem("bb_family_managed"));
            setDemoEligible(profile===null && demoEligible===true && !localStorage.getItem("bb_family_managed"));
          } catch { setDemoEligible(false); }
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load profiles.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void update();
    return () => controller.abort();
  }, [isSignedIn, refresh, game]);

  useEffect(() => {
    if (!isSignedIn || !differentFamily || busy || loading || paired) return;
    let controller: AbortController | undefined;
    const update = async () => {
      controller?.abort();
      const request = controller = new AbortController();
      try {
        const data = await api<{ profiles: Student[]; switching?: SwitchOptions; differentFamily?: boolean }>("profiles", {}, request.signal);
        if (request.signal.aborted || data.differentFamily) return;
        setChildren(data.profiles);
        setOptions(data.switching);
        setSelected("");
        setDifferentFamily(false);
      } catch { /* Keep access paused until the server confirms the change. */ }
    };
    const stop = watchBrowserConflict(update);
    const stopLocal = onGameTimeChange(update);
    return () => { stop(); stopLocal(); controller?.abort(); };
  }, [isSignedIn, differentFamily, busy, loading, paired]);

  async function signOutParent() {
    if (busy || paired) return;
    setBusy(true);
    setError("");
    try { await signOut(() => parentSignedOut("/")); }
    catch { setError("Couldn’t sign out. Please try again."); }
    finally { setBusy(false); }
  }

  // Quietly refresh only the idle player card. Never tear down a live race,
  // parent verification, or a partially entered PIN for a clock update.
  const idle = !!profile && !busy && !loading && !switching && !isSignedIn;
  useEffect(() => {
    if (!idle) return;
    let controller: AbortController | undefined;
    const update = async () => {
      controller?.abort();
      const request = controller = new AbortController();
      try {
        const state = await api<{ profile: Profile | null; switching?: SwitchOptions }>("status", {}, request.signal);
        if (request.signal.aborted) return;
        setProfile(state.profile);
        setOptions(state.switching);
        if (!state.profile?.allowed) setPlayError("");
        const result = state.profile?.allowed ? "Game time updated." : "Checked just now. Games are still locked.";
        setFeedback(checking && state.profile ? result : "");
      } catch {
        if (checking && !request.signal.aborted) setFeedback("Couldn’t check game time. Check your connection and try again.");
      } finally {
        if (checking && !request.signal.aborted) setChecking(false);
      }
    };
    // Keep the card in place for a manual check. A player change cancels
    // the pending request, just as it does for automatic updates.
    if (checking) {
      void update();
      return () => controller?.abort();
    }
    const visible = () => { if (!document.hidden) void update(); };
    const stop = onGameTimeChange(update);
    const timer = window.setInterval(visible, 30000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    return () => {
      stop(); controller?.abort(); window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", visible);
    };
  }, [idle, checking]);

  function checkTime() {
    if (!idle) return;
    setChecking(true);
    setFeedback("");
    setPlayError("");
  }

  async function pair(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!isSignedIn || !selected || busy) return;
    const form = event && new FormData(event.currentTarget);
    const pin = pinAction === "set" ? form?.get("pin") : pinAction === "remove" ? null : undefined;
    if (!paired && pinAction === "set" && (!pin || pin !== form?.get("repeatPin"))) {
      setError("The PINs didn’t match. Enter the same four digits twice.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!paired) {
        await api("pair", { studentId: selected, pin });
        playerChannel.current?.postMessage("changed");
        setPinAction("keep");
        setPaired(true);
      }
      // End the adult login before handing the device to the child.
      await signOut(() => parentSignedOut(preview));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set up the profile.");
    } finally { setBusy(false); }
  }

  function launchFailed(message: string) {
    setPlayError(message);
    setBusy(false);
    // The schedule can close between the last status check and a launch.
    if (message.startsWith("BodeeGuard: ")) setRefresh(value => value + 1);
  }

  async function start() {
    if (busy || checking || !profile?.allowed || switching || isSignedIn) return;
    setBusy(true);
    setPlayError("");
    setFeedback("");
    setError("");
    try {
      if (game === "family-bikes") {
        closeRace.current = launchBikes({
          request: (action: string, id: string) => api("bikes-" + action, { id }),
          finished: (reason: string) => {
            closeRace.current = null;
            if (reason) launchFailed(reason);
            else { setBusy(false); setRefresh(value => value + 1); }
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
      launchFailed(e instanceof Error ? e.message : "Could not open the game.");
    }
  }

  if (loading) return <p role="status">Checking your family’s game time…</p>;
  const status = new URLSearchParams(window.location.search).get("session");
  const chosen = children.find(child => child.id === selected);
  const extraSeconds = profile ? profile.remainingSeconds - Math.max(0, profile.dailyMinutes * 60 - profile.usedSeconds) : 0;
  return <>
    <section className={styles.card} aria-label="Shared Family Games time">
      {(!profile || switching) && !demoEligible && <p className={styles.eyebrow}>BodeeGuard · Family Games</p>}
      {status && !isSignedIn && !switching && (!profile || profile.allowed) && <p role="status">{status === "ended" ? "Game time ended or play was paused. Check your time below." :
        status === "connection" ? "The game closed because it couldn’t check your time. Try again when you’re connected." :
        status === "game-error" ? "The game couldn’t load. Your session was closed." :
        status === "lan-join" ? "That timed LAN invitation can’t be reopened. Choose the Windows game again." :
        status === "duplicate" ? "This game is already open in another tab." : "Your game is closed."}</p>}
      {isSignedIn ? <>
        {!paired && <div className={styles.parentBar}>
          <UserButton />
          <span>Signed in{signedInAs && <> as <strong>{signedInAs}</strong></>}</span>
          <button type="button" disabled={busy} onClick={signOutParent}><LogOut size={16} aria-hidden /> Sign out</button>
        </div>}
        {!paired && !differentFamily && options?.parentPin && <ParentPin compact />}
        <h2>{differentFamily ? "Player access paused" : "Who’s playing?"}</h2>
        {differentFamily ? <div className={styles.demo}>
          <p role="status">If the email above is yours, stay signed in. Another family still has a player saved here. We’ll show your players as soon as that family disconnects this browser.</p>
          <a className={styles.demoPlay} href={familyAccount}><UsersRound size={20} aria-hidden />Review browser connection<ChevronRight size={18} aria-hidden /></a>
        </div> : paired ? <>
          {!error ? <p role="status">Signing you out before play…</p> : <>
            <p role="alert">The player is saved, but your parent account is still open. Sign out before handing the device back.</p>
            <button type="button" onClick={() => pair()}>Finish signing out</button>
          </>}
        </> : children.length > 0 && <form className={styles.check} onSubmit={pair} autoComplete="off">
          <label htmlFor="game-child">{publicFamily?"Player profile":"Child profile"}</label>
          <select id="game-child" disabled={busy} value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="" disabled>Choose a player</option>
            {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
          </select>
          {publicFamily && <div className={styles.profileLimits}>
            {chosen && typeof chosen.dailyMinutes === "number" && <span>{chosen.dailyMinutes} min daily</span>}
            <a href={familyAccount}><SlidersHorizontal size={16} aria-hidden />Manage game limits</a>
          </div>}
          {chosen?.allowed === false && <GameLock reason={chosen.reason} parent />}
          <p>We’ll sign you out and remember this player {publicFamily ? "until you disconnect this browser" : "for up to 7 days"}.</p>
          {!options?.parentPin && options?.canSetPin && <>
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
          <button type="submit" disabled={busy || !selected}><UserRoundCheck size={19} aria-hidden />{busy ? "Setting up…" : pinAction === "keep" ? "Use this profile" : "Save and use this profile"}</button>
        </form>}
        {!differentFamily && children.length === 0 && !error && <p>{publicFamily ? <a href={familyAccount}>Set up a player on your free family account</a> : "Add a child in BodeeGuard first, then come back to play."}</p>}
      </> : profile && !switching ? <>
        <h2 className={styles.player}><CircleUserRound aria-hidden size={27} />{profile.name}’s game time</h2>
        {!profile.allowed && <GameLock reason={profile.reason} />}
        <div className={styles.time}>
          {profile.allowed && <strong><Clock size={18} aria-hidden />{stamp(profile.remainingSeconds)} left today</strong>}
          <span>{stamp(profile.usedSeconds)} used · {profile.dailyMinutes} min daily limit</span>
          {extraSeconds > 0 && <span>{stamp(extraSeconds)} extra time remaining</span>}
        </div>
        {profile.allowed && playError && <div role="alert" className={styles.playError}>
          {playError === gameOpen ? <>
            <strong>{gameOpen}</strong>
            <p>Close it in the other tab or on the other device, then play again as {profile.name}. A browser game can take up to 45 seconds to clear.</p>
          </> : playError}
        </div>}
        <div className={styles.actions}>
          {profile.allowed && <button type="button" disabled={busy || checking} onClick={start}>
            {busy ? <><LoaderCircle className={styles.spin} size={20} aria-hidden />Opening…</> :
              <><Play size={19} fill="currentColor" aria-hidden />Play {games[game].name}</>}
          </button>}
          <button type="button" disabled={busy || checking} onClick={checkTime} aria-label={profile.allowed ? "Refresh time" : undefined} title={profile.allowed ? "Refresh time" : undefined}>
            <RefreshCw size={19} className={checking ? styles.spin : undefined} aria-hidden />
            {!profile.allowed && (checking ? "Checking…" : "Check again")}
          </button>
        </div>
        <div role="status" className={styles.feedback}>{feedback}</div>
        {timedLan && profile.allowed && !busy && <LanOptions game={game} timed />}
        {profile.allowed && <nav className={styles.otherGames} aria-label="Other games">
          <p>Other games share this time</p>
          {Object.entries(games).map(([key, { name, href, icon: Icon }]) => key !== game &&
            <a key={key} href={href}><Icon size={20} aria-hidden />{name}</a>)}
        </nav>}
        <div className={styles.tools}>
          <h3><ShieldCheck size={16} aria-hidden />Parent controls</h3>
          <button type="button" disabled={busy || checking} onClick={() => {
            setError("");
            setPlayError("");
            setFeedback("");
            setSwitching(options && !options.locked && (options.pin || options.password) ? "check" : "login");
          }}><UsersRound size={19} aria-hidden />Change player<ChevronRight size={17} aria-hidden /></button>
          {publicFamily && <a href={familyAccount}><SlidersHorizontal size={19} aria-hidden />Manage children and game limits<ChevronRight size={17} aria-hidden /></a>}
        </div>
      </> : publicFamily && !isSignedIn && !profile && !switching && !error && (demoEligible || waiting) && !window.location.hash ?
        <GameDemo game={game} account={familyAccount} waiting={waiting} attempt={attempt} retryStatus={()=>{setAttempt(n=>n+1);setRefresh(n=>n+1);}} />
      : publicFamily && !profile && !switching && !error && !window.location.hash ? <div className={styles.demo}>
        <h2>Play with a free account</h2>
        <p>Guest play isn’t available on this browser or connection. A parent can choose a player or set up a free account.</p>
        <a href={familyAccount} className={styles.demoPlay} onClick={()=>campaignStep(game,"account")}>
          <UsersRound size={20} aria-hidden/>Sign in or create an account<ChevronRight size={18} aria-hidden/>
        </a>
        <small>Google or email · No card needed</small>
        <div className={styles.links}><a href="/privacy/">Family account privacy</a></div>
      </div> : profile && switching === "check" && options ? <ParentCheck options={options}
        cancel={() => setSwitching(null)} signIn={() => setSwitching("login")}
        switched={() => { playerChannel.current?.postMessage("changed"); setLoading(true); setRefresh(value => value + 1); }} /> : !error && <>
        <h2>{profile ? "Change player" : "Choose a player"}</h2>
        <p>{profile ? `This browser remembers ${profile.name}. Your parent account was signed out to keep it private.` :
          publicFamily ? "Complete sign-in to choose who plays." : "An invited parent needs to set up this browser first."}</p>
        <p>{options?.locked ? "Too many attempts. Please wait 15 minutes before trying your parent PIN again." :
          "Sign in and confirm your four-digit parent PIN to choose a player. We will sign you out before play."}</p>
        {publicFamily && <div className={styles.links}><a href={familyAccount}>Sign in or create a free family account</a><a href="/privacy/">Family account privacy</a></div>}
        <div className={styles.parentCheck}>
          <GuardParentSignIn publicFamily={publicFamily} gamePath={preview} currentPlayer={profile?.name} onBack={() => setSwitching(null)} />
        </div>
      </>}
      {error && !paired && <div role="alert" className={styles.error}>{error}{" "}
        {!busy && <button type="button" onClick={() => setRefresh(value => value + 1)}>Check again</button>}
      </div>}
    </section>
    {!publicFamily && game !== "family-bikes" && isSignedIn && !paired && children.length > 0 && <LanOptions game={game} />}
  </>;
}
