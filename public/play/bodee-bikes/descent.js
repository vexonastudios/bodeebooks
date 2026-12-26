import {clamp,ease} from './presentation.js';

// A fictional hillside port. S is station along the harbor axis. X is
// positive to the rider's left. The start and runout are both level.
const points=[
 [0,0,148],[9,0,148],[34,0,142],[64,0,132],[95,0,121],[116,5,116],
 [137,21,113],[154,26,111],[177,10,107],[196,-1,104],
 [224,-1,94],[254,-1,82],[276,-6,79],[301,-26,76],[320,-29,74],
 [346,-8,70],[366,0,67],[398,0,59],[432,0,46],[458,2,41],
 [482,20,37],[497,26,36],[518,9,32],[540,-10,26],
 [570,-10,16],[598,-10,9],[624,0,5],[646,0,2],[675,0,2]
];
// The painted side stripe, wall faces and rider limits all use this profile.
const widths=[[0,4.7],[24,4.7],[46,3.85],[105,3.85],[129,2.68],[148,2.68],
 [177,3.7],[248,3.7],[275,2.34],[298,2.34],[320,3.8],[368,3.8],
 [390,3.65],[444,3.65],[465,2.56],[489,2.56],[518,3.8],[597,3.8],
 [624,4.65],[675,4.65]];
export function streetWidth(s){
 let i=1;
 while(i<widths.length-1&&s>widths[i][0])i++;
 const [a,x]=widths[i-1],[b,y]=widths[i];
 return x+(y-x)*ease(a,b,s);
}
const stepRuns=[
 {s:65,side:1,span:16,name:'Escalera del Sol'},
 {s:214,side:-1,span:19,name:'Las Flores'},
 {s:397,side:1,span:22,name:'La Cascada'},
 {s:554,side:-1,span:18,name:'El Muelle'}
];
const hazard=(type,s,x,w,l,extra)=>({type,s,x,w,l,...extra});
export const descent={
 id:'cerro',theme:'cerro',title:'Cerro Drop',grade:'Downhill',downhill:true,half:4.7,length:675,
 background:'#12384a',accent:'#ffb345',checkpoints:[160,324,510],
 info:'146 m down to the harbor. Take the gold jumps or roll down the steps. Brake before the striped bends. Hold an inside line to keep your speed.',
 lines:points.map(([s,x,y])=>({s,x,y})),steps:stepRuns,
 // Arc apex, direction and comfortable entry speed in m/s.
 turns:[[151,-1,18],[193,1,21],[313,1,17],[363,-1,21],[496,-1,16],[539,1,21]],
 hazards:[
  ...stepRuns.map(({s,side})=>hazard('ramp',s,side*1.7,3.66,8,{rise:1.64,vault:true})),
  hazard('barrel',113,-1.74,2.25,1),hazard('cones',171,1.62,2.7,1),
  hazard('beam',266,-1.06,3.04,1),hazard('barrel',338,-1.76,2.74,1),
  hazard('beam',451,1.16,3.4,1),hazard('cones',525,1.66,2.85,1),
  hazard('barrel',607,-1.85,2.8,1),
  hazard('ramp',661,0,7.5,8,{rise:1.68,finale:true,vault:true})
 ].sort((a,b)=>a.s-b.s)
};
export const section=s=>s<160?'Cerro del Sol':s<324?'Las Flores':s<510?'Mercado':'Puerto Azul';
export const stairsAt=s=>stepRuns.find(f=>s>=f.s&&s<f.s+f.span);
const side=x=>x>0?'left':'right';
export function descentHint(r){
 if(r.finishTime!=null)return '';
 const range=Math.max(26,r.speed*1.8);
 const bend=descent.turns.find(([s])=>s>r.s+2);
 const next=descent.hazards.find(h=>h.s>r.s+1);
 if(bend&&bend[0]-r.s<=range&&(!next||bend[0]<next.s)){
   const [s,dir,limit]=bend;
   return (r.speed>limit+1?'BRAKE  ·  ':'Lean ')+side(dir)+'  '+(dir>0?'◀':'▶')+'  '+Math.ceil(s-r.s)+' m';
 }
 if(next&&next.s-r.s<range){
   const h=next,d=Math.ceil(h.s-r.s);
   if(h.finale)return 'Pier jump  ·  '+d+' m';
   if(h.type==='ramp')return 'Jump '+side(h.x)+'  ·  Steps '+side(-h.x);
   if(h.type==='beam'&&!r.air&&Math.abs(r.l-h.x)<h.w/2+.45){
     if(d<r.speed*.54)return 'HOP NOW';
     return 'Hop or pass '+side(-h.x)+'  ·  '+d+' m';
   }
   return 'Pass '+side(-h.x)+'  ·  '+d+' m';
 }
 return '';
}
// Build a line from upcoming turns and obstacles. Club and Rookie riders
// sometimes take the stairs. Every rider uses the same controls and contact.
export function downhillPilot(state,r,level=state.level){
 const expert=level==='fast',easy=level==='rookie',i=r.index;
 const horizon=Math.max(26,r.speed*1.7),edge=streetWidth(r.s)-.62;
 const bend=descent.turns.find(([s])=>s>r.s-3);
 const h=descent.hazards.find(o=>o.s>r.s-(o.type==='ramp'?0:1.4));
 const offset=[.13,-.47,.44,-.14][i%4];
 let aim=offset,jump=false,brake=false;
 if(bend&&bend[0]-r.s<horizon){
   const [s,dir,limit]=bend;
   const d=s-r.s;
   const speed=limit+(expert?2.2:easy?-1:.6);
   brake=d>3&&r.speed>speed&&d<10+(r.speed*r.speed-speed*speed)/29;
   aim=dir*(d<20?1.48:.4)+offset;
 }
 if(h&&h.s-r.s<horizon&&(!bend||h.s<bend[0]+10||bend[0]-r.s<7)){
   const d=h.s-r.s;
   if(h.type==='ramp'){
     const skip=!expert&&((easy&&i===1)||(i===3&&(h.s===214||h.s===554)));
     aim=skip?-h.x:h.x+offset;
   }else if(h.type==='beam'&&(!easy||i===2)){
     jump=!r.air&&d>1&&d<r.speed*.32;
     aim=offset;
   }else aim=-Math.sign(h.x)*1.42+offset;
 }
 for(const other of state.riders){
   if(other===r||other.finishTime!=null||state.entries&&!state.entries.includes(other.index))continue;
   const gap=other.s-r.s;
   if(gap>0&&gap<7&&Math.abs(aim-other.l)<.9&&r.speed>other.speed-.1){
     aim+=other.l>0?-1.28:1.28;
   }
 }
 return {go:true,turn:clamp((clamp(aim,-edge,edge)-r.l)*1.45-r.vl*.16,-1,1),brake,jump};
}
