// Timed family games use the bike locked in the lobby for this round.
import {createState,step} from './physics.js';
import {lines,deck,deckExit,inPark} from './park.js';
import {chooseTrick} from './stunts.js';
import {moves} from './free-pose.js';
import {maxRiders,parkLane} from './roster.js';

export const games={
 tag:{name:'Bike Tag',seconds:90,where:'Market district',tip:'Most time free wins. If you’re It, touch a bike or ring your bell within 6 m. The bell recharges in 8s.'},
 jam:{name:'Trick Jam',seconds:60,where:'North Pier BMX Park',tip:'Queue tricks, then pedal up the ramp. Land combos, grinds or manuals. Bikes can cross without bumping. Highest score wins.'}
};
export const cityEdge=60;
const corners=[
 {x:0,z:-13,a:0},{x:0,z:13,a:Math.PI},
 {x:13,z:0,a:-Math.PI/2},{x:-13,z:0,a:Math.PI/2}
];
export const tagGrid=Array.from({length:maxRiders},(_,i)=>{
 const p=corners[i%4],off=[0,-2.7,2.7][Math.floor(i/4)];
 return {x:p.x+Math.cos(p.a)*off,z:p.z-Math.sin(p.a)*off,a:p.a};
});
// Keep all four city blocks in play. The exits turn you back toward the
// intersection, never through the building at its corner.
export function cityLimit(s,k={}){
 // Holding pedal against a wall turns the bike around in place. Steering
 // cancels the assist so riders can still pick their own way off the wall.
 s.pinned=k.go&&!k.brake&&!k.left&&!k.right&&!k.turn&&s.speed<.48&&!s.air&&!s.crash?(s.pinned||0)+1:0;
 if(s.pinned>=66){s.a+=Math.PI;s.pinned=s.skid=s.slip=0;s.trick='Back in play'}

 if(Math.abs(s.x)<=cityEdge&&Math.abs(s.z)<=cityEdge)return;
 const axis=Math.abs(s.x)>cityEdge?'x':'z';
 s[axis]=Math.sign(s[axis])*(cityEdge-.25);
 s.a=axis==='x'?-Math.sign(s.x)*Math.PI/2:s.z>0?Math.PI:0;
 s.speed*=.76;s.turn=s.skid=s.slip=0;s.trick='District edge · Turned around';
}

const buttons=['go','brake','left','right','stand','jump','wheelie','spinL','spinR'];
// One integer per 120 Hz tick. A trick tap or a move to another park
// start is a discrete input, never a client-supplied score or position.
export const exitPipe=9,firstLine=10;
export function jamInput(keys,action=0){
 let mask=action<<9;
 for(let i=0;i<buttons.length;i++)if(keys[buttons[i]])mask|=1<<i;
 return mask;
}
export const validInput=n=>Number.isInteger(n)&&n>=0&&n<512*(firstLine+lines.length);
// Start both sides of the replay from the same seat, including after a rejoin.
export function jamRun(row){
 return jamStart(row.id,0,{bike:row.bike,score:row.score,longest:row.best});
}
export function jamStart(seat,line=0,previous=null,exit=null){
 const p=exit||lines[line],offset=!exit&&(line===0||line===4)?parkLane(seat):0;
 return Object.assign(createState(),{x:p.x+offset,z:p.z,a:p.a,y:deck,clock:previous?.clock||0,
   jam:true,competition:true,bike:previous?.bike??0,score:previous?.score||0,longest:previous?.longest||0,line,seat});
}
export function jamStep(s,mask){
 const action=mask>>9;
 if(action>=firstLine)s=jamStart(s.seat,action-firstLine,s);
 else if(action===exitPipe){
   const exit=deckExit(s);
   if(exit)s=jamStart(s.seat,s.line,s,exit);
 }else if(action)chooseTrick(s,moves[action]);
 const keys=s.controls??={};
 for(let i=0;i<buttons.length;i++)keys[buttons[i]]=!!(mask&(1<<i));
 step(s,keys,1/120);
 return inPark(s)?s:jamStart(s.seat,s.line,s);
}
// Include unacknowledged inputs in the next pose. Works with both
// WebSocket and the one-in-flight LAN transport.
export class JamTape{
 constructor(epoch){this.epoch=epoch;this.base=0;this.data=[]}
 acknowledge(row){
   if(row.epoch!==this.epoch||row.ack<this.base||row.ack>this.base+this.data.length)return;
   this.data.splice(0,row.ack-this.base);this.base=row.ack;
 }
 packet(){return [this.epoch,this.base,...this.data.slice(0,64)]}
}
