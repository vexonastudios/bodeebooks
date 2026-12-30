import { ArrowRight, LogIn } from "lucide-react";
import { BOOKS_ORIGIN, GUARD_ORIGIN } from "@/shared/guard-domain";
import styles from "@/app/guard/guard.module.css";

export type GuardEntry = "guest" | "dashboard" | "trial" | "retry" | "subscribe" | "account";

const account = GUARD_ORIGIN + "/account/";
const actions = {
  guest: ["Create parent account", GUARD_ORIGIN + "/sign-up/", "Creating an account is free. You choose when to start a BodeeGuard trial. No card or automatic charge."],
  dashboard: ["Open dashboard", GUARD_ORIGIN + "/dashboard/", "You already have BodeeGuard access. Open your dashboard to manage schoolwork and daily routines."],
  trial: ["Activate free trial", account + "#start-trial", "You’re signed in. Confirm on the next page to try BodeeGuard for at least 30 days. No card or automatic charge. Games and PE stay free."],
  retry: ["Check trial eligibility", account + "#start-trial", "You’re signed in. Check your trial status before getting started. Games and PE stay free."],
  subscribe: ["View subscription options", account + "#account-billing", "You’re signed in. Games and PE stay free even without a BodeeGuard subscription."],
  account: ["View parent account", account, "Check your BodeeGuard options in your account. You can manage game time without a trial."],
};

export default function GuardAuthActions({ entry = "guest", compact = false }: {entry?: GuardEntry; compact?: boolean}) {
  const [label, href, note] = actions[entry];
  const primary = <a className={styles.primaryButton} href={href}>{label} <ArrowRight size={17} /></a>;
  if (compact) return entry === "guest"
    ? <a href={account} className={styles.primaryButton}>Parent sign in <ArrowRight size={17} /></a>
    : primary;
  return (
    <div className={styles.authActions}>
      {primary}
      {entry === "guest" ? <a className={styles.secondaryButton} href={account}>
        <LogIn size={17} /> Parent sign in
      </a> : entry === "dashboard" ? <a className={styles.secondaryButton} href={account}>Manage account</a> :
        <a className={styles.secondaryButton} href={BOOKS_ORIGIN + "/family/#children"}>Manage game limits</a>}
      <span className={styles.accountNote}>{note}</span>
    </div>
  );
}
