import {hardware} from './cockpit.js';
import {wheelSet,frameSet,barSet,basket,forkSet,gripsByStyle} from './cycle-parts.js';
import {motif,printMotif} from './bike-design.js';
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
   const {position,normal,color}=o.geometry.attributes, base=p.length/3, col=o.material.color;
   o.updateMatrix();normalMat.getNormalMatrix(o.matrix);
   for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i).applyMatrix4(o.matrix);p.push(v.x,v.y,v.z);
     v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMat);n.push(v.x,v.y,v.z);
     if(color)c.push(color.getX(i),color.getY(i),color.getZ(i));
     else c.push(col.r,col.g,col.b);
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
const Y=newV(0,1,0), axis=newV(), midpoint=newV();
const point=(x=0,y=0,z=0)=>newV(x,y,z);
function segment(o,a,b,r){
 axis.subVectors(b,a);
 o.position.copy(midpoint.addVectors(a,b).multiplyScalar(.5));
 o.scale.set(r,Math.max(.000001,axis.length()),r);
 o.quaternion.setFromUnitVectors(Y,axis.normalize());
 return o;
}
function tube(a,b,r,c,p=rider){return segment(mesh(cyl,c,0,0,0,1,1,1,p),point(...a),point(...b),r);}
const ink=0x17212e,alloy=0xc3ccd2,metal=0x677480,brass=0xe4ae5d,ivory=0xfff4d5;
const frameColor=palette.bike??0x45d5ad,rimColor=palette.rim??0x394454;
const rise=palette.rise??0;
const style=palette.style,trail=style==='trail',high=style==='wheelie',beach=style==='cruiser';
const sprint=!style&&palette.drive>1,park=!style&&palette.hop>1;
const custom=palette.custom??{},bar=custom.bars?['','bmx','trail','wheelie','road','cruiser'][custom.bars]:style;
const [gripX,gripY,gripZ]=gripsByStyle[bar]??[.322,.204,-.034];
const fork=new T.Group();fork.name='Steering';fork.position.set(0,.79,.46);rider.add(fork);
const axle=trail?groupAt(fork,'Fork lowers'):fork;
const wheels=[],tau=Math.PI*2;
const spindle=(g,y,z,x1,x2,r,c)=>tube([x1,y,z],[x2,y,z],r,c,g);
const slim=new T.CylinderGeometry(1,1,1,4,1,true);
function wire(g,a,b,r,c){
 segment(mesh(slim,c,0,0,0,1,1,1,g),point(...a),point(...b),r);
}
function sweep(g,path,r,c,steps=10){
 const curve=new T.CatmullRomCurve3(path.map(v=>point(...v)));
 mesh(new T.TubeGeometry(curve,steps,r,8,false),c,0,0,0,1,1,1,g);
}
// A continuous tyre casing and dished rim on the physics axle. Each row
// gives the distance from the wheel centre plane, radius and finish.
function turned(g,section,sides=48){
 const geo=new T.LatheGeometry(section.map(([x,r])=>new T.Vector2(r,x)),sides);
 const colors=section.map(([, ,color])=>new T.Color(color));
 const attr=[];
 for(let i=0;i<=sides;i++)for(const c of colors)attr.push(c.r,c.g,c.b);
 geo.setAttribute('color',new T.Float32BufferAttribute(attr,3));
 mesh(geo,0xffffff,0,0,0,1,1,1,g).rotation.z=-Math.PI/2;
}
const draw={tube,sweep,box,wire,turned,spindle,band,frame:rider,fork,paint:frameColor,rim:rimColor,custom};
function bmxTyre(w){
 const gum=park?0x363136:sprint?0x202632:0xaf7040;
 const half=[[.018,.248,ink],[.032,.258,0x292831],[.037,.263,gum],[.041,.279,gum],
   [.040,.284,0x1a1a1e],[.036,.302,0x28282c],[.024,.313,0x252529]];
 turned(w,[...half.map(([x,r,c])=>[-x,r,c]),[0,.32,0x39383c],...half.reverse()]);
 // Shallow herringbone shoulders leave a smooth centre rolling strip.
 for(let i=0;i<48;i++){
   const a=i*tau/48,s=i%2?1:-1;
   const block=box(s*.022,.311*Math.cos(a),.311*Math.sin(a),.031,.009,.016,0x12161c,w);
   block.rotation.set(a,s*.39,-s*.45);
 }
}
function bmxWheel(w){
 turned(w,[[-.019,.258,metal],[-.021,.252,alloy],[-.021,.245,alloy],[-.02,.242,rimColor],
   [-.015,.224,rimColor],[0,.217,ink],[.015,.224,rimColor],[.02,.242,rimColor],
   [.021,.245,alloy],[.021,.252,alloy],[.019,.258,metal]]);
 for(const s of [-1,1]){
   // Cross-laced pairs on opposing flanges.
   for(let i=0;i<14;i++){
     const a=(i+(s>0?.5:0))*tau/14,b=a+(i%2?1:-1)*.81;
     wire(w,[s*.036,.031*Math.cos(b),.031*Math.sin(b)],
       [s*.006,.224*Math.cos(a),.224*Math.sin(a)],.0031,i%2?0x58606b:0x9cabb8);
   }
   for(const start of [.32,Math.PI+.32])for(let i=0;i<4;i++){
     const a=start+i*.096;
     const mark=box(s*.02,.235*Math.cos(a),.235*Math.sin(a),.003,.013,.014,i?frameColor:ivory,w);
     mark.rotation.set(a,0,-s*.24);
   }
 }
}
for(const front of [false,true]){
 const w=new T.Group();w.name=front?'Front wheel':'Rear wheel';
 const g=front?axle:rider;
 w.position.set(0,(front?-.47:.32)-rise,front ? .17 : -.61);g.add(w);wheels.push(w);
 if(!style&&!custom.tires)bmxTyre(w);
 if(style||custom.tires||custom.wheels)wheelSet(w,front,style,draw);else bmxWheel(w);
 spindle(w,0,0,-.068,.068,.02,metal);
 spindle(w,0,0,-.031,.031,.025,frameColor);
 for(const s of [-1,1]){
   spindle(w,0,0,s*.03,s*.041,.038,ink);
   spindle(w,0,0,s*.041,s*.045,.036,alloy);
   spindle(w,0,0,s*.045,s*.054,.027,brass);
   // Axle nuts and hollow-ended grind pegs stay fixed to the dropouts.
   const {y,z}=w.position;
   const peg=park||!front&&(high||!style&&!sprint),end=peg?.187:.105;
   spindle(g,y,z,s*.057,s*.092,.027,alloy);
   spindle(g,y,z,s*.087,s*end,.023,ink);
   spindle(g,y,z,s*.094,s*.102,.024,frameColor);
   spindle(g,y,z,s*end,s*(end+.005),.023,metal);
   spindle(g,y,z,s*(end+.005),s*(end+.007),.016,peg?0x070d14:alloy);
 }
}
const bb=[0,.355,.006],seat=[0,park||trail?.62:style==='road'?.724:.677,-.204],head=[0,.79,.46],headLow=[0,.647,.488];
// The saddle, hands, pedals and rider all share upper-frame coordinates.
// Only the rolling gear drops. The head tubes share a vertical steering axis.
const lower=([x,y,z])=>[x,y-rise,z];
function band(a,b,from,to,r,c){
 const at=t=>a.map((u,i)=>u+(b[i]-u)*t);
 tube(at(from),at(to),r,c);
}
if(style)frameSet(style,bb,seat,head,headLow,draw);
else{
 tube(bb,seat,.024,frameColor);tube(bb,headLow,.033,frameColor);tube(seat,head,.025,frameColor);
 band(seat,head,.03,.21,.0255,ink);
 band(seat,head,.21,.228,.0256,ivory);
 band(bb,headLow,.12,.71,.0337,ink);
 for(let i=0;i<3;i++)band(bb,headLow,.605+i*.051,.634+i*.051,.0344,i===2?ivory:frameColor);
}
tube(headLow,head,.036,frameColor);
band(headLow,head,-.077,.064,.038,ink);
band(headLow,head,.88,1.05,.038,metal);
// Place a separate cut of the vinyl on each side, never facing inward.
// Meshes are merged with the frame below, so artwork adds no draw calls.
const vinyl=custom.ink;
const dye=new T.Color(vinyl??0xffffff);
const backing=dye.r*.213+dye.g*.715+dye.b*.072>.21?0x102332:0xfff0cd;
function sticker(path,side=1){
 const p=[];
 for(let i=0;i<path.length;i+=2)p.push(new T.Vector2(side*(path[i]/100-.5),.5-path[i+1]/24));
 return new T.ShapeGeometry(new T.Shape(p));
}
function transfer(parent,x,y,z,angle,w,h,color){
 for(const s of [-1,1])for(const path of motif(custom.decal)){
   const mark=mesh(sticker(path,s),color,s*x,y,z,w,h,1,parent);
   mark.rotation.set(angle,s*Math.PI/2,0);
 }
}
if(custom.decal){
 if(beach){
   box(0,.493,.149,.048,.084,.345,backing,rider).rotation.x=-.19;
   transfer(rider,.025,.493,.149,-.19,.31,.066,vinyl);
 }else if(style==='fat'){
   for(const s of [-1,1])box(s*.045,.602,.114,.006,.083,.312,backing,rider).rotation.x=-.18;
   transfer(rider,.049,.602,.114,-.18,.29,.065,vinyl);
 }else{
   const r=trail?.046:high?.033:style==='road'?.032:.038;
   const mid=bb.map((n,i)=>n+(headLow[i]-n)*.51);
   const slope=-Math.atan2(headLow[1]-bb[1],headLow[2]-bb[2]);
   band(bb,headLow,.17,.85,r,backing);
   for(const s of [-1,1])box(s*(r-.004),mid[1],mid[2],.012,r*1.63,.364,backing,rider).rotation.x=slope;
   transfer(rider,r+.003,mid[1],mid[2],slope,.336,r*1.4,vinyl);
 }
 for(const offset of [.21,.32,.43])band(headLow,head,offset,offset+.067,.037,vinyl);
}
band(bb,seat,.63,.8,.0247,ink);
band(bb,seat,.81,.85,.025,ivory);
spindle(rider,bb[1],bb[2],-.066,.066,.047,ink);
spindle(rider,bb[1],bb[2],-.078,.078,.033,metal);
if(rise){
 const hub=lower(bb),lug=lower(seat),crown=lower(head);
 // A second diamond with a cross shaft instead of a second set of pedals.
 tube(hub,lug,.026,frameColor);tube(hub,lower(headLow),.034,frameColor);
 tube(lug,crown,.026,frameColor);tube(lower(headLow),crown,.037,frameColor);
 tube(lug,seat,.022,frameColor);tube(lug,bb,.025,frameColor);
 tube(bb,crown,.033,frameColor);
 tube(crown,headLow,.027,ink);
 band(crown,headLow,.04,.96,.029,frameColor);
 band(crown,headLow,.35,.84,.030,ink);
 band(bb,crown,.28,.84,.034,ink);
 band(hub,lower(headLow),.18,.75,.035,ink);
 for(const [a,b,r] of [[bb,crown,.035],[hub,lower(headLow),.036],[crown,headLow,.031]]){
   for(let i=0;i<3;i++)band(a,b,.45+i*.069,.49+i*.069,r,i===1?ivory:frameColor);
 }
 for(const t of [0,.91])band(lug,seat,t,t+.09,.028,ink);
 band(lug,crown,.08,.30,.027,ink);
 band(lug,crown,.30,.33,.028,ivory);
 band(lower(headLow),crown,-.06,.08,.039,ink);
 band(lower(headLow),crown,.90,1.07,.039,alloy);
 // Knurled step on the rear post for climbing up from the axle pegs.
 const stepY=lug[1]+rise*.33;
 spindle(rider,stepY,lug[2],-.145,.145,.019,metal);
 for(const s of [-1,1]){
   spindle(rider,stepY,lug[2],s*.046,s*.142,.022,ink);
   spindle(rider,stepY,lug[2],s*.13,s*.14,.023,ivory);
 }
 spindle(rider,hub[1],hub[2],-.081,.081,.042,ink);
 spindle(rider,hub[1],hub[2],-.085,.085,.021,alloy);
}
// Pivotal seat, distinct pan, edge piping and raised tail.
tube(seat,[0,.771,-.254],.017,metal);
band(seat,[0,.771,-.254],-.03,.25,.028,ink);
spindle(rider,seat[1]+.007,seat[2]-.027,-.034,.034,.008,alloy);
for(const s of [-1,1]){
 sweep(rider,[[s*.025,.765,-.356],[s*.018,.741,-.253],[s*.012,.764,-.174]],.006,metal,6);
}
const saddle=beach?0x994e29:high?0x442350:0x252833;
for(const [y,width,length,h,c] of [[.774,.078,.135,.023,ink],[.786,.083,.137,.02,frameColor],[.798,.084,.138,.026,saddle]]){
 const geo=new T.SphereGeometry(1,18,8),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
   const z=p.getZ(i);
   p.setX(i,p.getX(i)*(1-(high?.16:.49)*z));p.setY(i,p.getY(i)+(high?2.6:.58)*z*z-.31*z);
 }
 geo.computeVertexNormals();mesh(geo,c,0,y,high?-.338:-.256,width*(beach?1.28:style==='road'?.8:1),h,high?.219:length,rider);
}
for(const x of [-1,1]){
 const dropout=[x*.073,.32,-.61];
 sweep(rider,[dropout,[x*.066,.339,-.347],[x*.051,.35,-.215],[x*.04,.355,.006]].map(lower),.015,frameColor);
 sweep(rider,[dropout,[x*.068,.506,-.413],[x*.054,.591,-.313],[x*.014,seat[1]-.006,seat[2]]].map(lower),.014,frameColor);
 spindle(rider,.32-rise,-.61,x*.06,x*.084,.032,frameColor);
 tube(lower([x*.07,.321,-.604]),lower([x*.068,.387,-.54]),.016,ink);
 tube(lower([x*.059,.502,-.414]),lower([x*.049,.558,-.479]),.009,ink);
 spindle(rider,.524-rise,-.458,x*.02,x*.058,.011,metal);
 spindle(rider,.505-rise,-.411,x*.055,x*.08,.011,alloy);
}
if(style)forkSet(style,axle,draw);
else{
// Tapered fork, crown and continuous rise from the handlebar clamp.
for(const x of [-1,1]){
 const leg=[x*.067,-.47,.17];
 sweep(fork,[leg,[x*.064,-.395,.118],[x*.058,-.186,.044],[x*.029,-.141,.029]].map(lower),.018,ink);
 tube(lower([x*.061,-.324,.092]),lower([x*.058,-.176,.045]),.02,0x333c49,fork);
 tube(lower([x*.061,-.257,.071]),lower([x*.059,-.235,.064]),.0207,frameColor,fork);
}
}
if(beach)basket(draw);
if(bar)barSet(bar,draw);
else{
for(const x of [-1,1]){
 sweep(fork,[[x*.029,.042,-.034],[x*.122,.043,-.03],[x*.166,.069,-.022],
   [x*.218,.178,-.018],[x*.245,.204,-.02],[x*.27,.205,-.024]],.014,0x2a333e);
 tube([x*.245,.204,-.02],[x*.402,.206,-.047],.026,custom.accent?vinyl:0x182329,fork);
 // Rubber ribs, alloy bar ends, brake levers and braided cable.
 for(let i=0;i<15;i++){
   const u=.255+i*.010;
   tube([x*u,.205,-.021-(u-.245)*.17],[x*(u+.003),.205,-.021-(u-.242)*.17],.0275,0x334149,fork);
 }
 tube([x*.397,.205,-.047],[x*.41,.205,-.05],.029,frameColor,fork);
 tube([x*.224,.176,-.02],[x*.246,.205,-.02],.026,metal,fork);
 tube([x*.228,.18,-.02],[x*.259,.197,.068],.009,metal,fork);

 const cable=[[.24,.189,.05],[.182,.159,.137],[.081,.128,.20],[.022,.033,.16]];
 if(rise)cable.push([.04,-.16,.073],[.04,-rise,.073]);
 const path=new T.CatmullRomCurve3([...cable,lower([.044,-.222,.071])].map(([u,v,w])=>point(u*x,v,w)));
 mesh(new T.TubeGeometry(path,rise?32:18,.004,6,false),0x232a30,0,0,0,1,1,1,fork);
}
tube([-.108,.15,-.021],[.108,.15,-.021],.024,0x1a2a32,fork);
for(const x of [-1,1])tube([x*.09,.15,-.021],[x*.102,.15,-.021],.025,frameColor,fork);
hardware(fork,tube,box,mesh,frameColor);
spindle(fork,.042,-.034,-.121,.121,.014,ink);
spindle(fork,.15,-.021,-.22,.22,.012,metal);
}
// A padded wrap faces the rider. It steers and spins with the real bars.
if(custom.decal){
 const y=bar==='wheelie'?.214:bar==='bmx'?.184:.169;
 const z=bar==='wheelie'?-.064:bar==='bmx'?-.055:-.061;
 const pitch=.68;
 box(0,y,z,.165,.052,.028,backing,fork).rotation.x=pitch;
 for(const s of [-1,1])box(s*.074,y,z,.007,.054,.03,vinyl,fork).rotation.x=pitch;
 for(const path of motif(custom.decal)){
   const patch=mesh(sticker(path),vinyl,0,y+.015*Math.sin(pitch),z-.015*Math.cos(pitch),.126,.031,1,fork);
   patch.rotation.set(pitch,Math.PI,0);
 }
}
tube([0,.085,-.03],[0,.118,-.04],.04,0x192936,fork);
spindle(fork,-.148-rise,.029,-.058,.058,.025,ink);
if(rise)tube([0,0,0],[0,-.148-rise,.029],.018,metal,fork);
tube([0,0,0],[0,.093,-.029],.029,metal,fork);
tube([0,.012,-.015],[0,.067,-.034],.036,ink,fork);
tube([0,.056,-.036],[0,.109,-.06],.028,0x29323a,fork);
spindle(rider,.59-rise,-.319,-.052,.052,.011,frameColor);
spindle(rider,.558-rise,-.479,-.05,.05,.003,alloy);
const housing=[[.027,.763,.46],[.02,.736,.273],[.014,seat[1]-.031,-.193]];
if(rise)housing.push([.025,.52,-.208],lower([.025,.76,-.208]));
sweep(rider,[...housing,lower([.032,.607,-.377]),lower([.05,.558,-.479])],.0045,ink,14);
// Chain wraps both pitch circles along their external tangents. Keep
// the outer plates on the frame and rotate the five-arm spider with the feet.
const chainX=.074;
function chain(x,a,r1,b,r2){
 const dy=b[1]-a[1],dz=b[2]-a[2],span=Math.hypot(dy,dz);
 const slope=Math.atan2(dy,dz),spread=Math.asin((r2-r1)/span);
 const links=Math.round(span/.023);
 for(const [hub,r] of [[a,r1],[b,r2]]){
   const ring=mesh(new T.TorusGeometry(r,.007,5,32),brass,x,hub[1],hub[2],1,1,1,rider);
   ring.rotation.y=Math.PI/2;
 }
 for(const angle of [-slope-spread,Math.PI-slope+spread]){
   const offset=(hub,r)=>[x,hub[1]+r*Math.cos(angle),hub[2]+r*Math.sin(angle)];
   const from=offset(a,r1),to=offset(b,r2);
   wire(rider,from,to,.008,metal);
   for(let i=0;i<links;i++){
     const v=from.map((u,j)=>u+(i+.5)/links*(to[j]-u));
     box(x+Math.sign(x)*.005,v[1],v[2],.006,.012,.018,i%2?brass:0xf5d192,rider).rotation.x=-Math.atan2(to[1]-from[1],to[2]-from[2]);
   }
 }
}
const driveSide=rise?-1:1;
spindle(rider,.32-rise,-.61,driveSide*.056,driveSide*.07,.037,metal);
chain(driveSide*chainX,lower([0,.32,-.61]),.037,lower(bb),rise?.06:.091);
if(rise){
 chain(chainX,lower(bb),.06,bb,.091);
 for(const x of [-chainX,chainX])spindle(rider,bb[1]-rise,bb[2],x-.005,x+.005,.057,metal);
}
mergeRigid(rider,undefined,enamel);
if(trail)mergeRigid(axle,undefined,enamel);
mergeRigid(fork,undefined,enamel);
wheels.forEach(w=>mergeRigid(w));
const body=new T.Group();rider.add(body);
const athlete=createRider(body,palette);
const armLength=.16;
const crank=groupAt(rider,'Crankset');
crank.position.set(...bb);
const gear=mesh(new T.TorusGeometry(.082,.008,6,32),ink,chainX,0,0,1,1,1,crank);
gear.rotation.y=Math.PI/2;
for(let i=0;i<5;i++){
 const a=i*tau/5,y=.078*Math.cos(a),z=.078*Math.sin(a);
 const arm=box(chainX,y*.5,z*.5,.012,.08,.018,ink,crank);
 arm.rotation.x=a;
 spindle(crank,y*.79,z*.79,.077,.083,.007,alloy);
}
const controls=[-1,1].map(x=>{
 const pedal=groupAt(rider,x<0?'Right pedal':'Left pedal');
 spindle(crank,0,0,x*.08,x*.104,.024,ink);
 spindle(crank,0,0,x*.104,x*.107,.013,alloy);
 box(x*.092,0,x*armLength/2,.022,.032,armLength,0x343d46,crank);
 box(x*.104,0,x*armLength/2,.003,.009,.095,alloy,crank);
 spindle(crank,0,x*armLength,x*.081,x*.103,.017,ink);
 spindle(pedal,0,0,-.061,.061,.011,metal);
 for(const s of [-1,1]){
   box(0,0,s*.047,.114,.021,.013,ink,pedal);
   box(s*.051,0,0,.012,.023,.095,frameColor,pedal);
   box(0,0,s*.054,.054,.01,.003,brass,pedal);
   for(const u of [-1,0,1])box(u*.046,.012,s*.045,.006,.006,.006,alloy,pedal);
 }
 mergeRigid(pedal,undefined,enamel);
 return {x,pedal,grip:point(),ped:point()};
});
mergeRigid(crank,undefined,enamel);
const grips=controls.map(c=>c.grip),feet=controls.map(c=>c.ped);
let numberPlate;
if(palette.number){
 const cv=document.createElement('canvas');cv.width=96;cv.height=68;const ctx=cv.getContext('2d');
 ctx.fillStyle='#fff4d7';ctx.fillRect(0,0,96,68);ctx.strokeStyle='#263744';ctx.lineWidth=6;ctx.strokeRect(3,3,90,62);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#182e35';ctx.font='900 43px system-ui';ctx.fillText(palette.number,48,custom.decal?28:36);
 if(custom.decal){
   ctx.fillStyle='#'+backing.toString(16).padStart(6,'0');ctx.fillRect(3,49,90,16);
   printMotif(ctx,custom.decal,'#'+vinyl.toString(16).padStart(6,'0'),14,50,68,14);
 }
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;
 const plate=new T.Mesh(new T.PlaneGeometry(.235,.15),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));
 plate.position.set(0,beach?-.02:.101,beach?.358:.037);fork.add(plate);numberPlate=plate;
}

