// Public freshness hints only. The authenticated account catalog and download
// route remain the authority for signature verification, eligibility and URLs.
// Never use this response to select or authorize an installer.
export type InstallerChannel = "stable" | "beta" | "family-beta";
export type InstallerReleaseHint = { version: string; publishedAt?: string };

function publicationTime(recorded: unknown, lastModified?: string | null): string | undefined {
  // The public channel file goes live after signing. Family Beta carries its
  // publication date inside the release itself and has no HTTP file date.
  const now = Date.now();
  let published = NaN;
  if (typeof recorded === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(recorded)) {
    const ms = Date.parse(recorded);
    const canonical = recorded.includes(".") ? recorded : recorded.slice(0, -1) + ".000Z";
    if (ms <= now && new Date(ms).toISOString() === canonical) published = ms;
  }
  if (lastModified) {
    const ms = Date.parse(lastModified);
    if (ms <= now && new Date(ms).toUTCString() === lastModified && (!Number.isFinite(published) || ms >= published)) published = ms;
  }
  return Number.isFinite(published) ? new Date(published).toISOString() : undefined;
}

export function installerReleaseHint(bytes: string, channel: InstallerChannel, lastModified?: string | null): InstallerReleaseHint | null {
  try {
    if (Buffer.byteLength(bytes) > 32768) return null;
    const envelope = JSON.parse(bytes);
    if (envelope.schemaVersion !== 3 || Object.keys(envelope).sort().join(",") !== "payload,schemaVersion,signature"
      || typeof envelope.payload !== "string" || typeof envelope.signature !== "string" || !envelope.signature) return null;
    const body = JSON.parse(Buffer.from(envelope.payload, "base64").toString("utf8"));
    if (body.purpose !== (channel === "family-beta" ? "bodeeguard-cloud-child-test-update" : "bodeeguard-cloud-child-update")
      || body.channel !== (channel === "family-beta" ? "beta" : channel)
      || body.product !== "com.vexonastudios.bodeeguard.cloudchild" || body.platform !== "win32" || body.arch !== "x64"
      || typeof body.version !== "string" || !/^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/.test(body.version)
      || body.version.split(".").some((part: string) => Number(part) > 65535)) return null;
    return { version: body.version, publishedAt: publicationTime(body.publishedAt, lastModified) };
  } catch { return null; }
}
