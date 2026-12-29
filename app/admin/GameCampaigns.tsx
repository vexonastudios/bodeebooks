import { useState } from "react";
import type { GameStep } from "@/shared/site-stats";
import css from "./stats.module.css";

export type Campaign = {game:string; hits?:Partial<Record<GameStep,number>>; starts:number; finished:number;
  signups:number; profiles:number; paired:number; played:number; mature:number; returned:number; opted:number};
const titles = [["family-bikes","Bodee Bikes"],["family-paintball","Family Paintball"],["tank-battle","Tank Battle"]];
const count=(n?:number)=>(n??0).toLocaleString("en-US");

export function GameCampaigns({rows,days,optins}:{rows:Campaign[];days:number;optins:number}) {
  const [copied,setCopied]=useState("");
  return <section id="x-games" className={css.panel}>
    <h2>X (Twitter) · Game links <span>Last {days} days</span></h2>
    <p>All sources · <strong>{count(optins)} parent email opt-ins</strong> currently saved. Email is optional and separate from billing.</p>
    <div className={css.campaignGrid}>
      {titles.map(([id,title])=>{
        const row=rows.find(r=>r.game===id);
        const hits=row?.hits??{};
        const url="https://www.bodeebooks.com/play/"+id+"/?utm_source=x";
        const stats=[
          ["Opened the link",count(hits.landing)],["Demo offered",count(hits.offered)],
          ["Busy",count(hits.busy)],["Paused",count(hits.paused)],["Unavailable",count(hits.unavailable)],
          ["Trial used",count(hits.used)],["Tapped guest play",count(hits.launch)],
          ["Started playing",count(row?.starts)],["Finished demo",count(row?.finished)],
          ["Tapped create account",count(hits.account)],["New families",count(row?.signups)],
          ["Added a player",count(row?.profiles)],["Browser connected",count(row?.paired)],
          ["Played as a family",count(row?.played)],["Returned in 7 days",row?.mature?count(row.returned)+" of "+count(row.mature):"Pending"],
          ["Email choice shown",count(hits.email_choice)],["Families opted in",count(row?.opted)]
        ];
        return <article key={id}><h3>{title}</h3>
          <div className={css.tools}><button onClick={async()=>{
            try {await navigator.clipboard.writeText(url);setCopied(id);} catch {setCopied(url);}
          }}>{copied===id?"Copied":"Copy X link"}</button></div>
          {copied===url && <code>{url}</code>}
          <dl>{stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </article>;
      })}
    </div>
    <p>First featured game from X in a 30-minute visit. Page steps count once per tab per half hour and can overlap. Starts and finishes use the shared trial. New families are verified accounts created during the visit. Play requires time used in a game. Returns count play on days 1–7 after first play, once the week is complete. Connected browsers and opt-ins reflect current settings.</p>
  </section>;
}
