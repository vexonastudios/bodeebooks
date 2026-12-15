"use client";

import { useEffect, useState } from "react";
import { verifyLobby, type Room } from "./nearby";
import styles from "./preview.module.css";

export default function HomeGames() {
  const [player, setPlayer] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [note, setNote] = useState("Looking for Windows games…");
  const [round, setRound] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let auth: {pass: string; action: string; until: number} | undefined;
    const stop = Date.now() + 120000;
    async function search() {
      if (controller.signal.aborted) return;
      if (Date.now() > stop) {
        setRooms([]);
        setNote("Search paused. Choose Refresh to check again.");
        return;
      }
      if (document.hidden) {
        timer = setTimeout(search, 5000);
        return;
      }
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(22000)]);
      try {
        if (!auth || auth.until <= Date.now()) {
          const res = await fetch("/api/tank-battle/launch/?mode=lan", {method:"POST", cache:"no-store", signal});
          if (res.status === 401 || res.status === 403) {
            setRooms([]);
            setNote("Use the invited parent’s verified Gmail to find home games.");
            return;
          }
          if (!res.ok) throw new Error();
          const {pass, action} = await res.json();
          auth = {pass, action, until: Date.now() + 45000};
        }
        const result = await fetch(auth.action, {method:"POST", body:auth.pass, signal, credentials:"omit",
          redirect:"error", referrerPolicy:"no-referrer", cache:"no-store"});
        if (!result.ok) throw new Error();
        const candidates = await result.json();
        if (!Array.isArray(candidates)) throw new Error();
        if (candidates.length) setNote("Checking the lobby… Allow local network access if Chrome asks.");
        const checks = await Promise.all(candidates.slice(0,6).map(room => verifyLobby(room, signal)));
        if (controller.signal.aborted) return;
        const found = checks.filter((room): room is Room => !!room);
        setRooms(found);
        setNote(found.length ? "Choose your game. Play stays on your home network." : candidates.length ?
          "Can’t reach a game. Check Chrome’s local network permission, then refresh or use the QR code." :
          "Looking for a game… Turn on Browser Play in the Windows lobby.");
      } catch {
        if (controller.signal.aborted) return;
        setRooms([]);
        setNote("Search unavailable. Try Refresh or use the QR code in the lobby.");
        auth = undefined;
      }
      timer = setTimeout(search, 8000);
    }
    void search();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [round]);

  return <section className={styles.home} aria-label="Home LAN games">
    <header><strong>Home LAN games</strong>
      <button onClick={() => {setRooms([]); setNote("Looking for games…"); setRound(v => v+1);}}>Refresh</button>
    </header>
    <p role="status">{note}</p>
    {rooms.length > 0 && <label>Player name
      <input value={player} onChange={e=>setPlayer(e.target.value)} autoComplete="off"
        placeholder="Use saved name" maxLength={18} />
    </label>}
    {rooms.map(room => <a key={room.href} referrerPolicy="no-referrer"
      href={room.href+"#player="+encodeURIComponent(player.trim())}>Join {room.name} →</a>)}
  </section>;
}
