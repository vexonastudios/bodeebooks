import {clamp,ease,follow} from './presentation.js';

// One rig per viewport. Filter the rotation around the rider instead of
// trailing their world position, which adds metres of lag at racing speed.
export function makeChase(){
 let yaw,baseY,lead,zoom,dip,resetCount;
 const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 return function chase(camera,target,p,r,dt,reset=false,split=false){
   const narrow=1-ease(.55,1.14,camera.aspect);
   const motion=!reduced?.matches;
   const speed=motion?ease(2,19,r.speed):0;
   const landing=motion?clamp(r.compression||0,0,1):0;
   const turn=motion?clamp(r.steer||0,-.3,.3):0;
   const air=motion&&r.air?1:0;
   if(reset||yaw===undefined||resetCount!==r.resetCount){
     yaw=p.a;baseY=r.y;lead=turn;zoom=speed;dip=0;
   }
   resetCount=r.resetCount;
   const error=Math.atan2(Math.sin(yaw-p.a),Math.cos(yaw-p.a));
   yaw=p.a+clamp(error*Math.exp(-dt*14),-.14,.14);
   baseY=clamp(follow(baseY,r.y,dt,19),r.y-.19,r.y+.16);
   lead=follow(lead,turn,dt,10);
   zoom=follow(zoom,speed,dt,4);
   dip=follow(dip,landing*.085+air*.14,dt,9);

   // Keep the rear tire above controls without hiding the next jump.
   // A little shoulder offset reveals the frame beside the rear wheel.
   const back=3.89+.31*zoom+.42*narrow+(split?.23:0);
   const height=1.84+.21*zoom+.16*narrow;
   const side=(1.06+lead*.68)*(1-.84*narrow);
   const dx=Math.sin(yaw),dz=Math.cos(yaw);
   const eye=baseY+height-dip;
   camera.position.set(p.x-dx*back+dz*side,eye,p.z-dz*back-dx*side);
   camera.fov=58+zoom*3+narrow*8+(split?2:0);
   camera.near=.12;
   const safeBottom=split?.752:.781;
   const tilt=Math.atan2(height,back-.62)-Math.atan((2*safeBottom-1)*Math.tan(camera.fov*Math.PI/360));
   const look=p.a+lead*.50;
   const ahead=2.35+.6*zoom;
   target.set(p.x+Math.sin(look)*ahead,baseY+height-Math.tan(tilt)*(back+ahead)-dip*1.45,p.z+Math.cos(look)*ahead);
 };
}
