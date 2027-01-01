const games = {
  "family-paintball": { port: 8780, name: "Family Paintball", api: "/api/paintball/launch/?mode=lan" },
  "tank-battle": { port: 8790, name: "Tank Battle", api: "/api/tank-battle/launch/?mode=lan" },
  "family-bikes": { port: 8787, name: "Bodee Bikes", api: null },
} as const;

export type HomeGame = keyof typeof games;
export const homeGameSettings = games;
export type Room = { name: string; href: string; verified: boolean; timed?: boolean; candidate?: Candidate };
export type Candidate = { host: string; id: string; address?: string; timed?: boolean };

export function lobbyURL(game: HomeGame, address: unknown, id: unknown): string | null {
  if (typeof address !== "string" || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(address) ||
      typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) return null;
  const octets = address.split(".").map(Number);
  if (octets.some(x => x > 255) || octets.join(".") !== address) return null;
  const [a, b] = octets;
  if (!(a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))) return null;
  return "http://" + address + ":" + games[game].port + "/";
}

export function homeCandidates(game: HomeGame, hints: unknown[]): Candidate[] {
  const seen = new Set<string>();
  return hints.slice(0, 6).flatMap((entry) => {
    if (typeof entry !== "object" || !entry) return [];
    const { address, id, timed } = entry as Record<string, unknown>;
    const host = lobbyURL(game, address, id);
    if (!host || typeof id !== "string" || seen.has(host)) return [];
    seen.add(host);
    return [{ host, id, ...(timed === true ? { timed: true, address: String(address) } : {}) }];
  });
}

export function usesAppleMobileHandoff(agent: string, platform: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/i.test(agent) || (platform === "MacIntel" && touchPoints > 1);
}

const joinURL = ({ host, id }: Candidate) => host + "?join=" + id;

// WebKit on iPhone may block an HTTPS page's HTTP subresource probe. A
// clearly labeled, visitor-initiated top-level link lets the Windows host
// check its exact room ID instead. Do not present these hints as verified
// room names or attach player data or signed website passes to their URLs.
export function directRooms(candidates: Candidate[]): Room[] {
  return candidates.map((candidate, index) => ({
    name: candidates.length === 1 ? "Windows game" : `Windows game ${index + 1}`,
    href: joinURL(candidate),
    verified: false,
  }));
}

// Safari can't reliably probe an HTTP host from this HTTPS page. Only offer
// announced timed hosts there; the dedicated path and seat must still validate.
export function directTimedRooms(candidates: Candidate[]): Room[] {
  const valid = candidates.filter(candidate => candidate.timed);
  return directRooms(valid).map((room, index) => ({ ...room, timed: true, candidate: valid[index] }));
}

export async function verifyLobby(game: HomeGame, candidate: Candidate, signal: AbortSignal): Promise<Room | null> {
  const { host, id } = candidate;
  const options: RequestInit & { targetAddressSpace: "local" } = {
    signal, targetAddressSpace: "local", cache: "no-store", credentials: "omit",
    redirect: "error", referrerPolicy: "no-referrer",
  };
  try {
    const response = await fetch(host + "lobby/" + id, options);
    if (!response.ok || !response.headers.get("content-type")?.startsWith("application/json")) return null;
    const lobby = await response.json();
    if (lobby?.game !== game || lobby.id !== id || typeof lobby.name !== "string") return null;
    return { name: lobby.name.slice(0, 32).trim() || games[game].name, href: joinURL(candidate), verified: true,
      ...(lobby.timed === true ? { timed: true, candidate: { ...candidate, address: new URL(host).hostname } } : {}) };
  } catch { return null; }
}
