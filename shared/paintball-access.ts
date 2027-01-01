import { createHmac, randomBytes } from "node:crypto";

// Preview can run on the dedicated Worker without moving the bookstore's DNS.
// An explicit, server-side origin is required; no client-supplied redirects.
export function gameOrigin(origin: string | undefined) {
  if (!origin) return null;
  if (origin === "https://play.bodeebooks.com") return origin;
  return /^https:\/\/family-paintball-preview\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/.test(origin) ? origin : null;
}

type Parent = {
  primaryEmailAddress: { emailAddress: string; verification: { status: string } | null } | null;
};

// Only use Clerk's server-side verified primary address. Never accept an address
// from the browser or expose the invite list to the frontend or game.
export function invitedParent(user: Parent | null, invitations: string | undefined, key: string,
  guestSlots: Record<string, string | undefined> = {}) {
  const primary = user?.primaryEmailAddress;
  if (!primary || primary.verification?.status !== "verified" || key.length < 32) return false;
  const email = primary.emailAddress.trim().toLowerCase();
  if (!/^[^@\s]+@gmail\.com$/.test(email)) return false;
  const invite = createHmac("sha256", key).update("invite:" + email).digest("hex");
  if (invitations?.split(",").some(id => id.trim() === invite)) return true;
  // Independent, write-only server secrets let us add or revoke one guest
  // without replacing the existing list or rotating the launch signing key.
  for (const name of Object.keys(guestSlots)) {
    if (!/^PAINTBALL_PREVIEW_GUEST_[0-9]+$/.test(name)) continue;
    const entry = guestSlots[name]?.trim();
    if (!entry || !/^[a-f0-9]{64}:[a-f0-9]{64}$/.test(entry)) continue;
    const [salt, digest] = entry.split(":");
    if (createHmac("sha256", salt).update("invite:" + email).digest("hex") === digest) return true;
  }
  return false;
}

// Scope this short-lived pass to Paintball; never transmit account IDs,
// email addresses, session tokens or family records to the game host.
export function paintballPass(key: string, scope: "launch" | "lan" | "bikes-lan" = "launch") {
  if (key.length < 32) throw new Error("Preview not configured");
  const payload = scope + "." + (Math.floor(Date.now() / 1000) + 60) + "." + randomBytes(16).toString("hex");
  return payload + "." + createHmac("sha256", key).update(payload).digest("hex");
}
