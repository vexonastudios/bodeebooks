import Image from "next/image";
import { gameOrigin } from "@/shared/paintball-access";
import Launch from "./Launch";
import FamilyGameProfile from "../FamilyGameProfile";
import styles from "./preview.module.css";

export const metadata = {
  title: { absolute: "Family Paintball | Family Games" },
  description: "Explore Kestrel Island solo or practice against bots. Try five minutes free in your browser.",
  openGraph: {"title":"Family Paintball | BodeeBooks Family Games","description":"Explore Kestrel Island solo or practice against bots. Try five minutes free in your browser.","images":["https://www.bodeebooks.com/home/family-paintball.webp"],"url":"https://www.bodeebooks.com/play/family-paintball/"},
  twitter: {"card":"summary_large_image","title":"Family Paintball | BodeeBooks Family Games","description":"Explore Kestrel Island solo or practice against bots. Try five minutes free in your browser.","images":["https://www.bodeebooks.com/home/family-paintball.webp"]},
  robots: { index: false, follow: false },
  alternates: { canonical: "https://www.bodeebooks.com/play/family-paintball/" },
};

export default async function PaintballPage({ searchParams }: { searchParams: Promise<{ profiles?: string }> }) {
  const publicFamily = process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true";
  const profilesEnabled = publicFamily || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true";
  const familyProfiles = publicFamily || (profilesEnabled && (await searchParams).profiles === "1");
  const timedLan = process.env.BODEE_GAMES_TIMED_LAN_ENABLED === "true";
  const enabled = Boolean(gameOrigin(process.env.PAINTBALL_GAME_ORIGIN))
    && (publicFamily || Boolean(process.env.PAINTBALL_PREVIEW_INVITES?.trim()))
    && (process.env.PAINTBALL_LAUNCH_KEY?.length ?? 0) >= 32;
  return (
    <section className={styles.field}>
      <div className={styles.content}>
        <h1><Image width={1720} height={410} src="/paintball-field_club_wordmark.png" alt="Family Paintball" priority /></h1>
        <p className={styles.badge}>{publicFamily ? "Family Games" : "Private browser preview"}</p>
        {enabled && profilesEnabled && !familyProfiles && <p className={styles.home}><a href="?profiles=1">Play with a BodeeGuard profile · Private beta</a></p>}
        {enabled ? (familyProfiles ? <FamilyGameProfile publicFamily={publicFamily} game="family-paintball" timedLan={timedLan} /> : <Launch />) : <p>The browser preview is closed right now.</p>}
        <p className={styles.note}>Play solo in Kestrel Island or practice against bots. The first load is about 87 MB. Progress stays in this browser.</p>
        {familyProfiles ? <p className={styles.note}>{timedLan ?
          <>Choose a player, then <strong>Join LAN Game</strong>. On Windows, turn on <strong>Browser Play</strong> in the lobby. Both devices need to be on the same network.</> :
          <>LAN play with a BodeeGuard profile is currently unavailable.</>}</p> :
          <p className={styles.note}>To host, use <strong>Browser Play</strong> in a Windows LAN lobby (0.9.91 or newer). Join on the same home network. The QR code works offline.</p>}
      </div>
    </section>
  );
}
