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
      <p>Updated December 26, 2026</p>
    </header>
    <p>This policy covers parent sign-in and shared family profiles on BodeeBooks, BodeeGuard, Game Hub, BodeeFit and Math Coach. A parent manages the account. Children can use a nickname without a Google account or email address.</p>
    <h2>When you sign in with Google</h2>
    <p>Google shares your account identifier, email address, verification status and basic profile, which can include your name and picture, with Clerk, our sign-in provider. We use this information to identify you, verify your email, display your account and connect you to your family. The sign-in request does not include access to Gmail messages, contacts or Drive files.</p>
    <p>Clerk stores your sign-in profile and uses cookies to manage sessions. Our servers use your Clerk account ID to find your household. Our hosting and database providers process account data to run the service. We use HTTPS to transfer sign-in data and require parent authentication to manage profiles.</p>
    <h2>What a child’s browser remembers</h2>
    <p>We store child profiles, game limits and time used with your household. When you choose a child, we sign you out of the parent account. A separate browser cookie can remember that child for up to seven days. On a shared device, sign out of Google separately before handing it to a child.</p>
    <p>Game Hub and BodeeFit receive the selected nickname and a profile key to keep local saves separate. Game Hub also receives the child’s play allowance. BodeeFit keeps workout history on the device. Math Coach uses a temporary pass to open the selected child’s practice and can save progress with that child’s profile.</p>
    <h2>Your choices</h2>
    <p>You can remove Google access in <a href="https://myaccount.google.com/connections">your Google Account connections</a>. Disconnecting Google leaves the existing profile and family records in place. Clearing browser data may remove local saves.</p>
    <p>For a copy, correction or deletion of your sign-in profile or family data, contact Vexona Studios at <a href="mailto:vexonastudios@gmail.com">vexonastudios@gmail.com</a> from the parent email address. Please keep passwords, PINs and children’s details out of your message. Family data removal and subscription cancellation are separate requests.</p>
  </article>;
}
