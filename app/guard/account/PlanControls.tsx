"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, CreditCard, LoaderCircle, Minus, Monitor, Plus, Sparkles } from "lucide-react";
import { reviewBodeeGuardPlan, confirmBodeeGuardPlan, buyBodeeGuardAiBoost } from "../actions";
import styles from "./plan.module.css";

export type AiAllowance = {
  includedCredits: number; remainingCredits: number; remainingPercent: number;
  boostAllowances: number; resetsAt: string; boostPriceCents: number;
};
type Props = {
  limit: number; connected: number; canChange: boolean; canBoost: boolean;
  paidFamily: boolean; complimentary: boolean; allowance: AiAllowance | null;
};
type Quote = {
  computers: number; monthlyCents: number; dueNowCents: number; currency: string;
  creditCents: number; renewalAt: string; token: string;
};
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const monthly = (count: number) => 1999 + Math.max(0, count - 10) * 299;

export default function PlanControls({ limit, connected, canChange, canBoost, paidFamily, complimentary, allowance }: Props) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(String(limit));
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, start] = useTransition();
  const minimum = Math.max(10, connected);
  const computers = Number(quantity);
  const valid = Number.isSafeInteger(computers) && computers >= minimum && computers <= 1000;

  function review() {
    if (busy || !valid || computers === limit) return;
    start(async () => {
      setError("");
      setNotice("");
      const result = await reviewBodeeGuardPlan(computers);
      if ("error" in result) return setError(result.error || "The plan could not be reviewed.");
      const preview = result as Quote;
      if (!preview.token || preview.computers !== computers || preview.currency !== "usd"
        || preview.monthlyCents !== monthly(computers) || !Number.isSafeInteger(preview.dueNowCents)) {
        return setError("We couldn’t verify that price. Refresh your account and review again.");
      }
      setQuote(preview);
    });
  }

  function confirm() {
    if (busy || !quote) return;
    start(async () => {
      setError("");
      const result = await confirmBodeeGuardPlan(quote.token);
      setQuote(null);
      if ("error" in result) return setError(result.error);
      if (result.pending) {
        if (result.url) return window.location.assign(result.url);
        setNotice("Payment is pending. Your current plan remains in place.");
      } else if (result.saved) {
        setNotice("Plan updated. You can now connect up to " + quote.computers + " child computers.");
      } else {
        setError("We couldn’t confirm the change. Check your account before trying again.");
      }
      router.refresh();
    });
  }

  return <div className={styles.area}>
    <div className={styles.planLine}>
      <Monitor size={20}/>
      <div><strong>10 computers included · $19.99/month</strong>
        <p>Each child computer beyond the first 10 costs $2.99 per month. This helps cover the servers that keep BodeeGuard running and sync your family’s settings across devices.</p>
        <p>Parent phones and browsers don’t count toward the limit.</p>
      </div>
    </div>
    {canChange ? <details className={styles.editor}>
      <summary><Plus size={17}/> Add or change computers <ChevronDown size={16}/></summary>
      {quote ? <div className={styles.review} aria-live="polite">
        <h3>Review your plan</h3>
        <dl>
          <div><dt>Computer allowance</dt><dd>{limit} → {quote.computers}</dd></div>
          {quote.computers > 10 && <div>
            <dt>Extra computers ({quote.computers - 10} × $2.99)</dt>
            <dd>{money((quote.computers - 10) * 299)}/month</dd>
          </div>}
          <div><dt>New monthly price</dt><dd>{money(quote.monthlyCents)} before tax</dd></div>
          <div><dt>Due now</dt><dd>{money(quote.dueNowCents)}</dd></div>
          {quote.creditCents > 0 && <div><dt>Credit toward future invoices</dt><dd>{money(quote.creditCents)}</dd></div>}
        </dl>
        {quote.computers > 10 && <p>The monthly total includes the extra computers. Their fees help cover BodeeGuard’s server costs.</p>}
        <p>Stripe calculates the adjustment for the rest of this billing period. Confirming authorizes the payment using your saved payment method.</p>
        <div className={styles.buttons}>
          <button type="button" disabled={busy} onClick={() => setQuote(null)}><ArrowLeft size={16}/> Back</button>
          <button type="button" className={styles.primary} disabled={busy} onClick={confirm}>
            {busy ? <LoaderCircle size={16}/> : <Check size={16}/>} Confirm plan change
          </button>
        </div>
      </div> : <form onSubmit={event => { event.preventDefault(); review(); }}>
        <div className={styles.quantityField}>
          <label htmlFor="computer-allowance">Total computers</label>
          <div className={styles.quantity}>
            <button type="button" aria-label="Remove one computer" disabled={busy || computers <= minimum}
              onClick={() => setQuantity(String(Math.max(minimum, computers - 1)))}><Minus size={18}/></button>
            <input id="computer-allowance" type="number" min={minimum} max={1000} inputMode="numeric"
              value={quantity} onChange={event => setQuantity(event.target.value)} required disabled={busy}/>
            <button type="button" aria-label="Add one computer" disabled={busy || computers >= 1000}
              onClick={() => setQuantity(String(Math.max(minimum, computers + 1)))}><Plus size={18}/></button>
          </div>
        </div>
        <strong aria-live="polite">{valid ? money(monthly(computers)) + "/month before tax" : "Choose " + minimum + " to 1,000 computers"}</strong>
        <button type="submit" disabled={busy || !valid || computers === limit} className={styles.primary}>
          {busy ? <LoaderCircle size={16}/> : <CreditCard size={16}/>} Review change
        </button>
        <p>Review the exact adjustment before confirming. Remove unused computers before reducing your allowance.</p>
      </form>}
    </details> : <p className={styles.note}>{complimentary ? "Your complimentary access is unchanged."
      : paidFamily ? "Computer upgrades are temporarily unavailable. Please try again later."
      : "Computer upgrades are available with an active paid subscription. Resume a canceled plan before changing it."}</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {allowance && <div className={styles.ai}>
      <div>
        <h3><Sparkles size={19}/> Family AI allowance</h3>
        <p>{allowance.includedCredits} credits each month, shared by all children.</p>
        <progress aria-label="Monthly AI allowance remaining" max={100} value={allowance.remainingPercent}/>
        <p><strong>{allowance.remainingPercent}% remaining</strong> · Resets {new Date(allowance.resetsAt).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})}
          {allowance.boostAllowances > 0 && <><br/>{Math.round(allowance.boostAllowances * 300)} extra credits remaining</>}
        </p>
      </div>
      <div>
        <p>AI questions, new drawings and new narration use credits. Usage varies with the request. Saved lessons, pictures and audio remain available.</p>
        {canBoost && <form action={buyBodeeGuardAiBoost}>
          <button className={styles.primary} disabled={busy}><Plus size={16}/> Add 300 AI credits · $5</button>
          <small>One-time purchase through Stripe. Extra credits carry forward. No automatic charges.</small>
        </form>}
      </div>
    </div>}
  </div>;
}
