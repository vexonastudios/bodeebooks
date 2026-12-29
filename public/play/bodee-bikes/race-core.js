import {wildCup,netY} from './wild-cup.js';
import {downhillCup,descentHint,downhillPilot,stairsAt,streetWidth,forkAt,keepLane} from './descent.js';
import {bikeContact,brace,glance} from './bike-contact.js';
import {raceBikes,validBike} from './bikes.js';
import {collide} from './physics.js';
import {cityCourse,startCity,rideCity,scoreCity,grade} from './street-race.js';
import {clamp, follow} from './presentation.js';
import {cornerAt,cornerLoad,updateDraft} from './cerro.js';
export const RIDERS=[
 {id:'you',name:'You',number:'07',jersey:0xff7146,helmet:0xffdc67,bike:0x4ce3b6,skin:0xc68f66},
 {id:'max',name:'Max',number:'12',jersey:0x51b6ed,helmet:0x99ebff,bike:0x388dda,skin:0x996345,pace:1,skill:1,lane:-2.05},
 {id:'ava',name:'Ava',number:'19',jersey:0xc762f5,helmet:0xfaacff,bike:0x9c57e1,skin:0xe1b38b,pace:.983,skill:.89,lane:1.75},
 {id:'eli',name:'Eli',number:'24',jersey:0xdedd60,helmet:0xeaf986,bike:0x9db531,skin:0x9c674e,pace:.956,skill:.8,lane:3.18}
];
const line=(s,x,y)=>({s,x,y});
const ob=(type,s,x,w,l=2,extra={})=>({type,s,x,w,l,...extra});
const map=(id,title,theme,grade,width,lines,hazards,info)=>({
 id,title,theme,grade,half:width/2,lines,hazards,info,length:lines.at(-1).s,checkpoints:lines.slice(0,-1).filter((_,i)=>i>0&&i%2===0).map(p=>p.s)
});
export const COURSES=[
 map('canal','Canal Cut','canal','Easy',11.7,[
  line(0,0,0),line(40,0,0),line(82,15,.2),line(124,11,.2),line(165,-11,.1),line(206,-11,0),line(250,2,0),line(300,2,0)
 ],[
  ob('cones',38,0,2.4),ob('boost',59,-2.9,2.35,8),ob('ramp',92,2.5,3.5,7),
  ob('barrel',121,-2.75,2.8),ob('cones',147,2.6,3),ob('mud',174,-2.4,4.4,13),
  ob('boost',201,2.6,2.2,7),ob('detour',230,-4.2,3.3,16),ob('beam',230,1.65,8.4,1,{fork:true}),ob('cones',256,-2.4,2.8),ob('ramp',273,0,4,7)
 ],'Weave the cones. At the last beam, hop on the left or roll through the green lane on the right.'),
 map('yard','Switchyard','yard','Medium',10.8,[
  line(0,0,0),line(42,0,0),line(81,-20,.6),line(120,-3,1.3),line(160,21,.55),line(200,10,0),line(237,-17,.5),line(276,-9,0),line(329,-9,0)
 ],[
  ob('barrel',41,2.4,3),ob('boost',61,-3,2.1,7),ob('detour',85,-3.72,3.3,18),ob('beam',85,1.74,7.05,1.2,{fork:true}),
  ob('ramp',111,2.35,3.7,8),ob('cones',137,-2.8,3.2),ob('cart',161,0,2.45,2.6,{amp:3.1,phase:0.7}),
  ob('boost',184,2.6,2.35,8),ob('barrel',206,-2.55,3.2),ob('ramp',236,-2.35,3.7,8),
  ob('beam',260,0,10.8,1.2),ob('cart',284,0,2.45,2.6,{amp:3,phase:2.4}),ob('boost',303,-2.55,2.4,8)
 ],'First timber: jump left for speed or take the slower green line on the right. Watch for crossing carts.'),
 map('pines','Pine Ridge','pines','Technical',11.4,[
  line(0,0,1.1),line(40,0,2.1),line(81,19,4.2),line(122,2,2.8),line(158,-24,1.2),line(191,-5,1.6),line(226,20,4.5),line(265,11,3),line(304,-10,.65),line(350,-10,.2)
 ],[
  ob('mud',43,-2.55,4.8,17),ob('boost',54,3,2.25,7),ob('ramp',79,1.45,6.1,9),
  ob('rock',113,-2.75,3.35,3),ob('beam',140,0,11.4,1.25),ob('mud',164,2.75,4.8,15),
  ob('rock',188,.1,2.45,3.5),ob('boost',207,-2.6,2.4,8),ob('ramp',227,0,6,9),
  ob('rock',249,2.25,3.5,3.3),ob('mud',269,-2.55,4.8,14),ob('detour',299,-4.05,3.3,15),ob('beam',299,1.65,8.1,1.2,{fork:true}),ob('boost',323,2.6,2.25,8)
 ],'Skim dirt kickers and dodge the rocks. Hop the last log or take the trail to its right.'),
 map('harbor','Harbor Lights','harbor','Medium',11.8,[
  line(0,0,.7),line(40,0,.7),line(84,11,.9),line(126,26,2.1),line(172,15,1.3),
  line(217,-10,.7),line(253,-23,.8),line(295,-13,1.3),line(334,6,.8),line(380,6,.8)
 ],[
  ob('cones',39,-2.6,2.3),ob('boost',59,2.7,2.4,8),
  ob('gate',88,.1,4.1,1.15,{amp:2.66,phase:.46,rate:1.48}),
  ob('boost',111,-2.9,2.12,8),ob('ramp',131,1.9,4.6,8),
  ob('barrel',151,-2.7,2.9),ob('gate',188,-.1,4.4,1.16,{amp:2.55,phase:2.62,rate:1.60}),
  ob('boost',215,2.55,2.8,8),ob('detour',237,-4.25,3.3,16),ob('beam',237,1.65,8.5,1.16,{fork:true}),
  ob('gate',273,0,4.3,1.16,{amp:2.7,phase:1.2,rate:1.38}),
  ob('cones',309,2.5,3.3),ob('boost',345,.1,4.0,10),
  ob('ramp',373,0,8.6,10,{finale:true,rise:1.72})
 ],'Slip past sliding gates. Hop the beam or go right, then fly over the finish.'),
 map('paseo','Paseo Rush','paseo','City',12.4,[
  line(0,0,.5),line(37,0,.5),line(78,18,1.2),line(117,12,2.6),
  line(159,-13,.15),line(202,-18,.25),line(242,3,1),line(282,23,2.4),
  line(325,8,.28),line(361,-14,.1),line(398,-8,1.2),line(442,16,.5),line(486,16,.5)
 ],[
  ob('cones',30,-2.6,3.8),ob('boost',49,2.25,2.8,8),
  ob('barrel',69,2.55,3.8),ob('ramp',96,-1.85,4.9,9,{rise:1.42}),
  ob('beam',105,-2.6,6.8,1,{vault:true}),ob('cart',139,0,2.3,2.2,{amp:3.75,rate:1.27,phase:2}),
  ob('boost',162,-2.8,2.2,8),ob('cones',184,2.5,4.7),
  ob('detour',207,-4.35,3.7,17),ob('beam',207,1.85,8.7,1,{fork:true}),
  ob('gate',231,.1,4.35,1.1,{amp:3.2,phase:.85,rate:1.43}),
  ob('boost',249,2.8,2.7,7),ob('ramp',267,2.75,4.3,8,{rise:1.48}),
  ob('barrel',277,2.8,4.4),ob('cones',301,-2.6,3.5),
  ob('cart',329,-.15,2.4,2.2,{amp:3.55,rate:1.08,phase:1.7}),
  ob('boost',348,-3.1,2.8,8),ob('gate',369,0,3.4,1.1,{amp:3.7,rate:1.37,phase:1.21}),
  ob('detour',391,-4.4,3.6,15),ob('beam',391,1.8,8.8,1,{fork:true}),
  ob('ramp',420,-2.7,4.7,9),ob('cones',431,-2.7,4.7),
  ob('barrel',450,2.6,3.2),ob('boost',464,-1.25,3.4,7),
  ob('ramp',480,0,8,9,{rise:1.7,finale:true})
 ],'Race the River Walk. Launch over barricades or take the open lane. Watch the fruit carts and sprint up the finish ramp.')
];
export const RACES=[...COURSES,cityCourse,...downhillCup,...wildCup];
// Keep the original championship intact. A city start uses the opening
// three league stops for its remaining heats.
export const cupPlan=course=>{
 const league=course.downhill?downhillCup:course.wild?wildCup:COURSES.filter(c=>c.id!=='paseo');
 const i=league.indexOf(course);
 return (i<0?[course,...league.slice(0,3)]:[...league.slice(i),...league.slice(0,i)]).map(c=>c.id);
};
// Local championships use the room scoring rule and elapsed time tiebreaker.
// Only completed heats contribute, so restarting a run cannot earn extra points.
export function localCup(first,size){
 const plan=cupPlan(first);
 const rows=Array.from({length:size},(_,id)=>({id,points:0,finishes:0,seconds:0}));
 return {plan,heat:0,complete:false,finish(state){
   if(this.complete||state.phase!=='results'||plan[this.heat]!==state.course.id)return;
   positions(state).forEach(({index,finishTime},place)=>{
     if(finishTime===null)return;
     const row=rows[index];
     row.points+=Math.max(size,4)-place;row.seconds+=finishTime;row.finishes++;
   });
   this.complete=++this.heat===plan.length;
   this.standings=rows.slice().sort((a,b)=>b.points-a.points||b.finishes-a.finishes||a.seconds-b.seconds||a.id-b.id);
 }};
}
export function cupSummary(cup,names){
 const first=cup.standings[0];
 const label=cup.complete?(first.finishes?'Cup winner · '+names[first.id]:'No finisher'):'Cup points after '+cup.heat+' / '+cup.plan.length;
 return label+'\n'+cup.standings.map(r=>names[r.id]+' '+r.points+(r.points===1?' pt':' pts')).join('  /  ');
}
export const DIFFICULTIES={
 rookie:{label:'Rookie',scale:.79,reaction:1.08},
 club:{label:'Club',scale:.963,reaction:.99},
 fast:{label:'Fast',scale:1.025,reaction:.94}
};
export function courseById(id){return RACES.find(c=>c.id===id)??COURSES[0];}
const mix=(a,b,t)=>a+(b-a)*t;
function loc(c,s){
 const points=c.lines;
 let i=0,hi=points.length-1;
 while(hi-i>1){const m=(i+hi)>>1;if(s>points[m].s)i=m;else hi=m}
 const a=points[i], b=points[i+1], p=points[Math.max(0,i-1)], q=points[Math.min(points.length-1,i+2)];
 return {a,b,p,q,t:clamp((s-a.s)/(b.s-a.s),0,1),d:b.s-a.s};
}
export function center(c,s){
 const {a,b,p,q,t,d}=loc(c,s), u=t*t, v=u*t;
 const x=(k)=> (2*v-3*u+1)*a[k]+(v-2*u+t)*(b[k]-p[k])*d/(b.s-p.s)+(3*u-2*v)*b[k]+(v-u)*(q[k]-a[k])*d/(q.s-a.s);
 return {x:x('x'),y:x('y')};
}
export function pointAt(c,s,l=0){
 const mid=center(c,s), n=center(c,s+.55), p=center(c,s-.55);
 let dx=(n.x-p.x)/1.1;
 // The blue bypass bends away from the shortcut in world space. Its
 // extra distance affects speed, the camera, rider contact and ghosts.
 if(c.downhill&&l){
   const fork=forkAt(s,c);
   if(fork?.bow&&l*fork.fast<0){
     const phase=Math.PI*(s-fork.start)/(fork.end-fork.start);
     mid.x-=fork.fast*fork.bow*Math.sin(phase)**2;
     dx-=fork.fast*fork.bow*Math.PI*Math.sin(2*phase)/(fork.end-fork.start);
   }
 }
 const dy=(n.y-p.y)/1.1, a=Math.atan(dx);
 return {x:mid.x+Math.cos(a)*l,y:mid.y,z:s-Math.sin(a)*l,a,pitch:Math.atan(dy/Math.hypot(1,dx)),distanceScale:Math.hypot(1,dx)};
}
export const hazardLane=(h,time)=>h.x+(h.amp??0)*Math.sin(time*(h.rate??1.95)+(h.phase??0));
export const clearHeight={cones:.62,beam:.38,barrel:.86,cart:1.06,rock:1,gate:.80,boulder:2.16,sluice:1.85};
// Mesh lengths in metres, separate from the advance warning distance.
const depth={cones:.47,beam:.76,barrel:.66,rock:1.34,gate:.67};
export function obstacleAt(h,s,l,t){
 const half=(depth[h.type]??h.l*.9)/2;
 const x=l-hazardLane(h,t);
 if(h.type==='net')return Math.abs(s-h.s)<h.l/2&&Math.abs(x)<h.w/2;
 if(h.type==='boulder')return Math.hypot(x,s-h.s)<h.w/2+.36;
 if(Math.abs(s-h.s)>half+.38)return false;
 if(h.type==='sluice')return Math.abs(x)>h.w/2-.34;
 if(Math.abs(x)>=h.w/2+.23)return false;
 if(h.type==='barrel')return Math.min(Math.abs(x),Math.abs(Math.abs(x)-(h.w-.60)/2))<.55;
 if(h.type==='rock')return Math.min(Math.abs(x),Math.abs(Math.abs(x)-(h.w-.55)/2))<.68;
 return true;
}
export function surfaceY(c,s,l){
 const base=center(c,s).y;
 for(const h of c.hazards){
   if(h.type==='net'&&obstacleAt(h,s,l,0))return base+netY(h,s);
   if(h.type!=='ramp'||s<h.s-h.l||s>h.s||Math.abs(l-h.x)>h.w/2)continue;
   return base+(s-(h.s-h.l))/h.l*(h.rise??1.16);
 }
 return base;
}
function newRider(i){
 return {index:i,s:-1-(i%2)*1.3,l:[0,-2.15,2.25,4.01][i%4],speed:0,vl:0,y:0,vy:0,air:false,pitch:0,crash:0,tuck:0,spin:0,roll:0,steer:0,wheel:0,crank:0,jumpDown:false,boost:0,slow:0,finishTime:null,airFinish:false,faults:0,jumps:0,clears:0,passed:new Set(),checkpoint:0,splits:[],notice:'',noticeUntil:0,maxSpeed:0};
}
export function makeRace(course=COURSES[0],level='club',size=RIDERS.length,bikeIds=[]){
 const state={course,level:Object.hasOwn(DIFFICULTIES,level)?level:'club',clock:-3,phase:'staging',riders:Array.from({length:size},(_,i)=>newRider(i)),doneAt:null};
 for(const r of state.riders){
   // Rally builds its city simulator here and reads the same frame on resets.
   r.bike=validBike(bikeIds[r.index])?bikeIds[r.index]:0;
   if(course.street)startCity(r,[0,-1.55,1.55,3.1][r.index%4]);
   else{
     r.y=surfaceY(course,r.s,r.l);
     if(course.downhill)r.pitch=pointAt(course,r.s).pitch;
   }
 }
 return state;
}
export function positions(state){
 return (state.entries?state.entries.map(i=>state.riders[i]):[...state.riders]).sort((a,b)=>
  a.finishTime!==null&&b.finishTime!==null?a.finishTime-b.finishTime||a.index-b.index:
  a.finishTime!==null?-1:b.finishTime!==null?1:b.s-a.s||a.index-b.index);
}
export function raceEnded(s){return s.phase==='results';}
function feedback(r,clock,label){r.notice=label;r.noticeUntil=clock+1.2;}
export function nextThreat(c,r,time){
 return c.hazards.find(h=>h.type!=='detour'&&h.type!=='net'&&h.s+h.l/2>=r.s+.15&&h.s-r.s<30&&!r.passed.has(h))??null;
}
function steerBot(state,r){
 if(state.course.downhill)return downhillPilot(state,r);
 const c=state.course, prof=RIDERS[r.index], diff=DIFFICULTIES[state.level], t=state.clock;
 let target=prof.lane*.7+Math.sin(r.s*.028+r.index*2)*1.45;
 let jump=false, brake=false;
 const h=nextThreat(c,r,t), dist=h?h.s-r.s:Infinity;
 if(h && t>.25){
   // Plan for both ends of a moving obstacle, especially long carts.
   const eta=t+Math.max(0,dist)/Math.max(4,r.speed);
   const reach=h.amp?((depth[h.type]??h.l*.9)/2+.38)/Math.max(5,r.speed):0;
   const entry=hazardLane(h,eta-reach),exit=hazardLane(h,eta+reach);
   const lane=(entry+exit)*.5,span=h.w/2+Math.abs(exit-entry)*.5;
   // Different lines: Max favors clean ground, Ava takes kickers, Eli cuts late.
   if(h.type==='sluice'){
     // Aim through the moving aperture at wheel arrival, leaving room for
     // two bikes to pass without both targeting the exact centre.
     target=clamp(lane+prof.lane*.21,-c.half+.8,c.half-.8);
   }else if(h.type==='boulder'||h.type==='cart'&&c.wild){
     const pad=span+.94,edge=c.half-.75;
     if(dist<23){
       if(!r.dodge||r.dodge.h!==h){
         const side=lane>0?-1:1;
         r.dodge={h,side};
       }
       const side=Math.abs(lane)>edge-pad? -Math.sign(lane):r.dodge.side;
       target=clamp(lane+side*pad,-edge,edge);
     }
   }else if(h.type==='ramp'&&h.vault){
     target=r.index===1&&state.level!=='fast'?-Math.sign(h.x)*3.68:h.x+prof.lane*.22;
     // At the second furnace jump a rider may still be in the air on the
     // opposite side. Commit to the green deck if there isn't time to cross.
     if(h.precision&&dist<16&&Math.sign(h.x)*r.l<-.6)target=-Math.sign(h.x)*3.68;
   }else if((h.type==='boost'||(h.type==='ramp'&&r.index===2))&&dist<22){
     target=mix(target,lane,clamp((24-dist)/11,0,1));
   }else if(h.type==='mud'||h.type==='cart'||h.type==='gate'||h.type==='rock'||h.type==='barrel'||h.type==='cones'||h.type==='beam'){
     const risky=Math.abs(target-lane)<span+.85||Math.abs(r.l-lane)<span+.6;
     const left=lane-span-.83,right=lane+span+.83;
     const edge=c.half-.68;
     const approach=19*prof.skill/diff.reaction;
     // A committed hop avoids cutting across the bypass lane at the last moment.
     const vault=h.type==='beam'&&(!h.fork||r.index===2||state.level==='fast'&&r.index===3);
     if(vault&&dist<approach)target=clamp(lane,-edge+.3,edge-.3);
     else if(risky&&dist<approach){
       if(left < -edge && right > edge){
         target=clamp(target,-edge,edge);
       }else{
         if(left< -edge)target=right;
         else if(right>edge)target=left;
         else target=Math.abs(left-r.l)<Math.abs(right-r.l)?left:right;
       }
     }
     const lead=r.speed*(h.type==='beam'?.34:.39)+(depth[h.type]??h.l)*.18;
     if(clearHeight[h.type]!==undefined && !r.air && Math.abs(r.l-lane)<h.w/2+.45 && dist<lead && dist>1.6)
       jump=vault||state.level==='fast'||Math.sin(h.s*1.21+r.index*4.91)<prof.skill*1.5-.47;
   }
 }
 // Set up an overtake while there is still space. Never follow the
 // passing line into an obstacle or dodge an empty multiplayer seat.
 const clear=dist>14&&!r.air;
 if(clear&&r.passUntil>t)target=r.passLine;
 for(const other of state.riders){
   if(other===r||other.finishTime!==null||state.entries&&!state.entries.includes(other.index))continue;
   const gap=other.s-r.s;
   if(clear&&!(r.passUntil>t)&&gap>1.6&&gap<7&&r.speed>other.speed+.55&&Math.abs(other.l-r.l)<1.3){
     const side=other.l>0?-1:1;
     r.passUntil=t+.78;target=r.passLine=clamp(other.l+side*1.9,-c.half+1,c.half-1);
   }
   if(Math.abs(gap)>2.1||Math.abs(other.l-r.l)>.72)continue;
   const side=Math.abs(other.l-r.l)<.06?(r.index%2?1:-1):Math.sign(r.l-other.l);
   target=clamp(target+side*.74,-c.half+.59,c.half-.59);
 }
 const turn=clamp((target-r.l)*1.75-r.vl*.20,-1,1);
 const curvature=Math.abs(pointAt(c,r.s+12).a-pointAt(c,r.s).a);
 if(state.level==='rookie'&&curvature>.42&&r.speed>13.5)brake=true;
 return {go:true,turn,jump,brake};
}
function tickRider(state,r,k,d){
 const c=state.course, now=state.clock, prof=RIDERS[r.index], diff=DIFFICULTIES[state.level];
 if(r.finishTime!==null){
   r.speed=follow(r.speed,0,d,1.9);r.s=Math.min(c.length+13,r.s+r.speed*d);
   const deck=surfaceY(c,r.s,r.l);
   if(r.air){
     r.vy-=14.3*d;r.y+=r.vy*d;
     if(r.y<deck){r.air=false;r.y=deck;r.vy=0;r.compression=1;}
   }else{r.y=deck;r.compression=Math.max(0,(r.compression??0)-d*4);}
   r.pitch=follow(r.pitch,0,d,8);
   r.wheel+=r.speed*d/.319;return;
 }
 const stopped=r.speed<.01, prevS=r.s, prevL=r.l, prevAir=r.air;
 const turn=clamp(k.turn??(+!!k.left-+!!k.right),-1,1);
 r.beforeS=prevS;
 const tech=c.technical;
 const pressed=!!k.jump&&!r.jumpDown;r.jumpDown=!!k.jump;
 if(tech)r.hopBuffer=pressed?.12:Math.max(0,(r.hopBuffer||0)-d);
 let wantHop=tech?r.hopBuffer>0:pressed;
 const prevGround=surfaceY(c,prevS,prevL), road=pointAt(c,prevS,prevL),slope=road.pitch;
 const curve=pointAt(c,prevS+3,prevL).a-pointAt(c,prevS-2,prevL).a;
 const hill=c.downhill,half=hill?streetWidth(prevS,c):c.half;
 r.boost=Math.max(0,r.boost-d);r.slow=Math.max(0,r.slow-d);r.crash=Math.max(0,r.crash-d);
 const human=state.humans?state.humans.includes(r.index):r.index===0;
 const difficulty=human?1:diff.scale*prof.pace;
 const bike=raceBikes[r.bike??0];
 const pedal=bike.drive*(1+(bike.highGear-1)*clamp((r.speed-3)/13,0,1));
 const bend=tech&&cornerAt(prevS,c);
 const load=tech?cornerLoad(r,bend,d,bike.slide):0;
 // Keep the same downhill terminal speed and automatic kicker trajectories.
 // Gearing affects the run-up, not the minimum jump needed to cross a gap.
 const cap=hill?(29.4+(tech&&r.sling>0?1.4:0))*difficulty:(17.1+(bike.max-19)+(r.boost>0?3.4:0))*difficulty;
 const mud=c.hazards.some(h=>h.type==='mud'&&Math.abs(prevS-h.s)<h.l/2&&Math.abs(prevL-h.x)<h.w/2)&&!r.air;
 const detour=c.hazards.some(h=>h.type==='detour'&&Math.abs(prevS-h.s)<h.l/2&&Math.abs(prevL-h.x)<h.w/2)&&!r.air;
 const shoulder=Math.abs(prevL)>half-.76;
 let accel=(k.go&&!k.brake?(r.air?3.3:9.65*pedal)*difficulty:0)-(.67+.093*r.speed)*bike.drag-Math.sin(slope)*8.8;
 if(hill){
   // Gravity still works when coasting. Above spin-out speed the legs
   // contribute very little. A launch preserves the approach velocity.
   const v=r.speed,steps=stairsAt(prevS,c),island=forkAt(prevS,c);
   const pedals=k.go&&!k.brake?10.8*pedal*difficulty*clamp(1-v*v/660,.06,1):0;
   accel=r.air?-.22:pedals-(.35+.0036*v*v)*bike.drag-10.7*Math.sin(slope);
   if(!r.air&&island&&prevL*island.fast<0)accel-=(island.bow?.006:island.gap?.008:.010)*v*v;
   if(!r.air&&r.boost>0)accel+=3;
   if(!r.air&&steps){
     accel-=.027*v*v/Math.sqrt(bike.damping);
     r.compression=.18+.18*Math.sin(prevS*11);
     if(prevS-steps.s<.28)feedback(r,now,'STAIRS');
   }
   if(!r.air&&shoulder)accel-=v*.28;
   if(tech){
     if(!r.air){
       accel-=r.slide*(10+v*.76)+load*Math.max(0,v-16)*.22;
       if(k.go&&!k.brake&&!r.crash)accel+=(r.tow||0)*2.2+(r.sling>0?5:0);
     }
     if(k.brake||r.crash){r.draft=0;r.sling=0;r.tow=0}
     r.dive=follow(r.dive||0,k.brake&&!r.air?Math.min(1,v/12):0,d,10);
   }else if(!r.air&&Math.abs(curve)>.10)accel-=Math.max(0,v-17)*Math.abs(curve)*2;
 }else if(shoulder)accel-=r.speed*.38;
 if(mud)accel-=r.speed*.72;if(detour)accel-=6.1+Math.max(0,r.speed-12)*2.6;
 if(r.crash>0)accel-=7;if(r.slow>0)accel-=2.1;
 if(k.brake)accel-=r.air?(tech?0:3.5):(tech?17.3:15.5)*bike.brakes;
 r.speed=clamp(r.speed+accel*d,0,cap);
 let drift=hill?clamp(curve*r.speed*r.speed*.063,-12,12)*(k.brake?.54:1):curve*r.speed*.20*(c.theme==='pines'?1.3:1)*(r.air?.62:1);
 if(tech)drift=drift*(r.air?.32:.66)+(bend?bend[1]*load*r.slide*9:0);
 const lateral=turn*(r.air?3.55:bike.agility*(mud?4.55:5.1+Math.min(2.45,r.speed*.15)))-drift;
 r.vl=follow(r.vl,stopped?0:lateral,d,r.air?3.5:(tech?9.2-r.slide*5.6:7.6)*(bike.response/17));
 r.s+=r.speed*d/road.distanceScale*(hill?Math.cos(slope)/clamp(1-r.l*curve/(5*road.distanceScale),.82,1.2):1);
 if(bend&&r.lastApex!==bend[0]&&prevS<bend[0]&&r.s>=bend[0]&&!r.air&&!r.crash&&r.slide<.22&&
    r.l*bend[1]>.55&&r.speed>=bend[2]-3&&r.speed<bend[2]+2.1){
   r.lastApex=bend[0];r.apexes=(r.apexes||0)+1;
   r.boost=Math.max(r.boost,.72);
   feedback(r,now,'CLEAN APEX');
 }
 const edge=hill?streetWidth(r.s,c)-.4:c.half-.22;
 r.l=clamp(r.l+r.vl*d,-edge,edge);
 if(hill){
   const locked=keepLane(r.s,r.l,prevL,c);
   if(locked!==r.l){
     if((!forkAt(prevS,c)||Math.abs(r.vl)>3.2)&&now>(r.wallUntil??0)){
       r.faults++;r.speed*=.72;r.wallUntil=now+.85;
       feedback(r,now,'DIVIDER CLIP');
     }
     r.l=locked;r.vl=0;
   }
 }
 if(Math.abs(r.l)>=edge-.001){
   if(hill&&r.vl*r.l>0){
     if(Math.abs(r.vl)>3.2&&now>(r.wallUntil??0)){
       r.faults++;r.speed*=tech?clamp(.93-.044*Math.abs(r.vl),.52,.78):.67;r.slow=.32;r.wallUntil=now+.82;
       r.crash=.13;feedback(r,now,'WALL CLIP');
     }
     r.vl*=-.2;
   }else r.vl*=.64;
 }
 // Enter only from the flush toe, or from above. Slide along the side
 // instead of snapping from flat road onto an elevated ramp.
 let ground=surfaceY(c,r.s,r.l);
 if(ground>r.y+.18){
   const face=c.hazards.find(h=>h.type==='ramp'&&prevS>=h.s-h.l&&r.s<=h.s&&Math.abs(prevL-h.x)>h.w/2);
   // The sides of a sagging net meet a raised side deck. Stay inside
   // until the exit is level instead of popping up through the edge.
   const net=c.wild&&c.hazards.find(h=>h.type==='net'&&obstacleAt(h,prevS,prevL,0)&&!obstacleAt(h,r.s,r.l,0));
   if(net){
     r.l=prevL;r.vl=0;ground=surfaceY(c,r.s,r.l);
   }else if(face){
     r.l=face.x+Math.sign(prevL-face.x)*(face.w/2+.005);
     r.vl=0;ground=surfaceY(c,r.s,r.l);
   }
 }
 if(!r.air&&prevGround-ground>.22&&!c.hazards.some(h=>h.type==='ramp'&&prevS<h.s&&r.s>=h.s&&Math.abs(r.l-h.x)<=h.w/2)){
   r.air=true;r.vy=0;
 }
 const ramp=c.hazards.find(h=>h.type==='ramp'&&prevS<h.s&&r.s>=h.s&&Math.abs(r.l-h.x)<=h.w/2);
 // Save a well-timed hop on the ramp face for the lip. A plain roll-on
 // still launches automatically, including the 22 m crossing.
 if(tech&&wantHop&&!r.air&&!ramp&&c.hazards.some(h=>h.type==='ramp'&&h.s>prevS&&h.s-prevS<r.speed*.16&&Math.abs(r.l-h.x)<h.w/2)){
   r.popUntil=now+.21;r.hopBuffer=0;wantHop=false;
 }
 if(!r.air&&(wantHop||ramp)&&r.speed>2.3&&r.crash<=0){
   r.air=true;
   const pop=tech&&ramp&&(wantHop||r.popUntil>=now);
   if(tech){r.hopBuffer=0;r.popUntil=-1;r.flightFaults=r.faults}
   if(ramp&&!hill){r.boost=Math.max(.7,r.boost);r.speed=Math.min(20.5,r.speed+1.35)}
   const hop=(hill?5.75:5.45+r.speed*.047)*bike.hop;
   if(hill)r.vy=r.speed*Math.sin(slope)+(ramp?4.55+r.speed*.12+(ramp.kick??0):hop);
   else r.vy=ramp?5.25+r.speed*.095:hop;
   r.y=prevGround;r.jumps++;r.tuck=.16;
   if(hill&&ramp)r.takeoff=ramp.s;
   if(pop)r.vy+=1.05*bike.hop;
   if(ramp&&(r.index===0||tech))feedback(r,now,pop?'LIP POP':'KICKER');
 }
 if(r.air){
   r.vy-=14.3*d;r.y+=r.vy*d;
   const pitch=clamp(r.vy*.029,-.25,.27);
   r.pitch=tech?follow(r.pitch,pitch-(k.brake?.09:0),d,15):pitch;
   if(r.vy<=0&&r.y<=ground){
     const impact=-r.vy+r.speed*Math.sin(slope);
     r.air=false;r.y=ground;r.vy=0;r.compression=tech?clamp(impact*.115,.32,1):1;
     if(r.takeoff!=null){
       const flight=c.steps.find(f=>f.s===r.takeoff);
       if(flight&&r.s>=flight.s+flight.span){
         const meters=Math.round(r.s-r.takeoff);
         if(tech&&(Math.abs(r.vl)>2.8||r.flightFaults!==r.faults||shoulder)){
           r.speed*=.89;feedback(r,now,'WIDE LANDING');
         }else{
           r.clears++;
           if(tech){r.speed=Math.min(cap,r.speed+1.15);r.boost=Math.max(r.boost,.45)}
           feedback(r,now,meters+' M  ·  CLEAN LANDING');
         }
       }
       r.takeoff=null;
     }
   }
 }else{
   r.y=ground;
   r.pitch=follow(r.pitch,clamp(Math.atan2(ground-prevGround,Math.max(.01,r.s-prevS)),-.34,.34)-(tech?r.dive*.067:0),d,10);
 }
 r.tuck=follow(r.tuck,r.air?clamp(.42+r.vy*.041,.2,.76):0,d,10);
 r.compression=Math.max(0,(r.compression??0)-d*4.0);
 const lean=tech&&bend&&!r.air?bend[1]*load*clamp(r.speed/22,0,1)*.31:0;
 r.steer=follow(r.steer,.25*turn,d,tech?15:10);
 const roll=turn*(tech?.23:.29)+curve*.16+lean+(r.crash?-.22:0);
 r.roll=follow(r.roll,tech?clamp(roll,-.62,.62):roll,d,9);
 r.crank+=k.go&&!k.brake&&!r.air&&r.speed>.3?d*Math.min(9,2.4+r.speed*.38)*bike.cadence:0;
 r.wheel+=r.speed*d/.319;r.maxSpeed=Math.max(r.maxSpeed,r.speed);
 for(const h of c.hazards){
   if(h.type==='mud'||h.type==='ramp'||h.type==='detour'||r.passed.has(h))continue;
   if(h.type==='boost'){
     if(!r.air&&Math.abs(r.s-h.s)<h.l/2&&Math.abs(r.l-h.x)<h.w/2){
       r.passed.add(h);r.boost=h.target?1.12:1.75;r.speed=Math.min(h.target?cap:cap+3.4,r.speed+3.1);
       if(!r.index||h.target)feedback(r,now,h.target?'SPEED STRIP':'BOOST');
     }
     continue;
   }
   if(h.type==='net'){
     if(obstacleAt(h,r.s,r.l,now)&&!r.air){
       r.passed.add(h);r.speed*=.40;r.slow=1;r.faults++;
       feedback(r,now,'CAUGHT BY NET');
     }else if(r.s>=h.s+h.l/2){
       r.passed.add(h);
       if(r.net===h&&r.air&&Math.abs(r.l-h.x)<h.w/2){
         r.clears++;r.boost=Math.max(1.15,r.boost);r.speed=Math.min(hill?cap:20.5,r.speed+2.1);
         feedback(r,now,'GAP CLEARED');
       }
       r.net=null;
     }else if(r.air&&prevS<=h.s-h.l/2&&r.s>=h.s-h.l/2&&Math.abs(r.l-h.x)<h.w/2)r.net=h;
     continue;
   }
   const end=h.s+(depth[h.type]??h.l*.9)/2+.38;
   if(prevS>end||r.s<h.s-h.l-1)continue;
   if(obstacleAt(h,r.s,r.l,now)){
     if((r.air||prevAir)&&r.y-center(c,r.s).y>=clearHeight[h.type]){
       r.over=h;continue;
     }
     r.passed.add(h);r.over=null;
     r.faults++;r.speed*=h.type==='cart'?.40:h.type==='gate'?.53:h.type==='cones'?.68:.48;r.crash=.29;r.slow=.58;
     if(!r.index||c.wild||hill)feedback(r,now,h.type==='sluice'?'GATE CLIP':h.type==='boulder'?(c.id==='glacier'?'ICE HIT':'ROCK HIT'):h.type==='cart'?(c.id==='skyline'?'TRAIN CLIP':'CART CLIP'):h.type==='gate'?'GATE CLIP':h.type==='beam'?'HOP THE BEAM':'CLIPPED OBSTACLE');
   }else if(r.s>end){
     r.passed.add(h);
     if(r.over===h){
       r.over=null;r.clears++;r.speed+=.84;r.boost=Math.max(r.boost,.66);
       if(!r.index)feedback(r,now,'CLEAN HOP');
     }
   }
 }
}
function scoreCourse(state,r,oldT){
 const c=state.course,now=state.clock,prevS=r.beforeS;
 while(r.checkpoint<c.checkpoints.length&&r.s>=c.checkpoints[r.checkpoint]){
   r.splits.push(mix(oldT,now,clamp((c.checkpoints[r.checkpoint]-prevS)/Math.max(.00001,r.s-prevS),0,1)));
   r.checkpoint++;
   if(!r.index&&now>r.noticeUntil)feedback(r,now,'SPLIT '+r.checkpoint+'/'+c.checkpoints.length);
 }
 if(r.s>=c.length){
   r.airFinish=r.air&&r.y-surfaceY(c,r.s,r.l)>.4;
   r.finishTime=mix(oldT,now,(c.length-prevS)/Math.max(.00001,r.s-prevS));
   if(!state.humans&&!r.index)state.doneAt=r.finishTime;
 }
}
// Only live entries have solid bikes. Never race against an empty
// multiplayer seat, a recorded ghost or a rider already past the line.
function body(c,r){
 if(c.street){
   const s=r.sim;
   return {x:s.x,y:r.y,z:s.z,a:s.a+.22*s.skid,path:s.a-s.slip,speed:s.speed};
 }
 const p=pointAt(c,r.s,r.l);
 return {...p,y:r.y,path:p.a,a:p.a+clamp(r.vl*.061,-.34,.34),speed:r.speed,vl:r.vl};
}
function pushBike(state,r,p,nx,nz,depth,into,closing){
 const c=state.course;
 const forward=nx*Math.sin(p.path)+nz*Math.cos(p.path);
 const side=nx*Math.cos(p.path)-nz*Math.sin(p.path);
 const impact=Math.min(Math.max(0,into),closing);
 r.roll=brace(r.roll,side);
 // Remove the inward component, keeping tangential motion and steering.
 // Don't accelerate a leader into a hazard when someone rear-ends them.
 r.speed=clamp(r.speed+impact*Math.min(0,forward),0,r.speed);
 if(impact>2.4&&state.clock>=(r.bumpUntil??0)){
   r.bumpUntil=state.clock+.48;
   r.crash=Math.max(r.crash,.12);r.compression=Math.max(r.compression??0,.48);
   r.notice='RIDER BUMP';r.noticeUntil=state.clock+.48;
 }
 if(c.street){
   const s=r.sim;
   s.bank=r.roll;
   if(impact>0)glance(s,nx,nz);
   s.x+=nx*depth;s.z+=nz*depth;s.speed=r.speed;
   s.shock=Math.max(s.shock,r.compression);s.crash=Math.max(s.crash,r.crash);
   collide(s);
   r.x=s.x;r.z=s.z;r.y=s.y+s.z*grade;r.heading=s.a;r.speed=s.speed;
 }else{
   const oldL=r.l,oldS=r.s;
   r.vl+=side*impact;
   const edge=c.downhill?streetWidth(oldS,c)-.4:c.half-.22;
   r.l=clamp(oldL+side*depth,-edge,edge);
   r.s+=Math.min(0,forward)*depth/p.distanceScale;
   if(c.downhill)r.l=keepLane(r.s,r.l,oldL,c);
   const floor=surfaceY(c,r.s,r.l);
   if(floor>r.y+.18){
     r.l=oldL;r.s=oldS;r.vl=0;
   }else if(!r.air)r.y=floor;
 }
}
function separateRiders(state,pack){
 const c=state.course;
 // The simulator substeps at 120 Hz. Even oncoming bikes move less
 // than 34 cm relative to one another per step. Iterate for clusters.
 for(let pass=0;pass<4;pass++){
   let touched=false;
   for(let i=0;i<pack.length;i++)for(let j=i+1;j<pack.length;j++){
     const a=pack[i],b=pack[j];
     if(a.finishTime!==null||b.finishTime!==null)continue;
     if(!c.street&&(Math.abs(a.s-b.s)>4||Math.abs(a.l-b.l)>3))continue;
     if(c.street&&(Math.abs(a.x-b.x)>2||Math.abs(a.z-b.z)>2))continue;
     const pa=body(c,a),pb=body(c,b),hit=bikeContact(pa,pb);
     if(!hit)continue;
     const {nx,nz,depth,va,vb,closing}=hit;
     const ma=Math.max(0,va),mb=Math.max(0,vb),share=ma+mb>.01?ma/(ma+mb):.5;
     if(share>0)pushBike(state,a,pa,nx,nz,depth*share,va,closing);
     if(share<1)pushBike(state,b,pb,-nx,-nz,depth*(1-share),vb,closing);
     touched=true;
   }
   if(!touched)break;
 }
}
export function tickRace(s,input,d){
 if(s.phase==='results')return;
 if(d>1/120){const n=Math.ceil(d*120);for(let i=0;i<n;i++)tickRace(s,input,d/n);return}
 const old=s.clock;s.clock+=d;
 if(s.clock<0)return;
 if(s.phase==='staging')s.phase='racing';
 const dt=Math.min(d,s.clock);
 if(dt<=0)return;
 const t=Math.max(0,old);
 const participating=s.entries?s.entries.map(i=>s.riders[i]):s.riders;
 if(s.course.technical)updateDraft(participating,s.course,dt);
 for(const r of participating){
   const human=s.humans?s.humans.includes(r.index):!r.index;
   const keys=s.humans?(input[r.index]??{brake:true,paused:true}):input;
   if(s.course.street)rideCity(s,r,keys,dt);
   else tickRider(s,r,human?keys:steerBot(s,r),dt);
 }
 separateRiders(s,participating);
 for(const r of participating)if(r.finishTime===null){
   if(s.course.street)scoreCity(s,r);
   else scoreCourse(s,r,t);
 }
 if(s.humans){
   if(s.doneAt===null&&s.humans.every(i=>s.riders[i].finishTime!==null))s.doneAt=s.clock;
   const first=Math.min(...s.humans.map(i=>s.riders[i].finishTime??Infinity));
   const long=s.course.street||s.course.downhill;
   if(s.clock>=(long?210:120)||s.clock-first>=(long?50:s.course.wild?26:16)||(s.doneAt!==null&&(participating.every(r=>r.finishTime!==null)||s.clock-s.doneAt>=5)))s.phase='results';
 }else{
   if(s.doneAt!==null&&(s.riders.every(r=>r.finishTime!==null)||s.clock-s.doneAt>=(s.course.downhill?42:s.course.wild?16:8)))s.phase='results';
 }
}
export function hopCue(c,r,h,t){
 if(!h||h.type!=='beam'||r.air||r.speed<4)return false;
 const dist=h.s-r.s, lane=hazardLane(h,t);
 return Math.abs(r.l-lane)<h.w/2+.5&&dist>=r.speed*.11&&dist<=r.speed*.57+.48;
}
export function raceFormat(value){
 if(value===null||!Number.isFinite(value))return '—';
 const cs=Math.floor(Math.max(0,value)*100+.0000001);
 return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
// Shared sight-reading for the solo HUD, family clients and both split views.
// Predict where moving obstacles will be at the current speed, not where they
// were on the last network frame.
export function wildHint(c,r,h,t){
 if(c.downhill)return descentHint(r,t,c);
 if(!h||!c.wild||r.finishTime!=null)return '';
 const d=h.s-r.s;
 if(d<1||d>Math.max(23,r.speed*1.55))return '';
 const lane=hazardLane(h,t+d/Math.max(6,r.speed));
 const where=x=>x>1?'Left':x< -1?'Right':'Center';
 const mark=' · '+Math.ceil(d)+' m';
 if(h.type==='beam'){
   if(r.air)return '';
   if(hopCue(c,r,h,t))return 'HOP NOW';
   if(h.fork)return 'Hop left or roll right'+mark;
   return 'Hop the bar'+mark;
 }
 if(h.type==='sluice')return 'Opening · '+where(lane)+mark;
 if(h.type==='net')return '';
 if(h.type==='ramp'&&h.vault)return 'Jump '+where(lane).toLowerCase()+' or roll '+where(-lane).toLowerCase();
 if(h.type==='boost')return 'Boost · '+where(lane)+mark;
 if(h.type==='ramp')return (h.finale?'Finish jump':'Jump')+' · '+where(lane)+mark;
 const name={gate:'Gate',rock:'Rocks',boulder:'Boulder',mud:'Mud',cart:c.id==='magma'?'Ore cart':'Freight',cones:'Cones'}[h.type];
 return name+' · '+(lane>0?'Pass right':'Pass left')+mark;
}
