import { createHmac, randomBytes } from "node:crypto";

// Preview can run on the dedicated Worker without moving the bookstore's DNS.
// An explicit, server-side origin is required; no client-supplied redirects.
export function gameOrigin(origin: string | undefined) {
  if (!origin) return null;
  if (origin === "https://play.bodeebooks.com") return origin;
  return /^https:\/\/tank-battle-preview\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/.test(origin) ? origin : null;
}

// Scope this short-lived pass to Tank Battle; never transmit account IDs,
// email addresses, session tokens or family records to the game host.
export function tankBattlePass(key: string, scope: "launch" | "lan" = "launch") {
  if (key.length < 32) throw new Error("Preview not configured");
  const payload = scope + "." + (Math.floor(Date.now() / 1000) + 60) + "." + randomBytes(16).toString("hex");
  return payload + "." + createHmac("sha256", key).update(payload).digest("hex");
}
