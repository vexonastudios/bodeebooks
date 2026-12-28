// Called only after parent sign-in. The server decides whether this is a new household.
export function recordSignup() {
  try {
    if (!["www.bodeebooks.com","guard.bodeebooks.com"].includes(location.hostname) ||
        window !== window.top || navigator.doNotTrack === "1" ||
        (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl ||
        !document.cookie.split("; ").some(c=>c.startsWith("bb_entry_v1=")) ||
        document.cookie.includes("__Host-bodee-private=1")) return;
    void fetch("/api/family-attribution/", {
      method:"POST", cache:"no-store", credentials:"same-origin", redirect:"error",
      keepalive:true, referrerPolicy:"no-referrer",
    }).catch(()=>{});
  } catch { /* Measurement must never interrupt setup. */ }
}
