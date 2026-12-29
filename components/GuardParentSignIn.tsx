"use client";

import { SignIn, useClerk, useSignIn } from "@clerk/nextjs";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { KeyRound, Mail } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";
import { guardReturnPath } from "@/shared/guard-domain";
import styles from "@/app/guard/auth.module.css";

type Props = {
  base: "" | "/guard";
  appearance: ComponentProps<typeof SignIn>["appearance"];
} | {
  gamePath: `/play/${"family-paintball" | "tank-battle" | "family-bikes"}/?profiles=1`;
  publicFamily?: boolean;
  currentPlayer?: string;
  onBack: () => void;
};

const lockHelp = "A lock pauses both passwords and email codes. Wait for the time shown, then choose Email code. If you don’t recognize the attempts, reset your password when the lock ends.";

function signInError(error: unknown, verifying: boolean) {
  if (error && isClerkAPIResponseError(error)) {
    if (!verifying && error.errors.some(item => item.code === "form_identifier_not_found")) {
      return "Check the email address or use another sign-in method.";
    }
    const locked = error.errors.find(item => item.code === "user_locked");
    if (locked) return [locked.longMessage, lockHelp].filter(Boolean).join(" ");
    const warning = error.errors.find(item => item.code === "account_lockout_warning");
    if (warning) return [warning.longMessage, "Avoid guessing. Check the latest email before trying again."].filter(Boolean).join(" ");
    const problem = error.errors[0];
    if (error.status === 429 || problem?.code === "too_many_requests") {
      return "Too many attempts. Wait a few minutes before trying again.";
    }
    if (problem?.code === "verification_expired") return "This code expired. Request a new code.";
    if (problem?.code === "form_code_incorrect") return "That code didn’t match. Check the latest email before trying again.";
  }
  return verifying
    ? "We couldn’t verify this code. Check your connection and the latest email."
    : "We couldn’t send a code. Check your parent email address or use Password.";
}

