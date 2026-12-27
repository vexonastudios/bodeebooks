"use client";

import { SignIn, useAuth, useClerk } from "@clerk/nextjs";
import { Activity, ArrowRight, Gamepad2, GraduationCap, ShieldCheck, UsersRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, ParentCheck, type SwitchOptions } from "../play/ParentCheck";
import game from "../play/family-game-profile.module.css";
import styles from "./family.module.css";

const games = "https://games.bodeebooks.com/";
const fitness = "https://fit.bodeebooks.com/";
type Student = { id: string; name: string; planned: boolean; dailyMinutes: number; usedSeconds: number; revision: number; reason: string };
type Family = { profiles: Student[]; selected?: string; timeZone: string; switching: SwitchOptions };
type BrowserState = { profile: { name: string } | null; switching?: SwitchOptions };
type Plan = { cents?: number; questions?: number; active?: boolean; manage?: boolean; included?: boolean; canceling?: boolean };
const practicePath = "/family/?practice=1";
const tutorPath = "/family/?tutor=1";

function notifyTabs() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("family-games-player");
  channel.postMessage("changed");
  channel.close();
}

export default function FamilyAccount({ fit, changePlayer, tutor, practice, math }: { math?: boolean; practice?: boolean; fit: boolean; changePlayer: boolean; tutor?: boolean }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const destination = math ? practicePath : fit ? fitness : games;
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
  return <div className={styles.shell}>
    {!isSignedIn && <a className={styles.back} href={math ? "https://math.bodeebooks.com/" : destination}>← Back to {math ? "Math Coach" : fit ? "BodeeFit" : "Game Hub"}</a>}
    <div className={styles.layout}>
      <div className={styles.intro}>
        <div className={styles.eyebrow}><UsersRound aria-hidden /> BodeeBooks family account</div>
        <h1>{isSignedIn ? "Your family" : "One account for the whole family"}</h1>
        <p>Parents sign in. Each child gets a profile for games and workouts, with no email address of their own.</p>
        <div className={styles.feature}><Gamepad2 aria-hidden /><div><strong>Game Hub</strong><p>Set a daily game limit for each child. Their time follows them across connected browsers.</p></div></div>
        <div className={styles.feature}><Activity aria-hidden /><div><strong>BodeeFit</strong><p>Use the same profile for PE. Workouts stay on this device and use no game time.</p></div></div>
      </div>
      <section className={styles.panel} aria-label="Family access">
        {!isLoaded ? <p role="status">Checking sign-in…</p> : isSignedIn ?
          <Parent key={sessionId} destination={destination} hasTutor={!!plan?.active} /> :
          tutor || practice ? <Tutor practice={!!practice} /> :
          <Entry destination={destination} changePlayer={changePlayer} />}
      </section>
    </div>
    {isSignedIn && <section className={styles.plans}>
      <h2>Optional plans</h2>
      <p>Profiles, game limits and BodeeFit are free. Creating a family account won’t start a trial.</p>
      <div className={styles.products}>
        <article><ShieldCheck aria-hidden /><h3>BodeeGuard</h3>
          <p>Manage schoolwork, apps and screen time on your children’s Windows computers.</p>
          <a href="/guard/account/">View plans and billing <ArrowRight size={16} /></a>
        </article>
        <article><GraduationCap aria-hidden /><h3>Math Tutor</h3>
          {plan?.cents ? <><p>Step-by-step help with homework. Up to {plan.questions} questions per family each billing month, subject to the shared AI allowance for questions, photos and voice.</p>
            <div className={styles.actions}><button disabled={opening} onClick={() => billing("checkout")}>
              Subscribe for ${(plan.cents / 100).toFixed(2)}/month</button></div></> :
            plan?.manage ? <>
              <p>{plan.active ? "Choose a child above to open Math Tutor." : "Check your subscription to restore access."}
                {plan.canceling && " Your plan ends after this billing period."}</p>
              <button className={styles.link} disabled={opening} onClick={() => billing("manage")}>Manage subscription</button>
            </> : plan ? <>
              <p>Choose a child above for free long division practice. AI tutoring is available through BodeeGuard.</p>
              <a href="/guard/">Explore BodeeGuard <ArrowRight size={16} /></a>
            </> : !planError && <p>Checking plans…</p>}
          {planError && <p role="alert">{planError}</p>}
        </article>
      </div>
    </section>}
  </div>;
}

