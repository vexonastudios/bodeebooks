"use client";

import { onGameTimeChange, onParentExit, parentSignedOut, watchBrowserConflict } from "../../shared/family-events.js";
import { SignIn, useAuth, useClerk } from "@clerk/nextjs";
import { Activity, ArrowRight, ArrowRightLeft, Gamepad2, Clock3, Pencil, RefreshCw, GraduationCap, LockKeyhole, LogOut, MonitorSmartphone, BookOpen, ShieldCheck, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import ParentPin from "./ParentPin";
import { api, ParentCheck, type SwitchOptions } from "../play/ParentCheck";
import { gameRestriction } from "../play/game-restriction";
import { campaignStep } from "@/shared/game-journey";
import { recordSignup } from "@/shared/record-signup";
import game from "../play/family-game-profile.module.css";
import { activityChoices, entryPoint, type Destination } from "./activities";
import { ParentUpdates, Preferences, Week, Devices, PairChild, duration, type FamilyOptions, type ActivitySummary } from "./FamilyTools";
import { deviceApproved, track, resetAttempts, startAccess } from "./onboarding";
import { BrowserHelp } from "./BrowserHelp";
import FamilyOverview from "./FamilyOverview";
import styles from "./family.module.css";

type Student = ActivitySummary & { remainingSeconds?: number; id: string; name: string; planned: boolean; dailyMinutes: number; usedSeconds: number; revision: number; reason: string };

function GameLimitNotice({ reason }: { reason: string }) {
  const { title, detail } = gameRestriction(reason, true);
  return <div className={styles.gameLock}>
    <LockKeyhole aria-hidden size={17} />
    <span><strong>{title}</strong> · {detail}</span>
  </div>;
}

type Family = { options?: FamilyOptions; profiles: Student[]; selected?: string; timeZone: string; switching: SwitchOptions; differentFamily?: boolean; connectedHere?: boolean; browserLabel?: string };
type BrowserState = { profile: { name: string } | null; switching?: SwitchOptions };
type Plan = { cents?: number; questions?: number; active?: boolean; manage?: boolean; included?: boolean; canceling?: boolean };

function notifyTabs() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("family-games-player");
  channel.postMessage("changed");
  channel.close();
}

function reviewPath(path: string) {
  return path + (path.includes("?") ? "&" : "?") + "review=1";
}

