// These short-lived cross-subdomain markers only invalidate a view. They never
// identify a family, authenticate anyone or grant a player additional time.
const signedOut = "__Secure-bb-parent-exit";
const clock = "__Secure-bb-game-update";
let ownExit = "";

function marker(name) {
  try {
    return document.cookie?.split("; ").find(value => value.startsWith(name + "=")) || "";
  } catch { return ""; }
}

function notice(name) {
  return name + "=" + crypto.randomUUID() + "; Domain=bodeebooks.com; Path=/; Max-Age=86400; SameSite=Lax; Secure";
}

export function gameTimeChanged(response) {
  response.headers.append("Set-Cookie", notice(clock));
  return response;
}

export function parentSignedOut(target) {
  try {
    const cookie = notice(signedOut);
    // The initiating tab already has a destination, e.g. the selected game.
    ownExit = cookie.split(";")[0];
    document.cookie = cookie;
  }
  catch { /* Clerk still completes logout when browser storage is restricted. */ }
  window.location.replace(target);
}

// Cookie Store also wakes background Chrome tabs. Compare on resume to cover
// suspended pages and check locally for missed cookie overwrites.
function watch(name, changed) {
  let last = marker(name);
  const check = () => {
    const next = marker(name);
    if (last === next) return;
    last = next;
    if (next && next !== ownExit) changed();
  };
  const store = window.cookieStore;
  store?.addEventListener("change", check);
  const timer = window.setInterval?.(check, 2000);
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  document.addEventListener("visibilitychange", check);
  return () => {
    store?.removeEventListener("change", check);
    if (timer) window.clearInterval(timer);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
    document.removeEventListener("visibilitychange", check);
  };
}

export const onParentExit = changed => watch(signedOut, changed);
export const onGameTimeChange = changed => watch(clock, changed);
