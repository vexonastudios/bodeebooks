/* A private browser game can only run while BodeeGuard renews its lease. */
(() => {
  "use strict";
  const site = "https://www.bodeebooks.com";
  const api = site + "/api/family-game-profile/";
  const { game, receipt } = document.currentScript.dataset;
  if (!["family-paintball", "tank-battle"].includes(game) ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(receipt)) return;

  // A demo travels through the same signed, LAN-ineligible browser session
  // as a family game. A demo receipt can never request a child's game time.
  if (receipt.split("-")[2] === "8ded") {
    const script = document.createElement("script");
    script.src = site + "/game-demo-clock.js?v=1";
    script.dataset.game = game;
    script.dataset.receipt = receipt;
    window.bodeeFamilyGameReady = new Promise((resolve,reject) => {
      script.onload = () => window.bodeeDemoReady ? resolve(window.bodeeDemoReady) : reject(Error("Demo unavailable"));
      script.onerror = () => reject(Error("Demo clock unavailable"));
    });
    window.bodeeFamilyGameReady.catch(() => {
      if (!window.bodeeDemoReady) location.replace(site + "/play/" + game + "/?demo=connection");
    });
    document.head.append(script);
    return;
  }

  let alive = true, ownsLease = false, requestPending = false;
  let wallDeadline = Date.now() + 9000, monoDeadline = performance.now() + 9000;
  let localDaily = 0, renewedAt = null, lastDisplayed = "";
  let leaseTimer, renewTimer, clockTimer, chip, timeLabel;
  let openEngine, rejectEngine;
  window.bodeeFamilyGameReady = new Promise((resolve, reject) => { openEngine = resolve; rejectEngine = reject; });
  // The actual game shell handles this promise later, after parsing the document.
  window.bodeeFamilyGameReady.catch(() => {});
  const report = (action, options = {}) => fetch(api, {
    method: "POST", cache: "no-store", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, game, id: receipt }), ...options,
  });

  function close(reason) {
    if (!alive) return;
    alive = false;
    clearTimeout(leaseTimer);
    clearTimeout(renewTimer);
    clearInterval(clockTimer);
    rejectEngine(Error("Start again from Family Games."));
    // Stop displaying and accepting game input before navigation.
    if (document.body) { document.body.inert = true; document.body.style.visibility = "hidden"; }
    const finish = ownsLease ? report("finish", { keepalive: true }).catch(() => {}) : Promise.resolve();
    let navigated = false;
    const back = () => {
      if (navigated) return;
      navigated = true;
      location.replace(site + "/play/" + game + "/?profiles=1&session=" + reason);
    };
    if (reason === "finished") {
      // Give the ledger a chance to release its slot before switching games.
      const fallback = setTimeout(back, 1200);
      void finish.then(() => { clearTimeout(fallback); back(); });
    } else if (reason) back();
  }
  window.bodeeFamilyGameBootFailed = () => close("game-error");

  const leftMs = () => Math.min(wallDeadline - Date.now(), monoDeadline - performance.now());
  function scheduleExpiry(reason) {
    clearTimeout(leaseTimer);
    leaseTimer = setTimeout(() => close(reason), Math.max(0, leftMs()));
  }

  function drawTime() {
    if (!timeLabel || renewedAt === null) return;
    const seconds = Math.max(0, Math.ceil(localDaily - (performance.now() - renewedAt) / 1000));
    const label = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") + " left";
    if (lastDisplayed !== label) timeLabel.textContent = lastDisplayed = label;
  }

  async function renew() {
    if (!alive || requestPending || document.hidden) return;
    if (leftMs() <= 0) return close("connection");
    requestPending = true;
    const requested = performance.now();
    const controller = new AbortController();
    const cancel = setTimeout(() => controller.abort(), Math.min(7500, leftMs()));
    try {
      const response = await report("renew", { signal: controller.signal });
      if (!alive) return;
      if ([401, 403, 404, 409, 410].includes(response.status)) return close("ended");
      if (!response.ok) throw Error("Couldn’t check game time.");
      const grant = await response.json();
      if (!alive) return;
      if (!Number.isInteger(grant.remainingSeconds) || grant.remainingSeconds < 1 || grant.remainingSeconds > 45 ||
          !Number.isInteger(grant.availableSeconds) || grant.availableSeconds < grant.remainingSeconds) return close("connection");
      const span = grant.remainingSeconds * 1000 - (performance.now() - requested);
      if (span <= 0) return close("ended");
      wallDeadline = Date.now() + span;
      monoDeadline = performance.now() + span;
      renewedAt = performance.now();
      localDaily = Math.max(0, grant.availableSeconds - (renewedAt - requested) / 1000);
      scheduleExpiry(grant.remainingSeconds === grant.availableSeconds ? "ended" : "connection");
      drawTime();
      openEngine();
      clearTimeout(renewTimer);
      renewTimer = setTimeout(renew, 12000);
    } catch {
      if (alive && leftMs() > 0) {
        clearTimeout(renewTimer);
        renewTimer = setTimeout(renew, Math.min(2500, leftMs()));
      }
    } finally {
      clearTimeout(cancel);
      requestPending = false;
    }
  }

  function mount() {
    if (!alive) return;
    chip = document.createElement("div");
    chip.setAttribute("aria-label", "Shared Family Games time");
    chip.style.cssText = "position:fixed;top:max(6px,env(safe-area-inset-top));left:max(6px,env(safe-area-inset-left));z-index:9999;display:flex;align-items:center;gap:7px;padding:4px 6px;border:1px solid #57848c;border-radius:9px;background:#081827;color:#e5fff9;font:600 12px system-ui";
    timeLabel = document.createElement("span");
    timeLabel.textContent = "Checking time…";
    const exit = document.createElement("button");
    exit.type = "button";
    exit.textContent = "End play";
    exit.style.cssText = "min-height:34px;padding:2px 9px;border:0;border-radius:5px;background:#8be2d2;color:#081827;font:inherit;cursor:pointer";
    exit.addEventListener("click", () => close("finished"));
    chip.append(timeLabel, exit);
    document.body.append(chip);
    drawTime();
  }

  function connect() {
    ownsLease = true;
    void renew();
    clockTimer = setInterval(drawTime, 1000);
    return new Promise(() => {}); // Release the tab's Web Lock when this document exits.
  }
  scheduleExpiry("connection");
  document.addEventListener("DOMContentLoaded", mount, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ownsLease) {
      if (leftMs() <= 0) close("ended");
      else void renew();
    }
  });
  addEventListener("pagehide", () => close(null));
  addEventListener("pageshow", event => {
    if (event.persisted) location.replace(site + "/play/" + game + "/?profiles=1&session=finished");
  });
  if (navigator.locks?.request) {
    navigator.locks.request("bodee-family-game:" + receipt, { ifAvailable: true }, lock =>
      lock ? connect() : close("duplicate")).catch(() => close("connection"));
  } else void connect();
})();
