import { useState } from "react";
import { sources, type Source } from "@/shared/site-stats";
import css from "./stats.module.css";

export type SourceTotal = {source:Source; visits:number; signups:number; profiled:number};
const num = (n:number) => n.toLocaleString("en-US");

function CampaignLink({source}:{source:"youtube"|"spotify"}) {
  const [status,setStatus] = useState("");
  const url = "https://www.bodeebooks.com/?utm_source="+source;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setStatus("Copied"); }
    catch { setStatus("Select the link to copy it manually"); }
  }
  return <div className={css.tools}>
    <button onClick={copy}>Copy {sources[source]} link</button>
    <code>{url}</code>
    <span role="status">{status}</span>
  </div>;
}

export function Sources({rows,signups,days}:{rows:SourceTotal[];signups:number;days:number}) {
  const unknown = Math.max(0,signups-rows.reduce((count,row)=>count+row.signups,0));
  const list = (Object.keys(sources) as Source[]).map(source=>
    rows.find(r=>r.source===source) ?? {source,visits:0,signups:0,profiled:0}
  ).sort((a,b)=>b.visits-a.visits || b.signups-a.signups);
  return <section id="sources" className={css.onboarding} aria-labelledby="sources-title">
    <h2 id="sources-title">How families find us <span>All sites · Last {days} days</span></h2>
    <article className={css.panel}>
      <table className={css.sources} aria-label="Traffic sources">
        <thead><tr><th scope="col">Source</th><th scope="col">Visits</th><th scope="col">New families</th><th scope="col">Added a player</th><th scope="col">Sign-up rate</th></tr></thead>
        <tbody>{list.map(({source,visits,signups,profiled})=>
          <tr key={source}><th scope="row">{sources[source]}</th>
            <td>{num(visits)}</td><td>{num(signups)}</td><td>{num(profiled)}</td>
            <td>{visits && visits>=signups ? (100*signups/visits).toFixed(1)+"%" : "—"}</td>
          </tr>)}</tbody>
      </table>
      <p>One visit covers the first 30 minutes across sites in the same browser. Sign-up rate compares new households with visits in this period. Dates can fall on different sides of midnight UTC. Google means a referral, independent of how a parent signs in.</p>
      {unknown>0 && <p>{num(unknown)} new {unknown===1?"family has":"families have"} no recorded source. This includes accounts created before tracking began.</p>}
      <details className={css.campaigns}>
        <summary>Links for YouTube and Spotify</summary>
        <p>Use these in video and episode descriptions so the source survives when an app hides the referring site.</p>
        <CampaignLink source="youtube"/><CampaignLink source="spotify"/>
      </details>
    </article>
  </section>;
}
