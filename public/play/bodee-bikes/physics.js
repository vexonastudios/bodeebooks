import {launchAt,returnArc,railHeight,rails,rideRail,deck,inPark} from './park.js';
import {nearby, createWalkers, walk, traffic, trafficX, groundAt, ramps, rampLocal, bikes} from './district.js';
export {groundAt, ramps, lots} from './district.js';
import {clamp, follow} from './presentation.js';
import {clearStunts,launchTricks,advanceTricks,landTricks} from './stunts.js';
const TAU=Math.PI*2;
export function createState(){
 return {x:0,z:-69,a:0,speed:0,y:0,vy:0,air:false,timeAir:0,peak:0,spin:0,score:0,trick:'',pitch:0,crash:0,jumpWas:false,jumps:0,
  clock:0,people:createWalkers(),bike:0,stand:0,lift:0,skid:0,turn:0,impacts:0,braking:false};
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
 s.bail={nx,nz,side:Math.sign(nx*Math.cos(s.a)-nz*Math.sin(s.a))||1};
 s.crash=recoveryTime;s.speed=0;s.lift=0;s.skid=0;
 clearStunts(s);
}
function resolve(s,hit,person=false){
 const [nx,nz,depth]=hit;
 s.x+=nx*(depth+.0001);s.z+=nz*(depth+.0001);
 const dx=Math.sin(s.a),dz=Math.cos(s.a),into=-(dx*nx+dz*nz);
 if(into<=0)return;
 if(into>.78){
   if(s.speed>3){s.impacts++;s.trick=person?'Pedestrian • steer around':'Bump • steer away';s.crash=.16}
   if(!person&&s.speed*into>=8){
     wipeout(s,nx,nz);s.trick='Steer away and pedal';
   }
   s.speed=0;
 }else{
   s.speed*=Math.sqrt(1-into*into);
   s.a+=Math.sign(nx*dz-nz*dx)*Math.asin(into);
 }
}
// Distances from the frame origin and horizontal clearances in metres.
// The bars extend beyond the frame. Wheel-to-wheel gaps are smaller than
// the combined radii, even on a narrow diagonal approach.
const probes=[[.63,.32],[.42,.42],[0,.33],[-.61,.32]];
function collide(s){
 // One fixed step moves the rider at most 17 cm. Recheck after a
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
     if(!hit)for(const p of s.people){
       if(Math.abs(x-p.x)>.75||Math.abs(z-p.z)>.75)continue;
       hit=contact(s,p,x,z,radius);
       if(hit){person=true;break}
     }
     if(!hit)for(let i=0;i<traffic.length;i++){
       const o=traffic[i];
       if(Math.abs(z-o.z)>1.32)continue;
       hit=contact(s,o,x,z,radius,trafficX(i,s.clock));
       if(hit)break;
     }
     // Allow the low entry face, reject crossing the raised sides or back.
     if(!hit)for(const r of ramps){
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
function advance(s,k,d){
 s.clock+=d;
 walk(s.people,s,d);
 const jump=k.jump&&!s.jumpWas&&!s.bail;s.jumpWas=!!k.jump;
 const spec=bikes[s.bike],turn=+!!k.left-+!!k.right;
 s.turn=follow(s.turn,turn,d,turn?14:19);
 s.braking=!!k.brake&&s.speed>1&&!s.air;
 s.skid=follow(s.skid,s.braking&&turn&&s.speed>6?turn:0,d,9);
 s.stand=follow(s.stand,k.stand||s.air?1:0,d,8);
 s.lift=follow(s.lift,k.wheelie&&!k.brake&&!s.air&&s.speed>2?1:0,d,6);
 s.crash=Math.max(0,s.crash-d);
 if(!s.crash)s.bail=null;
 const oldZ=s.z,old=groundAt(s.x,s.z);
 // Roll back along the contact normal in small, collision-checked steps.
 // The player can turn the bars during recovery.
 if(s.bail&&!s.air&&s.crash<.40&&s.crash>.04){
   const recoil=3.5*d*Math.sin(Math.PI*(s.crash-.04)/.36);
   s.x+=s.bail.nx*recoil;s.z+=s.bail.nz*recoil;
 }
 if(!s.air){
   const power=k.go&&!k.brake&&!s.crash?(9.75+2*s.stand)*spec.drive:0;
   s.speed=clamp(s.speed+(power-.44-.064*s.speed-.004*s.speed*s.speed-1.15*s.lift-(k.brake?17:0))*d,0,19+s.stand);
   if(!s.grind)s.a+=(s.turn*(2.45-.063*s.speed)*(1-.44*s.lift)+s.skid*.87)*d;
 }else{
   s.a+=s.turn*.33*d;s.spin+=(+!!k.spinL-+!!k.spinR)*8.7*d;
 }
 const path=s.a-.32*s.skid;
 if(s.vert)returnArc(s);
 else{s.x+=Math.sin(path)*s.speed*d;s.z+=Math.cos(path)*s.speed*d;}
 const impacts=s.impacts;
 collide(s);
 if(s.air&&s.impacts!==impacts)s.stuntHit=true;
 const g=groundAt(s.x,s.z);
 const offRail=jump&&!!s.grind;
 rideRail(s,oldZ,jump);
 if(s.grind)g.h=railHeight(s.grind,s.z);
 const parkLaunch=!s.air&&launchAt(s,old,g,k.go,oldZ);
 if(!s.air&&(old.pocket||g.pocket))s.speed=clamp(s.speed+6*(old.h-g.h)/Math.max(1,s.speed),0,20);
 const lip=old.r&&!g.r&&rampLocal(old.r,s.x,s.z).v>old.r.l-.001;
 const launch=lip&&s.speed>4&&Math.cos(s.a-old.r.a)>.58;
 if(!s.air&&(jump||launch||parkLaunch||old.h-g.h>.24)){
   s.air=true;s.timeAir=0;s.spin=0;s.y=offRail?s.y:parkLaunch?.vert?parkLaunch.base:old.h;s.peak=s.y;
   s.airBase=inPark(s)?Math.min(s.y,deck):0;
   s.vy=parkLaunch?parkLaunch.vy:launch?4+s.speed*.25+old.r.h*.35:jump?(5.3+s.speed*.055)*spec.hop:0;
   s.trick='';s.jumps++;
   if(parkLaunch?.vert)s.vert={pocket:parkLaunch.pocket,x:s.x,z:s.z,a:s.a,duration:2*s.vy/15-d};
   launchTricks(s,15,parkLaunch?deck:launch?0:null);
 }
 if(s.air){
   advanceTricks(s,d);
   s.timeAir+=d;s.vy-=15*d;s.y+=s.vy*d;s.peak=Math.max(s.peak,s.y);
   s.pitch=follow(s.pitch,clamp(s.vy*.032,-.27,.27),d,13);
   if(s.vy<0&&s.y<=g.h){
     if(s.vert){s.timeAir=s.vert.duration;returnArc(s);s.vert=null}
     const angle=Math.abs(s.spin),spins=Math.round(angle/TAU);
     const stunt=landTricks(s,spins);
     if(stunt.failed||angle>1.7&&Math.abs(angle-spins*TAU)>1.18){
       if(!s.bail){
         s.trick='Sketchy landing';s.impacts++;
         if(s.speed>=8)wipeout(s);
         else{s.speed*=.28;s.crash=.25}
       }
     }
     else{
       const p=Math.round(35+s.timeAir*100+Math.max(0,s.peak-s.airBase)*16+spins*250+stunt.bonus);
       if(s.jam&&((!s.fromRamp&&!stunt.bonus)||s.speed<3))s.trick='Ride a ramp or add a trick';
       else{s.score+=p;s.trick=(stunt.label||'Clean landing')+'  +'+p;}
     }
     s.air=false;s.y=g.h;s.vy=0;s.spin=0;s.pitch=0;
   }
 }else{
   const dx=.62*Math.sin(s.a),dz=.62*Math.cos(s.a);
   const front=groundAt(s.x+dx,s.z+dz),rear=groundAt(s.x-dx,s.z-dz);
   const leading=g.r&&!front.r?g.h+(g.h-rear.h):front.h;
   const slope=Math.atan2(leading-rear.h,1.24);
   s.pitch=(s.grind?Math.atan2(railHeight(s.grind,s.z+dz)-railHeight(s.grind,s.z-dz),1.24):s.z>96?clamp(slope,-.78,.78):clamp(slope,-.28,.33))+s.lift*.48;
   s.y=Math.max(g.h,(leading+rear.h)*.5)+Math.sin(s.lift*.48)*.61;
 }
}
export function step(s,k,dt){
 const n=Math.ceil(dt*120);
 for(let i=0;i<n;i++)advance(s,k,dt/n);
}
