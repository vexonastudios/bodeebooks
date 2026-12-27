export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const ease = (a,b,x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export const follow = (a,b,dt,rate) => a+(b-a)*(1-Math.exp(-dt*rate));
export const viewNames = ['Chase','Wide','Low','Helmet'];
export const helmetViewIndex = viewNames.indexOf('Helmet');
// A room can pass its current view to the shared city. Never inherit
// another rider's standalone preference in a managed session.
export function startingView(requested,saved,shared=false){
 const override=viewNames.findIndex(name=>name.toLowerCase()===requested);
 if(override>=0)return override;
 const preference=shared?-1:viewNames.indexOf(saved);
 return preference>=0?preference:helmetViewIndex;
}
export const replaySpeed = .62;
export const viewLabel=i=>i===helmetViewIndex?'First Person':viewNames[i];
export const switchView=(i,extra=false)=>extra?(i===1?2:1):i===helmetViewIndex?0:helmetViewIndex;
const interpolated = ['x','y','z','a','pitch','steer','crank','wheel','tuck','compression','roll','speed'];
export function samplePose(frames,time){
 let lo=0,hi=frames.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(frames[mid].t<=time)lo=mid;else hi=mid;}
 const a=frames[lo], b=frames[hi], t=clamp((time-a.t)/Math.max(.0001,b.t-a.t),0,1);
 const p={...a};for(const k of interpolated)p[k]=a[k]+(b[k]-a[k])*t;
 if(a.people&&b.people){
   p.clock=a.clock+(b.clock-a.clock)*t;
   if(a.cars&&b.cars)p.cars=a.cars.map((q,i)=>{
     const next=b.cars[i],delta=next.x-q.x;
     return {...q,time:q.time+(next.time-q.time)*t,x:Math.abs(delta)>100?q.x:q.x+delta*t};
   });
   p.people=a.people.map((q,i)=>{
     const next=b.people[i];
     return {...q,look:(q.look||0)*(1-t)+(next.look||0)*t,greeting:(q.greeting||0)*(1-t)+(next.greeting||0)*t,z:q.z+(next.z-q.z)*t,stride:q.stride+(next.stride-q.stride)*t};
   });
 }
 for(const key of ['release','noHands','load','lift','sway','feet','superman','tabletop','kickOut','curl','nose','fall'])p[key]=(a[key]??0)*(1-t)+(b[key]??0)*t;
 for(const key of ['airSpin','flip','barTurn','whip']){
   const tau=2*Math.PI, start=a[key]??0,delta=(b[key]??0)-start;
   p[key]=start+(delta-Math.round(delta/tau)*tau)*t;
 }
 return p;
}
// Replay never references mutable simulation state. Abort on respawn/reset.
export class JumpTape {
 constructor(){this.reset();}
 reset(){this.clock=0;this.pre=[];this.pending=null;this.clip=null;this.wasAir=false;this.landedAt=null;}
 abort(){this.pre=[];this.pending=null;this.wasAir=false;this.landedAt=null;}
 push(dt,pose,air,street=null){
   this.clock+=dt;
   const f={...pose,t:this.clock};
   // Walkers can wait for the bike. Replaying the clock alone cannot
   // reproduce their positions after the rider has moved on.
   if(street){
     f.clock=street.clock;
     f.people=street.people.map(({x,z,facing,stride,look,greeting})=>({x,z,facing,stride,look,greeting}));
     if(street.cars)f.cars=street.cars.map(c=>({...c}));
   }
   if(air&&!this.wasAir){
     this.finish();
     this.pending=[...this.pre];this.landedAt=null;
   }else if(!air&&this.wasAir&&this.pending)this.landedAt=this.clock;
   if(this.pending){
     this.pending.push(f);
     if(this.landedAt!==null&&this.clock-this.landedAt>=.35)this.finish();
     else if(this.pending.length>=720)this.abort();
   }
   this.pre.push(f);
   while(this.pre.length>1&&this.pre[1].t<this.clock-.46)this.pre.shift();
   this.wasAir=air;
 }
 finish(){
   if(this.pending?.length>1&&this.landedAt!==null)this.clip=this.pending;
   this.pending=null;this.landedAt=null;
 }
}
export function cameraSettings(index,narrow,speed){
 const moving=clamp(speed/19,0,1);
 if(index===1)return {back:(narrow?9.7:8.6)+moving*1.5,up:4.5+moving*.5,lead:4.5,target:1.6,fov:narrow?72:64,side:0};
 if(index===2)return {back:(narrow?5.3:4.6)+moving*.95,up:1.1+moving*.42,lead:3.3,target:1.15,fov:narrow?75:69,side:narrow?.65:1.35};
 return {back:(narrow?7:5.8)+speed*.085,up:2.4+speed*.026,lead:4.2,target:1.25,fov:61,side:0};
}

// A level horizon limits camera shake while the view still follows the rider.
export function helmetFraming(aspect,heading,pitch=0,steer=0){
 const turn=heading+clamp(steer,-.52,.52)*.18;
 const narrow=aspect<.8, lookDown=-.364+clamp(pitch,-.44,.44)*.25;
 return {dx:Math.sin(turn),dz:Math.cos(turn),lookDown,fov:narrow?104:84};
}
