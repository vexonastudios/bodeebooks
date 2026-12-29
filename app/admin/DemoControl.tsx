"use client";

import { useCallback, useEffect, useState } from "react";
import { CirclePause, CirclePlay, RefreshCw } from "lucide-react";
import css from "./stats.module.css";

type State={paused:boolean;revision:number;occupied:number;capacity:number;rate:number};
const number=(n:number)=>n.toLocaleString("en-US");
const url="/api/demo-control/";

export default function DemoControl({expired}:{expired:()=>void}) {
  const [state,setState]=useState<State>();
  const [pending,setPending]=useState(true);
  const [error,setError]=useState("");
  const read=useCallback(async(signal?:AbortSignal)=>{
    setPending(true);
    setError("");
    try {
      const res=await fetch(url,{cache:"no-store",signal});
      if(res.status===401) return expired();
      if(!res.ok) throw Error();
      const data=await res.json();
      if(!signal?.aborted) setState(data);
    } catch {
      if(!signal?.aborted) {setState(undefined);setError("Couldn’t check guest access. Refresh to try again.");}
    } finally {if(!signal?.aborted) setPending(false);}
  },[expired]);
  useEffect(()=>{
    const controller=new AbortController();
    void read(controller.signal);
    return ()=>controller.abort();
  },[read]);
  async function toggle() {
    if(!state || pending) return;
    setPending(true);
    setError("");
    try {
      const res=await fetch(url,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({paused:!state.paused,revision:state.revision})});
      if(res.status===401) return expired();
      if(res.status===409){
        await read();
        setError("Another admin changed guest access. Check the current status before trying again.");
        return;
      }
      if(!res.ok) throw Error();
      const data=await res.json();
      if(data.paused!==!state.paused || data.revision!==state.revision+1) throw Error();
      setState({...state,paused:data.paused,revision:data.revision});
    } catch {
      setState(undefined);
      setError("Couldn’t confirm the change. Refresh to check the current status.");
    } finally {setPending(false);}
  }
  const full=state && state.occupied>=state.capacity;
  return <section className={css.guestControl} aria-label="Guest access" aria-busy={pending}>
    <div>
      <h2>Guest demos <span role="status" className={state?.paused || full ? css.held : css.open}>
        {!state ? pending?"Checking…":"Unknown" : state.paused?"Paused":full?"Full":"Open"}
      </span></h2>
      {state && <p>{number(state.occupied)} of {number(state.capacity)} slots in use or loading · Up to {state.rate} new trials per second</p>}
      <p>{state?.paused?"New guests need a free family account to play.":full?"New trials resume when space opens.":"Pausing stops new trials across all three games."} Families and guests with a current trial can keep playing.</p>
      {error && <p role="alert">{error}</p>}
    </div>
    <div className={css.tools}>
      <button type="button" onClick={()=>void read()} disabled={pending} aria-label="Refresh guest access"><RefreshCw size={16}/></button>
      {state && <button type="button" onClick={toggle} disabled={pending}>
        {state.paused?<CirclePlay size={17}/>:<CirclePause size={17}/>}
        {state.paused?"Resume new demos":"Pause new demos"}
      </button>}
    </div>
  </section>;
}
