import { gameOrigin } from "@/shared/tank-battle-access";
import Launch from "./Launch";
import FamilyGameProfile from "../FamilyGameProfile";
import styles from "./preview.module.css";

export const metadata = {
  title: { absolute: "Tank Battle | Family Games" },
  description: "Choose a vehicle and take on a solo mission or practice against bots. Try five minutes free.",
  openGraph: {"title":"Tank Battle | BodeeBooks Family Games","description":"Choose a vehicle and take on a solo mission or practice against bots. Try five minutes free.","images":["https://www.bodeebooks.com/guard-admin/family-games/v1/tank-battle.webp"],"url":"https://www.bodeebooks.com/play/tank-battle/"},
  twitter: {"card":"summary_large_image","title":"Tank Battle | BodeeBooks Family Games","description":"Choose a vehicle and take on a solo mission or practice against bots. Try five minutes free.","images":["https://www.bodeebooks.com/guard-admin/family-games/v1/tank-battle.webp"]},
  robots: { index: false, follow: false },
  alternates: { canonical: "https://www.bodeebooks.com/play/tank-battle/" },
};

export default async function TankBattlePage({ searchParams }: { searchParams: Promise<{ profiles?: string }> }) {
  const publicFamily = process.env.BODEE_FAMILY_ACCOUNTS_ENABLED === "true";
  const timedLan = process.env.BODEE_GAMES_TIMED_LAN_ENABLED === "true";
  const profilesEnabled = publicFamily || process.env.BODEE_GAMES_CHILD_PROFILES_ENABLED === "true";
  const familyProfiles = publicFamily || (profilesEnabled && (await searchParams).profiles === "1");
  const enabled = Boolean(gameOrigin(process.env.TANK_BATTLE_GAME_ORIGIN))
    && (publicFamily || Boolean(process.env.PAINTBALL_PREVIEW_INVITES?.trim()))
    && (process.env.PAINTBALL_LAUNCH_KEY?.length ?? 0) >= 32
    && (process.env.TANK_BATTLE_LAUNCH_KEY?.length ?? 0) >= 32;
  return (
    <section className={styles.field}>
      <div className={styles.content}>
        <h1>Tank Battle</h1>
        <p className={styles.badge}>{publicFamily ? "Family Games" : "Private browser preview"}</p>
        {enabled && profilesEnabled && !familyProfiles && <p className={styles.home}><a href="?profiles=1">Play with a BodeeGuard profile · Private beta</a></p>}
        {enabled ? (familyProfiles ? <FamilyGameProfile publicFamily={publicFamily} game="tank-battle" timedLan={timedLan} /> : <Launch />) : <p>The browser preview is closed right now.</p>}
        <p className={styles.note}>Choose from 17 vehicles, play the Family Campaign or practice against bots on six maps. The first load is about 150 MiB. Settings stay in this browser.</p>
        {familyProfiles ? <p className={styles.note}>{timedLan ?
          <>Choose a player, then <strong>Join LAN Game</strong>. On Windows, turn on <strong>Browser Play</strong> in the lobby. Both devices need to be on the same network.</> :
          <>LAN play with a BodeeGuard profile is currently unavailable.</>}</p> :
          <p className={styles.note}>To host, use <strong>Browser Play</strong> in a Windows LAN lobby. Update all players to the same version and join on the same home network. The QR code works offline.</p>}
      </div>
    </section>
  );
}
