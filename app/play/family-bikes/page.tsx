import FamilyGameProfile from "../FamilyGameProfile";
import styles from "../tank-battle/preview.module.css";

export const metadata = {
  title: { absolute: "Bodee Bikes | Family Game Room" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function FamilyBikesPage() {
  return <section className={styles.field} style={{background:"linear-gradient(90deg,rgba(5,25,33,.98),rgba(5,25,33,.76) 48%,rgba(5,25,33,.35)),url('/play/bodee-bikes/canal.jpg') center/cover"}}>
    <div className={styles.content}>
      <p className={styles.badge}>Family Game Room · Racing / Sports · 2–4 players</p>
      <h1 style={{background:"url('/play/bodee-bikes/bodee-bikes.svg') left center / contain no-repeat",color:"transparent",maxWidth:426,aspectRatio:"426/82",fontSize:16}}>Bodee Bikes</h1>
      <p>Race your family through city streets, forest trails, and waterfront courses. Pull off BMX tricks, explore the city, and compete for the championship!</p>
      {process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true" ? <FamilyGameProfile game="family-bikes" /> :
        <p>Browser profiles are currently unavailable. Open Bodee Bikes in the Windows Family Game Room.</p>}
    </div>
  </section>;
}
