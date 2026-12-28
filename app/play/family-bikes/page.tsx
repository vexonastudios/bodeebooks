import FamilyGameProfile from "../FamilyGameProfile";
import Image from "next/image";
import styles from "./bikes.module.css";

export const metadata = {
  title: { absolute: "Bodee Bikes | Family Game Room" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function FamilyBikesPage() {
  const publicFamily = process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true";
  return <section className={styles.field}>
    <div className={styles.content}>
      <p className={styles.badge}>Family Game Room · 2–12 players</p>
      <h1><Image unoptimized src="/play/bodee-bikes/bodee-bikes.svg" alt="Bodee Bikes" width={426} height={82} /></h1>
      <p className={styles.intro}>In the lobby, tap <strong>Outfit &amp; rider</strong> or <strong>Choose bike</strong>, then <strong>Save choices</strong>. In Free Ride, hold the green GO button and steer with the arrows. Before switching devices, wait for “Saved to BodeeGuard” and use the same player profile.</p>
      {publicFamily || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true" ? <FamilyGameProfile publicFamily={publicFamily} game="family-bikes" /> :
        <p>Browser profiles are currently unavailable. Open Bodee Bikes in the Windows Family Game Room.</p>}
    </div>
  </section>;
}
