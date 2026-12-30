import type { Metadata, Viewport } from "next";
import { auth } from "@clerk/nextjs/server";
import { cloudApi, CloudApiError } from "./cloud-api";
import { redirect } from "next/navigation";
import styles from "./workspace.module.css";
import TrialCountdown from "./TrialCountdown";
import ParentPwa from "./ParentPwa";
import ParentPin from "../../family/ParentPin";
import ParentWorkspace from "./ParentWorkspace";
import ParentUpdate from "./ParentUpdate";
import ParentNotifications from "./ParentNotifications";
import { dashboardQuery, type DashboardQuery } from "./navigation";

export const metadata: Metadata = {
  metadataBase: new URL("https://guard.bodeebooks.com"),
  title: "BodeeGuard Parent Dashboard", robots: { index: false, follow: false },
  manifest: "/guard-parent.webmanifest",
  appleWebApp: { capable: true, title: "BodeeGuard", statusBarStyle: "black-translucent" },
  icons: { icon: "/guard-icons/bodeeguard-parent-192.png", apple: "/guard-icons/bodeeguard-parent-apple-180.png" }
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#11152b" };

export default async function FamilyDashboard({ searchParams }: { searchParams: Promise<DashboardQuery> }) {
  const query = dashboardQuery(await searchParams);
  const target = '/guard/dashboard/' + query;
  if (!(await auth()).isAuthenticated) redirect('/guard/sign-in?redirect_url=' + encodeURIComponent(target));
  let session: { ready:boolean; trialEndsAt?:string; serverTime?:string };
  try {
    session = await cloudApi<typeof session>("/session");
    if (!session.ready) throw new Error("Dashboard unavailable");
  } catch (error) {
    if (error instanceof CloudApiError && error.status === 402) {
      redirect("https://www.bodeebooks.com/family/#children");
    }
    return <main role="alert"><h1>We couldn’t check your BodeeGuard access.</h1>
      <a href={target}>Try again</a> · <a href="https://www.bodeebooks.com/family/">Open family settings</a>
    </main>;
  }
  // Keep the surrounding ClerkProvider alive to renew the parent's session.
  // A same-origin document isolates shared desktop CSS from the book site.
  // It is not a LAN iframe and never calls the parent's desktop.
  return <div className={styles.workspace} data-guard-workspace="true">
    <ParentPin guard />
    <ParentPwa />
    {session.trialEndsAt && session.serverTime && <TrialCountdown end={session.trialEndsAt} serverTime={session.serverTime}/>}
    <ParentWorkspace query={query} />
    <ParentUpdate />
    <ParentNotifications />
  </div>;
}
