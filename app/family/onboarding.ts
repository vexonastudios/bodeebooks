import { flows, hour, utcDay, type Flow, type Step } from "../../shared/onboarding";

// All deduplication stays in the tab, including across an OAuth redirect.
// Never store or send form values, session IDs, error text or device codes.
type Attempt = { started:number; reached:number; errors:Step[] };
const extra:Partial<Record<Step,[Flow,number]>> = {
  child_error:["setup",2], device_error:["setup",4], code_error:["code",1],
  approved_here:["setup",5], approved_other:["setup",5],
};
function emit(step:Step, started:number) {
  void fetch("/api/analytics/", {
    method:"POST", credentials:"omit", referrerPolicy:"no-referrer", redirect:"error",
    cache:"no-store", keepalive:true,
    body:JSON.stringify({kind:"onboarding", step, day:utcDay(started)})
  }).catch(()=>{});
}
export function track(flow:Flow, step:Step) {
  try {
    if (window.top !== window || location.hostname !== "www.bodeebooks.com" ||
        navigator.doNotTrack === "1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl) return;
    const key = "bb:setup:"+flow;
    const now = Date.now();
    const order:readonly Step[] = flows[flow];
    const index = order.indexOf(step);
    const raw = sessionStorage.getItem(key);
    let state:Attempt | null = raw && JSON.parse(raw);
    if (!state || !Number.isFinite(state.started) || now-state.started>=hour || now<state.started) {
      sessionStorage.removeItem(key);
      if (index !== 0) return;
      state = {started:now, reached:0, errors:[]};
    }
    if (index < 0) {
      const condition=extra[step];
      if (!condition || condition[0]!==flow || state.reached<condition[1] || state.errors.includes(step)) return;
      if (step==="approved_here" || step==="approved_other") {
        if (state.errors.includes("approved_here") || state.errors.includes("approved_other")) return;
      }
      state.errors.push(step);
    } else {
      if (index!==state.reached) return;
      state.reached++;
    }
    if (state.reached===order.length && (flow==="signin" || flow==="code")) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify(state));
    emit(step,state.started);
    if (step==="profiles_loaded" || step==="code_connected") sessionStorage.removeItem("bb:setup:entry");
    if (step==="approved_here" || step==="approved_other") sessionStorage.removeItem(key);
  } catch { /* A counter failure must never interrupt sign-in or setup. */ }
}

export function deviceApproved(here:boolean) {
  track("setup","device_approved");
  track("setup",here ? "approved_here" : "approved_other");
}

export function startAccess(flow:"signin"|"code") {
  track("entry","entry_open");
  track("entry","entry_chosen");
  if (flow==="signin") track("signin","signin_start");
  else track("code","code_request");
}

export function resetAttempts() {
  try {
    for (const flow of Object.keys(flows)) sessionStorage.removeItem("bb:setup:"+flow);
  } catch { /* Storage can be disabled. */ }
}
