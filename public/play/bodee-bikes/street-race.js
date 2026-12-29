// Race on the actual district coordinates. Turns are suggestions only.
// +X is west, +Z north, and a positive heading turns the handlebars left.
import {createState,step} from './physics.js';
import {jumps,raceRamps,crates,cart,cartZ,inTarget} from './rally-features.js';
import {clamp} from './presentation.js';
const half=Math.PI/2;
export const grade=.044;
export const deltaAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const start={x:0,z:-78,a:0,at:0};
const point=(x,z,name)=>({x,z,name});
const path=[
 [point(0,-17,'Juniper Ave')],
 [point(0,0,'Bell St'),point(56,0,'Bell St')],
 [point(104,0,'Bell Bridge')],
 [point(124,0,'River Walk'),point(124,32,'Mission Plaza')],
 [point(124,51,'Orchard St'),point(94,51,'Orchard Bridge')],
 [point(51,51,'Mill Ave'),point(51,-51,'Market St'),point(-22,-51,'Market Square')],
 [point(-51,-51,'Copper Ave'),point(-51,-7,'Clock Garden')],
 [point(-51,36,'Copper finish')]
];
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
function measure(nodes){
 let at=0;
 return nodes.map((p,i)=>{
   if(i)at+=distance(nodes[i-1],p);
   return {...p,at,a:i?bearing(nodes[i-1],p):p.a};
 });
}
let last=start;
export const legs=path.map(row=>{
 const line=measure([last,...row]),length=line.at(-1).at;
 const goal={...line.at(-1),at:last.at+length};
 const leg={from:last,goal,length,line};last=goal;return leg;
});
export const gates=legs.map(l=>l.goal);
export const route=[start,...legs.flatMap(l=>l.line.slice(1))];
export const shortCut=measure([legs[5].from,point(51,51,'Freight Court'),point(38,24,'Yard ramps'),point(19,9,'Bell St'),
 point(-5,0,'Juniper Ave'),point(-5,-51,'Market St'),legs[5].goal]);
