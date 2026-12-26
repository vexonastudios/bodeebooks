import * as T from './vendor/three.module.min.js';
import {detailLevel} from './street-models.js';

// Rest-pose proportions measured on the six upright meshes. The last three
// columns trace the seam between jacket and sleeve at wrist, elbow and chest.
const profiles={
 linen:  [.511,.266,.785,.122,.119,.107],
 bucket: [.503,.261,.785,.118,.107,.099],
 varsity:[.512,.267,.780,.112,.111,.099],
 green:  [.521,.273,.780,.112,.093,.086],
 ochre:  [.515,.265,.787,.129,.107,.090],
 flatcap:[.512,.267,.789,.131,.116,.103]
};
const clamp=t=>Math.max(0,Math.min(1,t));
function fade(lo,hi,x){
 const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t);
}
const between=(a,b,t)=>a+(b-a)*t;
export function pedestrian(key,source){
 const {g,map}=source,attr=g.attributes.position,height=g.boundingBox.max.y;
 const [hip,knee,shoulder,wrist,elbow,chest]=profiles[key];
 const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({map,roughness:.87}));
 mesh.name='Market pedestrian · '+key;mesh.receiveShadow=true;
 mesh.frustumCulled=false; // The sidewalk batch already tests the animated bounds.
 const bones=[];
 function bone(parent,x,y,z){
   const b=new T.Bone();parent.add(b);b.position.set(x*height,y*height,z*height);bones.push(b);return b;
 }
 const swing=key==='bucket'||key==='green'?.18:.30;
 const root=bone(mesh,0,hip,0),back=bone(root,0,.55-hip,0),head=bone(back,0,.27,0);
 const ankle=.051;
 const sides=[-1,1].map(s=>{
   const thigh=bone(root,.066*s,0,0),shin=bone(thigh,0,knee-hip,0);
   const foot=bone(shin,0,ankle-knee,-.018);
   const arm=bone(back,.108*s,shoulder-.55,0),forearm=bone(arm,.026*s,.63-shoulder,0);
   return {s,thigh,shin,foot,arm,forearm};
 });
 // Bind a continuous mesh, with smooth blends around all bending joints.
 // Give coincident vertices on either side of a UV seam identical weights.
 const ids=new Uint8Array(attr.count*4),weights=new Float32Array(attr.count*4);
 for(let i=0;i<attr.count;i++){
   const x=attr.getX(i)/height,y=attr.getY(i)/height;
   const side=x<0?3:8;
   const seam=y<.62?between(wrist,elbow,fade(.5,.62,y)):between(elbow,chest,fade(.62,.73,y));
   const band=between(.004,.018,fade(.51,.64,y));
   const sleeve=fade(seam-band,seam+band,Math.abs(x))*fade(.352,.382,y)*(1-fade(.748,.84,y));
   const k=i*4;
   if(y<.59){
     const leg=(1-fade(hip-.052,hip+.044,y))*(1-sleeve);
     if(y<.35){
       const upper=fade(knee-.059,knee+.052,y),shoe=1-fade(.058,.122,y);
       ids.set([side,side+1,side+2,0],k);weights.set([upper,1-upper-shoe,shoe,0],k);
     }else{
       const spine=fade(.515,.594,y)*(1-leg-sleeve);
       ids.set([side,side+4,1,0],k);weights.set([leg,sleeve,spine,1-leg-sleeve-spine],k);
     }
   }else{
     const lower=sleeve*(1-fade(.591,.666,y)),face=(1-sleeve)*fade(.811,.863,y);
     ids.set([1,2,side+3,side+4],k);weights.set([1-sleeve-face,face,sleeve-lower,lower],k);
   }
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 mesh.bind(new T.Skeleton(bones));
 const length=height*(hip-ankle),upper=height*(hip-knee),lower=length-upper;
 // stride advances five radians per metre. Keep the stance foot planted,
 // then flex the knee and roll off the toes for the return half-cycle.
 function pose(x,y,z,yaw,stride,d,turn,look=0,greeting=0){
   detailLevel(source,d,7.9,19);
   mesh.visible=true;mesh.position.set(x,y,z);mesh.rotation.y=yaw;
   const cycle=stride/(2*Math.PI),u=cycle-Math.floor(cycle);
   const step=Math.cos(stride),sway=Math.sin(stride);
   const travel=.314*turn;
   const reach=travel*(1-4*(u%.5));
   const drop=Math.sqrt(length*length-reach*reach)-length;
   const h=length+drop-.008;
   root.position.y=hip*height+drop-.008;
   root.position.x=.021*sway;root.rotation.y=step*.055;
   back.rotation.set(.025,-.15*step+.16*look,-.026*sway);
   head.rotation.set(-.018+.016*Math.cos(stride*2),.09*step+.18*Math.sin(.27*stride)+.77*look,.012*sway);
   for(const part of sides){
     const {s,thigh,shin,foot,arm,forearm}=part;
     const phase=(u+(s>0?.5:0))%1,air=phase>.5;
     const t=air?phase*2-1:phase*2;
     const lift=air?Math.sin(Math.PI*t):0;
     const forward=travel*(air?2*t*t*(3-2*t)-1:1-2*t);
     part.offset=forward;
     const dy=h-lift*(.139-.05*t)*turn;
     const dist=Math.min(length,Math.hypot(dy,forward));
     const pitch=Math.atan2(-forward,dy);
     const bend=Math.acos(Math.min(1,(dist*dist+upper*upper-lower*lower)/(2*dist*upper)));
     thigh.rotation.set(pitch-bend,0,-s*.045);
     shin.rotation.x=Math.acos(Math.max(-1,(dist*dist-upper*upper-lower*lower)/(2*upper*lower)));
     foot.rotation.x=-thigh.rotation.x-shin.rotation.x+lift*(.41-.52*t);
     // A short acknowledgement on the side closest to the bell.
     const wave=s*look>0?greeting:0;
     arm.rotation.set(-s*step*swing*turn+.07-wave*1.05,0,s*(.025+.46*wave));
     forearm.rotation.x=-.18+.07*s*step-wave*1.47;
   }
 }
 return {mesh,pose,feet:sides};
}
