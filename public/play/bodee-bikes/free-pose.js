// Only these numeric animation channels cross a family room. No identities,
// messages, earned points or physics inputs come from a free-ride packet.
import {maxLook,validLook} from './garage.js';
import {bikes} from './bikes.js';
const channels=[
 ['x',-103,160],['y',-1,35],['z',-103,198],['a',-3.15,3.15],
 ['speed',0,23],['pitch',-2,2],['roll',-2,2],['steer',-2,2],
 ['crank',-3.15,3.15],['wheel',-3.15,3.15],['stand'],['tuck'],['compression'],
 ['load',-1,1],['lift'],['nose'],['sway',-.1,.1],['fall',-1,1],
 ['airSpin',-3.15,3.15],['flip',-3.15,3.15],['barTurn',-3.15,3.15],
 ['whip',-3.15,3.15],['release'],['noHands'],['kickOut'],['superman'],
 ['feet'],['tabletop'],['curl'],['bike',0,bikes.length-1,1],['move',0,8,1],['rest',0,2,1],['look',-maxLook,maxLook,1]
];
const angles=new Set(['a','crank','wheel','airSpin','flip','barTurn','whip']);
const bikeChannel=channels.findIndex(([name])=>name==='bike');
// Both versions of the pose packet use the same bike channel.
export function copyPose(packet,lockedBike){
 const copy=packet.slice();
 if(lockedBike!==undefined)copy[bikeChannel]=lockedBike;
 return copy;
}
export const moves=['','back','front','bars','hands','whip','superman','feet','table'];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function encodePose(p){
 return channels.map(([key,min=0,max=1,scale=1000])=>{
   const n=p[key]??0;
   return Math.round(Math.min(max,Math.max(min,angles.has(key)?wrap(n):n))*scale);
 });
}
export function validPose(v){
 return Array.isArray(v)&&(v.length===channels.length&&validLook(v.at(-1))||v.length===channels.length-1)&&channels.slice(0,v.length).every(([,min=0,max=1,scale=1000],i)=>
   Number.isSafeInteger(v[i])&&v[i]>=min*scale&&v[i]<=max*scale);
}
export function decodePose(v){
 const p={};
 channels.forEach(([name,,,scale=1000],i)=>{p[name]=(v[i]??0)/scale});
 return p;
}
// Render one update behind to hide packet jitter. Never extrapolate a
// disconnected child into traffic. Fast travel discards the old path.
export class RiderTrack{
 samples=[];
 add(packet,at){
   const p=decodePose(packet),last=this.samples.at(-1);
   if(last&&(at-last.at>400||Math.hypot(p.x-last.p.x,p.z-last.p.z)>7||last.p.bike!==p.bike))this.samples=[];
   this.samples.push({p,at});
   if(this.samples.length>6)this.samples.shift();
 }
 sample(now){
   const q=this.samples,t=now-115;
   while(q.length>1&&q[1].at<=t)q.shift();
   if(q.length<2||t<=q[0].at)return q[0]?.p;
   const [a,b]=q,k=(t-a.at)/(b.at-a.at),p={};
   for(const [key,,,scale] of channels){
     const delta=b.p[key]-a.p[key];
     p[key]=scale===1?a.p[key]:a.p[key]+k*(angles.has(key)?wrap(delta):delta);
   }
   return p;
 }
}
