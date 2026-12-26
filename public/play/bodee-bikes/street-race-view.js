import * as T from './vendor/three.module.min.js';
import {buildCity} from './city.js';
import {kit,lettering} from './streetscape.js';
import {cameraReach,groundAt,blocks,streets} from './district.js';
import {jumps,crates,raceRamps,cart,cartZ,landingStart,landingEnd,landingWidth} from './rally-features.js';
import {route,gates,shortCut,garden,progress,legs,grade,barricades,directions} from './street-race.js';

const half=Math.PI/2;
// Race-day furniture in the same coordinate system as the wheel probes.
// Keep each stationary piece in the street's spatial instance batches.
function rallyArt(parent,add,signs,arrow){
 const teal=0x01a68d,mint=0x5bffcd,gold=0xffb526,ink=0x102938,cream=0xfff3cf,red=0xf0502d;
 const flag=(x,z,a,col)=>{
   const dx=Math.cos(a),dz=-Math.sin(a);
   add(x,2.26,z,.066,4.52,.066,ink,a);
   for(let i=0;i<5;i++){
     const width=.65-i*.065;
     add(x+dx*width/2,2.52+i*.43,z+dz*width/2,width,.433,.05,i===1?ink:col,a);
   }
   for(let i=0;i<3;i++)add(x+dx*.13,3.17+i*.24,z+dz*.13,.12,.12,.07,cream,a);
 };
 function banner(x,z,a,text,w=5.2,y=4.45){
   add(x,y+.56,z,17,.036,.042,ink,a);
   signs.add(text,x,y,z,w,1,a+Math.PI,'#ffc039','#112739');
 }
 for(const r of jumps){
   const {x,z,a,l,w}=r,c=Math.cos(a),s=Math.sin(a);
   const at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
   const paint=(u,v,width,length,col,h=.064)=>{
     const [px,pz]=at(u,v);
     add(px,h,pz,width,.012,length,col,a);
   };
   const bypass=r===jumps[0]?4.6:4.1;
   // Show a straight, open lane all the way past the obstacle.
   for(let i=-8;i<15;i+=4)arrow(...at(bypass,i),a,mint);
   for(const side of [-1,1]){
     paint(side*(w*.5-.17),-l/2-4,.18,8,gold);
     for(let i=0;i<6;i++)paint(side*(w*.5-.48),-l/2-6.6+i*1.1,.28,.53,i%2?gold:cream);
     for(let i=0;i<3;i++)flag(...at(side*6.8-(r===jumps[0]?1.1:-.5),-3+i*9),a,side===1?mint:gold);
   }
   for(const side of [-1,1])for(let i=0;i<2;i++){
     const [px,pz]=at(side*.64,-l/2-2-i*1.68);
     add(px,.078,pz,.4,.014,1.8,gold,a-side*.89);
   }
   const [px,pz]=at(0,1.2);
   banner(px,pz,a,r===jumps[0]?'BELL  •  AIR':'COPPER  •  AIR',5.6,5.8);
   const [lx,lz]=at(bypass,1.2);
   signs.add('BYPASS',lx,5.8,lz,3.25,.9,a+Math.PI,'#07574f','#adffdf');
   const len=landingEnd-landingStart,mid=l/2+(landingStart+landingEnd)/2;
   // Dashed centre, corner marks and large arrows stay readable from a jump.
   for(const side of [-1,1]){
     paint(side*landingWidth/2,mid,.18,len,gold);
     for(let j=0;j<10;j++)paint(side*(landingWidth/2-.26),mid-len/2+len*(j+.5)/10,.34,len/10,j%2?ink:gold);
     for(const end of [-1,1])paint(side*(landingWidth/2-.52),mid+end*len/2,1.24,.33,gold);
   }
   for(let i=-1;i<=1;i++)arrow(...at(0,mid+3*i),a,gold);
 }
 for(const {x,z,w,d,h,hop} of crates){
   const a=w>d?0:half,c=Math.cos(a),s=Math.sin(a),len=Math.max(w,d)/5;
   const board=(u,v,y,width,height,depth,col)=>{
     const scale=Math.min(w,d)/1.12;
     add(x+u*c+v*s*scale,y,z-u*s+v*c*scale,width,height,depth*scale,col,a);
   };
   if(hop){
     for(let i=-3;i<=3;i++)arrow(x+i*3,54.05,-half,mint);
     for(let i=0;i<4;i++)add(x+4+i*.77,.066,z,.35,.013,d,gold);
   }
   for(let i=-2;i<=2;i++){
     const off=i*len;
     board(off,0,h/2,len-.04,h-.05,1.06,i%2?0x9b471d:0xb66326);
     for(const sign of [-1,1]){
       board(off,sign*.543,h/2,len-.045,h*.48,.034,i%2?cream:red);
       board(off+sign*(len/2-.12),0,h/2,.12,h,1.12,0xe89240);
       board(off,0,h/2+sign*(h/2-.066),len-.04,.12,1.1,0xed9c4b);
     }
   }
 }
 banner(70,49.3,-half,'HOP  •  CRATES',5.55);
 banner(25,-51,-half,'CROSSING',5.25);
 for(let i=-4;i<=4;i++)add(25,.06,-51+i,.96,.015,.51,i%2?gold:cream);
 for(const [x,z,a,text] of [[48.5,45.5,.52,'FREIGHT CUT'],[-25,-45,2.59,'GARDEN CUT']]){
   signs.add(text,x,3.62,z,4.85,.93,a,'#ffc039','#112739');
   add(x,4.12,z,7.9,.047,.045,ink,a);
   for(const side of [-1,1])flag(x+side*3.85*Math.cos(a),z-side*3.85*Math.sin(a),a,gold);
 }
 const wagon=new T.Group(),k=kit(wagon);
 wagon.position.x=cart.x;parent.add(wagon);
 k.add(0,.265,0,1,.18,1.77,ink);
 k.add(0,.42,0,.95,.21,1.86,red);
 for(const side of [-1,1]){
   k.add(side*.48,.46,0,.075,.16,cart.d,cream);
   for(let n=-1;n<=1;n++)k.add(side*.504,.46,n*.51,.035,.165,.25,red);
   for(const end of [-1,1])k.add(side*.39,.16,end*.61,.14,.3,.32,ink);
 }
 for(let i=-1;i<=1;i++)for(let n=-3;n<=3;n++)k.add(i*.235,.557,n*.238,.227,.214,.226,n>0?gold:0x83c441,0,'leaf');
 k.flush();
 return t=>{wagon.position.z=cartZ(t)};
}
export function cityTrack(){
 const root=new T.Group(),district=new T.Group();
 root.add(district);
 // The north end of town is higher. The transform leaves x/z intact for
 // contact tests, navigation and the server's street coordinates.
 district.matrixAutoUpdate=false;district.matrix.elements[9]=grade;
 const submit=buildCity(district,undefined,true,raceRamps);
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
     const marked=x>59&&x<102&&Math.abs(z)<1||Math.abs(x+51)<1&&z>-6&&z<33||x>61&&x<85&&Math.abs(z-51)<1;
     if(!marked&&!groundAt(x,z,raceRamps).r)arrow(x,z,p.a,mint);
   }
 }
 for(const branch of [shortCut,garden])for(let i=branch===garden?1:2;i<branch.length;i++){
   const p=branch[i-1],q=branch[i];
   for(let d=2;d<q.at-p.at;d+=5)arrow(p.x+Math.sin(q.a)*d,p.z+Math.cos(q.a)*d,q.a,gold);
 }
 // Directions are also visible above parked cars before each turn.
 for(const leg of legs)for(let i=1;i<leg.line.length-1;i++){
   const p=leg.line[i],after=leg.line[i+1];
   const left=Math.sin(after.a-p.a)>0;
   const x=p.x+6*Math.sin(p.a),z=p.z+6*Math.cos(p.a);
   signs.add((left?'◀  ':'')+p.name.toUpperCase()+(left?'':'  ▶'),x,3.72,z,5.4,1.03,p.a+Math.PI,'#053637','#b6ff66');
   add(x,4.27,z,17,.04,.04,0x2c3c43,p.a);
 }
 const moveCart=rallyArt(district,add,signs,arrow);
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
 return {root,banners:[],chunks:[],move:[],pack(camera,r,time=0){
   moveCart(time);
   const g=gates[r.checkpoint];
   marker.visible=!!g&&r.finishTime==null;
   if(marker.visible){marker.position.set(g.x,3.18,g.z);marker.rotation.y=g.a}
   submit(r,false,false,null,camera);
 }};
}
export function cityPoint(r){
 const floor=groundAt(r.x,r.z,raceRamps).h+r.z*grade;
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
 if(legs[r.checkpoint])line(progress(r).line,'#e6ff69',4);
 c.setLineDash([4,4]);
 if(r.checkpoint<=5)line(shortCut.slice(1),'#ffbb4b',3.5);
 if(r.checkpoint<=6)line(garden,'#ffbb4b',3.5);
 c.setLineDash([]);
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
