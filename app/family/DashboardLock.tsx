"use client";

import { LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const frameSelector = 'iframe[title="BodeeGuard Parent Dashboard"]';

// The workspace owns both menus. Render only the lock action there. The
// verification dialog and all PIN handling stay in the signed-in parent page.
export default function DashboardLock({busy, lock, message}: {
  busy:boolean; lock:()=>void; message:string;
}) {
  const [menus,setMenus] = useState<{desktop:Element|null; mobile:Element|null}>();
  useEffect(()=>{
    // Only reserve a sidebar row while there is an active grant. Keep
    // the workspace and its normal navigation untouched on locked pages.
    let slot:HTMLElement | undefined;
    function attach() {
      const doc = document.querySelector<HTMLIFrameElement>(frameSelector)?.contentDocument;
      if (!doc) return;
      const nav = doc.querySelector("#admin-dashboard > .sidebar > .sidebar-nav");
      if (nav && (!slot?.isConnected || slot.ownerDocument !== doc)) {
        slot?.remove();
        slot = doc.createElement("div");
        nav.before(slot);
      }
      setMenus({
        desktop:slot || null,
        mobile:doc.querySelector("#tab-mobile-more .mobile-account-links"),
      });
    }
    function loaded(event:Event) {
      if (event.target instanceof HTMLIFrameElement && event.target.matches(frameSelector)) attach();
    }
    document.addEventListener("load",loaded,true);
    attach();
    return ()=>{
      document.removeEventListener("load",loaded,true);
      slot?.remove();
    };
  },[]);
  const action = (mobile:boolean) => <>
    <button type="button" className={mobile?"mobile-more-item":"nav-item"} data-more-item={mobile?"parent-lock":undefined}
      style={mobile?undefined:{width:"100%"}} title="Lock parent controls and ask for the PIN next time"
      aria-label="Lock parent controls" disabled={busy} onClick={lock}>
      <span className={mobile?"mobile-more-symbol":"nav-icon"}><LockKeyhole aria-hidden size={18}/></span>
      <span className={mobile?"mobile-more-copy":undefined}>
        <span className={mobile?"mobile-more-label":undefined}>Lock parent controls</span>
        {mobile && <small className="mobile-more-description">Ask for the parent PIN again on this browser.</small>}
      </span>
    </button>
    {message && <span role="alert">{message}</span>}
  </>;
  return <>
    {menus?.desktop && createPortal(action(false),menus.desktop)}
    {menus?.mobile && createPortal(action(true),menus.mobile)}
  </>;
}
