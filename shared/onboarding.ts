export const flows = {
  entry: ["entry_open", "entry_chosen"],
  signin: ["signin_start", "signin_done", "profiles_loaded"],
  setup: ["setup_open", "child_submit", "child_saved", "device_submit", "device_approved"],
  code: ["code_request", "code_shown", "code_submit", "code_connected"]
} as const;
const details = ["child_error", "device_error", "approved_here", "approved_other", "code_error"] as const;
export type Flow = keyof typeof flows;
export type Step = typeof flows[Flow][number] | typeof details[number];
export type Totals = Partial<Record<Step,number>>;
const steps = new Set<string>([...Object.values(flows).flat(), ...details]);
export const hour = 3600000;
export const utcDay = (ms:number) => new Date(ms).toISOString().slice(0,10);

export function parseStep(origin:string, value:unknown, now=Date.now()) {
  if (origin !== "https://www.bodeebooks.com" || !value || typeof value !== "object" ||
      Array.isArray(value) || Object.keys(value).length !== 3) return;
  const {kind,step,day} = value as Record<string,unknown>;
  if (kind !== "onboarding" || typeof step !== "string" || !steps.has(step) ||
      (day !== utcDay(now) && day !== utcDay(now-hour))) return;
  return {step:step as Step, day:day as string};
}

// Reached counts are per step and grouped by the attempt's start date.
// Independent events can be blocked or arrive out of order. Never turn
// missing earlier events into invented starts or a negative drop-off.
export function funnel(stages:{label:string;count:number}[]) {
  const consistent = stages.every(({count},i)=>i===0 || count<=stages[i-1].count);
  return stages.map((stage,i)=>{
    const previous = i ? stages[i-1].count : 0;
    return {...stage, consistent, previous, loss:consistent && i ? previous-stage.count : 0};
  });
}
