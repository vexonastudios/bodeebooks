"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import styles from "./family.module.css";

// Only carry a known return destination and source. Never copy a sign-in
// fragment, session, device code or another query supplied by the browser.
export function BrowserHelp({redirect}:{redirect:string}) {
  const help=useRef<HTMLDetailsElement>(null);
  const [status,setStatus]=useState("");
  useEffect(()=>{
    const embedded=/Twitter|FBAN|FBAV|Instagram|; wv\)|Line\/|GSA\/|iPhone.*AppleWebKit(?!.*Safari)/i.test(navigator.userAgent);
    if(help.current && embedded) help.current.open=true;
  },[]);
  async function copy(){
    const url=new URL(redirect,"https://www.bodeebooks.com");
    if(url.origin!=="https://www.bodeebooks.com" || url.pathname!=="/family/") return;
    try {
      if(document.cookie.split("; ").includes("bb_entry_v1=x")) url.searchParams.set("utm_source","x");
    } catch { /* The return path also works with storage disabled. */ }
    try {await navigator.clipboard.writeText(url.href);setStatus("Link copied");}
    catch {setStatus(url.href);}
  }
  return <details className={styles.help} ref={help}>
    <summary><ExternalLink aria-hidden size={16}/> Trouble using Google in this app?</summary>
    <p>Use email below or open this page in Safari or Chrome from the app menu. You can also copy the link and paste it into your browser.</p>
    <button type="button" className={styles.link} onClick={copy}>Copy sign-in link</button> <span role="status">{status}</span>
  </details>;
}
