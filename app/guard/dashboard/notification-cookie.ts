// The worker receives a device hash and an expiry only. The scoped grant
// travels on the reconnect path only and cannot be read by page JavaScript.
export const cookieName = "__Secure-bg-push-repair";
export function notificationResponse(result: Record<string, unknown>, clear = false) {
  const { reconnectGrant, ...body } = result;
  const response = Response.json(body, { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  const ttl = Math.min(30 * 86400, Math.floor((Number(body.reconnectUntil) - Date.now()) / 1000));
  if (clear || (typeof reconnectGrant === "string" && /^[A-Za-z0-9_-]{60,1600}$/.test(reconnectGrant) && ttl > 0)) {
    response.headers.set("Set-Cookie", `${cookieName}=${clear ? "" : reconnectGrant}; Path=/guard/dashboard/notification-reconnect/; Max-Age=${clear ? 0 : ttl}; HttpOnly; Secure; SameSite=Strict`);
  }
  return response;
}
