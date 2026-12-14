// A directory hint is not proof of a LAN game. Only contact the fixed
// Paintball port, never follow redirects, and verify the current ID locally.
export type Room = { name: string; href: string };

export function lobbyURL(address: unknown, id: unknown) {
  if (typeof address !== "string" || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(address) ||
      typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) return null;
  const octets = address.split(".").map(Number);
  if (octets.some(x => x > 255) || octets.join(".") !== address) return null;
  const [a,b] = octets;
  if (!(a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))) return null;
  return "http://" + address + ":8780/";
}

export async function verifyLobby(hint: {address: string; id: string}, signal: AbortSignal): Promise<Room | null> {
  const host = lobbyURL(hint?.address, hint?.id);
  if (!host) return null;
  const options: RequestInit & {targetAddressSpace: "local"} = {
    signal, targetAddressSpace: "local", cache: "no-store", credentials: "omit",
    redirect: "error", referrerPolicy: "no-referrer",
  };
  try {
    const response = await fetch(host + "lobby/" + hint.id, options);
    if (!response.ok || !response.headers.get("content-type")?.startsWith("application/json")) return null;
    const lobby = await response.json();
    if (lobby.game !== "family-paintball" || lobby.id !== hint.id || typeof lobby.name !== "string") return null;
    return { name: lobby.name.slice(0,32) || "Family Paintball", href: host + "?join=" + hint.id };
  } catch { return null; }
}
