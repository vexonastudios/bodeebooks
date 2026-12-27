import {mountains} from './downhill-cup.js';
import {clamp,ease} from './presentation.js';
import {brakingDistance} from './cerro.js';

// Station along the harbor axis. Positive lateral values are rider left.
// Quiet straights bracket the islands so both sides have a clear merge.
const points=[
 [0,0,392],[9,0,392],[34,0,386],[64,0,376],[95,0,365],[116,5,360],
 [137,21,357],[154,26,355],[177,10,351],[196,-1,348],
 [224,-1,338],[254,-1,326],[276,-6,323],[301,-26,320],[320,-29,318],
 [346,-8,314],[366,0,311],[398,0,303],[432,0,290],[458,2,285],
 [482,20,281],[497,26,280],[518,9,276],[540,-10,270],
 [564,-10,263],[595,-10,254],[620,-5,251],[655,-5,248],[700,-5,244],
 [721,-5,242],[744,-15,239],[762,-32,236],[780,-37,234],[805,-11,229],
 [821,0,227],[846,-15,224],[866,-19,221],[894,-19,212],[922,-19,204],
 [951,-6,201],[976,12,196],[1000,12,192],[1020,10,189],[1047,-11,186],
 [1063,-15,185],[1095,5,181],[1120,8,179],[1160,8,175],[1193,8,172],
 [1225,8,167],[1250,0,164],[1273,-22,160],[1290,-26,158],[1316,-9,155],
 [1340,-4,152],[1375,-4,142],[1405,-4,133],[1440,-4,130],[1470,-4,127],
 [1494,-16,124],[1510,-32,121],[1530,-35,119],[1557,-6,114],[1575,7,112],
 [1594,-4,110],[1620,-24,106],[1645,-24,102],[1678,-24,91],[1705,-24,84],
 [1735,-11,81],[1760,4,78],[1790,4,75],[1825,4,71],[1860,4,68],
 [1884,3,65],[1905,-13,63],[1926,-21,60],[1954,-2,57],[1970,1,55],
 [1996,1,48],[2025,1,39],[2055,10,36],[2072,22,33],[2091,23,32],
 [2124,-5,28],[2145,-10,26],[2175,-10,16],[2203,-10,9],[2229,0,5],
 [2251,0,2],[2280,0,2]
];
const widths=[[0,4.7],[24,4.7],[46,3.85],[105,3.85],[129,2.68],[148,2.68],
 [177,3.7],[248,3.7],[275,2.34],[298,2.34],[320,3.8],[368,3.8],
 [390,3.65],[444,3.65],[465,2.56],[489,2.56],[518,3.8],[579,3.8],
 [613,4.7],[726,4.7],[747,3.3],[773,2.64],[808,3.8],[822,3.8],[846,2.6],
 [865,3.9],[916,3.9],[940,2.8],[972,3.9],[1021,3.9],[1054,2.45],
 [1071,2.45],[1108,4.7],[1235,4.7],[1265,2.65],[1289,2.65],[1322,3.85],
 [1407,3.85],[1427,4.5],[1470,4.5],[1511,2.57],[1532,2.57],[1552,3.55],
 [1574,3.55],[1607,2.35],[1621,2.35],[1644,3.85],[1700,3.85],[1734,2.83],
 [1760,4.7],[1880,4.7],[1917,2.75],[1940,2.75],[1972,3.82],[2034,3.82],
 [2050,3.1],[2077,2.5],[2095,2.5],[2130,3.8],[2202,3.8],[2229,4.65],[2280,4.65]];
export function streetWidth(s,c=descent){
 const widths=c.widths;
 let lo=0,hi=widths.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(s>widths[mid][0])lo=mid;else hi=mid}
 const [a,x]=widths[lo],[b,y]=widths[hi];
 return x+(y-x)*ease(a,b,s);
}
const stepRuns=[
 {s:65,side:1,span:16,name:'Escalera del Sol'},
 {s:214,side:-1,span:19,name:'Las Flores'},
 {s:397,side:1,span:22,name:'La Cascada'},
 {s:554,side:-1,span:18,name:'La Feria'},
 {s:882,side:1,span:18,name:'Jardín Alto'},
 {s:1360,side:-1,span:20,name:'El Salto'},
 {s:1658,side:1,span:21,name:'Las Campanas'},
 {s:1984,side:-1,span:17,name:'La Aduana'},
 {s:2159,side:1,span:18,name:'El Muelle'}
];
// Hurdles, rhythm section, then the long loading-dock jump.
// The central island widens behind its nose. Side choice lasts until the merge.
export const forks=[
 {start:616,end:715,fast:-1,name:'Plaza del Sol',hops:[646,687]},
 {start:1122,end:1224,fast:1,name:'Estación Norte',hops:[1143,1175,1207]},
 {start:1768,end:1872,fast:-1,name:'Astillero',hops:[],gap:{lip:1812,span:22}}
];
export const forkAt=(s,c=descent)=>c.forks.find(f=>s>=f.start&&s<f.end);
export const median=(f,s)=>.14+.90*Math.min(ease(f.start,f.start+10,s),1-ease(f.end-12,f.end,s));
export function keepLane(s,l,prev,c=descent){
 const f=forkAt(s,c);
 if(!f)return l;
 const dir=Math.sign(prev)||Math.sign(l)||-f.fast;
 return dir*Math.max(median(f,s)+.38,l*dir);
}
const zones=[[0,'Cerro del Sol'],[160,'Las Flores'],[324,'Mercado'],[600,'La Plaza'],
 [739,'Jardines'],[928,'El Tranvía'],[1110,'Estación Norte'],[1325,'Viaducto'],
 [1484,'Campanario'],[1740,'Astillero'],[1890,'La Aduana'],[2135,'Puerto Azul']];
