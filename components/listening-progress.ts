type Reader = { key: string; progress: boolean };
type Result = { player?: Reader | null; enabled?: boolean; amount?: number; version?: number; revision?: number };
type Transport = (body: Record<string, unknown>, closing?: boolean) => Promise<Result>;

async function request(body: Record<string, unknown>, closing = false): Promise<Result> {
  const response = await fetch("/api/family-game-profile/", {
    method: "POST", credentials: "same-origin", redirect: "error", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(2400), keepalive: closing,
  });
  if (response.status === 404 && body.action === "reader") return { player: null };
  if (!response.ok) throw new Error("Reopen this book to resume syncing.");
  return response.json();
}

export async function openBookmark(item: string, send: Transport = request) {
  let reader: Reader | null | undefined;
  try {
    reader = (await send({ action: "reader" })).player;
    if (reader && !/^[a-f0-9]{32}$/.test(reader.key)) reader = undefined;
  } catch { /* An unknown player must never fall back to another reader’s saves. */ }
  const storageKey = reader === undefined ? null :
    "bodee_progress_" + (reader ? reader.key + "_" : "") + item;
  let position = 0;
  try {
    const local = storageKey && Number.parseFloat(localStorage.getItem(storageKey) || "");
    if (local && Number.isFinite(local) && local > 0) position = Math.floor(local);
  } catch { /* Local storage may be restricted. */ }
  const identity = { action: "progress", area: "books", playerKey: reader?.key, item };
  let version: number | undefined, revision = 0;
  if (reader?.progress) {
    try {
      const result = await send({ ...identity, operation: "read" });
      if (result.enabled && Number.isInteger(result.version) && Number.isInteger(result.revision)) {
        version = result.version;
        revision = result.revision ?? 0;
        if (revision && Number.isInteger(result.amount)) position = result.amount ?? 0;
      }
    } catch { /* Keep playing with this reader’s local bookmark. */ }
  }

  let pending = 0, writing = false, active = true;
  async function flush(closing = false) {
    if (!active || !version || writing || !pending) return;
    const elapsed = pending;
    pending = 0;
    writing = true;
    try {
      const result = await send({ ...identity, version, revision, elapsed, amount: position, operation: "save" }, closing);
      if (!result.enabled || result.revision !== revision + 1) version = undefined;
      else revision++;
    } catch {
      // This tab may now be stale. Never replace a newer bookmark from another device.
      version = undefined;
    } finally {
      writing = false;
    }
  }

  return {
    start: position,
    stop() { active = false; },
    async sameReader() {
      if (!active) return false;
      try {
        const next = (await send({ action: "reader" })).player;
        return next?.key === reader?.key && (next === null) === (reader === null);
      } catch { return true; } // Offline playback stays in its original namespace.
    },
    async sample(seconds: number, played: number) {
      if (!active || !Number.isFinite(seconds) || seconds <= 0 || played <= 0) return;
      position = Math.floor(seconds);
      try { if (storageKey) localStorage.setItem(storageKey, String(position)); } catch { /* Optional. */ }
      if (!version) return;
      // Count real playback time, never the difference between chapter positions.
      pending = Math.min(60, pending + Math.min(5, Math.floor(played)));
      if (pending >= 20) await flush();
    },
    flush,
  };
}
