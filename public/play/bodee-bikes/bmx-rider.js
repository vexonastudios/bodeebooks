import {teamKit,bindSuit} from './rider-kit.js';
import {openHelmet,ponytail} from './portrait.js';
import {skinTones} from './garage.js';
import {finishGlove} from './cockpit.js';
import {fabric} from './fabric.js';
import * as T from './vendor/three.module.min.js';

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const Y=V(0,1,0), Z=V(0,0,1);
// Hill-facing joint offset, solved from two nominal bone lengths. Clamping the
// reachable angle leaves a small extension reserve when standing over a jump.
export function bendJoint(a,b,pole,upper,lower,out=V()){
 const forward=b.clone().sub(a), distance=Math.max(.001,forward.length());forward.divideScalar(distance);
 const reach=Math.max(Math.abs(upper-lower)+.001,Math.min(upper+lower-.003,distance));
 const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
 const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
 const normal=pole.clone().addScaledVector(forward,-pole.dot(forward));
 if(normal.lengthSq()<1e-7)normal.copy(Math.abs(forward.y)<.98?Y:Z).addScaledVector(forward,-(Math.abs(forward.y)<.98?Y:Z).dot(forward));
 return out.copy(a).addScaledVector(forward,along*(distance/reach)).addScaledVector(normal.normalize(),bend);
}
// One print atlas covers the trunk, sleeves and race pants. U wraps from
// the chest round to the centre back. The numbered panels use squad ink.
// Draw the weave once. Repainting a shirt should not require 32k rectangles.
let weave;
function jerseyArt(fill,accent,num,pants,pattern){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const c=canvas.getContext('2d'),hex=n=>'#'+n.toString(16).padStart(6,'0');
 const base=hex(fill),trim=hex(accent),navy='#142131',white='#fff6e5',grey='#364455';
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function poly(col,...points){
   c.fillStyle=col;c.beginPath();
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fill();
 }
 function seam(col,w,...points){
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.stroke();
 }
 function piping(...points){
   seam('#04112196',7,...points);
   seam('#617185',3,...points);
   c.setLineDash([5,5]);seam('#fffce5d6',1.7,...points);c.setLineDash([]);
 }
 function ribs(x,y,w,count){
   for(let i=0;i<count;i++){
     rect(x,y+4*i,w,2,'#04111d60');rect(x,y+4*i+2,w,1,'#efffff32');
   }
 }
 function print(s,x,y,h,w,col){
   c.fillStyle=col;c.font='italic 1000 '+h+'px Arial Black, sans-serif';
   c.textBaseline='middle';c.textAlign='center';c.fillText(s,x,y,w);
 }
 function bolts(x,y,k,col){
   for(let i=-1;i<=1;i++){
     const a=x+19*k*i;
     poly(col,a-11*k,y+11*k,a+1*k,y-11*k,a+14*k,y-11*k,a+2*k,y+11*k);
   }
 }
 rect(0,0,1024,1024,white);
 rect(0,0,1024,511,base);
 rect(0,0,1024,65,navy);
 rect(0,0,1024,24,trim);
 rect(0,0,1024,14,navy);
 ribs(0,9,1024,7);
 rect(0,22,1024,2,white);
 piping(0,32,1024,32);
 // Mesh inserts down the flanks and flashes across the shoulder yoke.
 for(const x of [0,512,1024]){
   c.save();c.translate(x,0);
   if(pattern)fabric(c,pattern,base,trim,-222,45,444,413);
   for(const s of [-1,1]){
     c.save();c.scale(s,1);
     poly(navy,0,31,258,30,258,490,151,490,184,332,187,169,129,87,0,74);
     poly('#263a50',0,38,256,38,256,62,128,54,0,69);
     poly(trim,2,69,123,80,139,91,0,77);
     poly('#ffffff80',0,68,82,64,126,75,0,71);
     for(let i=0;i<3;i++){
       const u=52+13*i;
       poly(i===1?white:trim,u,45,u+9,46,u+21,59,u+12,58);
     }
     poly(trim,107,50,219,85,222,124,155,88);
     poly(white,111,57,203,103,206,119,133,81);
     poly('#0d1926',198,178,260,130,260,477,170,484,210,274);
     poly(trim,140,430,184,253,173,392);
     piping(132,85,191,167,188,338,156,489);
     piping(223,42,160,58,139,86);
     seam('#ffffff77',2,177,128,204,168,207,237);
     // Short fabric creases at the armhole and tucked waist.
     poly('#09112838',181,176,101,148,181,192);
     poly('#ffffff27',181,189,94,145,181,200);
     poly('#0b172933',177,326,86,348,176,338);
     for(let y=200;y<389;y+=10)for(let j=224;j<=256;j+=8)rect(j,y,3,4,'#314150');
     c.restore();
   }
   poly(navy,-184,374,0,411,184,374,164,484,-158,484);
   poly(white,-189,362,0,399,189,362,186,371,0,412,-186,371);
   poly(trim,-175,381,0,417,175,381,171,400,0,431,-171,400);
   rect(-254,465,512,24,navy);
   ribs(-254,467,512,5);piping(-254,458,254,458);
   if(x===512){
     poly(navy,-143,97,150,97,124,153,-152,153);
     poly(trim,-147,95,147,95,128,101,-133,101);
     poly(white,-149,154,125,154,108,158,-128,158);
     print('B O D E E',0,131,42,222,navy);print('B O D E E',0,127,42,222,white);
     c.font='italic 1000 195px Arial Black, sans-serif';
     c.strokeStyle='#081626';c.lineWidth=26;c.lineJoin='round';c.strokeText(num||'07',-4,270,258);
     c.strokeStyle=navy;c.lineWidth=21;c.strokeText(num||'07',0,265,258);
     c.strokeStyle=trim;c.lineWidth=5;c.strokeText(num||'07',0,262,258);
     c.fillStyle=white;c.fillText(num||'07',0,261,258);
     bolts(0,446,.62,white);
   }else{
     poly(navy,-49,123,60,123,46,163,-63,163);
     bolts(0,143,1.18,white);
     poly('#091727',-165,177,176,177,148,251,101,251,82,291,-123,291,-110,251,-180,251);
     poly(trim,-115,249,142,249,110,255,-123,255);
     print('BODEE',0,217,80,284,white);
     print('R A C I N G',-7,276,28,167,white);
     poly(navy,-44,310,54,310,39,364,-59,364);print(num||'07',0,340,44,88,white);
   }
   c.restore();
 }
 rect(0,512,1024,216,base);
 for(const x of [256,768]){
   if(pattern)fabric(c,pattern,base,trim,x-256,512,512,192);
   poly(navy,x-258,558,x,583,x+258,558,x+258,572,x,604,x-258,572);
   poly(white,x-258,559,x,587,x+258,559,x+258,564,x,594,x-258,564);
   poly(trim,x-258,572,x,608,x+258,572,x+258,579,x,614,x-258,579);
   poly(navy,x-60,530,x+69,530,x+47,571,x-78,571);
   seam(trim,3,x-72,570,x+48,570);
   print(num||'07',x,552,35,105,white);
   if(!pattern)poly(navy,x-258,612,x,636,x+258,612,x+258,731,x-258,731);
   else rect(x-256,668,512,36,trim);
   piping(x-256,614,x,637,x+256,614);
   for(const side of [-1,1]){
     c.save();c.translate(x,0);c.scale(side,1);
     poly(navy,135,602,191,615,213,675,247,703,151,703,164,650);
     for(let i=0;i<4;i++){
       const y=i*8;
       seam(i===0?white:trim,4,162+y*.42,624+y,189+y*.42,629+y);
     }
     seam('#ffffff88',2,144,633,162,675,149,697);c.restore();
   }
   poly(base,x-92,641,x+15,668,x+100,643,x+34,666,x+12,685);
   poly(navy,x-65,677,x+78,677,x+62,704,x-80,704);
   bolts(x,691,.87,white);
 }
 rect(0,704,1024,7,base);rect(0,716,1024,14,navy);
 piping(0,709,1024,709);ribs(0,716,1024,3);
 rect(0,730,1024,270,hex(pants));
 for(const x of [256,768]){
   for(const side of [-1,1]){
     c.save();c.translate(x,0);c.scale(side,1);
     poly('#0615265c',115,744,186,751,151,849,104,891,99,936,51,881);
     poly(base,131,762,153,759,124,811,107,828);
     piping(171,748,135,847,94,884,102,976);
     seam(trim,4,125,861,113,884,119,938);
     c.restore();
   }
   poly(navy,x-141,744,x+142,744,x+78,867,x,904,x-86,867);
   poly(grey,x-106,767,x+103,751,x+73,832,x-73,861);
   poly(base,x-105,781,x+100,754,x+97,768,x-51,798);
   poly(white,x-78,802,x+95,772,x+93,778,x-47,805);
   bolts(x,826,1.38,white);
   for(let i=0;i<4;i++)seam('#48556a',2,x-89,862+5*i,x+85,848+5*i);
   poly(grey,x-68,891,x+79,904,x+62,971,x-54,977);
   poly(navy,x-53,896,x+74,913,x+52,964,x-45,974);
   bolts(x,937,1.1,trim);
 }
 ribs(398,857,228,6);ribs(0,857,114,6);ribs(910,857,114,6);
 rect(0,973,1024,5,base);rect(0,981,1024,19,navy);
 // Subtle alternating twill ribs. Deterministic across peers and replays.
 if(!weave){
   weave=document.createElement('canvas');weave.width=weave.height=8;
   const ctx=weave.getContext('2d');
   ctx.fillStyle='rgba(0,0,0,.092)';ctx.fillRect(0,0,8,1);ctx.fillRect(0,4,8,1);
   ctx.fillStyle='rgba(255,255,255,.095)';ctx.fillRect(0,0,3,2);ctx.fillRect(4,4,3,2);
 }
 rect(0,0,1024,998,c.createPattern(weave,'repeat'));
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 return tx;
}
const jerseyCache=new Map();
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
// Bind lengths and socket positions match the tailored Blender armature.
const upperArm=.278*1.14,forearm=.257*1.14,femur=.381*1.16,tibia=.353*1.16;
const X=V(1,0,0);
const direction=V(),axisX=V(),axisZ=V(),basis=new T.Matrix4();
// Keep the flexion plane stable when the knee comes above the hip. A bare
// shortest-arc Y rotation would flip the print on the backs of the pants.
function aim(bone,a,b,rest,right=X){
 direction.subVectors(b,a);
 const d=Math.max(.0001,direction.length());direction.divideScalar(d);
 axisZ.crossVectors(right,direction);
 if(axisZ.lengthSq()<.0001)axisZ.crossVectors(Z,direction);
 axisZ.normalize();axisX.crossVectors(direction,axisZ);
 bone.quaternion.setFromRotationMatrix(basis.makeBasis(axisX,direction,axisZ));
 bone.scale.y=d/rest;
}
function joint(mid,upper,lower){
 mid.quaternion.copy(upper.quaternion).slerp(lower.quaternion,.5);
}
export function suitColors(palette){
 const jersey=palette.jersey??0xe16940, lid=palette.helmet??0xeec559;
 const style=({you:0,max:1,ava:2,eli:3})[palette.id]??0;
 const pants=palette.pants??[0x242d3d,0x373c43,0x2f263e,0x433e37][style];
 const trim=palette.trim??[0xfac857,0xc2efff,0xf3bea6,0xede299][style];
 return {jersey,helmet:lid,trim,pants};
}
// Both the picker and the moving rider use this same head and pivot.
export function riderHead(parent,palette,wear){
 const {jersey,helmet,trim,pants}=suitColors(palette);
 let head,dispose;
 if(palette.shell){
   ({head,dispose}=openHelmet(parent,{...palette,helmet,trim}));
 }else{
   const kit=wear??teamKit(jersey,helmet,trim,pants,palette.shoes);
   head=kit(parent,'helmet');
   dispose=()=>{if(!wear)kit.dispose()};
 }
 // The broad BMX shoulder pads need a larger head than the original rig.
 // The open shells sit much closer to the skull than the motocross fairing.
 if(palette.shell)head.scale.set(1.08,1.10,1.09);
 else head.scale.set(1.01,1.055,1.005);
 const tail=palette.girl?ponytail(head,{...palette,trim}):null;
 return {head,tail,dispose(){
   if(tail){tail.geometry.dispose();tail.material.dispose()}
   dispose();
 }};
}
export function createRider(parent,palette){
 // Drop bars encourage a lower tuck, swept bars a more upright back.
 const posture=palette.style==='road'?.14:palette.style==='cruiser'||palette.style==='wheelie'?-.125:0;
 const {jersey,helmet:lid,trim,pants}=suitColors(palette);
 const neckTone=palette.shell?skinTones[palette.skinTone??0][1]:null;
 const wear=teamKit(jersey,lid,trim,pants,palette.shoes,neckTone);
 const k=[jersey,trim,palette.number,pants,palette.print].join(':');
 if(!jerseyCache.has(k))jerseyCache.set(k,{users:0,material:new T.MeshStandardMaterial({
   map:jerseyArt(jersey,trim,palette.number,pants,palette.print),vertexColors:true,roughness:.91
 })});
 const entry=jerseyCache.get(k);entry.users++;
 const suit=bindSuit(parent,wear,entry.material);
 function dispose(){
   suit.dispose();wear.dispose();portrait.dispose();
   if(--entry.users===0){
     entry.material.map.dispose();entry.material.dispose();jerseyCache.delete(k);
   }
 }
 const {hips,lumbar,chest,neck}=suit.bones;
 const portrait=riderHead(parent,palette,wear),{head,tail}=portrait;
 const limbs=[-1,1].map(x=>{
   const glove=new T.Group();parent.add(glove);wear(glove,'glove',x<0);finishGlove(glove,palette.gloves,x<0);
   const bone=name=>suit.bones[name+(x<0?'.R':'.L')];
   const shoe=wear(parent,'boot'),pad=wear(parent,'guard');
   shoe.scale.set(1.04,1,1.118);pad.scale.setScalar(1.085);
   return {x,glove,shoe,pad,
     upper:bone('upper'),elbow:bone('elbow'),fore:bone('fore'),
     thigh:bone('thigh'),knee:bone('knee'),shin:bone('shin'),
     wrist:V(),ankle:V(),armAxis:V(),legAxis:V()};
 });
 const footPitch=[0,0];
 let helmetView=false;
 const shoulder=V(),legPole=V(),armPole=V(),ankleOffset=V(),contact=V();
 function model(p,grips,pedals){
   const {crank=0,steer=0,tuck=0,compression=0,lift=0,nose=0,load=0,roll=0,pitch=0,
     superman=0,kickOut=0,tabletop=0,feet=0,curl=0,noHands=0,release=0}=p;
   const stand=p.stand??clamp(.24+.54*(p.speed??6)/18+Math.abs(steer)*.7);
   const speed=clamp((p.speed??6)/7);
   const pressure=-Math.sin(crank),sweep=Math.cos(crank);
   const brake=clamp(load),push=clamp(-load);
   const pedal=(1-tuck)*(1-Math.max(lift,nose,superman,feet,kickOut))*speed;
   const weight=pressure*pedal, sway=(p.sway||0);
   const bend=tuck*.86+compression*.72,lean=clamp(roll,-.7,.7);
   // The pelvis follows the power stroke. The shoulders counter-rotate so
   // the rider stays balanced while the bike moves laterally underneath.
   const pelvis=hips.position;
   pelvis.set(.013*weight-.042*lean-.57*sway-.19*tabletop,
     Math.max(.947,.962+.163*stand+.016*Math.cos(2*crank)*pedal-.128*tuck-.089*compression)
       +.138*kickOut+.1*feet+.082*nose,
     -.256+.126*stand+.045*tuck-.097*brake-.053*compression-.086*lift+.163*nose-.045*kickOut-.073*tabletop);
   pelvis.lerp(contact.set(0,1.125,-.507),superman);
   hips.rotation.set(.19+.18*stand+.27*bend-.18*lift+superman, .073*sweep*pedal-.15*tabletop,
     .048*weight-.108*lean,'YXZ');
   const turn=steer*.36+lean*.11;
   const hinge=.569+.031*stand+.117*speed+.121*push+.23*bend-.13*lift+.096*brake+posture*(1-stand);
   const tilt=hinge*(1-superman)+1.19*superman;
   const reach=(hinge+.205+.133*bend-.145*tabletop+.09*nose)*(1-superman)+1.416*superman;
   lumbar.position.copy(pelvis);
   lumbar.rotation.set(tilt,.3*turn+.033*weight,.108*lean-.105*tabletop,'YXZ');
   chest.position.set(0,.202*1.2,0).applyQuaternion(lumbar.quaternion).add(pelvis);
   chest.rotation.set(reach,turn-.117*sweep*pedal-.49*tabletop,
     -.085*weight+.165*lean-.355*tabletop,'YXZ');
   shoulder.set(0,.236*1.2,0).applyQuaternion(chest.quaternion).add(chest.position);
   shoulder.x-=sway*.58;
   shoulder.y-=.053*tabletop;
   shoulder.z+=.052*nose+.066*tabletop;
   neck.position.copy(shoulder);
   // Look through a corner and keep sight of the landing. The helmet camera
   // uses a separate damped anchor, never the entire skeletal motion.
   head.position.copy(shoulder).add(contact.set(.026*turn,
     .176-.02*tuck+.012*compression,.074+.033*speed+.02*tuck));
   head.rotation.set(.034+.064*speed-.057*brake-.34*pitch+.34*curl-.14*superman,
     .62*steer+.26*lean+.31*tabletop,-.65*lean+.2*tabletop,'YXZ');
   if(tail){
     // Drive the swing from recorded pose channels so a replay and a
     // sibling see the same movement without streaming extra bones.
     const wind=clamp((p.speed||0)/18);
     tail.rotation.set(.43*wind+.13*tuck-.21*compression-.1*brake+.048*wind*Math.sin(2*crank),
       .16-.79*steer-.55*lean+.064*wind*sweep,-.25*lean,'YXZ');
   }
   aim(neck,shoulder,head.position,.158);
   for(let i=0;i<2;i++){
     const l=limbs[i],{x,thigh,knee,shin,pad,upper,elbow,glove,shoe,wrist,ankle}=l;
     const grip=grips[i],ped=pedals[i];
     // Roll the heel around the pedal spindle. The ball of the foot stays
     // planted, including through a tabletop and a compressed landing.
     const foot=.02+(.166*x*pressure-.117*x*sweep)*pedal+.105*tuck-.166*brake
       +.43*superman+.19*feet+.21*kickOut;
     footPitch[i]=foot;
     shoe.rotation.set(foot,x*(.048+.65*feet+.19*kickOut),x*.024-tabletop*.69,'YXZ');
     shoe.position.copy(ped).add(contact.set(0,.061,-.047).applyQuaternion(shoe.quaternion));
     ankle.copy(shoe.position).add(ankleOffset.set(0,.045,-.041).applyQuaternion(shoe.quaternion));
     thigh.position.set(x*.103,-.02,0).applyQuaternion(hips.quaternion).add(pelvis);
     legPole.set(x*(.19+.14*bend+.24*feet+.37*kickOut),-.89*superman,1-.86*superman);
     bendJoint(thigh.position,ankle,legPole,femur,tibia,knee.position);
     l.legAxis.subVectors(thigh.position,ankle).cross(legPole);
     if(l.legAxis.lengthSq()<.00001)l.legAxis.copy(X);
     else l.legAxis.normalize();
     aim(thigh,knee.position,thigh.position,femur,l.legAxis);
     shin.position.copy(knee.position);aim(shin,ankle,shin.position,tibia,l.legAxis);
     joint(knee,thigh,shin);
     pad.position.copy(knee.position);pad.quaternion.copy(knee.quaternion);
     // Shoulder blades follow the reach to each grip independently.
     upper.position.set(x*.207,.211*1.2,0).applyQuaternion(chest.quaternion).add(chest.position);
     const hand=release+noHands;
     glove.position.copy(grip);
     glove.rotation.set(-.15+.19*load+.36*hand,steer+x*(.12+.38*hand),
       -x*(.126+.57*noHands)+.12*tabletop,'YXZ');
     if(tabletop){
       // The grip rolls with the chassis during a tabletop.
       glove.rotateZ(-.87*tabletop);
     }
     glove.scale.set(x,1,1);
     wrist.set(x*.003,.023,-.081).applyQuaternion(glove.quaternion).add(grip);
     armPole.set(x*(.96+.63*bend),-.69+.43*bend,-.68-.18*stand-.62*tabletop);
     if(x<0)armPole.lerp(contact.set(-2.5,-1,.43),tabletop);
     bendJoint(upper.position,wrist,armPole,upperArm,forearm,elbow.position);
     // The helmet anchor rides below the visible head. Let the elbows
     // drop alongside the chest in this view. Pivot around the actual
     // wrist socket and keep exactly one forearm of fabric on each arm.
     if(helmetView){
       elbow.position.set(x*(.115+.052*bend)+steer*.045,-.09+.036*compression,
         -.249+x*.026*steer).setLength(forearm).add(wrist);
       upper.position.set(x*.214,1.16,-.104).sub(elbow.position).setLength(upperArm).add(elbow.position);
     }
     // One hinge axis for both bones prevents a half-turn at deep elbow
     // flexion when the handlebars sweep past the right shoulder.
     l.armAxis.subVectors(wrist,upper.position).cross(armPole);
     if(l.armAxis.lengthSq()<.00001)l.armAxis.copy(X);
     else l.armAxis.normalize();
     aim(upper,elbow.position,upper.position,upperArm,l.armAxis);
     l.fore.position.copy(elbow.position);
     aim(l.fore,wrist,l.fore.position,forearm,l.armAxis);
     joint(elbow,upper,l.fore);
   }
 }
 function setHelmetView(on){
   if(on===helmetView)return;
   helmetView=on;suit.view(on);head.visible=!on;
   for(const l of limbs)l.shoe.visible=l.pad.visible=!on;
 }
 return {model,setHelmetView,footPitch,dispose};
}
