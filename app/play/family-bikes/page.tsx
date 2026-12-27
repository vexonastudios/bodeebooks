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
      <p className={styles.badge}>Family Game Room · 2–4 players</p>
      <h1><Image unoptimized src="/play/bodee-bikes/bodee-bikes.svg" alt="Bodee Bikes" width={426} height={82} /></h1>
      <p className={styles.intro}>Join your siblings for a BMX race or take on the four-course Cup.</p>
      {publicFamily || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true" ? <FamilyGameProfile publicFamily={publicFamily} game="family-bikes" /> :
        <p>Browser profiles are currently unavailable. Open Bodee Bikes in the Windows Family Game Room.</p>}
    </div>
  </section>;
}
