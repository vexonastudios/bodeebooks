import { Activity, ArrowRight, BookOpen, Check, Gamepad2, MonitorSmartphone, Trophy } from "lucide-react";
import { duration, type ActivitySummary } from "./FamilyTools";
import css from "./overview.module.css";

type Profile = ActivitySummary;
type Props = {
  profiles:Profile[]; sync?:boolean; busy:boolean; connecting:boolean; differentFamily?:boolean;
  choose:()=>void; refresh:()=>void;
};

export default function FamilyOverview({profiles,sync,busy,connecting,differentFamily,choose,refresh}:Props) {
  const hasChild=profiles.length>0;
  const connections=profiles.reduce((n,p)=>n+(p.devices?.length ?? 0),0);
  const paired=connections>0;
  const ready=profiles.every(p=>!!p.week);
  const sum=(key:"gameSeconds"|"sessions"|"workouts"|"peSeconds"|"listeningSeconds")=>
    profiles.reduce((total,p)=>total+(p.week?.[key] ?? 0),0);
  const steps=[
    ["Parent signed in",true],
    ["Player and daily limit",hasChild],
    ["Device connected",paired]
  ] as const;
  const scores=profiles.reduce((total,p)=>total+(p.games?.filter(g=>g.best!=null).length ??
    [p.records?.harvest,p.records?.fence].filter(n=>n!=null).length),0);
  return <div id="overview" className={css.root}>
    {sync!==undefined && !paired && !differentFamily && <section className={css.guide} aria-label="Setup checklist">
      <div className={css.row}>
        <h2>Set up your family</h2>
        <span>{hasChild?2:1} of 3 complete</span>
      </div>
      <ol className={css.steps}>
        {steps.map(([label,done],i)=><li key={label} data-done={done} aria-current={!done && steps[i-1]?.[1] ? "step" : undefined}>
          <span aria-hidden>{done?<Check size={16}/>:i+1}</span>{label}{done && <span className={css.sr}> complete</span>}
        </li>)}
      </ol>
      <div className={css.row}>
        <p>{hasChild ? "Choose a player for this browser or use a code to connect their device. If you’ve just entered a confirmation, check the connection." :
          "Start with a nickname and daily game limit. You can change the limit later."}</p>
        {!hasChild ? <a href="#first-child">Add your first child <ArrowRight size={16}/></a> :
          <div className={css.links}>
            <button type="button" onClick={choose} disabled={busy}>{connecting?"Continue setup":"Choose a child"} <ArrowRight size={16}/></button>
            <button type="button" onClick={refresh} disabled={busy}>Check connection</button>
          </div>}
      </div>
    </section>}
    {hasChild && <section aria-labelledby="family-week" className={css.summary}>
      <div className={css.row}>
        <h2 id="family-week">Your family’s week</h2>
        <span>Last 7 days · {profiles.length} {profiles.length===1?"child":"children"}</span>
      </div>
      {paired && <p className={css.connected}><MonitorSmartphone size={16}/> Setup complete · {connections} connected {connections===1?"browser":"browsers"}</p>}
      <div className={css.metrics}>
        <div><Gamepad2/><h3>Game time</h3><strong>{ready?duration(sum("gameSeconds")):"—"}</strong><small>{ready?sum("sessions")+(sum("sessions")===1?" timed session":" timed sessions"):"Waiting for activity"}</small></div>
        <div><Activity/><h3>PE workouts</h3><strong>{sync && ready?sum("workouts"):"—"}</strong><small>{sync && ready?duration(sum("peSeconds"))+" of exercise":"Needs progress sync"}</small></div>
        <div><BookOpen/><h3>Listening</h3><strong>{sync && ready?duration(sum("listeningSeconds")):"—"}</strong><small>{sync && ready?"Audiobook time":"Needs progress sync"}</small></div>
        <div><Trophy/><h3>Personal bests</h3><strong>{sync?scores:"—"}</strong><small>{sync?"Saved scores · all time":"Needs progress sync"}</small></div>
      </div>
      {sync===false && <p className={css.note}>Game limits work with sync off. <a href="#preferences">Review optional sync</a> to include PE, listening and scores.</p>}
    </section>}
  </div>;
}
