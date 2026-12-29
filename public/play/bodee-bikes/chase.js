import {clamp,ease,follow} from './presentation.js';

// Anchor the bottom of the rear tire in screen space. Use its depth along
// the camera heading, so a shoulder offset or a bend doesn't change the crop.
export function frameChase(camera,target,p,baseY,wheelY,grade=0){
 const eye=camera.position;
 const dx=p.x-eye.x,dz=p.z-eye.z;
 // Limit the look into tight corners in proportion to the available width.
 // This also keeps both elbows on screen in portrait and split-screen.
 const ax=target.x-eye.x,az=target.z-eye.z;
 const limit=.2*camera.aspect;
 const side=clamp((ax*dz-az*dx)/Math.max(.01,ax*dx+az*dz),-limit,limit);
 const tx=dx+dz*side,tz=dz-dx*side,span=Math.hypot(tx,tz);
 const rear=.61*Math.cos(grade);
 const rx=dx-Math.sin(p.a)*rear,rz=dz-Math.cos(p.a)*rear;
 const depth=(rx*tx+rz*tz)/span;
 const down=Math.atan2(eye.y-baseY+.61*Math.sin(grade),depth);
 const tilt=down-Math.atan((2*wheelY-1)*Math.tan(camera.fov*Math.PI/360));
 // Keep the aim point beyond the rider when a wall pushes the eye forward.
 const reach=Math.hypot(ax,az);
 target.set(eye.x+tx*reach/span,eye.y-Math.tan(tilt)*reach,eye.z+tz*reach/span);
}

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
   const rise=p.rise??0;
   const back=2.86+.10*zoom+.18*narrow+(split?.10:0)+rise*.93;
   const height=1.76+.12*zoom+.10*narrow+rise;
   const side=(1.10+lead*.52)*(1-.84*narrow)+rise*(.36+.39*narrow);
   const dx=Math.sin(yaw),dz=Math.cos(yaw);
   const eye=baseY+height-dip;
   camera.position.set(p.x-dx*back+dz*side,eye,p.z-dz*back-dx*side);
   camera.fov=58+zoom*2+narrow*6+(split?2:0);
   camera.near=.12;
   const safeBottom=split?.805:.787;
   const look=p.a+lead*.36;
   const ahead=2.25+.26*zoom;
   target.set(p.x+Math.sin(look)*ahead,baseY,p.z+Math.cos(look)*ahead);
   frameChase(camera,target,p,baseY+(r.y-baseY)*.7-dip*.3,safeBottom);
 };
}
