import { cookieName, notificationResponse } from "../notification-cookie";

const reject = (status: number) => Response.json({ enabled: false }, { status, headers: { "Cache-Control": "private, no-store" } });

// This one-purpose route accepts no Clerk credentials from the request body.
// The API verifies the sealed device grant and checks the live Clerk session.
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("sec-fetch-site") !== "same-origin") return reject(403);
  const grant = request.headers.get("cookie")?.split(/;\s*/).find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  if (!grant || !/^[A-Za-z0-9_-]{60,1600}$/.test(grant)) return reject(401);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415);
  const reader = request.body?.getReader();
  if (!reader) return reject(400);
  let input;
  try {
    const bytes = new Uint8Array(4096);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) { await reader.cancel(); return reject(413); }
      bytes.set(value, offset);
      offset += value.length;
    }
    input = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch { return reject(400); }
  finally { reader.releaseLock(); }
  if (typeof input?.deviceId !== "string" || !/^[a-f0-9]{64}$/.test(input.deviceId) ||
      typeof input.subscription?.endpoint !== "string") return reject(400);
  try {
    const api = new URL(process.env.BODEEGUARD_COMMERCIAL_API_URL || "");
    if (api.protocol !== "https:" || api.username || api.password || api.search || api.hash) return reject(503);
    const result = await fetch(api.href.replace(/\/$/, "") + "/v1/notifications/reconnect", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(13000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + grant },
      body: JSON.stringify({ deviceId: input.deviceId, subscription: input.subscription })
    });
    if (!result.ok) return reject(result.status >= 400 ? result.status : 503);
    const { enabled, deviceId, reconnectGrant, reconnectUntil } = await result.json();
    return notificationResponse({ enabled, deviceId, reconnectGrant, reconnectUntil });
  } catch { return reject(503); }
}
