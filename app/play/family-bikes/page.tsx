import FamilyGameProfile from "../FamilyGameProfile";
import Image from "next/image";
import styles from "./bikes.module.css";

export const metadata = {
  title: { absolute: "Bodee Bikes | Family Game Room" },
  description: "Ride solo, land tricks or race the computer. Try five minutes free in your browser.",
  openGraph: {"title":"Bodee Bikes | BodeeBooks Family Games","description":"Ride solo, land tricks or race the computer. Try five minutes free in your browser.","images":["https://www.bodeebooks.com/guard-admin/family-games/v1/bodee-bikes.jpg"],"url":"https://www.bodeebooks.com/play/family-bikes/"},
  twitter: {"card":"summary_large_image","title":"Bodee Bikes | BodeeBooks Family Games","description":"Ride solo, land tricks or race the computer. Try five minutes free in your browser.","images":["https://www.bodeebooks.com/guard-admin/family-games/v1/bodee-bikes.jpg"]},
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function FamilyBikesPage() {
  const publicFamily = process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true";
  return <section className={styles.field}>
    <div className={styles.content}>
      <p className={styles.badge}>Ride solo · Family races for 2–12 players</p>
      <h1><Image unoptimized src="/play/bodee-bikes/bodee-bikes.svg" alt="Bodee Bikes" width={426} height={82} /></h1>
      {publicFamily || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true" ? <FamilyGameProfile publicFamily={publicFamily} game="family-bikes" timedLan={process.env.BODEE_GAMES_TIMED_LAN_ENABLED === "true"} /> :
        <p>Browser profiles are currently unavailable. Open Bodee Bikes in the Windows Family Game Room.</p>}
      <p className={styles.intro}>Your bike comes with you in races, Cups, Bike Tag, Trick Jam and Free Ride. Tap <strong>Choose bike</strong> or <strong>Outfit &amp; rider</strong>, then <strong>Save choices</strong>. Check the bike under your name before tapping <strong>Ready</strong>. In Free Ride, hold the green GO button and steer with the arrows. Wait for “Saved to BodeeGuard” before switching devices.</p>
    </div>
  </section>;
}
