import {launchAt,returnArc,railHeight,rails,rideRail,deck,inPark} from './park.js';
import {raceBikes} from './bikes.js';
import {nearby, createWalkers, walk, traffic, trafficX, moveTraffic, pavement, groundAt, ramps, rampLocal, bikes} from './district.js';
export {groundAt, ramps, lots} from './district.js';
import {clamp, follow} from './presentation.js';
import {awardLine,dropLine,clearStunts,launchTricks,advanceTricks,landTricks} from './stunts.js';
import {freeContact} from './bike-contact.js';
const TAU=Math.PI*2;
export function createState(){
 return {x:0,z:-69,a:0,speed:0,y:0,vy:0,air:false,timeAir:0,peak:0,spin:0,score:0,trick:'',pitch:0,crash:0,jumpWas:false,jumps:0,
  drive:0,cadence:0,load:0,shock:0,rebound:0,bank:0,slip:0,pump:0,buffer:0,
  bell:0,cars:traffic.map((_,i)=>({x:trafficX(i,0),time:0})),clock:0,people:createWalkers(),bike:0,stand:0,lift:0,skid:0,turn:0,impacts:0,braking:false};
}
// Resolve along the shallow face. A scrape retains tangential velocity.
function contact(s,o,x,z,radius,cx=o.x){
 if(s.y>o.h+.12&&o.kind!=='rail')return;
 const dx=x-cx,dz=z-o.z;
 const u=o.w/2+radius-Math.abs(dx),v=o.d/2+radius-Math.abs(dz);
 if(u<=0||v<=0)return;
 return u<v?[Math.sign(dx)||1,0,u]:[0,Math.sign(dz)||1,v];
}
export const recoveryTime=.72;
function wipeout(s,nx=0,nz=0){
 dropLine(s);s.fakie=0;s.nose=0;
 s.bail={nx,nz,side:Math.sign(nx*Math.cos(s.a)-nz*Math.sin(s.a))||1};
 s.crash=recoveryTime;s.speed=0;s.lift=0;s.skid=0;s.slip=0;s.drive=0;s.buffer=0;
 clearStunts(s);
}
function resolve(s,hit,person=false){
 const [nx,nz,depth]=hit;
 s.x+=nx*(depth+.0001);s.z+=nz*(depth+.0001);
 const dx=Math.sin(s.a-s.slip),dz=Math.cos(s.a-s.slip),into=-(dx*nx+dz*nz);
 if(into<=0)return;
 if(into>.78){
   if(s.speed>3){dropLine(s);s.impacts++;s.trick=person?'Pedestrian • steer around':'Bump • steer away';s.crash=.16}
   if(!person&&s.speed*into>=8){
     wipeout(s,nx,nz);s.trick='Steer away and pedal';
   }
   s.speed=0;
 }else{
   s.speed*=Math.sqrt(1-into*into);
   s.a+=Math.sign(nx*dz-nz*dx)*Math.asin(into)-s.slip;
   s.slip=0;s.skid=0;
 }
}
// Distances from the frame origin and horizontal clearances in metres.
// The bars extend beyond the frame. Wheel-to-wheel gaps are smaller than
// the combined radii, even on a narrow diagonal approach.
const probes=[[.63,.32],[.42,.42],[0,.33],[-.61,.32]];
export function collide(s){
 // One fixed step moves the rider at most 19 cm. Recheck after a
 // correction so a second surface or a steering change can't leave a
 // wheel inside the first wall. Never reuse an already displaced probe.
 for(let pass=0;pass<4;pass++){
   let moved=false;
   for(const [axle,radius] of probes){
     const angle=s.a+.22*s.skid+(s.air?s.spin:0);
     const x=s.x+axle*Math.sin(angle),z=s.z+axle*Math.cos(angle);
     let hit,person=false;
     for(const o of nearby(x,z)){
       hit=contact(s,o,x,z,radius);
       if(hit)break;
     }
     if(!hit&&!s.competition)for(const p of s.people){
       if(Math.abs(x-p.x)>.75||Math.abs(z-p.z)>.75)continue;
       hit=contact(s,p,x,z,radius);
       if(hit){person=true;break}
     }
     if(!hit&&s.streetRace)for(const o of s.streetRace){
       hit=contact(s,o,x,z,radius);
       if(hit)break;
     }
     if(!hit&&!s.streetRace&&!s.competition)for(let i=0;i<traffic.length;i++){
       const o=traffic[i];
       if(Math.abs(z-o.z)>o.d/2+radius)continue;
       hit=contact(s,o,x,z,radius,s.cars[i].x);
       if(hit)break;
     }
     // Allow the low entry face, reject crossing the raised sides or back.
     if(!hit)for(const r of s.raceRamps??ramps){
       if(Math.abs(x-r.x)>6||Math.abs(z-r.z)>6)continue;
       const {u,v}=rampLocal(r,x,z);
       const edge=r.w/2+.19-Math.abs(u),back=r.l+.19-v;
       if(edge<=0||back<=0||v<0||s.y+.32>=r.h*Math.min(1,v/r.l))continue;
       const c=Math.cos(r.a),sn=Math.sin(r.a);
       hit=edge<back?[Math.sign(u)*c,-Math.sign(u)*sn,edge]:[sn,c,back];
       break;
     }
     if(!hit&&z>126&&!s.grind)for(const r of rails){
       if(z<r.a||z>r.b||Math.abs(x-r.x)>.42||s.y+.2>=railHeight(r,z))continue;
       if(Math.abs(Math.cos(s.a))>.88&&Math.abs(s.x-r.x)<.53)continue;
       hit=[Math.sign(x-r.x)||1,0,.42-Math.abs(x-r.x)];break;
     }
     if(hit){resolve(s,hit,person);moved=true}
   }
   if(!moved)break;
 }
}
// A rolling tyre bridges the last part of a 12 cm kerb before the axle
// crosses it. Use a short contact patch instead of snapping both wheels.
function axle(x,z,dx,dz,layout){
 const mid=groundAt(x,z,layout);
 if(mid.r||z>96)return mid;
 const fore=pavement(x+.34*dx,z+.34*dz),aft=pavement(x-.34*dx,z-.34*dz);
 if(fore===aft)return mid;
 const side=fore>aft?1:-1;
 // Find the step edge along the heading, even on an oblique crossing.
 let lo=-.34,hi=.34;
 for(let i=0;i<5;i++){
   const t=(lo+hi)*.5;
   if(pavement(x+t*dx,z+t*dz)===fore)hi=t;else lo=t;
 }
 const edge=Math.max(0,side*(lo+hi)*.31);
 mid.h=Math.max(mid.h,.12+Math.sqrt(.32**2-edge**2)-.32);
 return mid;
}
function balance(s,k,d){
 const nose=k.brake&&k.wheelie&&s.speed>2&&!s.air&&!s.grind&&!s.bail;
 s.nose=follow(s.nose||0,nose?1:0,d,12);
 const type=nose?'Nose manual':k.wheelie&&!k.brake?(k.go?'Wheelie':'Manual'):'';
 if(type&&inPark(s)&&s.speed>3&&!s.air&&!s.crash&&!s.grind&&!s.fakie){
   if(type!==s.balanceType){s.balance=0;s.balanceType=type;}
   s.balance+=s.speed*d;
   // One payout per hold, with a minimum distance to prevent tap farming.
   if(s.balance>=5&&!s.balanced){
     s.balanced=true;
     awardLine(s,type,type==='Nose manual'?145:100,1,'balance');
   }
 }else{s.balance=0;s.balanced=false;}
}
// Look ahead along the launch tangent once. Include the opposite kicker,
// not just the flat deck. A steering change can still shorten the flight.
function landingTime(s){
 if(!inPark(s))return Infinity;
 if(s.vert)return s.vert.duration;
 const dx=Math.sin(s.a)*s.speed,dz=Math.cos(s.a)*s.speed;
 const t0=Math.max(0,s.vy/15);
 for(let t=t0;t<3;t+=1/60){
   const y=s.y+t*(s.vy-7.5*(t+1/120));
   if(y<=groundAt(s.x+dx*t,s.z+dz*t,s.raceRamps).h)return t-1/60;
 }
 return Infinity;
}
function advance(s,k,d,peers){
 if(s.linkTime>0){
   if(!s.air&&!s.grind)s.linkTime-=d;
   if(s.linkTime<=0||!inPark(s))dropLine(s);
 }
 if(s.fakie)s.fakie=Math.max(0,s.fakie-d);
 balance(s,k,d);
 s.clock+=d;s.bell=Math.max(0,s.bell-d);
 if(!s.streetRace&&!s.competition){
   moveTraffic(s,d);
   walk(s.people,s,d);
 }
 // Short buffer for a tap just before touchdown. Holding never repeats.
 s.buffer=k.jump&&!s.jumpWas&&!s.bail ? .105:Math.max(0,s.buffer-d);
 s.jumpWas=!!k.jump;
 const jump=s.buffer>0&&!s.air&&!s.bail;
 if(jump)s.buffer=0;
 const spec=(s.streetRace||s.tag||s.competition?raceBikes:bikes)[s.bike],turn=clamp(k.turn??(+!!k.left-+!!k.right),-1,1);
 const speed=s.speed;
 s.turn=follow(s.turn,turn,d,turn?spec.response:23);
 s.braking=!!k.brake&&speed>.15&&!s.air;
 s.skid=follow(s.skid,s.braking&&turn?turn*clamp((speed-4)/4,0,1)*spec.slide:0,d,s.braking?11:7);
 s.slip=follow(s.slip,s.skid*.31,d,12);
 s.stand=follow(s.stand,k.stand||s.air?1:0,d,9);
 // Coasting shifts the hips back into a lower manual. Braking sets the wheel down.
 s.lift=follow(s.lift,k.wheelie&&!k.brake&&!s.air&&speed>2?(k.go?1:spec.manual):0,d,k.brake?17:spec.liftRate);
 const driving=k.go&&!k.brake&&!s.crash&&!s.air;
 s.drive=follow(s.drive,+!!driving,d,driving?18:27);
 if(driving)s.cadence+=(2.4+speed*.36)*spec.cadence*d;
 s.load=follow(s.load,s.braking?1:driving?-.42*(1-speed/21):0,d,12);
 // Finite travel from rider and tyres. Integrate at the same rate as contact.
 s.rebound+=(-220*s.shock-21*spec.damping*s.rebound)*d;
 s.shock=clamp(s.shock+s.rebound*d,-.16,1);
 s.crash=Math.max(0,s.crash-d);
 if(!s.crash)s.bail=null;
 const oldX=s.x,oldZ=s.z,old=groundAt(s.x,s.z,s.raceRamps);
 // Roll back along the contact normal in small, collision-checked steps.
 // The player can turn the bars during recovery.
 if(s.bail&&!s.air&&s.crash<.40&&s.crash>.04){
   const recoil=3.5*d*Math.sin(Math.PI*(s.crash-.04)/.36);
   s.x+=s.bail.nx*recoil;s.z+=s.bail.nz*recoil;
 }
 if(!s.air){
   const stroke=1+(.074+.075*s.stand)*Math.sin(2*s.cadence);
   const gear=1+(spec.highGear-1)*clamp((speed-3)/13,0,1);
   const power=driving?(s.chasing?1.35:1)*s.drive*(10.2+2.55*s.stand)*spec.drive*gear*stroke*(1-.35*(speed/20)**2):0;
   // A pumped suspension rolls through repeated transitions more efficiently.
   const rolling=old.roller?1-(spec.pump-1)*s.stand*.64:1;
   const drag=(.33+.031*speed+.005*speed*speed)*spec.drag*rolling+.9*s.lift/spec.balance;
   const brake=k.brake&&k.wheelie&&s.speed>2?4.3:k.brake?(13.7+2.5*s.load-3.6*Math.abs(s.skid))*spec.brakes:0;
   const yaw=(s.turn*(s.streetRace?2.73-.041*speed:2.46-.063*speed)*spec.agility*(1-.43*s.lift/spec.balance)+s.skid*.92);
   const scrub=Math.abs(yaw)*speed*(.021+.066*Math.abs(s.skid));
   // The gear limits drive. Momentum earned on a descent bleeds off
   // through drag rather than vanishing as soon as the rider sits down.
   const propelled=Math.min(speed+power*d,Math.max(speed,s.chasing?20:spec.max+s.stand));
   s.speed=clamp(propelled-(drag+brake+scrub)*d,0,spec.limit);
   if(!s.grind)s.a+=yaw*d;
   // With a high saddle, ease into the lean and limit sideways head travel.
   const balanceScale=1/(1+spec.rise*.59);
   s.bank=follow(s.bank,clamp(Math.atan(speed*yaw/16)*.51,-.44,.44)*balanceScale,d,10*balanceScale);
 }else{
   s.a+=s.turn*.33*d;
   const spin=+!!k.spinL-+!!k.spinR;
   s.spin+=spin*8.7*spec.spin*d;
   if(inPark(s)){
     s.spin=clamp(s.spin,-TAU*2,TAU*2);
     // Ease a released spin to the nearest half turn inside the catch window.
     const target=Math.round(s.spin/Math.PI)*Math.PI;
     if(!spin&&Math.abs(target-s.spin)<.88)s.spin=follow(s.spin,target,d,18);
   }
 }
 const path=s.a-s.slip;
 if(s.vert)returnArc(s);
 else{s.x+=Math.sin(path)*s.speed*d;s.z+=Math.cos(path)*s.speed*d;}
 const impacts=s.impacts;
 freeContact(s,peers);
 collide(s);
 if(s.air&&s.impacts!==impacts)s.stuntHit=true;
 const g=groundAt(s.x,s.z,s.raceRamps);
 const offRail=jump&&!!s.grind;
 rideRail(s,oldZ,jump);
 if(s.grind)g.h=railHeight(s.grind,s.z);
 const parkLaunch=!s.air&&launchAt(s,old,g,k.go,oldZ,oldX);
 // Convert change in elevation into rolling speed. Do not charge a lip drop
 // as downhill acceleration. Standing loads a dip and pumps the transition.
 if(!s.air&&!s.grind&&!s.bail&&(old.roller||g.roller||old.spine||g.spine||old.pocket||g.pocket||old.kicker||g.kicker||old.bank||g.bank||g.r||s.z>96&&s.z<114)){
   const descent=old.h-g.h;
   if(descent>0)s.pump=Math.min(1,s.pump+descent*s.stand*.72);
   if(descent<0)s.pump=Math.max(0,s.pump+descent*.24);
   if(descent!==0){
     const gravity=descent>0?8.4+(g.roller?5:2)*s.stand*spec.pump:8.4-3*s.pump*spec.pump;
     // Near rest use a force step. The energy formula alone pins a
     // standing start to a steep slope when the first stroke is small.
     const v=s.speed;
     s.speed=v<1&&descent<0?Math.max(0,v+gravity*descent/Math.max(.001,v)):
       Math.min(spec.limit,Math.sqrt(Math.max(0,v*v+2*gravity*descent)));
   }
   s.pump=Math.max(0,s.pump-.12*d);
 }
 const lip=old.r&&!g.r&&rampLocal(old.r,s.x,s.z).v>old.r.l-.001;
 const launch=lip&&s.speed>4&&Math.cos(s.a-old.r.a)>.58;
 if(!s.air&&!s.bail&&(jump||launch||parkLaunch||old.h-g.h>.24)){
   s.fakie=0;s.air=true;s.timeAir=0;s.spin=0;s.y=offRail?s.y:parkLaunch?.vert?parkLaunch.base:old.h;s.peak=s.y;
   s.airBase=inPark(s)?Math.min(s.y,deck):0;
   s.vy=parkLaunch?parkLaunch.vy:launch?4+s.speed*.25+old.r.h*.35+s.stand*.36+(jump?.75:0):jump?(5.3+s.speed*.055+s.stand*.34)*spec.hop:0;
   // The Rally's shallow kickers send a flat-out rider into the far end
   // of the landing zone. A deliberate lip hop still gives extra airtime.
   if(s.streetRace)s.launchedFrom=launch?old.r:null;
   if(launch&&old.r.rally&&!jump)s.vy=Math.min(8,s.vy);
   s.trick='';s.jumps++;
   s.promenadeLaunch=launch&&old.r.promenade;
   if(parkLaunch?.vert)s.vert={pocket:parkLaunch.pocket,x:s.x,z:s.z,a:s.a,duration:2*s.vy/15-d};
   s.endAir=landingTime(s);
   launchTricks(s,15,parkLaunch?parkLaunch.base:launch?0:null);
 }
 if(s.air){
   advanceTricks(s,d);
   s.timeAir+=d;s.vy-=15*d;s.y+=s.vy*d;s.peak=Math.max(s.peak,s.y);
   s.pitch=follow(s.pitch,clamp(s.vy*.032,-.27,.27),d,13);
   if(s.vy<0&&s.y<=g.h){
     if(s.vert){s.timeAir=s.vert.duration;returnArc(s);s.vert=null}
     const angle=Math.abs(s.spin),park=inPark(s);
     const spins=park?Math.round(angle/Math.PI)*.5:Math.round(angle/TAU);
     const stunt=landTricks(s,spins);
     if(stunt.failed||angle>(park?1.1:1.7)&&Math.abs(angle-spins*TAU)>(park?.88:1.18)){
       dropLine(s);
       if(!s.bail){
         s.trick='Sketchy landing';s.impacts++;
         if(s.speed>=8)wipeout(s);
         else{s.speed*=.28;s.crash=.25}
       }
     }
     else{
       const p=Math.round(35+s.timeAir*100+Math.max(0,s.peak-s.airBase)*16+spins*250+stunt.bonus);
       if(s.jam&&((!s.fromRamp&&!stunt.bonus)||s.speed<3))s.trick='Ride a ramp or add a trick';
       else{
         if(park&&spins%1){s.fakie=.63;s.spinDir=Math.sign(s.spin);}
         s.lastMoves=stunt.ids;
         if(s.promenadeLaunch)s.promenade=true;
         s.lastSpin=spins;
         awardLine(s,stunt.label||'Clean landing',p,stunt.count,'air');
       }
     }
     s.rebound=clamp(-s.vy*2.8,0,32)*(1-.24*s.stand);
     s.air=false;s.y=g.h;s.vy=0;s.spin=0;
     if(inPark(s)){
       const dx=.62*Math.sin(s.a),dz=.62*Math.cos(s.a);
       s.pitch=Math.atan2(groundAt(s.x+dx,s.z+dz).h-groundAt(s.x-dx,s.z-dz).h,1.24);
     }else s.pitch=0;
   }
 }else{
   const dx=.62*Math.sin(s.a),dz=.62*Math.cos(s.a);
   const front=axle(s.x+dx,s.z+dz,dx,dz,s.raceRamps),rear=axle(s.x-dx,s.z-dz,dx,dz,s.raceRamps);
   const leading=g.r&&!front.r&&rampLocal(g.r,s.x+dx,s.z+dz).v>g.r.l?g.h+(g.h-rear.h):front.h;
   if(!g.r&&!s.grind&&s.z<96&&Math.abs(g.h-old.h)>.07)s.rebound+=2.5;
   // Small kerbs load one tyre at a time. Neither axle should pop up a
   // whole pavement height when only the frame centre crosses its edge.
   const slope=Math.atan2(leading-rear.h,1.24);
   const lift=s.lift*spec.liftAngle;
   s.pitch=(s.grind?Math.atan2(railHeight(s.grind,s.z+dz)-railHeight(s.grind,s.z-dz),1.24):s.z>96?clamp(slope,-.78,.78):clamp(slope,-.28,.33))+lift-s.nose*.38;
   s.y=(s.grind||s.z>96?Math.max(g.h,(leading+rear.h)*.5):(leading+rear.h)*.5)+Math.sin(lift+s.nose*.38)*.61;
 }
}
export function step(s,k,dt,peers){
 const n=Math.ceil(dt*120);
 for(let i=0;i<n;i++)advance(s,k,dt/n,peers);
}
