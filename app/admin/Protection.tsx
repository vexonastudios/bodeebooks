import { fitBudgets } from "@/shared/fit-budgets";
import css from "./stats.module.css";

export type GuardRow = {feature:string;allowed:string;blocked:string;units:string;todayBlocked:string};
const labels:Record<string,string> = {
  demoLaunch:"Demo launches", demo:"Demo setup and completion", demoLookup:"Guest game lookups",
  analytics:"Site counts", attribution:"Account attribution", feedback:"Feedback",
  email:"Parent email requests", emailHour:"Hourly email checks", family:"Family requests",
  pairing:"Player pairing and switches", progress:"Progress and scores", session:"Game time updates",
  fitVoice:"New coaching audio", fitPlan:"New workout plans",
};
const number = (n:string|number) => Number(n).toLocaleString("en-US");

export function Protection({rows,days}:{rows:GuardRow[];days:number}) {
  const blocked = rows.reduce((sum,row)=>sum+Number(row.todayBlocked),0);
  const budgets = (["fitVoice","fitPlan"] as const).map(feature=>({
    feature,limit:fitBudgets[feature],used:Number(rows.find(row=>row.feature===feature)?.units ?? 0),
  }));
  const warning = budgets.some(b=>b.used>=b.limit*0.8);
  return <section className={css.panel} id="protection">
    <div className={css.head}><h2>Abuse protection <span>· All sites</span></h2>
      <strong>{number(blocked)} blocked today</strong>
    </div>
    {(blocked>=20 || warning) && <p role="alert" className={css.caution}>
      {blocked>=20 && "Unusual activity today. Review the blocked requests below. "}
      {warning && "BodeeFit has reserved at least 80% of a daily budget."}
    </p>}
    <div className={css.budgets}>
      {budgets.map(({feature,limit,used})=><div key={feature}>
        <h3>{labels[feature]}</h3>
        <progress aria-label={labels[feature]} value={used} max={limit}/>
        <span>{number(used)} of {number(limit)} {feature==="fitVoice"?"characters":"plans"} today</span>
      </div>)}
    </div>
    <p>Budgets reset at midnight UTC. These are reservations before generation, including failed attempts. Cached audio uses no budget.</p>
    <div className={css.scroller}>
      <table className={css.activityChecks}>
        <caption>App checks over the last {days} days</caption>
        <thead><tr><th>Activity</th><th>Allowed</th><th>Blocked</th><th>Blocked today</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.feature}><th scope="row">{labels[row.feature] ?? row.feature}</th>
          <td>{number(row.allowed)}</td><td>{number(row.blocked)}</td><td>{number(row.todayBlocked)}</td></tr>)}</tbody>
      </table>
    </div>
    <p>{!rows.length && "No checks recorded in this period. "}Email counts cover the custom parent code form. Provider checks and firewall blocks are separate.</p>
  </section>;
}
