import {clearStunts,launchTricks,advanceTricks,landTricks} from './stunts.js';
export const roofs=[
 {x:0,a:-96,b:-54,w:22,h:18,rise:1.8,len:8},
 {x:3,a:-43,b:-13,w:20,h:19.1,rise:2.2,len:8},
 {x:-3.5,a:0,b:29,w:19,h:20.4,rise:2.5,len:8},
 {x:4,a:45,b:77,w:20,h:21.2,rise:2.7,len:9},
 {x:0,a:94,b:127,w:23,h:20.4,rise:0,len:0}
];
export const finish=119;
// All air handlers have a marked central bypass.
export const vents=roofs.flatMap((p,i)=>[p.a+8,p.a+14].filter(z=>z<p.b-p.len-2).map(z=>({
 x:p.x+(i%2?6.9:-6.9),z,h:p.h,w:1.55,d:2
})));
const tau=Math.PI*2,dt0=1e-6,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function roofAt(x,z){
 for(let i=0;i<roofs.length;i++){
  const p=roofs[i];if(Math.abs(x-p.x)>p.w/2||z<p.a||z>p.b)continue;
  const ramp=p.rise>0&&Math.abs(x-p.x)<p.w/2-1&&z>=p.b-p.len;
  return {i,h:p.h+(ramp?(z-p.b+p.len)/p.len*p.rise:0),ramp};
 }
 return null;
}
export function makeRoof(){
 return {x:0,z:roofs[0].a+4,y:roofs[0].h,a:0,speed:0,vy:0,air:false,timeAir:0,peak:0,spin:0,score:0,trick:'',pitch:0,crash:0,jumpWas:false,checkpoint:0,falls:0,elapsed:0,done:false,moved:false,respawns:0};
}
export function roofReset(s,count=true){
 clearStunts(s);
 const p=roofs[s.checkpoint];if(count){s.falls++;s.elapsed+=3;}
 Object.assign(s,{x:p.x,z:p.a+3,y:p.h,a:0,speed:0,vy:0,air:false,spin:0,pitch:0,crash:0,jumpWas:false,timeAir:0,peak:0,respawns:s.respawns+1,trick:count?'Back to checkpoint · +3 sec':'Checkpoint restarted'});
}
export function roofStep(s,k,d){
 if(s.done)return;
 if(d>1/120){const n=Math.ceil(d*120);for(let i=0;i<n;i++)roofStep(s,k,d/n);return}
 if(k.go)s.moved=true;if(s.moved)s.elapsed+=d;
 const jump=k.jump&&!s.jumpWas;s.jumpWas=!!k.jump;
 if(s.crash>0){s.crash=Math.max(0,s.crash-d);return;}
 const old=roofAt(s.x,s.z), turn=+!!k.left-+!!k.right;
 if(!s.air){
   s.speed=clamp(s.speed+((k.go?11.1:0)-.5-.057*s.speed-(k.brake?19:0))*d,0,20.2);
   s.a+=turn*Math.min(1,s.speed/2)*(1.74-.045*s.speed)*d;
 }else{
   s.a+=turn*.32*d;
   s.spin+=(+!!k.spinL-+!!k.spinR)*8.4*d;
 }
 let nx=s.x+Math.sin(s.a)*s.speed*d,nz=s.z+Math.cos(s.a)*s.speed*d;
 // A back rail keeps the starting pad forgiving. Other roof edges are open.
 if(nz<roofs[0].a+.25){nz=roofs[0].a+.25;s.speed=0;}
 for(const o of vents){
   if(s.y<o.h-.2||s.y>o.h+.86||Math.abs(nx-o.x)>o.w/2+.23||Math.abs(nz-o.z)>o.d/2+.58)continue;
   if(Math.abs(s.x-o.x)>=o.w/2+.23){nx=s.x;s.a=0;s.speed*=.94}
   else {s.trick='Vent hit • back on route';s.crash=.16;s.speed*=.45;nx=o.x-Math.sign(o.x)*(o.w/2+.26);s.a=0}
 }
 let at=roofAt(nx,nz);
 if(!s.air&&at?.ramp&&at.h>s.y+.23){
   nx=s.x;s.a=0;at=roofAt(nx,nz);
 }
 const lip=!s.air&&old?.ramp&&!at&&s.z>roofs[old.i].b-.38&&Math.cos(s.a)>.62&&s.speed>6;
 if(!s.air&&(jump||lip||!at||s.y-at.h>.28)){
   s.air=true;s.spin=0;s.timeAir=0;s.peak=s.y;s.trick='';
   s.vy=lip?6.35+.205*s.speed:jump?5.55+.035*s.speed:0;
   launchTricks(s,14.4,lip?roofs[old.i+1]?.h:null);
 }
 if(s.air){
   advanceTricks(s,d);
   const oldY=s.y;
   s.vy-=14.4*d;s.y+=s.vy*d;s.peak=Math.max(s.peak,s.y);s.timeAir+=d;s.pitch=clamp(.028*s.vy,-.27,.29);
   if(at&&s.vy<=0&&oldY>=at.h-dt0&&s.y<=at.h){
     const angle=Math.abs(s.spin), n=Math.round(angle/tau);
     const stunt=landTricks(s,n);
     const sloppy=stunt.failed||angle>1.75&&Math.abs(angle-n*tau)>1.18;
     const checkpoint=at.i>s.checkpoint;
     s.checkpoint=Math.max(at.i,s.checkpoint);
     const p=Math.round(50+s.timeAir*78+(checkpoint?150:0)+n*240+stunt.bonus);
     if(sloppy){s.speed*=.45;s.crash=.28;s.trick='Sketchy landing';}
     else if(s.timeAir>.15){s.score+=p;s.trick=(stunt.label||(checkpoint?'Gap cleared':'Clean landing'))+'  +'+p;}
     s.air=false;s.y=at.h;s.vy=0;s.spin=0;
   }else if(s.y<11){roofReset(s);return;}
 }else{
   s.pitch+=(clamp((at.h-s.y)*7,-.32,.32)-s.pitch)*Math.min(1,d*11);
   s.y=at.h;
 }
 s.x=nx;s.z=nz;
 if(!s.air&&at?.i===roofs.length-1&&s.z>=finish&&s.checkpoint===roofs.length-1){
   s.done=true;s.trick='Rooftop run complete';s.speed=0;
 }
}
