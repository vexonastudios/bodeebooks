import {hardware} from './cockpit.js';
import * as T from './vendor/three.module.min.js';
import {createRider} from './bmx-rider.js';
const m=new Map(),cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,10);
const newV=(x,y,z)=>new T.Vector3(x,y,z);
const mat=c=>{if(!m.has(c))m.set(c,new T.MeshStandardMaterial({color:c,roughness:.8}));return m.get(c)};
function mesh(g,c,x,y,z,sx,sy,sz,p){const o=new T.Mesh(g,mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;}
function box(x,y,z,sx,sy,sz,c,p){return mesh(cube,c,x,y,z,sx,sy,sz,p);}
const rigidMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.69});
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.19});
function mergeRigid(group, objects=group.children.filter(o=>o.isMesh&&!o.material.map), finish=rigidMaterial){
 const p=[],n=[],c=[],idx=[],v=new T.Vector3(),normalMat=new T.Matrix3();
 for(const o of objects){
   const {position,normal}=o.geometry.attributes, base=p.length/3, col=o.material.color;
   o.updateMatrix();normalMat.getNormalMatrix(o.matrix);
   for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i).applyMatrix4(o.matrix);p.push(v.x,v.y,v.z);
     v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMat);n.push(v.x,v.y,v.z);c.push(col.r,col.g,col.b);
   }
   if(o.geometry.index){for(const j of o.geometry.index.array)idx.push(j+base);}
   else for(let i=0;i<position.count;i++)idx.push(i+base);
 }
 if(!idx.length)return;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);
 group.remove(...objects);group.add(new T.Mesh(g,finish));
}
export function makeBike(parent,palette={}){
const bike=new T.Group(),lean=new T.Group(),rider=new T.Group();
parent.add(bike);bike.add(lean);lean.add(rider);
const sphere=new T.SphereGeometry(1,14,10), Y=newV(0,1,0), axis=newV(), midpoint=newV();
const point=(x=0,y=0,z=0)=>newV(x,y,z);
function segment(o,a,b,r){
 axis.subVectors(b,a);
 o.position.copy(midpoint.addVectors(a,b).multiplyScalar(.5));
 o.scale.set(r,Math.max(.000001,axis.length()),r);
 o.quaternion.setFromUnitVectors(Y,axis.normalize());
 return o;
}
function tube(a,b,r,c,p=rider){return segment(mesh(cyl,c,0,0,0,1,1,1,p),point(...a),point(...b),r);}
const tire=0x152025,rimColor=0xaebec0,metal=0x6c898d,frameColor=palette.bike??0x45d5ad, weld=0x258a78;
const fork=new T.Group();fork.position.set(0,.79,.46);rider.add(fork);
const wheels=[], wheelGeo=new T.TorusGeometry(.277,.042,10,32), rimGeo=new T.TorusGeometry(.238,.013,6,32);
for(const front of [false,true]){
 const w=new T.Group();w.position.set(0,front?-.47:.32,front ? .17 : -.61);(front?fork:rider).add(w);wheels.push(w);
 mesh(wheelGeo,tire,0,0,0,1,1,1,w).rotation.y=Math.PI/2;
 for(let i=0;i<52;i++){
   const a=i*Math.PI/26;
   const block=box(i%2?.019:-.019,Math.sin(a)*.313,Math.cos(a)*.313,.038,.014,.023,i%4===0?0x41433f:0x2c2e2b,w);
   block.rotation.x=-a+Math.PI/2;
 }
 mesh(rimGeo,rimColor,0,0,0,1,1,1,w).rotation.y=Math.PI/2;
 for(const x of [-.035,.035])mesh(new T.TorusGeometry(.265,.005,5,32),0x53666a,x,0,0,1,1,1,w).rotation.y=Math.PI/2;
 tube([-.115,0,0],[.115,0,0],.028,metal,w);
 for(let i=0;i<18;i++){const a=i*Math.PI/9; tube([i%2 ? .032 : -.032,0,0],[0,Math.sin(a)*.233,Math.cos(a)*.233],.0045,0x819699,w);}
 box(.033,.285,.025,.007,.017,.092,front?0xedc67c:0x86e9c1,w).rotation.x=-.08;
}
const bb=[0,.355,.006],seat=[0,.717,-.245],head=[0,.79,.46],headLow=[0,.639,.432];
tube(bb,seat,.035,frameColor);tube(bb,headLow,.047,frameColor);tube(seat,head,.041,frameColor);
tube(headLow,head,.051,weld);tube(seat,[0,.787,-.269],.023,metal);
const saddle=mesh(sphere,0x1d292f,0,.79,-.278,.117,.035,.153,rider);saddle.rotation.x=-.08;
for(const x of [-1,1]){
 tube([x*.067,.32,-.61],[x*.037,.355,.006],.023,frameColor);
 tube([x*.067,.32,-.61],[x*.022,.694,-.245],.020,frameColor);
 tube([x*.065,-.47,.17],[x*.05,-.055,.015],.028,0x263a41,fork);
 tube([x*.065,-.47,.17],[x*.065,-.38,.133],.022,metal,fork);
 tube([x*.067,-.33,-.015],[x*.14,-.055,-.02],.022,0x27373d,fork);
 tube([x*.14,-.055,-.02],[x*.245,.204,-.02],.021,0x27373d,fork);
 tube([x*.245,.204,-.02],[x*.402,.206,-.047],.026,0x182329,fork);
 // Rubber ribs, alloy bar ends, brake levers and braided cable.
 for(let i=0;i<15;i++){
   const u=.255+i*.010;
   tube([x*u,.205,-.021-(u-.245)*.17],[x*(u+.003),.205,-.021-(u-.242)*.17],.0275,0x334149,fork);
 }
 tube([x*.397,.205,-.047],[x*.41,.205,-.05],.029,frameColor,fork);
 tube([x*.224,.176,-.02],[x*.246,.205,-.02],.026,metal,fork);
 tube([x*.228,.18,-.02],[x*.259,.197,.068],.009,metal,fork);

 const path=new T.CatmullRomCurve3([[.24,.189,.05],[.182,.159,.137],[.081,.128,.20],[.022,.033,.16],[.044,-.222,.071]].map(([u,v,w])=>point(u*x,v,w)));
 mesh(new T.TubeGeometry(path,18,.004,6,false),0x232a30,0,0,0,1,1,1,fork);
}
tube([-.108,.15,-.021],[.108,.15,-.021],.024,0x1a2a32,fork);
for(const x of [-1,1])tube([x*.09,.15,-.021],[x*.102,.15,-.021],.025,frameColor,fork);
hardware(fork,tube,box,mesh,frameColor);
tube([0,.085,-.03],[0,.118,-.04],.04,0x192936,fork);
tube([-.14,-.055,-.02],[.14,-.055,-.02],.021,0x263a41,fork);
tube([-.22,.15,-.021],[.22,.15,-.021],.012,metal,fork);
tube([0,0,0],[0,.093,-.029],.03,metal,fork);
const gear=mesh(new T.TorusGeometry(.091,.011,7,24),0x839ca1,.085,bb[1],bb[2],1,1,1,rider);gear.rotation.y=Math.PI/2;
tube([.086,.433,.006],[.086,.371,-.612],.008,0x647c80);
tube([.086,.270,.006],[.086,.283,-.612],.008,0x647c80);
mergeRigid(rider,undefined,enamel);
mergeRigid(fork,undefined,enamel);
wheels.forEach(w=>mergeRigid(w));
const body=new T.Group();rider.add(body);
const kid=createRider(body,palette);
const controls=[-1,1].map(x=>({
 x,pedal:box(0,0,0,.118,.029,.095,0x475e61,rider),crank:tube(bb,seat,.017,metal),
 grip:point(),ped:point()
}));
let numberPlate;
if(palette.number){
 const cv=document.createElement('canvas');cv.width=96;cv.height=68;const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff4d7';ctx.fillRect(0,0,96,68);ctx.strokeStyle='#263744';ctx.lineWidth=6;ctx.strokeRect(3,3,90,62);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#182e35';ctx.font='900 43px system-ui';ctx.fillText(palette.number,48,36);
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;
 const plate=new T.Mesh(new T.PlaneGeometry(.235,.15),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));plate.position.set(0,.101,.037);fork.add(plate);numberPlate=plate;
}

