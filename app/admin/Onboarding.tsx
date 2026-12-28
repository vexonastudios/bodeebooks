import { flows, funnel, type Step, type Totals, type Flow } from "../../shared/onboarding";
import css from "./stats.module.css";

const labels = {
  entry_open: "Opened Family while signed out", entry_chosen: "Started sign-in or requested a device code",
  signin_start: "Started sign-in", signin_done: "Signed in", profiles_loaded: "Profiles loaded",
  setup_open: "First profile form opened", child_submit: "Profile submitted", child_saved: "Child and limit saved",
  device_submit: "Device setup submitted", device_approved: "Device approved",
  code_request: "Requested a code", code_shown: "Code received", code_submit: "Confirmation submitted",
  code_connected: "Browser connected"
} satisfies Partial<Record<Step,string>>;
const number = (n:number)=>n.toLocaleString("en-US");
const rate = (n:number,d:number)=>d ? Math.round(100*n/d)+"%" : "—";

function Progress({title,stages,complete}:{
  title:string; stages:{label:string;count:number}[]; complete:string;
}) {
  const rows=funnel(stages);
  const first=rows[0].count;
  const last=rows[rows.length-1].count;
  const consistent=rows[0].consistent;
  return <>
    <div className={css.head}>
      <h3>{title}</h3>
      {first>0 && consistent && <span className={css.rate}>{rate(last,first)} {complete}</span>}
    </div>
    {rows.some(s=>s.count) ? <ol className={css.steps}>
      {rows.map(({label,count,previous,loss},i)=>{
        return <li key={label}>
          <div><span>{label}</span><strong>{number(count)}</strong></div>
          <div className={css.track} aria-hidden><i style={{width:(consistent && first ? 100*count/first : 0)+"%"}}/></div>
          {i>0 && consistent && previous>0 && <small className={loss ? css.loss : undefined}>
            {loss ? number(loss)+" fewer ("+rate(loss,previous)+")" : "All continued"}
          </small>}
        </li>;
      })}
    </ol> : <p>No starts recorded in this period.</p>}
    {!consistent && <p>Some earlier counts are missing. Rates will appear when the steps line up.</p>}
  </>;
}

export function Onboarding({days,totals,family}:{
  days:number; totals:Totals; family:{signups:number;profiled:number;activated:number};
}) {
  const steps=(flow:Flow)=>flows[flow].map(step=>({
    label:labels[step],count:totals[step] ?? 0
  }));
  const errorCount=(step:Step)=>number(totals[step] ?? 0);
  return <section id="onboarding" className={css.onboarding} aria-labelledby="funnel-title">
    <h2 id="funnel-title">Family onboarding <span>· Last {days} days across all sites</span></h2>
    <p>Each row shows how many reached that step and how many have yet to continue from the previous one. A family may still be setting up.</p>
    <article className={css.panel}>
      <Progress title="Family account entry" complete="continued" stages={steps("entry")}/>
      <p>Counts visible visits to Family before sign-in. Skips player switching and tutor launches. A parent and child on different devices can each start a visit.</p>
    </article>
    <div className={css.split}>
      <article className={css.panel}>
        <Progress title="New households" complete="active" stages={[
          {label:"Created an account",count:family.signups},
          {label:"Added a child",count:family.profiled},
          {label:"Recorded a first activity",count:family.activated}
        ]}/>
        <p>Each household created in this period counts once across devices. Activity after adding a child includes timed games, synced PE, Math Coach or Guard schoolwork. Test accounts count. Deleted profiles can affect totals.</p>
      </article>
      <article className={css.panel}>
        <Progress title="Parent sign-in" complete="loaded" stages={steps("signin")}/>
        <p>Starts when someone uses the sign-in form on Family. Includes returning parents. Getting a device code alone doesn’t start sign-in.</p>
      </article>
      <article className={css.panel}>
        <Progress title="First child and device" complete="approved" stages={steps("setup")}/>
        <p>Approvals on this browser <b>{errorCount("approved_here")}</b> · For another device <b>{errorCount("approved_other")}</b></p>
        <p>Attempts with errors while saving a child <b>{errorCount("child_error")}</b> · Approving a device <b>{errorCount("device_error")}</b></p>
      </article>
      <article className={css.panel}>
        <Progress title="Device code pairing" complete="connected" stages={steps("code")}/>
        <p>On the child’s browser, including additional devices. A connection counts after the confirmation succeeds. Parent approval alone leaves one step on the child’s device.</p>
        <p>Attempts with a code or connection error <b>{errorCount("code_error")}</b></p>
      </article>
    </div>
    <p>Sign-in, first-child setup and code pairing each count separate attempts on the Family page. Retries in the same tab count once for up to an hour, even if they succeed after an error. Blocked tracking and browser changes can leave gaps. These counts began December 28, 2026 UTC.</p>
  </section>;
}
