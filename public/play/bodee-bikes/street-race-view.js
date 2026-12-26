import * as T from './vendor/three.module.min.js';
import {buildCity} from './city.js';
import {kit,lettering} from './streetscape.js';
import {cameraReach,groundAt,blocks,streets} from './district.js';
import {route,gates,shortCut,legs,grade,barricades,directions} from './street-race.js';

const half=Math.PI/2;
export function cityTrack(){
 const root=new T.Group(),district=new T.Group();
 root.add(district);
 // The north end of town is higher. The transform leaves x/z intact for
 // contact tests, navigation and the server's street coordinates.
 district.matrixAutoUpdate=false;district.matrix.elements[9]=grade;
 const submit=buildCity(district,undefined,true);
 const {add,flush}=kit(district,true),signs=lettering(district),gold=0xffb532,mint=0x48ffba;
 const marker=new T.Group();district.add(marker);
 const halo=new T.Mesh(new T.TorusGeometry(.59,.085,6,24),new T.MeshBasicMaterial({color:mint}));
 marker.add(halo);
 const labels=['JUNIPER','BELL ST','BELL BRIDGE','MISSION PLAZA','ORCHARD','MARKET ST','CLOCK GARDEN','FINISH'];
 gates.forEach(({x,z,a},i)=>{
   const u=Math.cos(a),v=-Math.sin(a),end=i===gates.length-1;
   const color=end?gold:mint;
   const h=i===0||i===1?7.3:5.7;
   // Hang banners over the existing streets. No invisible gate columns.
   add(x,h+.54,z,19,.045,.06,0x162731,a);
   add(x,h-.49,z,7.6,.105,.12,color,a,'box','light');
   signs.add(end?'FINISH':(i+1)+'  /  '+labels[i],x,h,z,7.6,1,a+Math.PI,end?'#9f3824':'#073f40','#ffffde');
   for(const side of [-1,1]){
     const sx=x+u*side*6.45,sz=z+v*side*6.45;
     for(let n=0;n<5;n++)add(sx,.09+n*.47,sz,.19,.37,.22,n%2?0x12696b:color,a,'box','light');
     for(let n=0;n<5;n++){
       const off=side*(4.14+n*.87);
       add(x+u*off,h+.27,z+v*off,.53,.54,.05,n%2?gold:color,a);
     }
   }
   for(let n=0;n<24;n++)for(let j=0;j<2;j++){
     const t=(n-11.5)*.54,f=(j-.5)*.54;
     add(x+u*t-v*f,.052,z+v*t+u*f,.54,.012,.54,(n+j)%2?0x11272b:color,a);
   }
 });
 // Open, spaced pavement chevrons mark exits. The amber line is optional.
 function arrow(x,z,a,color){
   for(const side of [-1,1]){
     const u=side*.42;
     add(x+Math.cos(a)*u,groundAt(x,z).h+.062,z-Math.sin(a)*u,.24,.015,1.35,color,a-side*.83);
   }
 }
 for(let i=1;i<route.length;i++){
   const p=route[i],q=route[i-1],d=Math.hypot(p.x-q.x,p.z-q.z);
   for(let f=4;f<d-3;f+=9){
     const x=q.x+Math.sin(p.a)*f,z=q.z+Math.cos(p.a)*f;
     if(!groundAt(x,z).r)arrow(x,z,p.a,mint);
   }
 }
 for(let i=2;i<shortCut.length-1;i++){
   const p=shortCut[i-1],q=shortCut[i];
   for(let d=3;d<q.at-p.at;d+=7)arrow(p.x+Math.sin(q.a)*d,p.z+Math.cos(q.a)*d,q.a,gold);
 }
 // Directions are also visible above parked cars before each turn.
 for(const leg of legs)for(let i=1;i<leg.line.length-1;i++){
   const p=leg.line[i],after=leg.line[i+1];
   const left=Math.sin(after.a-p.a)>0;
   const x=p.x+6*Math.sin(p.a),z=p.z+6*Math.cos(p.a);
   signs.add((left?'◀  ':'')+p.name.toUpperCase()+(left?'':'  ▶'),x,3.72,z,5.4,1.03,p.a+Math.PI,'#053637','#b6ff66');
   add(x,4.27,z,17,.04,.04,0x2c3c43,p.a);
 }
 signs.add('↙  FREIGHT CUT',47.4,2.38,46.4,4.7,.86,Math.PI/4,'#814325','#ffdb7c');
 for(const {x,z,w,h,d} of barricades){
   const a=w>d?0:half,len=Math.max(w,d),n=Math.ceil(len/.46);
   add(x,h*.54,z,len,h*.82,.42,0xdb4628,a);
   add(x,.085,z,len,.17,.54,0x1e333b,a);
   for(let i=0;i<n;i+=2){
     const t=(i+.5)*len/n-len/2;
     add(x+t*Math.cos(a),h*.57,z-t*Math.sin(a),len/n,h*.43,.445,0xfff0b4,a);
   }
 }
 flush();signs.flush();
 return {root,banners:[],chunks:[],move:[],pack(camera,r){
   const g=gates[r.checkpoint];
   marker.visible=!!g&&r.finishTime==null;
   if(marker.visible){marker.position.set(g.x,3.18,g.z);marker.rotation.y=g.a}
   submit(r,false,false,null,camera);
 }};
}
export function cityPoint(r){
 const floor=groundAt(r.x,r.z).h+r.z*grade;
 return {x:r.x,y:floor,z:r.z,a:r.heading,pitch:r.air?Math.atan(grade*Math.cos(r.heading)):r.pitch};
}
const anchor=new T.Vector3(),flat=new T.Vector3();
export function clipStreetCamera(r,cam){
 anchor.set(r.x,r.y+.88-r.z*grade,r.z);
 flat.copy(cam.position);flat.y-=flat.z*grade;
 const t=cameraReach(anchor,flat);
 if(t<1){anchor.y+=r.z*grade;cam.position.lerp(anchor,1-t)}
}
// One north-up map for all players. The rider triangle shows which
// way the bike is actually pointing, including after a missed turn.
export function drawRoute(canvas,r,riders,entries){
 const c=canvas.getContext('2d');
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
 // Stay north-up. Pan only at the edge, so a missed turn can't hide the rider.
 const tx=Math.min(Math.max(220,15+r.x*1.5),canvas.width-15+r.x*1.5);
 const ty=Math.min(Math.max(100,15+r.z*1.5),canvas.height-15+r.z*1.5);
 c.setTransform(1.5,0,0,1.5,tx,ty);
 c.fillStyle='#102930';c.fillRect(-190,-180,340,366);
 c.fillStyle='#176a78';c.fillRect(-117,-105,21,210);
 c.fillStyle='#53676d';
 for(const v of streets){c.fillRect(-v-5,-96,10,192);c.fillRect(-126,-v-5,222,10)}
 c.fillRect(-129,-86,10,172);
 for(const b of blocks){
   c.fillStyle=b.park?'#437758':b.court?'#604934':'#233e46';
   c.fillRect(-b.x-16,-b.z-16,32,32);
 }
 c.lineCap='round';c.lineJoin='round';
 function line(nodes,color,w){
   c.strokeStyle=color;c.lineWidth=w;c.beginPath();
   nodes.forEach((p,i)=>i?c.lineTo(-p.x,-p.z):c.moveTo(-p.x,-p.z));c.stroke();
 }
 line(route,'#0a161e',6.6);line(route,'#72e8c9',2.9);
 if(r.checkpoint<=5){c.setLineDash([4,4]);line(shortCut.slice(1,-1),'#ffbb4b',3.7);c.setLineDash([])}
 if(legs[r.checkpoint])line(legs[r.checkpoint].line,'#e6ff69',4);
 function dot(p,size,color){
   c.fillStyle=color;c.beginPath();c.arc(-p.x,-p.z,size,0,Math.PI*2);c.fill();
 }
 for(const [i,g] of gates.entries()){
   dot(g,i===r.checkpoint?7:4.6,i<r.checkpoint?'#497a7a':i===r.checkpoint?'#ecff74':'#e1edea');
   if(i===r.checkpoint){c.fillStyle='#142525';c.font='bold 11px system-ui';c.textAlign='center';c.fillText(i===7?'F':i+1,-g.x,-g.z+4)}
 }
 for(const other of riders)if(other!==r&&(!entries||entries.includes(other.index)))dot(other,3.7,'#ff8963');
 c.save();c.translate(-r.x,-r.z);c.rotate(-r.heading);
 c.fillStyle='#ffffff';c.strokeStyle='#0e1c2b';c.lineWidth=2;
 c.beginPath();c.moveTo(0,-9);c.lineTo(-6,6);c.lineTo(0,4);c.lineTo(6,6);c.closePath();c.stroke();c.fill();c.restore();
 canvas.setAttribute('aria-label','City route. '+directions(r));
}
