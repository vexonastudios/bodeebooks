import type { Metadata } from "next";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Family account privacy | BodeeBooks",
  description: "How BodeeBooks uses Google sign-in and handles parent and child profiles.",
  alternates: { canonical: "https://www.bodeebooks.com/privacy/" },
};

export default function FamilyPrivacy() {
  return <article className={styles.notice}>
    <header>
      <p>BodeeBooks · Vexona Studios</p>
      <h1>Family account privacy policy</h1>
      <p>Updated December 29, 2026</p>
    </header>
    <p>This policy covers parent sign-in and shared family profiles on BodeeBooks, BodeeGuard, Game Hub, BodeeFit and Math Coach. A parent manages the account. Children can use a nickname without a Google account or email address.</p>
    <h2>When you sign in with Google</h2>
    <p>Google shares your account identifier, email address, verification status and basic profile, which can include your name and picture, with Clerk, our sign-in provider. We use this information to identify you, verify your email, display your account and connect you to your family. The sign-in request does not include access to Gmail messages, contacts or Drive files.</p>
    <p>Clerk stores your sign-in profile and uses cookies to manage sessions. Our servers use your Clerk account ID to find your household. Our hosting and database providers process account data to run the service. We use HTTPS to transfer sign-in data and require parent authentication to manage profiles.</p>
    <h2>What a child’s browser remembers</h2>
    <p>We store child profiles, game limits and time used with your household. When you choose a child, we sign you out of the parent account. We keep the child’s browser connection until you disconnect it in Family. A separate cookie renews when the browser checks the profile. Clearing site data, private browsing or the browser removing cookies can require a new connection. On a shared device, sign out of Google separately before handing it to a child.</p>
    <p>Game Hub and BodeeFit receive the selected nickname and a profile key to keep local saves separate. Game Hub also receives the child’s play allowance. BodeeFit keeps detailed workout history on the device. Math Coach uses a temporary pass to open the selected child’s practice and can save progress with that child’s profile.</p>
    <h2>Connecting devices and saving progress</h2>
    <p>A parent can approve a child’s browser from another device. The two codes expire after five minutes. We use a temporary network identifier to limit requests for new codes. Only share them with your own family. Disconnecting a browser ends its access to new family data. Clear its site data to remove local copies.</p>
    <p>Family sync starts off. When a parent turns it on in <a href="/family/">Family</a>, we store each child’s recent completed PE workout dates and durations (up to 90), playtime and session counts by game, selected scores, times and levels, audiobook identifiers and bookmarks, and daily listening totals for the weekly summary. Listening totals older than a week are cleared when the child listens again. YouTube provides the video player and receives requests when you use it.</p>
    <p>Turn off sync in Family to delete these cloud records for all children. Local saves, profiles and records used to enforce game limits are separate. Device details and records may remain in your browser until you clear them.</p>
    <h2>Free game demos</h2>
    <p>Bodee Bikes, Family Paintball and Tank Battle share one five-minute guest trial. A browser cookie and a separate reminder of first play can last up to 400 days. A protected code reserves the trial for one browser on a network for 24 hours after launch. Other guests on the same Wi-Fi may need a free family account. We check for a family connection during play. Only a parent can disconnect a child’s browser in Family.</p>
    <p>After a child connects or checks game time, we temporarily require a family profile for these games on the same network, including in private windows. Other visitors sharing that network may need a family account too. This check uses a protected network code that expires after 24 hours without family activity. We don’t store the network address in the demo records.</p>
    <p>We count trial starts, finishes and new family accounts created within 30 minutes of playing. A short-lived cookie identifies the trial, and a protected account code keeps signups from being counted twice. These reports exclude browsers that signal Global Privacy Control or Do Not Track. Demo records are cleared after about 95 days. No child profile is needed for a demo.</p>
    <h2>How we choose new BodeeGuard video guides</h2>
    <p>When Ask BodeeGuard has no matching video, we count the help topic once per parent each day. These counts exclude your question, chat history, audio, names and account details. A temporary code specific to that day, topic and account prevents duplicate counts. The next count clears codes from previous days and totals older than 90 days. Only staff can see topic totals.</p>
    <p>You can turn this off in Ask BodeeGuard under Options &amp; privacy on each browser. We also skip counting when your browser sends Global Privacy Control or Do Not Track. If you choose to request a video directly, the text you submit goes to support separately.</p>
    <h2>How we measure site use</h2>
    <p>To learn how families find us, we group visits by source, such as YouTube, Spotify, X or Google. A cookie shared by the BodeeBooks sites holds only that category for 30 minutes. For X links, a separate 30-minute cookie records the first featured game. We count visits by category and section, game offers, unavailable demos and setup steps. For a new family account, we may keep the category and featured game with the household until the household is deleted. Our private reports show totals. This measurement skips browsers that signal Global Privacy Control or Do Not Track.</p>
    <p>Our site counter adds up views, time with a page visible and completed workouts. It sends the section name and counts without the page address, profile, device code or sign-in cookies. To estimate repeat visits, some sections save the most recent visit date in that browser. The date stays there. The counter skips browsers that send Global Privacy Control or Do Not Track. Public bookstore pages also use Google Analytics.</p>
    <p>To see where setup gets difficult, we count steps such as starting sign-in, saving the first child profile and connecting a browser. Your tab remembers which steps it counted for up to an hour of setup. It sends only the step and start date. We store daily step totals without names, account identifiers, form entries, codes or error messages. The same browser privacy choices apply.</p>
    <p>Our staff dashboard counts families who use games, synced PE, Math Coach or BodeeGuard school activities on different days. It calculates totals from existing account records. It does not display family names, email addresses, children’s scores or lesson details.</p>
    <h2>Optional parent email updates</h2>
    <p>We use your verified parent email for account messages. You can separately opt in to news about books, games, PE and BodeeGuard offers. We record your choice, the date, the notice version and a protected identifier for that address. The update service uses a separate unsubscribe token, delivery references and protected suppression records to prevent duplicate or unwanted messages. Uncheck the option in <a href="/family/">Family</a> to unsubscribe. A new address needs a new opt-in. Children’s activity is never used to choose these messages.</p>
    <h2>Your choices</h2>
    <p>You can remove Google access in <a href="https://myaccount.google.com/connections">your Google Account connections</a>. Disconnecting Google leaves the existing profile and family records in place. Clearing browser data may remove local saves.</p>
    <p>For a copy, correction or deletion of your sign-in profile or family data, contact Vexona Studios at <a href="mailto:vexonastudios@gmail.com">vexonastudios@gmail.com</a> from the parent email address. Please keep passwords, PINs and children’s details out of your message. Family data removal and subscription cancellation are separate requests.</p>
  </article>;
}