export const garden=measure([legs[6].from,point(-32.5,-34,'Clock Garden'),point(-49,-16,'Copper Ave'),legs[6].goal]);
export const cityCourse={
 id:'rally',title:'River City Rally',theme:'paseo',grade:'City',street:true,
 half:6,length:last.at,checkpoints:gates.slice(0,-1).map(p=>p.at),hazards:[],
 info:'Follow mint arrows through seven gates. Gold marks shortcuts and jump landings. Hold Brake at a stop to reset.'
};
// Low barricades leave room to ride around or hop. The channel bridge
// directions stay open. Close the distant park entrance on race day.
export const barricades=[
 {x:13,z:-3.12,w:.55,d:4.4,h:.58},
 {x:121,z:18,w:3.9,d:.54,h:.58},
 {x:51+3,z:-24,w:4.1,d:.55,h:.58},
 {x:13,z:-54,w:.55,d:4,h:.58},
 {x:0,z:95.9,w:14,d:.54,h:1.1,kind:'rail'}
];
const fixed=[...barricades,...crates];
const hopTargets=[...barricades,...crates.filter(o=>o.hop),cart];
function project(line,p){
 let best=Infinity,along=0,idx=1;
 for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
   const f=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
   const gap=(p.x-a.x-f*dx)**2+(p.z-a.z-f*dz)**2;
   if(gap<best){best=gap;idx=i;along=a.at+f*(b.at-a.at)}
 }
 return {line,along,idx,offset:Math.sqrt(best)};
}
export function progress(r){
 const leg=legs[r.checkpoint]??legs.at(-1);
 let p=project(leg.line,r);
 if(r.checkpoint===5||r.checkpoint===6){
   const cut=project(r.checkpoint===5?shortCut:garden,r);
   if(cut.offset+.3<p.offset)p=cut;
 }
 return p;
}
export function directions(r){
 if(r.finishTime!=null)return 'FINISH';
 const {line,idx,along,offset}=progress(r),next=line[idx],after=line[idx+1];
 const d=next.at-along;
 if(r.speed<1&&!r.air&&(r.faults||r.checkpoint>0)&&r.notice!=='BACK ON ROUTE')return 'Hold Brake to reset';
 if(offset>10)return 'Off route · Hold Brake to reset';
 if(!after&&d<=0)return 'Missed gate · Hold Brake to reset';
 if((!after||d>7)&&Math.abs(deltaAngle(r.heading-next.a))>2)return 'Turn around';
 const gate=r.checkpoint;
 if(gate===2&&r.x<71)return '↖ Bypass   /   Jump ↗';
 if((gate===2&&r.x<97||gate===7&&r.z<29)&&r.air)return 'Aim for the gold zone';
 if(gate===7&&r.z<3)return '↖ Bypass   /   Jump ↗';
 if(gate===5&&r.x>69&&r.x<93&&r.z>45&&r.z<52.6&&!r.air)
   return r.x-70<Math.max(4,r.speed*.65)?'HOP NOW':'Crates · Stay left or hop';
 if(gate===5&&r.z>46&&r.x<81&&r.x>55)return '↱ Mill Ave   /   Freight Cut ↗';
 if(gate===5&&r.z< -45&&r.x<43&&r.x>25&&!r.air)
   return r.x-25<Math.max(4,r.speed*.65)?'HOP NOW':'Market cart · Steer or hop';
 if(gate===5&&r.z< -44&&r.x<=-3)return 'Gate 6 · Garden Cut ↖';
 if(line===garden&&idx===1)return '↖ Garden Cut · Through the trees';
 if(line===shortCut&&idx===2)return '↗ Freight Cut · Across the yard';
 if(after){
   const turn=deltaAngle(after.a-next.a);
   return (turn>0?'↰ Left':'↱ Right')+' · '+next.name+' · '+(d<7?'NOW':Math.ceil(d)+' m');
 }
 const leg=legs[r.checkpoint+1];
 if(leg?.line.length>2&&d<14){
   const corner=leg.line[1];
   return (deltaAngle(leg.line[2].a-next.a)>0?'↰ Left':'↱ Right')+' · '+corner.name+' · '+Math.ceil(d+corner.at)+' m';
 }
 return (r.checkpoint===7?'Finish':'Gate '+(r.checkpoint+1))+' · '+next.name+' · '+Math.ceil(d)+' m';
}
function place(r,grid){
 const p=r.checkpoint?gates[r.checkpoint-1]:start;
 r.sim=Object.assign(createState(),{bike:r.bike??0,x:p.x+grid*Math.cos(p.a),z:p.z-grid*Math.sin(p.a),a:p.a,
   people:[],cars:[],streetRace:[{...cart},...fixed],raceRamps});
 r.launch=null;r.passUntil=0;r.blocked=0;r.boostUntil=0;
 r.x=r.sim.x;r.z=r.sim.z;r.heading=p.a;r.y=p.z*grade;r.pitch=Math.atan(grade*Math.cos(p.a));r.s=p.at;r.resetHold=0;
 r.resetCount=(r.resetCount??-1)+1;
}
export function startCity(r,grid,back=0){
 place(r,grid);
 r.sim.z-=back;r.z=r.sim.z;r.s-=back;r.y=r.z*grade;
}
// Computer riders send continuous handlebars, pedals and brake into the
// same simulation as the human. They have no way to advance a checkpoint.
// Use different lines on the straights. At the fork Max prefers the bypass,
// Ava looks for the jump and Eli dives through the garden. Hold a pass
// until clear instead of changing sides as the two bikes draw level.
function racingLine(r,state,leg,next,along){
 const id=r.index;
 let side=[0,-.88,.97,.1][id];
 if(leg===2){
   if(id===1)side=3.05;
   if(id===2)side=-1.9;
   if(id===3)side=.05;
 }
 if(leg===5&&next.x===51&&next.z===51&&id===1)side=2.45;
 if(leg===7&&id===1)side=-1.7;
 if(!state||!id||leg===2||leg===7||next.at-along<15||r.air)return side;
 if(r.passUntil>state.clock)return r.passLine;
 const dx=Math.sin(next.a),dz=Math.cos(next.a);
 for(const peer of state.riders){
   if(peer===r||state.entries&&!state.entries.includes(peer.index)||peer.finishTime!=null||peer.checkpoint!==leg||peer.speed>r.speed-.55)continue;
   const x=peer.x-r.x,z=peer.z-r.z,gap=x*dx+z*dz;
   if(gap<1||gap>7||Math.abs(x*dz-z*dx)>1.1)continue;
   const lane=(peer.x-next.x)*dz-(peer.z-next.z)*dx;
   r.passLine=clamp(lane+(lane>0?-1.85:1.85),-2.35,2.35);
   r.passUntil=state.clock+.82;
   return r.passLine;
 }
 return side;
}
export function pilot(r,level='club',cut=false,state=null,delay=0){
 const opt=level==='fast'?17.1:level==='rookie'?10.2:13.5;
 const useGarden=cut==='garden'||r.index===3&&level!=='rookie'||r.index===2&&level==='fast';
 const branch=cut===true&&r.checkpoint===5?shortCut:useGarden&&r.checkpoint===6?garden:null;
 const {line,idx,along}=branch?project(branch,r):progress(r);
 const next=line[idx],turning=idx<line.length-1;
 let target=next;
 const look=clamp(4.9+r.speed*.33,5.4,10.2);
 if(turning&&next.at-along<look){
   const t=(look-next.at+along)/(line[idx+1].at-next.at);
   target={x:next.x+(line[idx+1].x-next.x)*t,z:next.z+(line[idx+1].z-next.z)*t};
 }else if(!turning&&next.at-along<=look){
   // Aim through the gate. Targeting its centre point makes two
   // shoulder-to-shoulder riders turn directly into one another.
   const beyond=look-(next.at-along);
   target={x:next.x+Math.sin(next.a)*beyond,z:next.z+Math.cos(next.a)*beyond};
 }else if(next.at-along>look){
   const p=line[idx-1],k=(along+look-p.at)/(next.at-p.at);
   target={x:p.x+(next.x-p.x)*k,z:p.z+(next.z-p.z)*k};
 }
 // Separate racing lines without snapping riders sideways.
 if(r.index&&line!==shortCut&&line!==garden){
   const side=racingLine(r,state,r.checkpoint,next,along);
   target={x:target.x+side*Math.cos(next.a),z:target.z-side*Math.sin(next.a)};
 }
 let err=deltaAngle(bearing(r,target)-r.heading);
 if(distance(r,next)<.5&&!turning)err=deltaAngle(next.a-r.heading);
 const corner=turning&&Math.abs(deltaAngle(line[idx+1].a-next.a))>.89?next.at-along:Infinity;
 const boosted=(r.sim?.clock??Infinity)<r.boostUntil;
 const cap=Math.min(boosted?20:opt*(1-.032*Math.max(0,r.index-1)),Math.sqrt(65+20*Math.max(0,corner-9)),Math.abs(err)>.83?6.8:20);
 const jump=r.speed>5&&!r.air&&hopTargets.some(o=>{
   const dx=o.x-r.x,dz=o.z-r.z,along=dx*Math.sin(r.heading)+dz*Math.cos(r.heading);
   const across=dx*Math.cos(r.heading)-dz*Math.sin(r.heading);
   // Leave a little reaction time for a client receiving 10 Hz snapshots.
   const lead=along/r.speed;
   if(lead<0||lead>(r.sim ? .41 : .46)+delay)return false;
   if(o.rolling){
     if(!state)return Math.abs(across)<4.65;
     const crossing=cartZ(state.clock+lead);
     return Math.abs(across-(crossing-o.z)*Math.sin(r.heading))<o.d/2+1.16;
   }
   return Math.abs(across)<Math.max(o.w,o.d)/2+.54;
 });
 return {go:r.speed<cap,brake:r.speed>cap+.65,turn:clamp(err*2.7,-1,1),jump};
}
function crossed(p,x,z,s){
 const dx=Math.sin(p.a),dz=Math.cos(p.a);
 const before=(x-p.x)*dx+(z-p.z)*dz,after=(s.x-p.x)*dx+(s.z-p.z)*dz;
 if(before>=0||after<0)return false;
 const t=-before/(after-before);
 return Math.abs((x+(s.x-x)*t-p.x)*dz-(z+(s.z-z)*t-p.z)*dx)<=6.5;
}
export function rideCity(state,r,k,dt){
 if(r.finishTime!==null)return;
 const automatic=state.humans?!state.humans.includes(r.index):r.index!==0;
 if(automatic){
   k=pilot(r,state.level,r.index===2&&state.level!=='rookie',state);
   // A rider bumped into scenery uses the same hold-to-recover as a player.
   r.blocked=r.speed<.6?r.blocked+dt:0;
   if(r.blocked>.95)k={brake:true};
 }
 // A network timeout or a menu brakes the bike without spending a reset.
 const held=k.brake&&!k.paused&&r.speed<.6;
 r.resetHold=held?r.resetHold+dt:0;
 if(!held)r.resetLocked=false;
 if(r.resetHold>=.8&&!r.resetLocked){
   place(r,0);r.resetLocked=true;r.notice='BACK ON ROUTE';r.noticeUntil=state.clock+1;
 }
 const s=r.sim,{impacts,air}=s;
 s.streetRace[0].z=cartZ(state.clock);
 r.fromX=s.x;r.fromZ=s.z;
 if(!s.air&&s.speed>.2)s.speed=Math.max(0,s.speed-9.81*grade*Math.cos(s.a)*dt);
 const turn=k.turn??(+!!k.left-+!!k.right);
 // Straighten the bars on release near a compass heading. No assistance
 // chooses an exit, prevents a wrong turn or tethers the bike to the route.
 const trim=Math.round(s.a/half)*half-s.a;
 const straighten=!turn&&!s.air&&Math.abs(trim)<.19?trim*2.35:0;
 step(s,{go:k.go,brake:k.brake,jump:k.jump,turn:turn||straighten},dt);
 r.x=s.x;r.z=s.z;r.y=s.y+s.z*grade;r.heading=s.a;r.speed=s.speed;r.air=s.air;r.pitch=s.pitch+Math.atan(grade*Math.cos(s.a));
 r.roll=s.bank;r.steer=s.turn*.25-s.skid*.18;r.tuck=s.air?.48:0;
 r.compression=s.shock;r.crank=s.cadence;r.wheel+=s.speed*dt/.32;r.crash=s.crash;
 r.jumps=s.jumps;r.maxSpeed=Math.max(r.maxSpeed,s.speed);
 if(!air&&s.air)r.launch=jumps.find(j=>j.gate===r.checkpoint&&s.launchedFrom===j);
 if(s.impacts>impacts){
   r.faults++;r.notice='BUMP';r.noticeUntil=state.clock+.6;
 }else if(air&&!s.air&&!s.bail){
   r.clears++;
   if(r.launch&&r.lastGold!==r.launch&&inTarget(r.launch,s)){
     r.lastGold=r.launch;
     s.speed=r.speed=Math.min(20,s.speed+3.2);r.boosts=(r.boosts??0)+1;
     r.boostUntil=s.clock+.82;
     r.notice='GOLD LANDING  •  BOOST';r.noticeUntil=state.clock+1;
   }else{r.notice='CLEAN LANDING';r.noticeUntil=state.clock+.65}
   r.launch=null;
 }
}
// Score the final position after wheel contact. A blocked bike can't
// trigger a split by briefly touching the far side of the stripe.
export function scoreCity(state,r){
 const s=r.sim;
 const leg=legs[r.checkpoint],p=progress(r);
 // The first 43 m of Orchard are common to both lines. Only scale
 // the stretch after the fork, so crossing it cannot change rank by itself.
 const shared=p.line===shortCut?shortCut[1].at:0;
 const equivalent=shared+(p.along-shared)*(leg.length-shared)/(p.line.at(-1).at-shared);
 r.s=leg.from.at+clamp(equivalent-p.offset*.45,0,leg.length-.01);
 if(!crossed(leg.goal,r.fromX,r.fromZ,s))return;
 r.s=leg.goal.at;
 if(r.checkpoint===legs.length-1){
   r.airFinish=s.air;r.finishTime=state.clock;
   if(!state.humans&&!r.index)state.doneAt=state.clock;
 }else{
   r.checkpoint++;r.splits.push(state.clock);
   r.notice='GATE '+r.checkpoint+' / '+(legs.length-1);r.noticeUntil=state.clock+.65;
 }
}
