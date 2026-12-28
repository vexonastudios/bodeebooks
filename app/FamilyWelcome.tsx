"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState, type ReactNode } from "react";
import { Activity, ArrowRight, BookOpen, Gamepad2, UsersRound } from "lucide-react";
import { onGameTimeChange } from "../shared/family-events.js";
import { api } from "./play/ParentCheck";
import styles from "./page.module.css";

type Player = { name: string; allowed: boolean; remainingSeconds: number };
type Welcome = Player | "reconnect" | "offline" | "guest";

function timeLeft(seconds: number) {
  if (seconds < 60) return seconds + " seconds";
  const minutes = Math.floor(seconds / 60);
  return minutes + (minutes === 1 ? " minute" : " minutes") + (seconds % 60 ? " " + seconds % 60 + "s" : "");
}

// Keep names and balances out of public HTML, analytics and browser storage.
export default function FamilyWelcome({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuth();
  const [state, setState] = useState<Welcome>("guest");
  useEffect(() => {
    let current: AbortController | undefined;
    const check = async () => {
      current?.abort();
      if (!document.cookie.split("; ").includes("__Host-bodee-private=1")) {
        setState("guest");
        return;
      }
      const request = current = new AbortController();
      try {
        const { profile } = await api<{profile: Player | null}>("status", {}, request.signal);
        if (!request.signal.aborted) setState(profile ?? "reconnect");
      } catch {
        if (!request.signal.aborted) setState("offline");
      }
    };
    const visible = () => { if (!document.hidden) void check(); };
    const hide = () => { current?.abort(); setState("guest"); };
    void check();
    const stop = onGameTimeChange(visible);
    window.addEventListener("pageshow", visible);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", visible);
    const timer = setInterval(visible, 30000);
    return () => {
      stop();
      current?.abort();
      clearInterval(timer);
      window.removeEventListener("pageshow", visible);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);

  if (state === "guest" && !isSignedIn) return children;
  const player = typeof state === "object" ? state : null;
  const title = isSignedIn ? "Your family dashboard" : player ? "Welcome back, " + player.name + "!" :
    state === "offline" ? "We couldn’t check your game time" : "Ask a parent to reconnect";
  return <section className={styles.familyCallout} aria-labelledby="returning-title">
    <div className={styles.familyIcon}><UsersRound aria-hidden size={32} /></div>
    <div className={styles.welcomeText}>
      <h2 id="returning-title">{title}</h2>
      {isSignedIn ? <p>See everyone’s week, set daily limits and connect a child’s device.</p> :
        player ? <p>{player.allowed ? timeLeft(player.remainingSeconds) + " of game time left today." :
          player.remainingSeconds <= 0 ? "You’ve used today’s game time. You can still listen to a book or do PE." :
          "Games are paused. You can still listen to a book or do PE."}</p> :
        <p>{state === "offline" ? "Check your connection and try again." : "Open Family account to connect this browser again."}</p>}
      {!isSignedIn && player && <nav className={styles.activityLinks} aria-label="My activities">
        <a href="https://fit.bodeebooks.com/"><Activity aria-hidden size={17}/> My fitness</a>
        <a href="/books/"><BookOpen aria-hidden size={17}/> My audiobooks</a>
      </nav>}
    </div>
    <div className={styles.join}>
      {!isSignedIn && player ? <>
        <a href="https://games.bodeebooks.com/"><Gamepad2 aria-hidden size={19}/>{player.allowed ? "Continue playing" : "My game progress"}</a>
        <span><a href="/family/?from=books&switch=1">Switch player</a></span>
      </> : <a href="/family/?from=books">{isSignedIn ? "Open family dashboard" : "Family account"} <ArrowRight size={17} aria-hidden /></a>}
    </div>
  </section>;
}