// Fork and frame have independent motion. Keeping the rider's skeleton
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
 const centre=.86-rise*.5;
 rider.position.set(0,rise+centre*(1-Math.cos(flip)),centre*Math.sin(flip));
 if(trail){
   // The head tube dives around the rear axle under load. Extend the
   // fork lowers back to the rolling plane without moving the rider's feet.
   const dive=Math.min(1,Math.max(0,p.compression||0))*.042;
   rider.rotation.x+=dive;
   rider.position.y+=.32*(1-Math.cos(dive))-.61*Math.sin(dive);
   rider.position.z-=.61*(1-Math.cos(dive))+.32*Math.sin(dive);
   axle.position.y=1.24*Math.sin(dive);
   axle.position.z=1.24*(Math.cos(dive)-1);
 }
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
 // Positive cadence drives the leading foot down, matching wheel rotation.
 crank.rotation.x=p.crank;
 for(const c of controls){
   const x=c.x;
   c.ped.set(x*.135,0,x*armLength).applyQuaternion(crank.quaternion).add(crank.position);
   c.pedal.position.copy(c.ped);
   c.grip.set(x*gripX,gripY,gripZ).applyQuaternion(fork.quaternion).add(fork.position);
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
   if(p.release)c.grip.lerp(point(x*.43,1.145,.465+x*.028),p.release);
   if(p.noHands)c.grip.lerp(point(x*.692,1.406,.344),p.noHands);
 }
 athlete.model(p,grips,feet);
 const planted=1-Math.max(p.feet||0,p.kickOut||0,p.superman||0,Math.abs(fall));
 for(let i=0;i<2;i++)controls[i].pedal.rotation.x=athlete.footPitch[i]*planted;
}
function setHelmetView(on){
 athlete.setHelmetView(on);
 if(numberPlate)numberPlate.visible=!on;
 frame.visible=!on;
}
// Helmet anchor follows suspension, with limited side sway and no yaw from tricks.
let pose;
function eye(v,aspect=1.7){
 const p=pose,heading=p.a;
 const slope=Math.max(-.4,Math.min(.32,p.pitch||0));
 const back=-.113+Math.max(0,1.14-aspect)*.24;
 // Follow the raised steering column through bank and pitch. Do not add
 // the extra height to the horizon rotation or stretch the rider's arms.
 const lifted=rise*Math.cos(p.roll);
 const side=p.roll*.83-(p.sway||0)*.68+rise*Math.sin(p.roll);
 const reach=back+1.31*Math.sin(slope)-.027*(p.load||0)+.054*(p.lift||0)+lifted*Math.sin(p.pitch);
 return v.set(p.x+Math.cos(heading)*side-Math.sin(heading)*reach,
   p.y+1.387+(gripY-.204)*.8-.056*p.compression-.04*p.tuck+.026*(p.stand||0)-.98*(1-Math.cos(slope))+lifted*Math.cos(p.pitch),
   p.z-Math.sin(heading)*side-Math.cos(heading)*reach);
}
function dispose(){
 athlete.dispose();
 bike.removeFromParent();
 bike.traverse(o=>{
   if(o.isSkinnedMesh)o.skeleton.dispose();
   if(o.material===rigidMaterial||o.material===enamel||o===numberPlate)o.geometry.dispose();
 });
 if(numberPlate){numberPlate.material.map.dispose();numberPlate.material.dispose()}
}
return {bike,body,rise,dispose, model(p){pose=p;model(p)}, eye, setHelmetView};
}
