// Shared by the race worker, local physics and Three. Street Ride keeps
// its original open roads. Positive local u is the rider's left.
import {ramps,rampLocal} from './district.js';

export const jumps=[
 {gate:2,x:74,z:1.1,w:5.4,l:7,h:1.45,a:Math.PI/2,rally:true},
 {gate:7,x:-51.5,z:6,w:5.6,l:6,h:1.55,a:0,rally:true}
];
export const raceRamps=[...jumps,...ramps];
export const crates=[
 {x:82,z:1.1,w:1.12,d:5.4,h:.82},
 {x:70,z:49.3,w:.86,d:5.6,h:.54,hop:true},
 {x:-51.5,z:13.5,w:5.6,d:1.12,h:.82}
];
export const cart={x:25,z:-51,w:1.04,d:1.88,h:.63,rolling:true};
// No random traffic. A reset or a late network join must not rewind the cart.
export const cartZ=t=>cart.z+3.27*Math.sin(t*1.24);
export const landingStart=10,landingEnd=24,landingWidth=4.5;
export function inTarget(r,s){
 const {u,v}=rampLocal(r,s.x,s.z);
 return Math.abs(u)<=landingWidth/2&&v>=r.l+landingStart&&v<=r.l+landingEnd&&
   Math.cos(s.a-r.a)>.97&&s.speed>7&&!s.stuntHit;
}