export default function GuardParentSignIn(props: Props) {
  const pathname = usePathname();
  const game = "gamePath" in props;
  const clerk = useClerk();
  const { signIn, fetchStatus } = useSignIn();
  // The browser game only mounts after the pairing check. Leave any existing
  // Clerk hash route (recovery, redirects or follow-up checks) with Clerk.
  const [step, setStep] = useState<"password" | "email" | "verify" | "continue">(
    () => game && !props.publicFamily && (typeof window === "undefined" || !window.location.hash) ? "email" : "password"
  );
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const verifying = step === "verify";
  const busy = pending || fetchStatus === "fetching";

  useEffect(() => {
    if (!resendIn || !verifying) return;
    const timer = window.setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn, verifying]);

  // Let Clerk own password recovery, callbacks, MFA and session tasks.
  const initialValues = email ? { emailAddress: email } : undefined;
  const passwordForm = game ? (
    <SignIn routing="hash" withSignUp={props.publicFamily} signUpForceRedirectUrl={props.publicFamily ? props.gamePath : undefined}
      forceRedirectUrl={props.gamePath} initialValues={initialValues}
      appearance={{ elements: { rootBox: styles.clerkRoot, cardBox: styles.clerkCardBox, card: styles.clerkCard } }} />
  ) : (
    <SignIn
      appearance={props.appearance}
      fallbackRedirectUrl={`${props.base}/dashboard/`}
      path={`${props.base}/sign-in`}
      routing="path"
      signUpUrl={`${props.base}/sign-up`}
      initialValues={initialValues}
    />
  );
  const showMethods = (game || /\/sign-in\/?$/.test(pathname)) && step !== "continue";

  function resetAttempt() {
    if (verifying || (game && step === "password")) void signIn?.reset();
    if (game && window.location.hash) {
      window.history.replaceState(window.history.state, "", props.gamePath);
    }
  }

  function choose(method: "password" | "email") {
    if (busy || step === method) return;
    resetAttempt();
    setStep(method);
    setError("");
    setCode("");
    setResendIn(0);
  }

  async function sendCode() {
    if (busy || !clerk.loaded || resendIn) return;
    setError("");
    setPending(true);
    try {
      const limit = await fetch("/api/email-limit/", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({email: email.trim()}), cache:"no-store",
      });
      if (limit.status !== 204) {
        setError(limit.status === 429
          ? "Please wait before requesting another code. Check your inbox for the latest one."
          : "Email codes are temporarily unavailable. Try the other sign-in method.");
        return;
      }
      const result = verifying
        ? await signIn.emailCode.sendCode()
        : await signIn.emailCode.sendCode({ emailAddress: email.trim() });
      if (result.error) throw result.error;
      setStep(signIn.status === "needs_first_factor" ? "verify" : "continue");
      setCode("");
      setResendIn(30);
    } catch (problem) {
      setError(signInError(problem, false));
    } finally {
      setPending(false);
    }
  }

  async function verifyCode() {
    if (busy || !clerk.loaded || !/^\d{6}$/.test(code)) return;
    setError("");
    setPending(true);
    try {
      const result = await signIn.emailCode.verifyCode({ code });
      // Do not let a second tap resubmit the same incorrect code.
      setCode("");
      if (result.error) throw result.error;
      if (signIn.status !== "complete") {
        setStep("continue");
        return;
      }
      const destination = game ? props.gamePath :
        props.base + guardReturnPath(new URLSearchParams(window.location.search).get("redirect_url"));
      const final = await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session.currentTask) return clerk.redirectToTasks({ redirectUrl: destination });
          window.location.assign(decorateUrl(destination));
        },
      });
      if (final.error) {
        setError("We couldn’t finish signing you in. Start again with your email address.");
        setStep("email");
        setResendIn(0);
      }
    } catch (problem) {
      setError(signInError(problem, true));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {game && props.currentPlayer && <button type="button" className={styles.backToPlayer}
        disabled={busy} onClick={() => { resetAttempt(); props.onBack(); }}>
        <span aria-hidden="true">← </span>Back to {props.currentPlayer}
      </button>}
      {step === "continue" && <p role="status">One more security check is needed. Continue below.</p>}
      {showMethods && <div className={styles.signInMethods} role="group" aria-label="Sign-in method">
        <button type="button" aria-pressed={step === "password"} disabled={busy}
          onClick={() => choose("password")}><KeyRound size={17} /> {game && props.publicFamily ? "Sign in" : "Password"}</button>
        <button type="button" aria-pressed={step !== "password"} disabled={busy}
          onClick={() => { if (step === "password") choose("email"); }}><Mail size={17} /> Email code</button>
      </div>}
      {!showMethods || step === "password" ? passwordForm : (
        <form className={styles.emailSignIn} onSubmit={event => {
          event.preventDefault();
          return verifying ? verifyCode() : sendCode();
        }}>
          {verifying ? (
            <>
              <p role="status">Check <strong>{email}</strong> for your sign-in code. Use the most recent email.</p>
              <label htmlFor="parent-code">6-digit code</label>
              <input key="code" autoFocus required id="parent-code" inputMode="numeric" autoComplete="one-time-code"
                value={code} pattern="[0-9]{6}" readOnly={busy}
                onChange={event => setCode(event.target.value.replace(/[\s-]/g, ""))} />
            </>
          ) : (
            <>
              <label htmlFor="parent-email">Parent email address</label>
              <input key="email" autoFocus required id="parent-email" type="email" autoComplete="email"
                value={email} readOnly={busy} onChange={event => setEmail(event.target.value)} />
              <p>We’ll send a 6-digit code to your verified address. Your password stays the same.</p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={!clerk.loaded || busy || (verifying && !/^\d{6}$/.test(code))}>
            {!clerk.loaded ? "Loading…" : busy ? "Please wait…" : !verifying ? "Email me a code" :
              game ? "Verify and choose player" : "Verify and sign in"}
          </button>
          {verifying && (
            <div className={styles.codeOptions}>
              <button type="button" disabled={busy} onClick={() => choose("email")}>Change email</button>
              <button type="button" disabled={busy || resendIn > 0} onClick={sendCode}>
                {resendIn ? `Resend in ${resendIn}s` : "Resend code"}
              </button>
            </div>
          )}
        </form>
      )}
      {showMethods && <details className={styles.lockHelp}>
        <summary>Account locked?</summary>
        <p>{lockHelp}</p>
      </details>}
    </>
  );
}