function Entry({ destination, changePlayer }: { destination: string; changePlayer: boolean }) {
  const [check, setCheck] = useState(changePlayer);
  const [state, setState] = useState<BrowserState>();
  useEffect(() => {
    if (!check) return;
    const controller = new AbortController();
    api<BrowserState>("status", {}, controller.signal).then(setState).catch(() => {
      if (!controller.signal.aborted) setState({ profile: null });
    });
    return () => controller.abort();
  }, [check]);
  if (check && !state) return <p role="status">Checking this browser…</p>;
  const options = state?.switching;
  if (check && state?.profile && options && !options.locked && (options.password || options.pin)) {
    return <div className={game.card} style={{ color: "white" }}>
      <ParentCheck options={options} signIn={() => setCheck(false)} cancel={() => location.replace(destination)}
        switched={() => { notifyTabs(); location.replace(destination); }} />
    </div>;
  }
  const redirect = destination === practicePath ? "/family/?from=math" : destination === fitness ? "/family/?from=fit" : "/family/";
  return <>
    <h2>Parent sign-in</h2>
    <p>{options?.locked ? "Sign in and choose a child to restore quick switching." :
      "Sign in or create a free account. Already use BodeeGuard? Use the same parent email."}</p>
    <p><a href="/privacy/">How we use your sign-in and family data</a></p>
    <div className={styles.auth}>
      <SignIn routing="hash" withSignUp forceRedirectUrl={redirect} signUpForceRedirectUrl={redirect} />
    </div>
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

function Parent({ destination, hasTutor }: { destination: string; hasTutor: boolean }) {
  const { signOut } = useClerk();
  const [family, setFamily] = useState<Family>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [pinMode, setPinMode] = useState("keep");
  const [editing, setEditing] = useState("");
  const [saved, setSaved] = useState("");
  const [refresh, setRefresh] = useState(0);
  const appName = destination === practicePath ? "long division practice" : destination === fitness ? "BodeeFit" : "Game Hub";
  useEffect(() => {
    const controller = new AbortController();
    api<Family>("family", { operation: "read" }, controller.signal).then(data => {
      if (!controller.signal.aborted) { setFamily(data); setEditing(data.profiles.length ? "" : "add"); }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [refresh]);

  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : "Try again in a moment."); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent<HTMLFormElement>, child?: Student) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void perform(async () => {
      const data = await api<Family>("family", {
        operation: child ? "minutes" : "add", name: form.get("name") ?? undefined,
        studentId: child?.id, revision: child?.revision, dailyMinutes: Number(form.get("minutes")),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setFamily(data);
      setEditing("");
      setSaved(child ? "Daily limit saved." : "Profile added. Choose who will use this browser.");
    });
  }
  function connect(event: FormEvent<HTMLFormElement>, child: Student) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const target = submitter?.getAttribute("value") === "practice" ? practicePath : hasTutor && submitter?.getAttribute("value") === "tutor" ? tutorPath : destination;
    void perform(async () => {
      const pin = pinMode === "set" ? form.get("pin") : pinMode === "remove" ? null : undefined;
      if (pinMode === "set" && (!pin || pin !== form.get("repeat"))) throw new Error("Enter the same four digits twice.");
      await api("pair", { studentId: child.id, pin });
      setPending(target);
      notifyTabs();
      await signOut(() => location.replace(target));
    });
  }
  const alert = error && <div role="alert" className={styles.alert}>{error}{" "}
    {!pending && <button className={styles.link} disabled={busy} onClick={() => {
      setError(""); setFamily(undefined); setRefresh(n => n + 1);
    }}>Refresh profiles</button>}
  </div>;
  if (pending) return <>{alert}<p>Finish signing out before handing the device to your child.</p>
    <button disabled={busy} onClick={() => perform(() => signOut(() => location.replace(pending)))}>Finish signing out</button></>;
  function editor(child?: Student) {
    return <form className={styles.editor} onSubmit={e => save(e, child)}>
      {!child && <label>Child’s nickname<input autoComplete="off" name="name" required maxLength={40} placeholder="First name or nickname" /></label>}
      <label>Daily game minutes<input type="number" name="minutes" min="0" max="240" step="1" required defaultValue={child?.dailyMinutes ?? 30} /></label>
      <small>0–240 minutes per day. Earned and bonus time are separate.</small>
      <div className={styles.actions}><button disabled={busy}>{child ? "Save limit" : "Add child"}</button>
        {!!family?.profiles.length && <button type="button" className={styles.link} onClick={() => setEditing("")}>Cancel</button>}</div>
    </form>;
  }
  return <>
    <div className={styles.actions}><h2>Child profiles</h2>
      <button className={styles.link} disabled={busy} onClick={() => perform(() => signOut({ redirectUrl: "/" }))}>Sign out</button></div>
    {alert}
    {saved && <p role="status">{saved}</p>}
    {!family && !error && <p role="status">Loading your family…</p>}
    {family && <>
      {family.profiles.length > 0 ? <p>Game time resets at midnight in {family.timeZone}. Choose a child to sign out and open {appName} on this browser for up to seven days.</p> :
        <p>Add your first child and choose how much game time they get each day.</p>}
      {family.profiles.map(child => <div key={child.id} className={styles.child}>
        <div className={styles.actions}><h3>{child.name}</h3>
          {child.planned ? <a href="/guard/dashboard/">Edit in Daily Plan</a> :
            <button className={styles.link} disabled={busy} onClick={() => setEditing(child.id)}>Edit limit</button>}</div>
        <p>{child.dailyMinutes} min daily · {Math.ceil(child.usedSeconds / 60)} min used today</p>
        {child.reason && <small>Games · {child.reason}</small>}
        {editing === child.id ? editor(child) : editing === "use-" + child.id ?
          <form className={styles.editor} autoComplete="off" onSubmit={e => connect(e, child)}>
            {family.switching.canSetPin && <label>Switching players
              <select value={pinMode} onChange={e => setPinMode(e.target.value)}>
                <option value="keep">{family.switching.pin ? "Keep Family Games PIN" : family.switching.password ? "Use BodeeGuard parent password" : "Parent sign-in"}</option>
                <option value="set">{family.switching.pin ? "Change four-digit PIN" : "Set a four-digit PIN"}</option>
                {family.switching.pin && <option value="remove">Remove PIN for this family</option>}
              </select></label>}
            {pinMode === "set" && <><small>One PIN for switching children in games and BodeeFit on your family’s connected browsers.</small>
              {["pin", "repeat"].map((name, i) => <label key={name}>{i ? "Confirm PIN" : "New PIN"}<input type="password" name={name}
                inputMode="numeric" pattern="[0-9]{4}" required maxLength={4} autoComplete="new-password" /></label>)}</>}
            <div className={styles.actions}><button disabled={busy}>Sign out and open {appName}</button>
              {!hasTutor && destination !== practicePath && <button value="practice" disabled={busy}>Sign out and open long division practice</button>}
              {hasTutor && <button value="tutor" disabled={busy}>Sign out and open Math Tutor</button>}
              <button type="button" className={styles.link} disabled={busy} onClick={() => setEditing("")}>Cancel</button></div>
          </form> : <button disabled={busy} onClick={() => { setEditing("use-" + child.id); setPinMode("keep"); }}>Choose {child.name} <ArrowRight size={16} /></button>}
      </div>)}
      {editing === "add" ? editor() : <button disabled={busy} className={styles.link} onClick={() => setEditing("add")}>+ Add a child</button>}
      <details><summary>Shared browser settings</summary>
        <p>Disconnect this browser to return Game Hub and BodeeFit to guest mode. Your family profiles and time limits stay saved.</p>
        <button className={styles.link} disabled={busy} onClick={() => perform(async () => {
          await api("forget"); notifyTabs(); setSaved("This browser is disconnected.");
        })}>Disconnect this browser</button>
      </details>
    </>}
  </>;
}