export default function FamilyAccount({ from, review, changePlayer, tutor, practice, pairing, gameExtras }: { review?:boolean; gameExtras?:boolean; pairing?: boolean; from?: string; practice?: boolean; changePlayer: boolean; tutor?: boolean }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const { origin, destination, redirect: base } = entryPoint(tutor || practice ? "math" : from);
  const redirect = review ? reviewPath(base) : base;
  const direct = destination.url.startsWith("/play/");
  useEffect(() => {
    if (isSignedIn) return onParentExit(() => window.location.replace("/"));
  }, [isSignedIn]);
  const [access,setAccess] = useState<{session:string; plan:FamilyOptions["plan"]}>();
  const showPlan = useCallback((value:FamilyOptions["plan"]) => {
    if (sessionId) setAccess({session:sessionId,plan:value});
  },[sessionId]);
  const current = sessionId && access?.session === sessionId ? access.plan : undefined;
  const outfit = gameExtras && (current==="guard" || current==="plus");
  const [plan, setPlan] = useState<Plan>();
  const [planError, setPlanError] = useState("");
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    if (isSignedIn) api<Plan>("tutor-plan", { operation: "read" }, controller.signal)
      .then(value => { if (!controller.signal.aborted) setPlan(value); })
      .catch(() => { if (!controller.signal.aborted) setPlanError("Unable to check Math Tutor. Refresh to try again."); });
    return () => { controller.abort(); setPlan(undefined); setPlanError(""); };
  }, [isSignedIn, sessionId]);
  async function billing(operation: "manage" | "checkout") {
    setOpening(true);
    setPlanError("");
    try {
      const { url } = await api<{ url: string }>("tutor-plan", { operation });
      location.assign(url);
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : "Try again shortly.");
      setOpening(false);
    }
  }
  return <div className={styles.shell} data-parent={isSignedIn || undefined}>
    {!isSignedIn && <a className={styles.back} href={origin.url}>← Back to {origin.name}</a>}
    <div className={isSignedIn ? styles.signedIn : styles.layout}>
      {direct ? <div className={styles.gameIntro}>
        <div className={styles.eyebrow}><Gamepad2 aria-hidden/> {destination.name}</div>
        <h1>{review ? "Review this browser" : isSignedIn ? "Players & game limits" : "Keep playing for free"}</h1>
        {!isSignedIn ? <p>One account for your family. No card needed.</p> : <a href="/family/">All family settings</a>}
      </div> : <div className={styles.intro}>
        <div className={styles.eyebrow}><UsersRound aria-hidden /> BodeeBooks family account</div>
        <h1>{isSignedIn ? "Family dashboard" : "One free account for your family"}</h1>
        <p>{isSignedIn ? "Review progress, set limits and choose who uses each device." : "Sign in with Google or email. Play yourself or add a nickname and daily game limit for each child. Kids don’t need email addresses."}</p>
        {!isSignedIn && <>
          <div className={styles.feature}><MonitorSmartphone aria-hidden /><div><strong>Remember each player</strong><p>Choose a child here or connect their device with a code. Each browser remembers its player until you disconnect it.</p></div></div>
          <div className={styles.feature}><Gamepad2 aria-hidden /><div><strong>Game Hub</strong><p>Set a daily game limit for each child. Their time follows them across connected browsers.</p></div></div>
          <div className={styles.feature}><Activity aria-hidden /><div><strong>BodeeFit</strong><p>Use the same profile for PE. PE uses no game time. Keep detailed workouts on this device.</p></div></div>
        </>}
        {isSignedIn && <nav className={styles.shortcuts} aria-label="Family settings">
          <a href="#overview">Overview</a>
          <a href="#children">Players, limits &amp; devices</a>
          {current && <a href="#preferences">Progress &amp; email</a>}
          <a href="#plans">Family plan &amp; extras</a>
        </nav>}
        {isSignedIn && current === "guard" && <a className={styles.dashboard} href="/guard/dashboard/"><ShieldCheck size={19} aria-hidden /> Open BodeeGuard dashboard <ArrowRight size={16} aria-hidden /></a>}
      </div>}
      <section id="profiles" className={styles.panel} aria-label="Family access">
        {!isLoaded ? <p role="status">Checking sign-in…</p> : isSignedIn ?
          <Parent key={sessionId + redirect} review={review} destination={destination} hasTutor={!!plan?.active}
            onPlan={showPlan} /> :
          tutor || practice ? <Tutor practice={!!practice} /> :
          <Entry review={review} pairing={pairing} destination={destination.url} redirect={redirect} changePlayer={changePlayer} />}
      </section>
    </div>
    {isSignedIn && !direct && <section className={styles.plans} id="plans" aria-label="Family plan and extras">
      <div className={styles.eyebrow}>Parent settings</div>
      <h2>Family plan &amp; extras</h2>
      <p>One account covers all your children. Adding a profile won’t start a trial or make a purchase.</p>
      <div className={styles.included}><BookOpen aria-hidden/><div>
        <strong>{current ? "Current plan · "+(current==="guard"?"BodeeGuard":current==="plus"?"BodeeBooks Plus":"Free") : "Included with every account"}</strong>
        <p>Family Games, BodeeFit, long division practice and audiobooks are free. You can also set game limits and turn on progress sync.</p>
      </div></div>
      <div className={styles.products}>
        <article><ShieldCheck aria-hidden /><span className={styles.badge}>{current==="guard"?"Included":current?"Optional":"Plan details"}</span><h3>BodeeGuard</h3>
          <p>Manage schoolwork, apps and screen time on your children’s Windows computers.</p>
          <a href={current==="guard"?"/guard/account/":"/guard/"}>{current==="guard"?"Manage BodeeGuard":"Explore BodeeGuard"} <ArrowRight size={16} /></a>
        </article>
        <article><GraduationCap aria-hidden /><span className={styles.badge}>{plan?.active?"Active":plan?.included?"With BodeeGuard":plan?.cents?"Optional":"Free practice"}</span><h3>Math Tutor</h3>
          {plan?.cents ? <><p>Step-by-step help with homework. Up to {plan.questions} questions per family each billing month, subject to the shared AI allowance for questions, photos and voice.</p>
            <div className={styles.actions}><button disabled={opening} onClick={() => billing("checkout")}>
              Subscribe for ${(plan.cents / 100).toFixed(2)}/month</button></div></> :
            plan?.manage ? <>
              <p>{plan.active ? "Choose a child above to open Math Tutor." : "Check your subscription to restore access."}
                {plan.canceling && " Your plan ends after this billing period."}</p>
              <button className={styles.link} disabled={opening} onClick={() => billing("manage")}>Manage subscription</button>
            </> : plan?.included ? <><p>Open BodeeGuard to manage tutoring for each child. Free long division practice is also available here.</p><a href="/guard/dashboard/">Open dashboard <ArrowRight size={16}/></a></> : plan ? <>
              <p>Choose a child above for free long division practice. AI tutoring is available through BodeeGuard.</p>
              <a href="/guard/">Explore BodeeGuard <ArrowRight size={16} /></a>
            </> : !planError && <p>Checking plans…</p>}
          {planError && <p role="alert">{planError}</p>}
        </article>
        <article><Gamepad2 aria-hidden /><span className={styles.badge}>{outfit?"Included":"Preview"}</span><h3>Game extras</h3>
          <p>{outfit?"The Orchard outfit is available in Harvest Dash. Choose a child and open Game Hub.":"Optional outfits change a character’s look without changing scores or adding game time."}</p>
          <strong>No in-game purchases</strong>
        </article>
      </div>
    </section>}
  </div>;
}

