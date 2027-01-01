"use client";

import { useEffect, useRef, useState } from "react";
import {
  directRooms, directTimedRooms, homeCandidates, homeGameSettings, usesAppleMobileHandoff, verifyLobby,
  type HomeGame, type Room,
} from "@/shared/home-lan";

export default function HomeLanGames({ game, className, timed = false }: { game: HomeGame; className: string; timed?: boolean }) {
  const [player, setPlayer] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [foundAt, setFoundAt] = useState(0);
  const [note, setNote] = useState("Looking for Windows games…");
  const [round, setRound] = useState(0);
  const [joining, setJoining] = useState(false);
  const [paused, setPaused] = useState(false);
  const reservation = useRef<AbortController | null>(null);
  const [timedHandoff, setTimedHandoff] = useState<string | null>(null);
  const bikes = game === "family-bikes";

  useEffect(() => () => reservation.current?.abort(), []);
  useEffect(() => {
    if (paused) return;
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
          const directApi = homeGameSettings[game].api;
          if (!timed && !directApi) return;
          const response = timed
            ? await fetch("/api/family-game-profile/", { method: "POST", cache: "no-store", signal,
                headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lan-find", game }) })
            : await fetch(directApi!, { method: "POST", cache: "no-store", signal });
          if (controller.signal.aborted) return;
          if (response.status === 401 || response.status === 403) {
            setRooms([]);
            setNote(timed ? ((await response.json().catch(() => null))?.error || "Ask a parent to reconnect this profile.") :
              "Use the invited parent’s verified Gmail to find home games.");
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
        const found = direct ? (timed ? directTimedRooms(candidates) : directRooms(candidates)) :
          (await Promise.all(candidates.map((room) => verifyLobby(game, room, signal))))
            .filter((room): room is Room => room !== null && (!timed || room.timed === true));
        if (controller.signal.aborted) return;
        setRooms(found);
        setFoundAt(Date.now());
        setNote(found.length
          ? direct
            ? "Tap Join Windows game. The Windows PC checks that the lobby is still open."
            : timed ? "Choose a game. Match traffic stays on your home network." : "Choose your game. Play stays on your home network."
          : bikes ? "Looking for a Bikes host… Start the LAN host on Windows and use the same Wi-Fi."
          : timed
            ? "No timed Windows game found. Update the host, turn on Browser Play and check that you’re on the same network."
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
  }, [game, round, timed, bikes, paused]);

  function refresh() {
    reservation.current?.abort();
    setJoining(false);
    setPaused(false);
    setTimedHandoff(null);
    setRooms([]);
    setNote("Looking for games…");
    setRound((value) => value + 1);
  }
  async function joinTimed(room: Room) {
    if (!room.candidate?.address || joining) return;
    // Stop discovery while reserving. It must not replace a denial or the
    // second, user-initiated Safari link with the next search result.
    setPaused(true);
    const controller = new AbortController();
    reservation.current = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    setJoining(true);
    setNote("Checking game time…");
    try {
      const response = await fetch("/api/family-game-profile/", {
        method: "POST", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lan-prepare", game, address: room.candidate.address, roomId: room.candidate.id }),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (response.status === 402) throw new Error("Joining a timed LAN game requires active BodeeGuard access.");
      if (!response.ok) throw new Error(result.error || "Couldn’t reserve a timed seat.");
      if (result.handoff !== room.candidate.host + "timed/" + room.candidate.id + "/" ||
          typeof result.invitation !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\.[0-9a-f]{64}$/.test(result.invitation)) throw new Error("The Windows lobby changed. Refresh and try again.");
      // Only the one-use seat goes to the local page (in a fragment, not in its HTTP URL).
      const fragment = new URLSearchParams({ seat: result.invitation, player: player.trim() });
      const address = result.handoff + "#" + fragment;
      if (usesAppleMobileHandoff(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)) {
        // Keep the HTTP handoff a user-initiated link in WebKit.
        setTimedHandoff(address);
        setNote("Your timed seat is ready. Tap below to open it on the Windows host.");
        setJoining(false);
      } else {
        location.assign(address);
      }
    } catch (error) {
      if (reservation.current === controller) {
        setNote(controller.signal.aborted ? "No answer. Tap Refresh to search again." :
          error instanceof Error ? error.message : "Couldn’t join the timed lobby.");
        setJoining(false);
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return <section className={className} aria-label={timed ? "Timed LAN games" : "Home LAN games"}>
    <header><strong>{timed ? "Nearby games" : "Home LAN games"}</strong>
      <button type="button" disabled={joining} onClick={refresh}>Refresh</button>
    </header>
    <p role="status">{note}</p>
    {timedHandoff && <a href={timedHandoff} referrerPolicy="no-referrer" rel="noreferrer">Open timed Windows game →</a>}
    {!timedHandoff && rooms.some(room => room.verified) && <label>Player name
      <input value={player} onChange={event => setPlayer(event.target.value)} autoComplete="off"
        placeholder={bikes ? "Optional nickname" : "Use saved name"} maxLength={18} />
    </label>}
    {!timedHandoff && rooms.map(room => timed
      ? <button className="timed-lan-join" key={room.href} type="button" disabled={joining} onClick={() => {
          if (Date.now() - foundAt > 16000) { refresh(); return; }
          void joinTimed(room);
        }}>Join {room.name} →</button>
      : <a key={room.href} referrerPolicy="no-referrer" rel="noreferrer"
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
