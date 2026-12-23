import {finishGlove} from './cockpit.js';
import * as T from './vendor/three.module.min.js';

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const Y=V(0,1,0), Z=V(0,0,1);
const ball=new T.SphereGeometry(1,10,8);
const capsule=new T.CylinderGeometry(.78,1,1,10,1);
const materials=new Map();
const helmetFinish=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.045});
function material(color,roughness){
 const key=color+':'+roughness;
 if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness}));
 return materials.get(key);
}
function part(parent,geo,color,xyz,scale,roughness=.87){
 const mesh=new T.Mesh(geo,material(color,roughness));
 mesh.position.set(...xyz);mesh.scale.set(...scale);parent.add(mesh);return mesh;
}
function ell(parent,color,x,y,z,w,h,d,roughness){return part(parent,ball,color,[x,y,z],[w,h,d],roughness);}
function group(parent){const g=new T.Group();parent.add(g);return g;}
function tint(a,b,k){return new T.Color(a).lerp(new T.Color(b),k).getHex();}

// Cross-sections with independent front/back depth give the jersey shoulder,
// chest and waist shape rather than stretching one sphere over the torso.
function sewnMesh(rows, sides=28){
 const pos=[],uv=[],idx=[];
 for(let j=0;j<rows.length;j++){
   const [y,xr,zr,center=0]=rows[j];
   for(let i=0;i<=sides;i++){
     const u=i/sides, a=u*Math.PI*2, c=Math.cos(a);
     pos.push(Math.sin(a)*xr,y,center+zr*c);uv.push(u,j/(rows.length-1));
     if(j<rows.length-1&&i<sides){const b=j*(sides+1)+i,n=b+sides+1;idx.push(b,b+1,n,n,b+1,n+1);}
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 // Average the duplicate UV seam normals so light does not draw a hard edge.
 const nm=g.attributes.normal,left=V(),right=V();
 for(let j=0;j<rows.length;j++){
   const i=j*(sides+1),k=i+sides;
   left.fromBufferAttribute(nm,i).add(right.fromBufferAttribute(nm,k)).normalize();
   nm.setXYZ(i,left.x,left.y,left.z);nm.setXYZ(k,left.x,left.y,left.z);
 }
 return g;
}
const torsoGeo=sewnMesh([
 [-.229,.002,.004,-.015],[-.222,.103,.064,-.01],[-.194,.133,.085],[-.135,.145,.089],
 [-.060,.151,.107],[.014,.169,.117],[.085,.181,.113],[.142,.179,.098],
 [.175,.145,.084],[.198,.080,.071,.002],[.206,.048,.054,.013],[.207,.003,.005,.015]
]);
const shellGeo=sewnMesh([
 [-.004,.112,.111,-.028],[.001,.121,.130,-.010],[.020,.126,.134,-.002],
 [.052,.124,.133,-.002],[.083,.110,.117,-.010],[.108,.085,.092,-.015],
 [.124,.045,.048,-.020],[.130,.002,.004,-.022]
],24);
const pantsGeo=sewnMesh([
 [-.10,.002,.004,-.023],[-.087,.111,.074,-.026],[-.057,.149,.096,-.020],
 [.011,.157,.102,-.008],[.064,.141,.087,.002],[.089,.127,.077,.004],[.095,.002,.003,.006]
],20);
const bootGeo=sewnMesh([[-.091,.002,.002],[-.088,.037,.021],[-.064,.050,.029],
 [-.027,.051,.035],[.015,.049,.048],[.052,.047,.034],[.080,.036,.025],[.090,.002,.002]],16);
const upMatrix=new T.Matrix4().makeRotationX(-Math.PI/2);bootGeo.applyMatrix4(upMatrix);
const axis=V(), middle=V();
function segment(o,a,b,r,depth=1){
 axis.subVectors(b,a);o.position.copy(middle.addVectors(a,b).multiplyScalar(.5));
 o.scale.set(r,Math.max(.001,axis.length()),r*depth);o.quaternion.setFromUnitVectors(Y,axis.normalize());
}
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
function shortPart(g,c,roughness=.87){return part(g,capsule,c,[0,0,0],[1,1,1],roughness);}

function jerseyArt(fill,accent,num,style){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const c=canvas.getContext('2d'), ink='#'+fill.toString(16).padStart(6,'0'), stripe='#'+accent.toString(16).padStart(6,'0');
 c.fillStyle=ink;c.fillRect(0,0,512,256);
 for(let i=0;i<512;i+=3)for(let j=0;j<256;j+=3){
   const k=(i*37+j*17+i*j*3)%23;
   c.fillStyle=k>12?'rgba(255,255,255,.10)':'rgba(21,23,28,.08)';
   c.fillRect(i,j,k%2+1,1);
 }
 c.fillStyle='#242b36';c.fillRect(0,0,512,28);c.fillRect(0,229,512,27);
 for(const x of [128,384]){
   c.beginPath();c.moveTo(x-18,256);c.lineTo(x-12,137);c.lineTo(x-26,47);c.lineTo(x+26,47);c.lineTo(x+12,137);c.lineTo(x+18,256);c.fill();
   c.strokeStyle=stripe;c.lineWidth=3;c.beginPath();c.moveTo(x-20,47);c.lineTo(x-9,138);c.lineTo(x-13,230);c.stroke();
 }
 c.strokeStyle='rgba(255,255,255,.74)';c.lineWidth=5;
 for(const x of [0,256,512]){
   c.beginPath();
   if(style===1){c.moveTo(x-78,73);c.lineTo(x,98);c.lineTo(x+78,73);}
   else if(style===2){c.moveTo(x-72,137);c.lineTo(x+72,74);}
   else if(style===3){c.moveTo(x-67,80);c.lineTo(x+67,80);}
   else{c.moveTo(x-83,113);c.lineTo(x+83,80);}
   c.stroke();
 }
 if(num){
   for(const x of [0,256,512]){
     c.fillStyle='#eeeadd';c.fillRect(x-28,110,56,51);
     c.fillStyle='#1e2830';c.fillRect(x-27,110,54,7);
     c.textAlign='center';c.textBaseline='middle';c.font='900 35px system-ui';c.fillText(num,x,140);
   }
 }
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;
}
// Positions are still solved by the same joints. Submit the moving segments
// together, with separate vertex colours, instead of one draw per joint.
const suitFinish=new T.MeshStandardMaterial({roughness:.87});
function batchLimbs(root){
 const sets=[];
 for(const shape of [capsule,ball]){
   const parts=root.children.filter(o=>o.geometry===shape);
   if(!parts.length)continue;
   const mesh=new T.InstancedMesh(shape,suitFinish,parts.length);
   mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   root.remove(...parts);root.add(mesh);
   sets.push({parts,mesh});
 }
 let previous;
 return helmet=>{
   for(const {parts,mesh} of sets){
     let n=0;
     for(const part of parts){
       if(!part.visible)continue;
       part.updateMatrix();mesh.setMatrixAt(n,part.matrix);
       if(previous!==helmet)mesh.setColorAt(n,part.material.color);
       n++;
     }
     mesh.count=n;mesh.visible=n>0;
     if(n){
       mesh.instanceMatrix.needsUpdate=true;
       if(previous!==helmet)mesh.instanceColor.needsUpdate=true;
     }
   }
   previous=helmet;
 };
}
const jerseyCache=new Map();
export function createRider(parent,palette,merge){
 const jersey=palette.jersey??0xe16940, lid=palette.helmet??0xeec559, skin=palette.skin??0xc18a62;
 const style=({you:0,max:1,ava:2,eli:3})[palette.id]??0;
 const pants=[0x242d3d,0x373c43,0x2f263e,0x433e37][style], cuff=tint(jersey,0x1b2630,.44);
 const trim=[0xfac857,0xc2efff,0xf3bea6,0xede299][style], dark=0x23303a;
 const torso=group(parent), head=group(parent), hips=group(parent);
 const body=part(torso,torsoGeo,0xffffff,[0,0,0],[1,1,1]);
 const k=[jersey,trim,palette.number,style].join(':');
 if(!jerseyCache.has(k))jerseyCache.set(k,new T.MeshStandardMaterial({map:jerseyArt(jersey,trim,palette.number,style),roughness:.95}));
 body.material=jerseyCache.get(k);
 part(hips,pantsGeo,pants,[0,0,0],[1,1,1]);
 const neck=shortPart(parent,skin);
 const soft=group(head), hard=group(head);
 // Jaw, ears, cheekbones and nose break the silhouette below the helmet.
 ell(soft,skin,0,-.041,.014,.088,.105,.087);
 ell(soft,skin,0,-.102,.031,.061,.048,.064);
 ell(soft,tint(skin,0xf3a97d,.19),0,-.059,.100,.023,.023,.027);
 ell(soft,tint(skin,0x5c3126,.42),0,-.109,.086,.027,.003,.006);
 for(const x of [-1,1]){
   ell(soft,skin,x*.088,-.053,-.006,.015,.025,.017);
   const eye=ell(soft,0xe8ded2,x*.040,-.041,.093,.018,.008,.007);eye.rotation.y=x*.34;
   ell(soft,0x253038,x*.042,-.040,.100,.0065,.0064,.004);
   const brow=ell(soft,tint(skin,0x231916,.67),x*.038,-.025,.097,.019,.005,.004);brow.rotation.z=x*.17;
   segment(shortPart(soft,dark),V(x*.105,-.011,-.028),V(x*.056,-.133,.059),.006);
   segment(shortPart(soft,dark),V(x*.101,-.022,.052),V(x*.056,-.133,.059),.005);
 }
 segment(shortPart(soft,dark),V(-.058,-.133,.057),V(.058,-.133,.057),.006);
 ell(soft,0x262930,0,-.011,-.025,.115,.042,.113);
 part(hard,shellGeo,lid,[0,0,0],[1,1,1],.37);
 // Contrasting brim, rear adjustment dial and molded vent shapes are modeled.
 const visor=ell(hard,dark,0,.006,.114,.109,.016,.056,.43);visor.rotation.x=.12;
 ell(hard,trim,0,.013,.135,.096,.006,.033,.42);
 ell(soft,0x232730,0,-.025,-.134,.035,.018,.012);
 for(const x of [-1,1])for(const z of [-.050,.033]){
   const v=ell(hard,0x252932,x*.067,.101,z,.012,.006,.029,.68);
   v.rotation.z=x*-.43;v.rotation.y=x*-.12;
 }
 ell(hard,0x30333a,0,.127,-.024,.012,.004,.039,.65);
 merge(soft);merge(hard,undefined,helmetFinish);
 const limbs=[-1,1].map(x=>{
   const glove=group(parent), shoe=group(parent), pad=group(parent);
   ell(glove,dark,0,.013,.001,.051,.037,.045);
   ell(glove,jersey,0,.031,-.012,.051,.023,.053);
   for(let i=-1;i<=1;i++)ell(glove,dark,i*.022,.048,.006,.009,.009,.026);
   for(let i=-1.5;i<2;i++)ell(glove,dark,i*.023,.005,.032,.013,.032,.017);
   ell(glove,dark,-x*.046,.005,-.008,.021,.022,.042);
   ell(glove,0x121e29,0,.026,-.048,.043,.029,.016);
   ell(glove,dark,x*.031,.013,.020,.018,.023,.018);
   ell(glove,dark,0,.015,-.055,.044,.035,.026);
   for(let i=-1;i<=1;i++)ell(glove,tint(dark,0x8c9199,.34),i*.020,.017,.017,.009,.009,.018);
   part(shoe,bootGeo,dark,[0,0,.008],[1,1,1]);
   const sole=ell(shoe,0xc3b7a2,0,-.023,.008,.053,.012,.101);
   sole.scale.y=.010;ell(shoe,0x151d27,0,-.028,-.005,.052,.010,.100);
   ell(shoe,trim,x*.036,.007,.007,.015,.019,.038);
   for(let i=0;i<3;i++)ell(shoe,0xd9d0bd,0,.031,-.013+i*.023,.031,.004,.004);
   ell(pad,0x1b222b,0,0,.015,.066,.076,.051);
   ell(pad,0x404950,0,.009,.047,.053,.052,.027);
   ell(pad,trim,0,.028,.069,.030,.011,.005);
   merge(glove);finishGlove(glove);merge(shoe);merge(pad);
   const sleeve=shortPart(parent,jersey), arm=shortPart(parent,skin);
   return {x,glove,shoe,pad,sleeve,arm,upperArm:shortPart(parent,skin),
    thigh:shortPart(parent,pants),shin:shortPart(parent,pants),
    knee:ell(parent,pants,0,0,0,.062,.067,.059), cuff:shortPart(parent,cuff),
    elbow:ell(parent,skin,0,0,0,.041,.042,.040), wrist:shortPart(parent,dark)};
 });
 const updateLimbs=batchLimbs(parent);
 const location=V(), shoulderDir=V();
 function model(p,grips,pedals){
   const stand=p.stand??Math.min(1,Math.abs(p.steer)*2+.38);
   const hip=V(0,.933+.094*stand-.129*p.tuck-.095*p.compression,-.253+.065*stand+.070*p.tuck-.071*p.compression);
   const shoulder=V(0,1.335+.067*stand-.215*p.tuck-.186*p.compression,.042+.182*p.tuck+.045*p.compression);
   head.scale.setScalar(1.10);
   const shift=.034*Math.sin(p.crank)*(1-p.tuck)+p.steer*.048;
   shoulder.x=shift;hip.x=shift*.48;
   shoulderDir.subVectors(shoulder,hip).normalize();
   torso.position.copy(location.copy(hip).lerp(shoulder,.53));
   torso.quaternion.setFromUnitVectors(Y,shoulderDir);
   torso.scale.y=shoulder.distanceTo(hip)/.383;
   hips.position.copy(hip);hips.rotation.z=-p.steer*.21;hips.rotation.x=.18+p.tuck*.25;
   const neckBase=shoulder.clone().addScaledVector(shoulderDir,.015);
   head.position.copy(shoulder).add(V(0,.150-.011*p.tuck,.104+.034*p.tuck));
   head.rotation.set(-.123*p.tuck-.43*p.pitch,p.steer*.38,-p.roll*.54,'YXZ');
   segment(neck,neckBase,head.position.clone().add(V(0,-.103,-.008)),.045);
   for(let i=0;i<2;i++){
     const l=limbs[i],x=l.x,ped=pedals[i],grip=grips[i],phase=p.crank+(x===1?0:Math.PI);
     const kick=.11*Math.sin(phase)+p.tuck*.14;
     l.shoe.position.copy(ped).add(V(0,.060,.031));
     l.shoe.rotation.set(kick,x*.063,x*.044,'YXZ');
     const ankle=V(0,.037,-.046).applyQuaternion(l.shoe.quaternion).add(l.shoe.position);
     const socket=hip.clone().add(V(x*.096,-.039,-.009));
     const knee=bendJoint(socket,ankle,V(x*.27,.04,1),.375,.345);
     l.knee.position.copy(knee);l.pad.position.copy(knee);
     l.pad.quaternion.setFromUnitVectors(Y,socket.clone().sub(ankle).normalize());
     segment(l.thigh,knee,socket,.070,.98);segment(l.shin,ankle,knee,.047,1.09);
     const armTop=V(x*.170,.050,-.012).applyQuaternion(torso.quaternion).add(shoulder.clone().add(V(0,-.067,0)));
     const wrist=grip.clone().add(V(x*.015,.020,-.024));
     const elbow=bendJoint(armTop,wrist,V(x*.74,-.19,-.70),.282,.255);
     const hem=armTop.clone().lerp(elbow,.51);
     segment(l.sleeve,hem,armTop,.052);
     segment(l.cuff,hem.clone().lerp(armTop,.13),hem,.054);
     l.elbow.position.copy(elbow);
     segment(l.upperArm,elbow,hem,.040);
     l.wristPos=wrist;l.elbowPos=elbow.clone();
     if(helmetView)elbow.set(x*.55,.805,-.34);
     segment(l.arm,wrist,elbow,.041);
     segment(l.wrist,wrist.clone().lerp(elbow,.24),wrist,.041);
     l.glove.scale.setScalar(1.13);l.glove.position.copy(grip);l.glove.rotation.set(.11,p.steer,-x*.19,'YXZ');
   }
   updateLimbs(helmetView);
 }
 // The camera sits just ahead of the face. No head geometry near the eye plane.
 const localEye=V(0,-.084,-.016);
 function eye(worldPosition){return head.localToWorld(worldPosition.copy(localEye));}
 let helmetView=false;
 function setHelmetView(on){
   if(on===helmetView)return;helmetView=on;
   head.visible=torso.visible=neck.visible=hips.visible=!on;
   for(const l of limbs){
     if(l.wristPos){
       const end=on?V(l.x*.55,.805,-.34):l.elbowPos;
       segment(l.arm,l.wristPos,end,.041);
       segment(l.wrist,l.wristPos.clone().lerp(end,.24),l.wristPos,.041);
     }
     for(const part of ['cuff','elbow','sleeve','upperArm','thigh','knee','pad','shin','shoe'])l[part].visible=!on;
   }
   updateLimbs(on);
 }
 return {model,eye,setHelmetView};
}