// Fork and frame have independent motion. Keeping the child's skeleton
// outside this hierarchy lets the shoes release while the hands stay planted.
const chassis=groupAt(rider,'Tabletop'),frame=groupAt(chassis,'Rear triangle');
function groupAt(parent,name){const g=new T.Group();g.name=name;parent.add(g);return g;}
for(const o of [...rider.children])if(o!==body&&o!==chassis)(o===fork?chassis:frame).add(o);
const stem=point(0,.79,.46),pivot=point(0,.96,.38),local=point();
function swing(g,centre){
 g.position.copy(centre).sub(local.copy(centre).applyQuaternion(g.quaternion));
}
function model(p){
 bike.position.set(p.x,p.y+.002+.32*(1-Math.cos(p.pitch)*Math.cos(p.roll)),p.z);bike.rotation.y=p.a+p.airSpin;
 lean.rotation.set(-p.pitch,0,-p.roll);
 // Rotate the full rig about the combined centre of mass, not the tyre patch.
 const flip=p.flip||0;
 rider.rotation.x=-flip;
 rider.position.set(0,.86*(1-Math.cos(flip)),.86*Math.sin(flip));
 const table=p.tabletop||0,whip=p.whip||0,fall=p.fall||0;
 chassis.rotation.set(-.17*table+.43*fall,.46*table+.5*fall,-1.13*table-.73*fall,'YXZ');
 swing(chassis,pivot);
 chassis.position.y+=.095*table+.16*fall;
 frame.rotation.y=whip;
 swing(frame,stem);
 fork.rotation.y=p.steer+(p.barTurn||0)-.52*table;
 body.position.set(.36*fall,-.18*fall,-.42*fall);
 body.rotation.set(.75*fall,0,.9*fall);
 wheels[0].rotation.x=wheels[1].rotation.x=p.wheel;
 for(const c of controls){
   const x=c.x, phase=p.crank+(x===1?0:Math.PI);
   c.ped.set(x*.135,bb[1]+Math.sin(phase)*.133,bb[2]+Math.cos(phase)*.133);
   c.pedal.position.copy(c.ped);segment(c.crank,point(x*.09,bb[1],bb[2]),c.ped,.017);
   c.grip.set(x*.322,.204,-.034).applyQuaternion(fork.quaternion).add(fork.position);
   c.grip.applyQuaternion(chassis.quaternion).add(chassis.position);
   c.ped.applyQuaternion(chassis.quaternion).add(chassis.position);
   const kick=p.kickOut||0;
   if(kick)c.ped.lerp(point(x*.38,.74+x*.09,-.16+x*.17),kick);
   if(p.feet)c.ped.lerp(point(x*.69,.75,-.16),p.feet);
   if(p.superman)c.ped.lerp(point(x*.153,1.141+x*.025,-1.236),p.superman);
   if(fall){
     c.grip.lerp(point(x*.48,.92,.41),Math.abs(fall));
     c.ped.lerp(point(x*.23,.42,-.37),Math.abs(fall));
   }
   // Let go before the grips cross the centreline, then catch them.
   if(p.release)c.grip.lerp(point(x*.39,1.19,.32+x*.06),p.release);
   if(p.noHands)c.grip.lerp(point(x*.656,1.402,.23),p.noHands);
 }
 kid.model(p,controls.map(c=>c.grip),controls.map(c=>c.ped));
}
function setHelmetView(on){
 kid.setHelmetView(on);
 if(numberPlate)numberPlate.visible=!on;
 wheels[0].visible=!on;
}
// Helmet anchor follows suspension, with limited side sway and no yaw from tricks.
let pose;
function eye(v,aspect=1.7){
 const p=pose,heading=p.a;
 const back=-.077+Math.max(0,1.14-aspect)*.37;
 const side=p.roll*.83-(p.sway||0)*.68;
 const reach=back-.027*(p.load||0)+.054*(p.lift||0);
 return v.set(p.x+Math.cos(heading)*side-Math.sin(heading)*reach,
   p.y+1.428-.064*p.compression-.044*p.tuck+.028*(p.stand||0),
   p.z-Math.sin(heading)*side-Math.cos(heading)*reach);
}
return {bike,body, model(p){pose=p;model(p)}, eye, setHelmetView};
}