const hazard=(type,s,x,w,l,extra)=>({type,s,x,w,l,...extra});
const gate=(s,amp,phase,rate=1.08)=>hazard('sluice',s,0,3.65,.80,{amp,phase,rate});
const cart=(s,phase)=>hazard('cart',s,0,2.2,1.55,{amp:2.35,phase,rate:1.24});
const target=(s,side)=>hazard('boost',s,side*1.65,2.1,6,{target:true});
function forkHazards(f){
 const x=f.fast*2.87,w=3.66;
 const gaps=f.gaps??(f.gap?[f.gap]:[]);
 return [...f.hops.map(s=>hazard('beam',s,x,w,.76,{island:true})),
   ...gaps.flatMap(({lip,span,kick=0})=>[
    hazard('ramp',lip,x,w,9,{rise:1.82+kick*.19,vault:true,kick}),
    hazard('net',lip+span/2,x,w,span)
   ])];
}
export const descent={
 widths,forks,zones,id:'cerro',theme:'cerro',title:'Cerro Drop',grade:'Downhill',downhill:true,technical:true,half:4.7,length:points.at(-1)[0],
 background:'#12384a',accent:'#ffb345',checkpoints:[160,324,600,928,1110,1325,1484,1740,1890,2135],
 info:'Brake on the orange bars. Lean toward the mint apex, then pedal out. Follow a rider to draft and pull alongside for a burst.',
 lines:points.map(([s,x,y])=>({s,x,y})),steps:stepRuns,
 // Apex station, inside direction and comfortable entry speed in m/s.
 turns:[[151,-1,18],[193,1,21],[313,1,17],[363,-1,21],[496,-1,16],[539,1,21],
   [776,1,15],[821,-1,16],[862,1,20],[982,-1,19],[1059,1,15],[1110,-1,20],
   [1286,1,15],[1332,-1,20],[1524,1,15],[1575,-1,14],[1619,1,17],[1760,-1,19],
   [1922,1,16],[1968,-1,19],[2082,-1,15],[2140,1,20]],
 hazards:[
  ...stepRuns.map(({s,side})=>hazard('ramp',s,side*1.7,3.66,8,{rise:1.64,vault:true})),
  ...forks.flatMap(forkHazards),
  hazard('barrel',113,-1.74,2.25,1),hazard('cones',171,1.62,2.7,1),
  hazard('beam',266,-1.06,3.04,1),hazard('barrel',338,-1.76,2.74,1),
  hazard('beam',451,1.16,3.4,1),hazard('cones',525,1.66,2.85,1),
  target(591,-1),hazard('barrel',747,1.47,2.55,1),hazard('cones',800,-1.8,2.8,1),
  target(918,1),cart(958,0),gate(1006,1.92,.35),hazard('beam',1041,-.9,3,.76),
  hazard('barrel',1087,-1.65,2.7,1),cart(1250,2),hazard('beam',1305,1.18,3.2,.76),
  target(1397,-1),gate(1429,2.24,2.75),gate(1471,2.24,3.85),
  hazard('cones',1505,1.24,2.25,1),hazard('barrel',1554,-1.3,2.6,1),
  hazard('beam',1600,-.95,2.86,.76),target(1695,1),cart(1721,1),
  hazard('barrel',1901,-1.55,2.45,1),hazard('cones',1947,1.3,2.48,1),
  target(2020,-1),gate(2048,1.35,.8,1.4),hazard('beam',2114,1.07,3,.76),
  target(2196,1),hazard('barrel',2212,-1.85,2.8,1),
  hazard('ramp',2266,0,7.5,8,{rise:1.68,finale:true,vault:true})
 ].sort((a,b)=>a.s-b.s)
};
function buildHill(layout){
 const {id,title,grade,info,background,accent,points,zones,flights,forks,obstacles,pinches}=layout;
 const length=points.at(-1)[0],lines=points.map(([s,x,y])=>({s,x,y}));
 const steps=flights.map(([s,side,span,name])=>({s,side,span,name}));
 const widths=[[0,4.7],[23,4.7],[50,3.95],[length-50,3.95],[length-28,4.7],[length,4.7]];
 for(const [s,w] of pinches)widths.push([s-26,3.95],[s-5,w],[s+5,w],[s+26,3.95]);
 for(const f of forks)widths.push([f.start-22,3.95],[f.start-4,4.7],[f.end+4,4.7],[f.end+21,3.95]);
 widths.sort((a,b)=>a[0]-b[0]);
 const turns=[];
 for(let i=1;i<lines.length-1;i++){
   const {s,x}=lines[i],a=lines[i-1],b=lines[i+1];
   const incoming=(x-a.x)/(s-a.s),outgoing=(b.x-x)/(b.s-s);
   const change=outgoing-incoming;
   if(incoming*outgoing<=0&&Math.abs(change)>.52)turns.push([s,Math.sign(change),Math.max(14,Math.round(23-5*Math.abs(change)))]);
 }
 const hazards=[...obstacles,...forks.flatMap(forkHazards),
  ...steps.map(({s,side})=>hazard('ramp',s,side*1.7,3.66,8,{rise:1.72,vault:true})),
  hazard('ramp',length-14,0,7.5,8,{rise:1.78,finale:true,vault:true})].sort((a,b)=>a.s-b.s);
 return {id,title,grade,theme:id,info,background,accent,length,lines,zones,steps,forks,widths,turns,hazards,
   downhill:true,technical:true,half:4.7,checkpoints:zones.slice(1).map(z=>z[0])};
}
export const downhillCup=[descent,...mountains.map(buildHill)];
export const section=(s,c=descent)=>c.zones.findLast(([start])=>start<=s)?.[1]??c.zones[0][1];
export const stairsAt=(s,c=descent)=>c.steps.find(f=>s>=f.s&&s<f.s+f.span);
const side=x=>x>0?'left':'right';
const arriving=(h,r,clock)=>h.x+h.amp*Math.sin((clock+Math.max(0,h.s-r.s)/Math.max(10,r.speed))*h.rate+h.phase);
function turnHint(r,[s,dir,limit]){
 const fast=r.speed>limit+1;
 const action=fast&&s-r.s<brakingDistance(r.speed,limit)+6?'BRAKE':s-r.s<13?'LEAN':'SET UP';
 return action+'  '+(dir>0?'◀ LEFT':'RIGHT ▶')+'  ·  '+Math.round(limit*2.237)+' mph';
}
export function descentHint(r,clock=0,c=descent){
 const {forks}=c;
 if(r.finishTime!=null)return '';
 const range=Math.max(29,r.speed*1.92);
 const f=forks.find(f=>r.s>=f.start-range&&r.s<f.end);
 if(f){
   if(r.s<f.start){
     let label=f.hops.length+' hops';
     if(f.gap)label='Dock jump';
     else if(f.gaps?.length){
       if(f.hops.length)label=f.hops[0]<f.gaps[0].lip?'Hop + gap':'Gap + hop';
       else label=f.gaps.length>1?f.gaps.length+' jumps':f.gaps[0].span+' m gap';
     }
     return f.fast>0?label+' left · Bypass right':'Bypass left · '+label+' right';
   }
   // Some bridges end only 8 m before a hairpin. Both lines need the
   // warning before the merge, once the final jump or hurdle is behind us.
   if(f.end-r.s<15){
     const exit=c.turns.find(([s])=>s>=f.end&&s-f.end<=22);
     if(exit&&c.technical&&!r.air&&r.speed>exit[2]+1&&
        exit[0]-r.s<brakingDistance(r.speed,exit[2])+6)return turnHint(r,exit);
     return 'Merge ahead';
   }
   if(r.l*f.fast<0)return 'Bypass · Keep pedaling';
   if(f.gap){
     if(r.s>=f.gap.lip)return r.air?'22 m gap · Hold your line':'Merge ahead';
     return r.speed<20?'Pedal hard · 22 m gap':'Dock jump · Hold your line';
   }
   const at=f.hops.find(s=>s>r.s);
   const gap=f.gaps?.find(g=>r.s<g.lip+g.span);
   if(gap&&(!at||gap.lip<at)){
     const n=f.gaps.length>1?(f.gaps.indexOf(gap)+1)+'/'+f.gaps.length+' · ':'';
     const pop=c.technical&&r.speed>=22&&!r.air&&gap.lip-r.s<r.speed*.52;
     const action=r.s>=gap.lip?'Hold your line':r.speed<(gap.span>=27?22:20)?'Pedal hard':pop?'Hop on mint':'Stay on gold';
     return n+gap.span+' m · '+action;
   }
   if(!at)return 'Merge ahead';
   if(!r.air&&at-r.s<r.speed*.54)return 'HOP NOW';
   return 'Hop '+(f.hops.indexOf(at)+1)+'/'+f.hops.length+' · '+Math.ceil(at-r.s)+' m';
 }
 const bend=c.turns.find(([s])=>s>r.s+2);
 const next=c.hazards.find(h=>h.s>r.s+1);
 if(bend&&bend[0]-r.s<=range&&(!next||bend[0]<next.s||
    c.technical&&next.target&&bend[0]-next.s<14)){
   const [s,dir,limit]=bend;
   if(c.technical)return turnHint(r,bend);
   return (r.speed>limit+1?'BRAKE  ·  ':'Lean ')+side(dir)+'  '+(dir>0?'◀':'▶')+'  '+Math.ceil(s-r.s)+' m';
 }
 if(next&&next.s-r.s<range){
   const h=next,d=Math.ceil(h.s-r.s);
   if(h.finale)return (c===descent?'Pier jump':'Finish jump')+'  ·  '+d+' m';
   if(c.technical&&h.type==='ramp'&&!r.air&&Math.abs(r.l-h.x)<h.w/2&&d<r.speed*.52)return 'Hop on mint · Extra lift';
   if(h.type==='ramp')return 'Jump '+side(h.x)+'  ·  Steps '+side(-h.x);
   if(h.target)return 'Boost '+side(h.x)+' · '+d+' m';
   if(h.amp){
     const aim=arriving(h,r,clock)*(h.type==='sluice'?1:-1);
     const lane=h.type==='sluice'&&Math.abs(aim)<.65?'center':side(aim);
     return (h.type==='cart'?c.id==='skyline'?'Pass train ':'Pass cart ':h.type==='boulder'?'Dodge ice ':'Green gap ')+lane+' · '+d+' m';
   }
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
 const c=state.course??descent,{forks}=c;
 const expert=level==='fast',easy=level==='rookie',i=r.index;
 const horizon=Math.max(26,r.speed*1.7),edge=streetWidth(r.s,c)-.62;
 const bend=c.turns.find(([s])=>s>r.s-3);
 const h=c.hazards.find(o=>o.s>r.s-(o.type==='ramp'?0:1.4));
 const offset=[.13,-.47,.44,-.14][i%4];
 let aim=offset,jump=false,brake=false;
 if(bend&&bend[0]-r.s<horizon){
   const [s,dir,limit]=bend;
   const d=s-r.s;
   const speed=limit+(c.technical?(expert?.45:easy?-1.5:-.4):(expert?2.2:easy?-1:.6));
   brake=d>3&&r.speed>speed&&d<(c.technical?brakingDistance(r.speed,speed):10+(r.speed*r.speed-speed*speed)/29);
   aim=dir*(d<20?1.48:.4)+offset;
 }
 const fork=forks.find(f=>r.s>=f.start-horizon&&r.s<f.end);
 if(fork){
   const risk=expert||(!easy&&(i+forks.indexOf(fork))%3!==0);
   const dir=r.s>=fork.start?Math.sign(r.l):risk?fork.fast:-fork.fast;
   aim=dir*2.84+offset;
   jump=dir===fork.fast&&!r.air&&fork.hops.some(s=>s-r.s>0&&s-r.s<r.speed*.32);
   if(!c.technical||fork.end-r.s>=15||r.air)brake=false;
 }else if(h&&h.s-r.s<horizon&&(!bend||h.s<bend[0]+10||bend[0]-r.s<7)){
   const d=h.s-r.s;
   if(h.amp){
     const x=arriving(h,r,state.clock??0);
     aim=h.type!=='sluice'?(x>0?-1.97:1.97):x+offset*.5;
   }else if(h.target){
     aim=h.x+offset;
   }else if(h.type==='ramp'){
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
   if(!fork&&!h?.amp&&gap>0&&gap<7&&Math.abs(aim-other.l)<.9&&r.speed>other.speed-.1){
     aim+=other.l>0?-1.28:1.28;
   }
 }
 return {go:true,turn:clamp((clamp(aim,-edge,edge)-r.l)*1.45-r.vl*.16,-1,1),brake,jump};
}
