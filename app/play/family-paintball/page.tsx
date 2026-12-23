import Image from "next/image";
import { gameOrigin } from "@/shared/paintball-access";
import Launch from "./Launch";
import FamilyGameProfile from "../FamilyGameProfile";
import styles from "./preview.module.css";

export const metadata = {
  title: { absolute: "Family Paintball | Private preview" },
  description: "Private browser play for invited parents.",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://www.bodeebooks.com/play/family-paintball/" },
};

export default async function PaintballPage({ searchParams }: { searchParams: Promise<{ profiles?: string }> }) {
  const profilesEnabled = process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true";
  const familyProfiles = profilesEnabled && (await searchParams).profiles === "1";
  const enabled = Boolean(gameOrigin(process.env.PAINTBALL_GAME_ORIGIN))
    && Boolean(process.env.PAINTBALL_PREVIEW_INVITES?.trim())
    && (process.env.PAINTBALL_LAUNCH_KEY?.length ?? 0) >= 32;
  return (
    <section className={styles.field}>
      <div className={styles.content}>
        <h1><Image width={1720} height={410} src="/paintball-field_club_wordmark.png" alt="Family Paintball" priority /></h1>
        <p className={styles.badge}>Private browser preview</p>
        {enabled && profilesEnabled && !familyProfiles && <p className={styles.home}><a href="?profiles=1">Play with a BodeeGuard profile · Private beta</a></p>}
        {enabled ? (familyProfiles ? <FamilyGameProfile game="family-paintball" timedLan={process.env.BODEE_GAMES_TIMED_LAN_ENABLED === "true"} /> : <Launch />) : <p>The browser preview is closed right now.</p>}
        <p className={styles.note}>Play solo in Kestrel Island or practice against bots. The first load is about 87 MB. Progress stays in this browser.</p>
        {familyProfiles ? <p className={styles.note}>The child-profile options use Family Games time. Regular LAN and offline QR joins are separate.</p> :
          <p className={styles.note}>To host, use <strong>Browser Play</strong> in a Windows LAN lobby (0.9.91 or newer). Join on the same home network. The QR code works offline.</p>}
      </div>
    </section>
  );
}