function Entry({ destination, redirect, changePlayer, pairing, review }: { review?:boolean; pairing?: boolean; destination: string; redirect: string; changePlayer: boolean }) {
  const [check, setCheck] = useState(changePlayer);
  const [state, setState] = useState<BrowserState>();
  useEffect(()=>{
    if (changePlayer) return;
    const opened=()=>{ if (!document.hidden) track("entry","entry_open"); };
    opened();
    document.addEventListener("visibilitychange",opened);
    return ()=>document.removeEventListener("visibilitychange",opened);
  },[changePlayer]);
  useEffect(() => {
    if (!check && !pairing) return;
    const controller = new AbortController();
    api<BrowserState>("status", {}, controller.signal).then(setState).catch(() => {
      if (!controller.signal.aborted) setState({ profile: null });
    });
    return () => controller.abort();
  }, [check, pairing]);
  if (check && !state) return <p role="status">Checking this browser…</p>;
  const options = state?.switching;
  if (check && state?.profile && options && !options.locked && (options.password || options.pin)) {
    return <div className={game.card} style={{ color: "white" }}>
      <ParentCheck options={options} signIn={() => setCheck(false)} cancel={() => location.replace(destination)}
        switched={() => { notifyTabs(); location.replace(destination); }} />
    </div>;
  }
  return <>
    <h2>Parent sign-in</h2>
    <p>{review ? "Sign in with the parent account that saved the player on this browser. You’ll be able to review the connection before disconnecting it." : options?.locked ? "Too many attempts. Please wait 15 minutes before trying your parent PIN again." :
      "Use Google or email to sign in or create a free account. BodeeBooks and BodeeGuard share this sign-in."}</p>
    <BrowserHelp redirect={redirect}/>
    <div className={styles.auth}
      onClickCapture={event=>{
        if (!changePlayer && (event.target as Element).closest("button, a")) startAccess("signin");
      }}
      onSubmitCapture={()=>{if (!changePlayer) startAccess("signin");}}>
      <SignIn routing="hash" withSignUp forceRedirectUrl={redirect} signUpForceRedirectUrl={redirect} />
    </div>
    {!review && pairing && state && !state.profile && <details className={styles.codeHelp}>
      <summary>Connecting a child’s device? Get a device code</summary>
      <PairChild destination={destination} />
    </details>}
    <p><a href="/privacy/">How we use your sign-in and family data</a></p>
  </>;
}

