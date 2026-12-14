"use client";

import { SignIn, useAuth, UserButton } from "@clerk/nextjs";
import { useState } from "react";
import styles from "./preview.module.css";
import HomeGames from "./HomeGames";

const preview = "/play/family-paintball/";

export default function Launch() {
  const { isLoaded, isSignedIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function start() {
    if (!isSignedIn || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/paintball/launch/", { method: "POST", cache: "no-store" });
      if (response.status === 403) {
        setMessage("This login isn't on the guest list. Sign out using the profile icon and use the invited Gmail address.");
        return;
      }
      if (response.status === 401) {
        setMessage("Your session has expired. Refresh to sign in again.");
        return;
      }
      if (!response.ok) throw new Error();
      const { pass, action } = await response.json();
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
      form.remove();
    } catch {
      setMessage("Couldn’t start the preview. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!isLoaded) return <p role="status">Loading secure sign-in…</p>;
  if (!isSignedIn) return <>
    <p className={styles.intro}>Use the invited parent’s Gmail address. Enter the code from your inbox to verify it.</p>
    <SignIn routing="hash" withSignUp forceRedirectUrl={preview} signUpForceRedirectUrl={preview} />
    <p className={styles.note}>First visit? You may need to create a login. No BodeeGuard subscription or child email required.</p>
  </>;
  return <>
    <div className={styles.actions}>
      <button type="button" disabled={busy} onClick={start}>{busy ? "Opening…" : "Play solo →"}</button>
      <UserButton />
    </div>
    <p role="status" className={styles.message}>{message}</p>
    <HomeGames />
  </>;
}
