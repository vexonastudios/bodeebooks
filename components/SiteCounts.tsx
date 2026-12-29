"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { webSection } from "@/shared/site-stats";

import { campaignStep } from "@/shared/game-journey";
import { captureSource } from "@/shared/capture-source";
import { recordSignup } from "@/shared/record-signup";

export default function SiteCounts() {
  const path = usePathname();
  useEffect(() => {
    const site = webSection(location.hostname, path);
    if (!site || window !== window.top || navigator.doNotTrack === "1" ||
        (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl) return;
    const post = (event: object) => {
      void fetch("https://www.bodeebooks.com/api/analytics/", {
        method:"POST", credentials:"omit", referrerPolicy:"no-referrer", redirect:"error",
        keepalive:true, cache:"no-store", body:JSON.stringify({site,...event}),
      }).catch(() => {});
    };
    let start: number | undefined;
    let counted = false;
    const show = () => {
      if (document.hidden || start !== undefined) return;
      start = performance.now();
      if (counted) return;
      counted = true;
      const source = captureSource();
      if (source) post({kind:"arrival",source});
      if (site==="games") campaignStep(path.split("/")[2],"landing");
      if (site==="family" && source==="x") campaignStep(new URLSearchParams(location.search).get("from")??"","landing");
      if (site === "guard" && /\/(account|dashboard)\/?$/.test(path)) recordSignup();
      let visit: string | undefined;
      try {
        if (site !== "guard" && site !== "family" && !document.cookie.split("; ").includes("__Host-bodee-private=1")) {
          const key = "bb:seen:" + site;
          const previous = Number(localStorage.getItem(key));
          const day = Math.floor(Date.now()/86400000);
          if (day !== previous) {
            localStorage.setItem(key,String(day));
            visit = previous > 0 && previous < day && day-previous<=28 ? "return" : "first";
          }
        }
      } catch { /* No local storage. */ }
      post({kind:"view",visit});
    };
    const flush = () => {
      if (start === undefined) return;
      const seconds = Math.min(120,Math.floor((performance.now()-start)/1000));
      start = undefined;
      if (seconds>0) post({kind:"time",seconds});
    };
    const visibility = () => document.hidden ? flush() : show();
    const timer = window.setInterval(() => { flush(); show(); },60000);
    // Delay until after React's development-only effect replay.
    const initial = window.setTimeout(show,0);
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",flush);
    window.addEventListener("pageshow",show);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("pagehide",flush);
      window.removeEventListener("pageshow",show);
      flush();
    };
  }, [path]);
  return null;
}