function Tutor({ practice }: { practice: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function launch() {
    setBusy(true);
    try {
      const { ticket } = await api<{ ticket: string }>(practice ? "math-practice" : "tutor-launch");
      const form = document.createElement("form");
      form.method = "POST";
      form.action = "https://math.bodeebooks.com/bodeeguard/launch";
      const field = document.createElement("input");
      field.type = "hidden";
      field.name = "ticket";
      field.value = ticket;
      form.append(field);
      document.body.append(form);
      form.submit();
      form.remove();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Try again shortly.");
      setBusy(false);
    }
  }
  return <>
    <h2>{practice ? "Long division practice" : "Math Tutor"}</h2>
    <p>Open Math Coach for the child selected on this browser. Lessons use no game time.</p>
    <button disabled={busy} onClick={launch}>{practice ? "Start practice" : "Open Math Tutor"}</button>
    {error && <p role="alert">{error}</p>}
    <p><a href={practice ? "/family/?from=math" : "/family/"}>Parent sign-in</a></p>
  </>;
}

function Parent({ destination, hasTutor, onPlan, review }: { review?:boolean; destination: Destination; hasTutor: boolean; onPlan:(plan:FamilyOptions["plan"])=>void }) {
  const { signOut, user } = useClerk();
  const direct = destination.url.startsWith("/play/");
  const [self, setSelf] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<"same" | "ready">();
  const [disconnected, setDisconnected] = useState(false);
  const [helpRequested, setHelpRequested] = useState<string>();
  const [helpError, setHelpError] = useState("");
  const [family, setFamily] = useState<Family>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [pinMode, setPinMode] = useState("keep");
  const [editing, setEditing] = useState("");
  const [saved, setSaved] = useState("");
  const [limitSaved, setLimitSaved] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [choice, setChoice] = useState(destination.key);
  const planValue = family?.options?.plan;
  const emailChoice = editing.startsWith("use-") && typeof family?.options?.updates==="boolean";
  useEffect(()=>{ if(emailChoice) campaignStep(destination.key,"email_choice"); },[emailChoice,destination.key]);
  useEffect(()=>{ if (planValue) onPlan(planValue); },[planValue,onPlan]);
  const activities = activityChoices(destination, hasTutor);
  const selected = activities.find(app => app.key === choice) ?? destination;
  useEffect(() => {
    const controller = new AbortController();
    track("signin","signin_done");
    api<Family>("family", { operation: "read" }, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      track("signin","profiles_loaded");
      if (!refresh) recordSignup();
      if (!data.profiles.length) track("setup","setup_open");
      setFamily(data);
      setEditing(previous=>data.profiles.length ? (previous.startsWith("use-") && data.profiles.some(p=>"use-"+p.id===previous) ? previous : "") : "add");
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [refresh]);

  // Updating balances must never reset a parent’s unfinished form.
  useEffect(() => {
    if (!family || busy || pending || disconnected) return;
    if (editing && !(direct && family.differentFamily)) return;
    let controller: AbortController | undefined;
    const update = async () => {
      controller?.abort();
      const request = controller = new AbortController();
      try {
        const data = await api<Family>("family", { operation: "read" }, request.signal);
        if (request.signal.aborted) return;
        setFamily(data);
        if (family.differentFamily && !data.differentFamily) {
          setError("");
          setResult("ready");
          setEditing(data.profiles.length ? "" : "add");
        }
      } catch { /* Keep the last successful read on a transient failure. */ }
    };
    const stop = onGameTimeChange(update);
    const stopChecking = family.differentFamily ? watchBrowserConflict(update) : undefined;
    return () => { stop(); stopChecking?.(); controller?.abort(); };
  }, [family, busy, editing, pending, disconnected, direct]);

  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    setLimitSaved("");
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : "Try again in a moment."); }
    finally { setBusy(false); }
  }
  function commit(input: Record<string, unknown>, message: string) {
    return perform(async () => {
      const data = await api<Family>("family", input);
      setFamily(data);
      setSaved(message);
    });
  }
  function save(event: FormEvent<HTMLFormElement>, child?: Student) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void perform(async () => {
      const first = !child && family?.profiles.length === 0;
      if (first) track("setup","child_submit");
      const data = await api<Family>("family", {
        operation: child ? "minutes" : "add", name: form.get("name") ?? undefined,
        ...(first && family?.options && form.has("sync") ? {sync:true, syncRevision:family.options.revision} : {}),
        studentId: child?.id, revision: child?.revision, dailyMinutes: Number(form.get("minutes")),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }).catch(error=>{
        if (first) track("setup","child_error");
        throw error;
      });
      setFamily(data);
      if (first && data.profiles.length === 1 && !data.differentFamily) {
        track("setup","child_saved");
        setEditing("use-" + data.profiles[0].id);
        setChoice(destination.key);
        setPinMode(!data.switching.parentPin && data.switching.canSetPin && !data.switching.pin && !data.switching.password ? "set" : "keep");
        setSaved(direct ? "" : "Player saved. Choose an activity here or connect another device.");
        if(direct) requestAnimationFrame(()=>document.querySelector("#profiles")?.scrollIntoView({block:"start"}));
      } else {
        setEditing("");
        if (child) setLimitSaved(child.id);
        else setSaved(data.differentFamily ? "Profile added." : "Profile added. Choose who will use this browser.");
      }
    });
  }
  function connect(event: FormEvent<HTMLFormElement>, child: Student) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const target = selected.url;
    void perform(async () => {
      track("setup","device_submit");
      const pin = pinMode === "set" ? form.get("pin") : pinMode === "remove" ? null : undefined;
      try {
        if (pinMode === "set" && (!pin || pin !== form.get("repeat"))) throw new Error("Enter the same four digits twice.");
        await api("pair", { studentId: child.id, pin });
      } catch (error) {
        track("setup","device_error");
        throw error;
      }
      deviceApproved(true);
      setPending(target);
      notifyTabs();
      await signOut(() => parentSignedOut(target));
    });
  }
  const alert = error && <div role="alert" className={styles.alert}>{error}{" "}
    {!pending && <button className={styles.link} disabled={busy} onClick={() => {
      setError(""); setFamily(undefined); setRefresh(n => n + 1);
    }}>Refresh profiles</button>}
  </div>;
  if (pending) return <>{alert}<p>Finish signing out before opening the game.</p>
    <button disabled={busy} onClick={() => perform(() => signOut(() => parentSignedOut(pending)))}>Finish signing out</button></>;
  function editor(child?: Student) {
    return <form id={!family?.profiles.length?"first-child":undefined} className={styles.editor} onSubmit={e => save(e, child)}>
      {!child && <>
        <fieldset className={styles.playerChoice} disabled={busy}>
          <legend>Set up a player</legend>
          <label><input type="radio" name="who" checked={!self} onChange={()=>setSelf(false)}/> My child</label>
          <label><input type="radio" name="who" checked={self} onChange={()=>setSelf(true)}/> Myself (adult)</label>
        </fieldset>
        {self && <small>Your player uses the same game limits as other players. Switch back before giving this browser to a child.</small>}
        <label>{self?"Your nickname":"Child’s nickname"}<input key={String(self)} autoComplete="off" name="name" required maxLength={40} defaultValue={self?"Parent":""} placeholder="First name or nickname" /></label>
      </>}
      <label>Daily game minutes<input type="number" name="minutes" inputMode="numeric" min="0" max="240" step="1" required defaultValue={child?.dailyMinutes ?? 30} /></label>
      {child && <div className={styles.presets} role="group" aria-label="Common daily limits">
        {[15, 30, 45, 60].map(minutes => <button type="button" key={minutes} disabled={busy} onClick={event => {
          const field = event.currentTarget.form?.elements.namedItem("minutes");
          if (field instanceof HTMLInputElement) { field.value = String(minutes); field.focus(); }
        }}>{minutes} min</button>)}
      </div>}
      <small>0–240 minutes across games. Books and PE don’t use game time.</small>
      {family?.profiles.length === 0 && family.options && !family.options.sync && <div className={styles.syncChoice}>
        <label className={styles.check}>
          <input type="checkbox" name="sync" disabled={busy} />
          Save progress across devices for all players
        </label>
        <small>Optional. Save time by game, supported scores and levels, PE workout summaries, audiobook bookmarks and listening time. Game limits work either way. <a href="/privacy/">Family privacy</a></small>
      </div>}
      <div className={styles.actions}><button disabled={busy}>{child ? "Save limit" : self ? "Add my player" : "Add child"}</button>
        {!!family?.profiles.length && <button type="button" className={styles.link} onClick={() => setEditing("")}>Cancel</button>}</div>
    </form>;
  }
  async function recheck() {
    if (busy) return;
    setChecking(true);
    setResult(undefined);
    try {
      await perform(async () => {
        const data = await api<Family>("family", { operation: "read" }, AbortSignal.timeout(15000)).catch(() => {
          throw new Error("Couldn’t check the connection. Try again when you’re online.");
        });
        setFamily(data);
        if (data.differentFamily) {
          setResult("same");
        } else {
          setEditing(previous => data.profiles.length ? previous : "add");
          setResult("ready");
        }
      });
    } finally {
      setChecking(false);
    }
  }
  const returnTo = entryPoint(destination.key).redirect;
  const switchParent = (target: string) => perform(() => signOut(() => {
    resetAttempts();
    parentSignedOut(target);
  }));
  const signedInAs = user?.primaryEmailAddress?.emailAddress;
  const accountBar = <div className={styles.accountBar}>
    <span>Signed in{signedInAs && <> as <strong>{signedInAs}</strong></>}</span>
    <button type="button" className={styles.link} disabled={busy} onClick={() => switchParent("/")}>
      <LogOut size={16} aria-hidden /> Sign out
    </button>
  </div>;
  const conflict = family?.differentFamily && <section className={styles.conflict} aria-label="Browser connection">
    <h2><LockKeyhole size={21} aria-hidden />This browser remembers another family’s player</h2>
    <p>If the email above is yours, <b>stay signed in</b>. Ask the other family to disconnect this browser from their device. We’ll check automatically.</p>
    <div className={styles.actions}>
      <button type="button" disabled={busy} onClick={recheck}>
        <RefreshCw size={17} aria-hidden /> {checking ? "Checking…" : "Check again"}
      </button>
    </div>
    <div role="status" aria-live="polite">{checking ? "Checking this browser’s connection…" : result === "same" && "Still connected to another family. You can stay signed in while they disconnect this browser."}</div>
    {family.browserLabel && <div className={styles.connectionHelp} key={family.browserLabel}>
      <div className={styles.browserNumber}><MonitorSmartphone size={18} aria-hidden /> Browser {family.browserLabel}</div>
      <details>
        <summary>Can’t remember the account?</summary>
        <p>Check which Google account or email you used for Family Games or BodeeFit. We keep the other family’s email and player names private.</p>
        <p>Already signed in on another device? In <b>Family account</b>, expand <b>Connect a device</b> or <b>Connected browsers</b> under the player. Find <b>Browser {family.browserLabel}</b>, choose <b>Disconnect</b>, then check again here.</p>
        {helpRequested === family.browserLabel ? <p role="status">Request sent. You can leave this page. Your browser stays connected until the original family approves.</p> : <>
          <p>Still stuck? Send BodeeBooks your signed-in email and this browser number for help. Sending a request won’t disconnect anyone.</p>
          <button type="button" className={styles.link} disabled={busy} onClick={() => perform(async () => {
            setHelpError("");
            try {
              await api("family", { operation: "browser-help", browserLabel: family.browserLabel }, AbortSignal.timeout(15000));
              setHelpRequested(family.browserLabel);
            } catch (e) {
              setHelpError(e instanceof Error && e.name !== "TimeoutError" ? e.message : "Couldn’t confirm the request. Try again in a few minutes.");
            }
          })}>Send a help request</button>
          {helpError && <p role="alert">{helpError}</p>}
        </>}
      </details>
    </div>}
    <div className={styles.recheck}>
      <span>Used your other account for setup? Switch to it, choose <b>Disconnect this browser</b>, then sign back in here.</span>
      <button type="button" className={styles.link} disabled={busy} onClick={() => switchParent(reviewPath(returnTo))}>
        <ArrowRightLeft size={16} aria-hidden /> Switch parent account
      </button>
    </div>
    <small>Signing out ends your parent session. It leaves the saved player and game limits in place.</small>
  </section>;
  if (conflict && direct) return <>{accountBar}{conflict}{alert}</>;
  if (disconnected) return <>
    <p role="status">This browser is disconnected. Your family’s profiles and limits are still saved.</p>
    {alert}
    <button disabled={busy} onClick={() => switchParent(returnTo)}>Sign in with another account</button>
  </>;
  if (review && family?.connectedHere && !family.differentFamily) return <>
    {accountBar}
    {family.switching.parentPin && <ParentPin />}
    <h2>This browser is connected to your family</h2>
    <p>Disconnecting ends any game on this browser{family.browserLabel && <> (<b>Browser {family.browserLabel}</b>)</>}. Your players, progress and limits stay saved. Other devices stay connected.</p>
    {alert}
    <div className={styles.actions}>
      <button disabled={busy} onClick={() => perform(async () => {
        if (!window.confirm("End any current game and disconnect this browser from your family?")) return;
        await api("forget");
        notifyTabs();
        setDisconnected(true);
        await signOut(() => { resetAttempts(); parentSignedOut(returnTo); });
      })}>Disconnect this browser</button>
      <a href={returnTo}>Keep connected</a>
    </div>
    <p>After disconnecting, sign in with the account you want to use{direct ? " for " + destination.name : ""}.</p>
  </>;
  const managed = (child: Student) => child.planned && (!family?.options || family.options.plan === "guard");
  return <>
    {accountBar}
    {family?.switching.parentPin && <ParentPin />}
    {conflict}
    {family?.differentFamily && alert}
    {family && !family.differentFamily && result === "ready" && <p role="status" className={styles.verified}>
      Connection checked. You can {family.profiles.length ? "choose" : "add"} a player now.
    </p>}
    {review && family && !family.differentFamily && !family.connectedHere && !result && <div className={styles.conflict}>
      <h2>This browser has no active connection</h2>
      <p>Choose a player below or sign in with the family you want to use.</p>
      <div className={styles.actions}><button disabled={busy} onClick={() => switchParent(returnTo)}>Switch parent account</button></div>
    </div>}
    {family && !direct && <FamilyOverview profiles={family.profiles} sync={family.options?.sync} differentFamily={family.differentFamily}
      connecting={editing.startsWith("use-")} busy={busy}
      refresh={()=>perform(async ()=>{
        const data=await api<Family>("family",{operation:"read"});
        setFamily(data);
        if (!data.profiles.some(child=>child.devices?.length)) setSaved("No connected browser yet. Finish confirmation on the child’s device, then check again.");
      })}
      choose={()=>{
        const open=document.querySelector<HTMLDetailsElement>("#profiles details[data-connect][open]");
        const target=open ?? document.querySelector("#profiles [data-select]") ?? document.querySelector("#profiles [data-pick]");
        target?.scrollIntoView({block:"center"});
        const control=target instanceof HTMLButtonElement ? target : target?.querySelector<HTMLElement>("input,button");
        control?.focus({preventScroll:true});
      }}/>}
    <div id="children" className={styles.rosterHeading}>
      <h2>{direct ? (editing.startsWith("use-") ? "Confirm this browser" : "Who’s playing?") : "Players & game limits"}</h2>
      {family && family.profiles.length > 0 && <span><Clock3 size={16} aria-hidden /> Resets at midnight{family.timeZone && " · " + family.timeZone.replaceAll("_", " ")}</span>}
    </div>
    {!family?.differentFamily && alert}
    {saved && !(editing.startsWith("use-") && saved.includes("parent updates")) && <p role="status">{saved}</p>}
    {!family && !error && <p role="status">Loading your family…</p>}
    {family && <>
      {family.profiles.length > 0 && <p className={styles.limitHint}>
        {family.profiles.some(child => !managed(child)) && <>Use <b>Edit limit</b> to change daily game time here. {family.options && family.options.plan !== "guard" && "No BodeeGuard trial needed. "}</>}
        {family.profiles.some(managed) && <>For players managed by BodeeGuard, open <b>Daily Plan</b> in the dashboard. </>}
        Books and PE don’t use game time.
      </p>}
      <div className={styles.children}>
        {family.profiles.map(child => <div key={child.id} className={styles.child} data-editing={editing === child.id || editing === "use-" + child.id || undefined}>
          <div className={styles.playerHeader}>
            <span className={styles.initial} aria-hidden>{Array.from(child.name.trim())[0]?.toUpperCase()}</span>
            <h3>{child.name}</h3>
          </div>
          <div className={styles.daily}>
            <strong>{child.dailyMinutes} min daily</strong>
            {managed(child) ? <a href="/guard/dashboard/"><ShieldCheck size={16} aria-hidden />Daily Plan<ArrowRight size={14} aria-hidden /></a> :
              editing !== child.id && <button type="button" disabled={busy} onClick={() => { setLimitSaved(""); setEditing(child.id); }}>
                <Pencil size={14} aria-hidden />Edit limit
              </button>}
          </div>
          {limitSaved === child.id && <div className={styles.savedLimit} role="status">Daily limit saved.</div>}
          {editing === child.id && !managed(child) && editor(child)}
          {child.reason && <GameLimitNotice reason={child.reason} />}
          <div className={styles.balance}>
            <div><span>{duration(child.usedSeconds)} used today</span>
              {child.remainingSeconds !== undefined && <strong>{duration(child.remainingSeconds)} {child.reason ? "unused" : "left"}</strong>}
            </div>
            {child.remainingSeconds !== undefined && <progress aria-label={child.name + " game time left"} value={child.remainingSeconds} max={Math.max(1, child.dailyMinutes * 60, child.usedSeconds + child.remainingSeconds)} />}
          </div>
          {!direct && editing !== child.id && (family.differentFamily || editing !== "use-" + child.id) && <Week child={child} />}
          {editing === child.id || family.differentFamily ? null : editing === "use-" + child.id ?
            <form data-select className={styles.editor} autoComplete="off" onSubmit={e => connect(e, child)}>
              {!direct && family.options?.pairing && <div className={styles.another}>
                <strong>Setting up another device?</strong>
                <button type="button" className={styles.link} disabled={busy} onClick={event=>{
                  const devices = event.currentTarget.closest("form")?.parentElement?.querySelector<HTMLDetailsElement>("details[data-connect]");
                  if (!devices) return;
                  setEditing("");
                  setSaved("On the child’s browser, open bodeebooks.com/family and choose Get a device code. Enter it below.");
                  devices.open = true;
                  devices.querySelector<HTMLInputElement>("input[name=code]")?.focus();
                }}>Connect another device</button>
              </div>}
              {!direct && <fieldset className={styles.activities} disabled={busy}>
                <legend>What should {child.name} open on this browser?</legend>
                {activities.map(app => <label key={app.key}>
                  <input type="radio" name="activity" value={app.key} checked={selected === app} onChange={() => setChoice(app.key)} />
                  {app.name}
                </label>)}
              </fieldset>}
              {!family.switching.parentPin && family.switching.canSetPin && <label>Parent check for switching players
                <select value={pinMode} onChange={e => setPinMode(e.target.value)}>
                  <option value="keep">{family.switching.pin ? "Keep Family Games PIN" : family.switching.password ? "Use BodeeGuard parent password" : "Parent sign-in"}</option>
                  <option value="set">{family.switching.pin ? "Change four-digit PIN" : "Set a four-digit PIN"}</option>
                  {family.switching.pin && <option value="remove">Remove PIN for this family</option>}
                </select></label>}
              {pinMode === "set" && <><small>Use one four-digit parent PIN across games and BodeeFit. Keep it private. You can choose parent sign-in instead.</small>
                {["pin", "repeat"].map((name, i) => <label key={name}>{i ? "Confirm PIN" : "New PIN"}<input type="password" name={name}
                  inputMode="numeric" pattern="[0-9]{4}" required maxLength={4} autoComplete="new-password" /></label>)}</>}
              <small>We’ll remember {child.name} on this browser and sign you out of BodeeBooks. On a shared device, sign out of Google separately before handing it to your child.</small>
              {typeof family.options?.updates==="boolean" && <div className={styles.emailBox}>
                <ParentUpdates options={family.options} commit={commit} busy={busy}/>
                {saved.includes("parent updates") && <small role="status">{saved}</small>}
              </div>}
              <div className={styles.actions}><button disabled={busy}>{direct ? "Continue to " : "Sign out and open "}{selected.name}</button>
                <button type="button" className={styles.link} disabled={busy} onClick={() => setEditing("")}>Cancel</button></div>
            </form> : <button data-pick disabled={busy} onClick={() => { setEditing("use-" + child.id); setChoice(destination.key); setPinMode("keep"); }}>Choose {child.name} <ArrowRight size={16} /></button>}
          {family.options && !direct && <Devices child={child} pairing={family.options.pairing} commit={commit} busy={busy} />}
        </div>)}
      </div>
      <div className={styles.controls}>
        {editing === "add" ? editor() : (!direct || !editing.startsWith("use-")) && <button type="button" className={styles.link} disabled={busy} onClick={() => {setSelf(false); setEditing("add");}}>+ Add a player</button>}
        {family.options && !editing && <button type="button" className={styles.link} disabled={busy} onClick={() => setRefresh(n=>n+1)}>Refresh profiles</button>}
      </div>
      {family.options && !direct && <Preferences hideUpdates={editing.startsWith("use-")} options={family.options} commit={commit} busy={busy}/>}
      {!direct && !family.differentFamily && <details><summary>Shared browser settings</summary>
        <p>Disconnect this browser to return Game Hub and BodeeFit to guest mode. Your family profiles and time limits stay saved.</p>
        <button className={styles.link} disabled={busy} onClick={() => perform(async () => {
          if (!window.confirm("Disconnect this browser and allow guest play without family limits?")) return;
          await api("forget"); notifyTabs(); setRefresh(n=>n+1); setSaved("This browser is disconnected.");
        })}>Disconnect this browser</button>
      </details>}
    </>}
  </>;
}
