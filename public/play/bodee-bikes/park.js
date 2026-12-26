import {awardLine} from './stunts.js';
import {nickname} from './rider-name.js';

export const deck=3.6;
export const entrance={name:'North Pier BMX Park',x:0,z:116,a:0,caption:'Big air • bowls • grinds'};
export const lines=[
 {name:'Big air',x:0,z:116,a:0},
 {name:'Halfpipe',x:-25,z:119,a:0},
 {name:'Grind rails',x:9.5,z:118,a:0},
 {name:'Deep bowl',x:25,z:154,a:0},
 {name:'Return jump',x:0,z:184,a:Math.PI},
 {name:'Mini pipe',x:25,z:120,a:0},
 {name:'Pump track',x:37,z:152,a:-Math.PI/2},
 {name:'Spine',x:-37,z:154.5,a:Math.PI/2},
 {name:'Tidal bowl',x:-25,z:156,a:0}
];
export const pockets=[
 {x:-25,z:137,depth:3.35,r:13,flat:5,pipe:true},
 {x:25,z:137,depth:2.2,r:11,flat:5,pipe:true},
 {x:-25,z:173,depth:2.65,r:11,flat:4},
 {x:25,z:173,depth:3.35,r:13,flat:4}
];
export const jumps=[{z:141,dir:1,h:4.65},{z:165,dir:-1,h:3.94}];
export const rails=[-9.5,9.5].flatMap(x=>[[127,145],[154,177]].map(([a,b])=>({x,a,b})));
export const fences=[
 [-7,105,.35,18],[7,105,.35,18],[-23.5,114,33,.35],[23.5,114,33,.35],
 [-40,154,.35,80],[40,154,.35,80],[0,194,80,.35]
];
export const inPark=s=>s.z>=114&&s.z<=194&&Math.abs(s.x)<=40;
// Match the line under the rider, not the closest start. The start of a
// different bowl can be a shorter straight-line distance from a jump.
export function practiceLine(x,z,a=0){
 if(Math.abs(x)<7){
   if(z<132)return 0;
   if(z>176)return 4;
   return Math.cos(a)<0?4:0;
 }
 if(Math.abs(x)<12.5)return 2;
 if(x<0){
   if(z<151)return 1;
   if(z<155.5)return 7;
   return 8;
 }
 if(z<150)return 5;
 if(z<153.5)return 6;
 return 3;
}
const unit=v=>Math.max(0,Math.min(1,v));
const smooth=u=>u*u*(3-2*u);
// Across the central promenade. The green rollers feed directly onto the
// spine approach. Leave both rail crossings at deck height.
export const rollers=[17,24,31];
export const bankLip=191.5;
export function parkGround(x,z){
 if(z<114)return {h:deck*unit((z-96)/18)};
 const side=Math.abs(z-(x<0?154.5:152))/(x<0?1.75:1);
 if(side<2&&Math.abs(x)>12){
   const weight=smooth(unit(2-side));
   if(x<0){
     const along=Math.abs(x+19);
     if(along<5)return {h:deck+2.36*weight*(1-smooth(along/5)),spine:true,along};
   }else for(const crest of rollers){
     const distance=Math.abs(x-crest);
     if(distance<3.5)return {h:deck+.72*weight*(1+Math.cos(Math.PI*distance/3.5))*.5,roller:true};
   }
 }
 // A broad quarterpipe catches both the jump and rail lines before the seawall.
 if(z>bankLip-6&&Math.abs(x)<14){
   const u=unit((14-Math.abs(x))/3);
   return {h:deck+3.2*u*u*(3-2*u)*unit((z-bankLip+6)/6)**2,bank:true};
 }
 for(const p of pockets){
   const dx=Math.abs(x-p.x),dz=Math.abs(z-p.z);
   if(dx>13||dz>p.r)continue;
   // Rounded corners on the halfpipes keep the side walls rideable too.
   const radius=p.pipe?Math.hypot(Math.max(0,dx-5),Math.max(0,dz-p.flat)):Math.hypot(dx,dz);
   const edge=p.pipe?p.r-p.flat:p.r,dist=edge-radius;
   if(dist<=0)continue;
   const t=unit(1-dist/(p.r-p.flat));
   // Horizontal tangents at the coping and floor. The green runout
   // starts rising earlier, giving even a slow rider a shallow exit.
   const angle=Math.atan2((p.x-x)*Math.sign(p.x),p.z-z);
   const blend=p.pipe?0:smooth(unit((exitWidth+.18-Math.abs(angle-exitAngle))/.24));
   const slope=smooth(t)*(1-blend)+smooth(unit(radius/p.r))*blend;
   return {h:deck-p.depth*(1-slope),pocket:p,dist};
 }
 if(Math.abs(x)<7)for(const j of jumps){
   const v=(z-j.z)*j.dir;
   if(v< -12||v>9)continue;
   const u=unit((7-Math.abs(x))/4),side=u*u*(3-2*u);
   // A radiused crown joins the progressive face to the landing.
   const t=unit(v<=0?1+v/12:1-v/9);
   const curve=t<.91?t*t:t*t+2*((t-.91)/.09)**2*(1-t);
   return {h:deck+j.h*side*curve,kicker:j};
 }
 return {h:deck};
}
// The painted run-out points diagonally into the open deck between the
// bowls and the pipes. The middle of the bowl still supports repeating airs.
export const exitAngle=.56,exitWidth=.31;
export function rideOut(p,x,z){
 if(p.pipe)return false;
 const dx=(p.x-x)*Math.sign(p.x),dz=p.z-z;
 return Math.abs(Math.atan2(dx,dz)-exitAngle)<=exitWidth;
}
export function currentPocket(s){
 if(!inPark(s))return;
 return parkGround(s.x,s.z).pocket||s.vert?.pocket;
}
export function deckExit(s){
 const p=currentPocket(s);
 if(!p)return;
 return {x:p.x,z:p.z-p.r-3,a:Math.sign(p.x)*-Math.PI/2,y:deck};
}
export function launchAt(s,old,g,go,oldZ,oldX=s.x){
 const pop=.7*s.stand+.55*s.pump;
 if(old.spine&&g.spine&&(oldX+19)*(s.x+19)<=0&&oldX!==-19&&Math.abs(s.z-154.5)<1.17&&Math.abs(Math.sin(s.a))>.82&&s.speed>6){
   return {vy:4.15+.145*s.speed+pop,base:deck};
 }
 if(old.bank&&oldZ<bankLip&&s.z>=bankLip&&Math.abs(s.x)<=11&&Math.cos(s.a)>.7&&s.speed>6){
   return {vy:8.65+Math.min(1.15,s.speed*.065)+pop,base:deck+3.2,vert:true};
 }
 if(old.kicker&&s.speed>6&&Math.abs(s.x)<4.5){
   const j=old.kicker;
   if((s.z-j.z)*j.dir>=0&&(oldZ-j.z)*j.dir<0&&Math.cos(s.a)*j.dir>.7){
     return {vy:6.35+s.speed*.325+pop,base:deck};
   }
 }
 if(go&&old.pocket&&!g.pocket&&old.dist<.22&&s.speed>6&&!rideOut(old.pocket,s.x,s.z)){
   return {vy:3.8+old.pocket.depth*.89+s.speed*.20+pop,base:deck,vert:true,pocket:old.pocket};
 }
}
// Let pedals carry a rider back into the same transition. The wheels
// return to the lip at the end of the ballistic arc, facing back down.
export function returnArc(s){
 const v=s.vert,u=unit(s.timeAir/v.duration);
 const out=1.15*Math.sin(Math.PI*u);
 s.x=v.x+out*Math.sin(v.a);s.z=v.z+out*Math.cos(v.a);
 s.a=v.a+Math.PI*u*u*(3-2*u);
}
export function railHeight(r,z){
 return deck+.58*unit(Math.min(z-r.a,r.b-z)/1.6);
}
export function finishGrind(s){
 if(s.grindDistance>=1.5){
   const points=Math.round(Math.min(s.grindDistance,s.grind.b-s.grind.a)*18);
   s.grinds=(s.grinds||0)+1;
   awardLine(s,'Grind · '+Math.round(s.grindDistance)+' m',points,1,'grind');
 }
 s.grind=null;s.grindDistance=0;
}
export function rideRail(s,oldZ,hop){
 if(!s.grind&&s.z<125)return;
 const parallel=Math.abs(Math.cos(s.a))>.88;
 const rail=rails.find(r=>Math.abs(s.x-r.x)<.53&&s.z>=r.a&&s.z<=r.b);
 const h=rail&&railHeight(rail,s.z);
 if(s.grind&&(s.grind!==rail||!parallel||hop||s.speed<2)){
   finishGrind(s);return;
 }
 if(!rail||!parallel||s.speed<2||hop)return;
 if(s.air&&(s.vy>=0||s.y>h+.18))return;
 if(!s.grind&&!s.air&&h>s.y+.19)return;
 s.grind=rail;s.x=rail.x;s.a=Math.cos(s.a)>0?0:Math.PI;
 s.grindDistance=(s.grindDistance||0)+Math.abs(s.z-oldZ);
 s.trick='Grinding · '+Math.floor(s.grindDistance)+' m';
}

export function standings(results,name,score){
 const best=new Map();
 for(const row of [...(Array.isArray(results)?results:[]),{name,score}]){
   const label=nickname(row?.name);
   if(!label||!Number.isSafeInteger(row.score)||row.score<=0)continue;
   const id=label.toLowerCase();
   if((best.get(id)?.score||0)<row.score)best.set(id,{name:label,score:row.score});
 }
 return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,50);
}
