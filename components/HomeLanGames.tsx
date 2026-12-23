"use client";

import { useEffect, useState } from "react";
import {
  directRooms, homeCandidates, homeGameSettings, usesAppleMobileHandoff, verifyLobby,
  type HomeGame, type Room,
} from "@/shared/home-lan";

export default function HomeLanGames({ game, className }: { game: HomeGame; className: string }) {
  const [player, setPlayer] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [foundAt, setFoundAt] = useState(0);
  const [note, setNote] = useState("Looking for Windows games…");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const direct = usesAppleMobileHandoff(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let auth: { pass: string; action: string; until: number } | undefined;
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
      // Avoid AbortSignal.any(), which is absent in older iPhone WebKit.
      const attempt = new AbortController();
      const abortAttempt = () => attempt.abort();
      controller.signal.addEventListener("abort", abortAttempt, { once: true });
      const timeout = setTimeout(abortAttempt, 22000);
      const signal = attempt.signal;
      try {
        if (!auth || auth.until <= Date.now()) {
          const response = await fetch(homeGameSettings[game].api, { method: "POST", cache: "no-store", signal });
          if (controller.signal.aborted) return;
          if (response.status === 401 || response.status === 403) {
            setRooms([]);
            setNote("Use the invited parent’s verified Gmail to find home games.");
            return;
          }
          if (!response.ok) throw new Error();
          const { pass, action } = await response.json();
          auth = { pass, action, until: Date.now() + 45000 };
        }
        const result = await fetch(auth.action, { method: "POST", body: auth.pass, signal, credentials: "omit",
          redirect: "error", referrerPolicy: "no-referrer", cache: "no-store" });
        if (!result.ok) throw new Error();
        const hints = await result.json();
        if (!Array.isArray(hints)) throw new Error();
        if (controller.signal.aborted) return;
        const candidates = homeCandidates(game, hints);
        if (!direct && candidates.length) setNote("Checking the lobby… Allow local network access if Chrome asks.");
        const found = direct ? directRooms(candidates) :
          (await Promise.all(candidates.map((room) => verifyLobby(game, room, signal))))
            .filter((room): room is Room => room !== null);
        if (controller.signal.aborted) return;
        setRooms(found);
        setFoundAt(Date.now());
        setNote(found.length
          ? direct
            ? "Tap Join Windows game. The Windows PC checks that the lobby is still open."
            : "Choose your game. Play stays on your home network."
          : candidates.length
            ? "Can’t reach the lobby. Allow local network access if asked, then tap Refresh."
            : "Looking for a game… Use the same Wi-Fi and turn on Browser Play in the Windows lobby.");
      } catch {
        if (controller.signal.aborted) return;
        setRooms([]);
        setNote("Search unavailable. Check the connection and tap Refresh.");
        auth = undefined;
      } finally {
        clearTimeout(timeout);
        controller.signal.removeEventListener("abort", abortAttempt);
      }
      timer = setTimeout(search, 8000);
    }

    void search();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [game, round]);

  function refresh() {
    setRooms([]);
    setNote("Looking for games…");
    setRound((value) => value + 1);
  }

  return <section className={className} aria-label="Home LAN games">
    <header><strong>Home LAN games</strong>
      <button type="button" onClick={refresh}>Refresh</button>
    </header>
    <p role="status">{note}</p>
    {rooms.some(room => room.verified) && <label>Player name
      <input value={player} onChange={event => setPlayer(event.target.value)} autoComplete="off"
        placeholder="Use saved name" maxLength={18} />
    </label>}
    {rooms.map(room => <a key={room.href} referrerPolicy="no-referrer" rel="noreferrer"
      href={room.verified ? room.href + "#player=" + encodeURIComponent(player.trim()) : room.href}
      onClick={(event) => {
        // A page restored from history or left in the background can show an
        // old announcement. Refresh before handing it to the browser.
        if (!room.verified && Date.now() - foundAt > 16000) {
          event.preventDefault();
          refresh();
        }
      }}>Join {room.name} →</a>)}
    {rooms.some(room => !room.verified) &&
      <p>Once the game opens, turn sideways and tap Full screen if Safari offers it.</p>}
  </section>;
}
