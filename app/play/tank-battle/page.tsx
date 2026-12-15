import { gameOrigin } from "@/shared/tank-battle-access";
import Launch from "./Launch";
import styles from "./preview.module.css";

export const metadata = {
  title: { absolute: "Tank Battle | Private preview" },
  description: "Private browser play for invited parents.",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://www.bodeebooks.com/play/tank-battle/" },
};

export default function TankBattlePage() {
  const enabled = Boolean(gameOrigin(process.env.TANK_BATTLE_GAME_ORIGIN))
    && Boolean(process.env.PAINTBALL_PREVIEW_INVITES?.trim())
    && (process.env.PAINTBALL_LAUNCH_KEY?.length ?? 0) >= 32
    && (process.env.TANK_BATTLE_LAUNCH_KEY?.length ?? 0) >= 32;
  return (
    <section className={styles.field}>
      <div className={styles.content}>
        <h1>Tank Battle</h1>
        <p className={styles.badge}>Private browser preview</p>
        {enabled ? <Launch /> : <p>The browser preview is closed right now.</p>}
        <p className={styles.note}>Play the Family Campaign, explore four maps or practice against bots. The first load is about 103 MiB. Settings stay in this browser.</p>
        <p className={styles.note}>To host, use <strong>Browser Play</strong> in a Windows LAN lobby (1.5.0 or newer). Join on the same home network. The QR code works offline.</p>
      </div>
    </section>
  );
}
