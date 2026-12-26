import {detailLevel} from './street-models.js';
import {marketWalker,crowd} from './market-life.js';
import {plaster} from './mercado.js';
import {gardenTower,marketBlock,onJuniper,buildKicker} from './juniper.js';
import * as T from './vendor/three.module.min.js';
import {riverWalk} from './paseo.js';
import {lots,blocks,centers,solids,ramps,streets,avenues,roads,pavement,traffic,trafficX,crossingPhase,finds,footpaths,skyline} from './district.js';
import {contactShadow,dockLamp,makeWater} from './race-art.js';
import {kit,lettering,storefront,crown,packCells} from './streetscape.js';

const PI=Math.PI, cream=0xffedc7, ink=0x203541, steel=0x49616a, mint=0x6cffe0;
const paints=[0x397a9c,0xdd7843,0xe7e6db,0x799d88,0x993e47,0x365171];
// Bake building silhouettes, footings and tree shade once. Map the same atlas
// onto the street and raised pavement to avoid a live shadow pass on mobile.
function streetShade(parent){
 const c=document.createElement('canvas');c.width=2048;c.height=1536;
 const ctx=c.getContext('2d');ctx.scale(8,8);ctx.translate(96,96);
 ctx.fillStyle='#102039';
 for(const {x,z,w,d,h,kind} of solids){
   const u=x-w/2,v=z-d/2;
   if((kind==='shop'||kind==='clock'||kind==='casa'||kind==='mission'||kind==='abutment')&&!onJuniper(x,z)){
     const l=h*.44;
     ctx.globalAlpha=.32;ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u+l,v-l*.72);
     ctx.lineTo(u+w+l,v-l*.72);ctx.lineTo(u+w+l,v+d-l*.72);ctx.lineTo(u+w,v+d);ctx.lineTo(u,v+d);ctx.fill();
   }
   if((kind==='tree'||kind==='oak')&&!onJuniper(x,z)){
     ctx.globalAlpha=.24;
     for(let n=0;n<13;n++){
       ctx.beginPath();ctx.arc(x+1.5+Math.cos(n*2.4)*1.4,z-1+Math.sin(n*2.4)*1.3,.8,0,PI*2);ctx.fill();
     }
   }
   for(let i=0;i<5;i++){ctx.globalAlpha=.12;const e=i*.14;ctx.fillRect(u-e,v-e,w+2*e,d+2*e)}
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const p=[],u=[],id=[];
 function patch(x,z,w,h){
   const k=p.length/3;
   for(const [dx,dz] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
     const a=x+dx*w/2,b=z+dz*w/2;p.push(a,h,b);u.push((a+96)/256,b/192+.5);
   }
   id.push(k,k+1,k+2,k,k+2,k+3);
 }
 patch(137.5,0,41,.038);
 for(const z of streets)patch(106.5,z,21,.029);
 patch(0,0,192,.028);for(const b of blocks)if(!b.court)patch(b.x,b.z,35,.146);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));geo.setIndex(id);
 parent.add(new T.Mesh(geo,material));return material;
}
function car(add,x,z,a,i){
 const color=paints[i%paints.length],s=Math.sin(a),c=Math.cos(a);
 const b=(u,v,t,w,h,d,col,lit=false)=>add(x+u*c+t*s,v,z-u*s+t*c,w,h,d,col,a,'box',lit?'light':'');
 b(0,.58,0,1.78,.68,4.25,color);b(0,.96,-.11,1.68,.19,3.1,color);
 b(0,1.19,-.18,1.52,.55,2.48,0x243e50);b(0,1.49,-.18,1.58,.095,2.48,color);
 for(const side of [-1,1]){
   b(side*.77,1.23,-.28,.055,.54,.1,color);b(side*.94,1.07,.85,.22,.13,.2,color);
   b(0,.38,side*2.13,1.75,.12,.08,ink);
   for(const t of [-1,1]){
     b(side*.6,.72,t*2.13,.45,.16,.035,t===1?0xffedad:0xff3c28,true);
     for(const [r,col] of [[.34,0x192329],[.18,0xc2c7bc]])add(x+side*c*(1-r*.45)+t*1.38*s,.34,z-side*s*(1-r*.45)+t*1.38*c,r,.16,r,col,a+PI/2,'pole','',PI/2);
   }
 }
}
function walker(parent,i){
 const g=new T.Group();parent.add(g);
 const add=kit(g);
 add.add(0,1.04,0,.42,.63,.3,paints[(i+1)%6],0,'box');
 add.add(0,1.51,0,.34,.42,.35,i%2?0xe1a271:0x925039,0,'leaf');
 add.add(0,1.63,-.04,.36,.23,.34,ink,0,'leaf');
 for(const x of [-.25,.25])add.add(x,1,0,.1,.56,.14,paints[(i+1)%6]);
 add.flush();
 const legs=[-.11,.11].map(x=>{
   const pivot=new T.Group(),shapes=kit(pivot);pivot.position.set(x,.77,0);g.add(pivot);
   shapes.add(0,-.35,0,.16,.69,.18,ink);shapes.add(0,-.71,.027,.17,.105,.29,cream);shapes.flush();return pivot;
 });
 const shade=contactShadow();shade.scale.set(.58,.49,1);shade.position.y=.026;g.add(shade);
 return ({x,z,facing,stride},rx,rz)=>{
   g.visible=Math.hypot(x-rx,z-rz)<50;
   g.position.set(x,pavement(x,z),z);g.rotation.y=facing<0?PI:0;
   legs[0].rotation.x=Math.sin(stride+i)*.49;legs[1].rotation.x=-legs[0].rotation.x;
 };
}
export function buildCity(scene,loadModel,closed=false,layout=ramps){
 const district=new T.Group(),life=new T.Group(),lamps=new T.Group();
 district.name='Static streets';scene.add(district,life);district.add(lamps);
 const {add:b,flush}=kit(district,true),signs=lettering(district),label=signs.add;
 const lit=(x,y,z,w,h,d,c,a=0)=>b(x,y,z,w,h,d,c,a,'box','light');
 b(0,-.16,0,192,.32,192,0xbabec3,0,'box','asphalt');
 const bay=new T.Mesh(new T.PlaneGeometry(430,430),makeWater(0x477f94,false));bay.renderOrder=40;bay.rotation.x=-PI/2;bay.position.y=-1.3;scene.add(bay);
 for(const {x,z,park,court} of blocks){
   if(court){
     for(const s of [-1,1])for(let i=0;i<16;i++)b(x+s*13,.012,z-15+i*2,.18,.018,1,0xffbc4d);
     continue;
   }
   b(x,.055,z,35,.13,35,0xd6d2c9,0,'box','concrete');
   for(const s of [-1,1]){
     b(x+s*17.43,.068,z,.17,.135,35,0xd4cec1);b(x,.068,z+s*17.43,35,.135,.17,0xd4cec1);
     if(!park)for(let n=-16;n<17;n+=2){
       b(x+s*16.5,.124,z+n,1.92,.01,.023,0x968981);b(x+n,.124,z+s*16.5,.023,.01,1.92,0x968981);
     }
     if(park)for(const t of [-1,1])b(x+s*8.6,.129,z+t*8.6,13,.014,13,0x739856);
   }
 }
 const signals=new T.InstancedMesh(new T.CylinderGeometry(.12,.12,.51,12),new T.MeshBasicMaterial({toneMapped:false}),12);
 const lens=new T.Object3D(),tint=new T.Color();
 signals.count=0;life.add(signals);
 let lastSignal=-1;
 function signalPhase(phase){
   if(lastSignal===phase)return;
   lastSignal=phase;
   for(let i=0;i<signals.count;i++){
     const light=i%6<3?phase:phase===0?2:0;
     signals.setColorAt(i,tint.setHex((light===i%3?[0xff392a,0xffbf31,mint]:[0x612924,0x5a4031,0x133c36])[i%3]));
   }
   signals.instanceColor.needsUpdate=true;
 }
 const facades=[],market=marketBlock(district,solids,loadModel);
 for(const o of solids){
   const {x,z,h,w,d,kind,i,j,id,floors}=o;
   if(kind==='shop'){
     const col=[0xc3a398,0xe5c4a1,0xc48d73,0x99a6ac,0xe7d9be,0x9f817d,0xc4947a][id%7];
     if(plaster(id)){
       b(x,h/2,z,w,h,d,plaster(id),0,'box','stucco');
       b(x,1.76,z,w+.04,3.5,d+.04,0xffeac8,0,'box','stone');
     }else b(x,h/2,z,w,h,d,col,0,'box','brick');
     b(x,h,z,w+.47,.37,d+.47,0x73645c);b(x,h+.21,z,w+.6,.14,d+.6,0xeedbc3);
     b(x,h+.79,z,4,1.27,3,0x849098,0,'box','panel');
     if(id%7===0||x>60&&z>60){
       for(const s of [-1,1])for(const t of [-1,1])b(x+s*1.2,h+1.55,z+t*1.2,.21,3,.21,steel);
       b(x,h+4.2,z,2,3.9,2,0xb76539,0,'pole');b(x,h+6.67,z,2.3,1.2,2.3,ink,0,'cap');
       for(const y of [2.5,4,5.6])b(x,h+y,z,2.05,.115,2.05,steel,0,'pole');
     }
     for(const a of [i*PI/2,j===1?0:PI]){
       const s=Math.sin(a),c=Math.cos(a),fx=x+s*w/2,fz=z+c*d/2;
       const details=kit(district,'facade'),start=district.children.length;
       const facade=(u,y,t,width,height,depth,col)=>details.add(fx+u*c+t*s,y,fz-u*s+t*c,width,height,depth,col,a);
       if(plaster(id)){
         market.arcade(fx,fz,a,id,floors,facade);
         details.flush();facades.push({meshes:district.children.slice(start),fx,fz,s,c,h});
         continue;
       }
       storefront(details.add,label,fx,.12,fz,a,13.46,id);
       const marketFace=onJuniper(fx,fz);
       if(marketFace)market.detail(fx,fz,a,id,floors,facade);
       facade(0,3.94,.1,13.8,.22,.45,cream);
       for(let n=0;n<floors;n++)for(let k=-2;k<=2;k++){
         const y=5.42+n*2.85,u=k*2.48;
         facade(u,y,.04,1.56,1.99,.13,0x372f2c);
         const warm=(k*7+n+id)%5===0;
         const pane=[fx+u*c+.136*s,y,fz-u*s+.136*c,1.33,1.78,1,warm?0xe0aa71:0x466077,a];
         if(!marketFace)details.add(...pane,'glass',warm?'light':'');
         facade(u,y-.99,.14,1.84,.15,.42,0xcbb9a4);
         if(n<3){facade(u,y+.2,.15,1.41,.085,.12,ink);facade(u,y+.97,.14,1.72,.15,.27,cream)}
       }
       if(id%4===1){
         for(let n=0;n<2;n++){
           const y=4.43+n*2.85;
           facade(0,y,.7,6,.14,1.35,ink);facade(0,y+.85,1.34,6,.076,.076,ink);
           for(let u=-3;u<=3;u+=.4)facade(u,y+.42,1.34,.044,.85,.044,ink);
         }
       }
       details.flush();facades.push({meshes:district.children.slice(start),fx,fz,s,c,h});
     }
   }else if(kind==='pavilion'){
     gardenTower(district,b,o);
   }else if(kind==='clock'){
     b(x,4,z,3,8,3,0xa56f54,0,'box','brick');
     b(x,8.3,z,3.55,1.9,3.55,0x137871);b(x,10.42,z,2.85,2.58,2.85,0x214450,0,'cap');
     for(const y of [.55,1.2,5.7,7.3,9.3])b(x,y,z,3.42,.26,3.42,cream);
     for(let k=0;k<4;k++){
       const a=k*PI/2,u=x+Math.sin(a)*1.79,v=z+Math.cos(a)*1.79;
       b(u,8.3,v,.82,.07,.82,cream,a,'pole','light',PI/2);b(u,8.52,v,.09,.61,.16,ink,a);b(u+Math.cos(a)*.22,8.3,v-Math.sin(a)*.22,.52,.09,.16,ink,a);
     }
   }else if(kind==='tree'){
     if(onJuniper(x,z))continue;
     b(x,1.76,z,w/2,3.52,w/2,0x744937,0,'pole');crown(b,x,0,z,h*.83,Math.round(Math.abs(z+x)));
   }else if(kind==='car'&&!onJuniper(x,z))car(b,x,z,o.s<0?0:PI,Math.abs(Math.round(z)));
   else if(kind==='rail'){
     if(o.pier)continue;
     for(const y of [.22,.97])b(x,y,z,w,.21,d,steel);
     for(let k=1;k<Math.max(w,d);k+=5)b(w>d?x-w/2+k:x,.55,d>w?z-d/2+k:z,.26,1.1,.26,0xf5ac46);
   }else if(kind==='bollard'){
     b(x,h/2+.12,z,.12,h,.12,ink,0,'pole');b(x,.82,z,.125,.13,.125,0xffc441,0,'pole');
   }else if(kind==='signal'){
     const s=o.s;
     b(x,2.51,z,.088,5,.088,ink,0,'pole');b(x-s,4.89,z,2.1,.12,.16,ink);
     lit(x-s*1.88,4.78,z,.77,.11,.38,0xffdaa0);
     b(x,2.61,z,.46,1.16,.48,ink);
     if(o.v===0&&o.k===-51){
       for(const a of [0,PI/2])for(let n=0;n<3;n++){
         lens.rotation.set(PI/2,a,0,'YXZ');lens.position.set(x,2.96-.35*n,z);lens.updateMatrix();
         signals.setMatrixAt(signals.count++,lens.matrix);
       }
     }else for(let n=0;n<3;n++)lit(x,2.96-.35*n,z,.22,.23,.51,n===2?mint:0x613737);
     for(const a of [0,PI]){
       label(roads[streets.indexOf(o.k)],x,3.69,z+Math.cos(a)*.13,3,.62,a);
       label(avenues[streets.indexOf(o.v)],x+Math.cos(a)*.13,4.32,z,3,.62,a+PI/2);
     }
     dockLamp(lamps,{x:x-s*1.88,y:.2,z,pitch:0,a:0});
   }else if(kind==='dock'){
     b(x,.78,z,.58,1.56,.66,0x155767);lit(x,1.41,z,.62,.23,.72,mint);
     for(const t of [-1,1]){
       b(x,.37,z+t*1.2,.5,.74,.45,steel);
       label('BIKE DOCK',x,1.98,z,2.36,.63,t*PI/2,'#103347','#78ffcf');
       b(x,1.7,z,.11,.55,.11,ink);
     }
   }
 }

 for(const v of streets){
   for(const k of centers)for(const s of [-1,1]){
     const len=Math.abs(k)>70?31:33;
     for(const horizontal of [true,false]){
       const road=(pos,y,t,width,l,col)=>horizontal?b(k+t,y,v+pos,l,.009,width,col):b(v+pos,y,k+t,width,.009,l,col);
       road(6.75*s,.007,0,1.83,len,0x358678);
       road(5.82*s,.014,0,.11,len,cream);
       road(.115*s,.008,0,.085,len,0xe9b359);
       for(let n=-12;n<=12;n+=4)road(3.92*s,.012,n,.11,2.34,cream);
       for(let n=-1;n<=1;n++)road(6.75*s,.016,n*11,.14,1.43,cream);
     }
   }
   for(const k of streets)for(const s of [-1,1]){
     for(let n=-6;n<=6;n+=1.42){
       b(v+n,.013,k+s*6.65,.69,.014,2.1,cream);
       b(v+s*6.65,.013,k+n,2.1,.014,.69,cream);
     }
     b(v+s*4,.016,k+s*8,6.8,.014,.19,cream);b(v+s*8,.016,k-s*4,.19,.014,6.8,cream);
   }
 }
 // The marina is outside the quay rail. Leave the central rooftop finish clear.
 for(const x of [-22,-12,13,25]){
   const z=104+Math.abs(x%5);
   b(x,-1,z,7,.98,2.35,x>0?0xcd5037:0x126479);
   b(x,-.49,z,7,.16,2.4,cream);
   b(x,3.4,z,.061,8,.061,ink,0,'pole');
   for(const s of [-1,1]){
     const m=s<0?6.9:5.3;
     for(let i=0;i<19;i++){
       const u=(1-i/19)*(s<0?2.65:2.32);
       b(x+s*(u*.5+.12),.34+m*i/19,z,u,m/19+.015,.09,i===4||i===6?0xe36836:cream);
     }
   }
 }
 for(let i=0;i<6;i++)b(37,1.25+i*2.9,107,3.45-i*.26,3,3.45-i*.26,i%2?0xc7442b:cream,0,'pole');
 b(37,17.3,107,2.86,.36,2.86,ink,0,'pole');
 b(37,18.56,107,1.75,2.4,1.75,0xffcf82,0,'pole','light');
 b(37,20.91,107,2.45,2.45,2.45,0x9e3927,0,'cap');
 for(const {x,z,w,d,h,n} of skyline){
   b(x,h*.5-3,z,w,h,d,0x687489);b(x,h-2.5,z,9,2.4,11,0x576678);
   for(let j=2;j<h-4;j+=3)b(x,j,z,w+.16,.98,d+.16,0x465467);
   if(n%3===0)b(x,h+1,z,.27,9,.27,steel);
 }
 for(const r of layout){
   const s=Math.sin(r.a),c=Math.cos(r.a),u=r.w/2,v=r.l/2,h=r.h;
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute([-u,0,-v,u,0,-v,-u,h,v,u,h,v,-u,0,v,u,0,v],3));
   geom.setIndex([0,2,1,1,2,3,2,4,3,3,4,5,0,4,2,1,3,5]);geom.computeVertexNormals();
   const wall=new T.Mesh(geom,new T.MeshLambertMaterial({color:0x984535,side:T.DoubleSide,flatShading:true}));
   wall.position.set(r.x,.006,r.z);wall.rotation.y=r.a;district.add(wall);
   if(r.x===0&&r.z===-40){buildKicker(district,r);continue}
   const pitch=-Math.atan2(h,r.l),length=Math.hypot(h,r.l);
   const strip=(x,t,y,w,len,col)=>b(r.x+x*c+t*s,h*(t/r.l+.5)+y,r.z-x*s+t*c,w,.022,len,col,r.a,'box','',pitch);
   strip(0,0,.017,r.w,length,r.rally?0x133747:0xcf6935);
   for(const side of [-1,1]){
     strip((u-.18)*side,0,.045,.24,length,r.rally?0xffb121:cream);
     for(let i=0;i<3;i++)for(let n=0;n<6;n++)strip(side*(.11+n*.19),v-1.1-i*1.62-.17*n,.05,.23,.44,r.rally?0xffbf18:0xffef8a);
   }
   strip(0,v-.09,.05,r.w,.19,cream);
 }
 flush();
 const riverStart=district.children.length,riverKit=kit(district,true);
 riverWalk(riverKit.add,label,solids);riverKit.flush();
 const quayCells=district.children.slice(riverStart).map(mesh=>{
   mesh.computeBoundingBox();return {mesh,bounds:mesh.boundingBox};
 });
 const river=new T.Mesh(new T.PlaneGeometry(21,192),makeWater(0x218a85,false));
 river.rotation.x=-PI/2;river.position.set(106.5,-.86,0);river.renderOrder=40;scene.add(river);
 signs.flush();market.flush();
 const shade=streetShade(district),pack=packCells(district);
 const cars=closed?[]:traffic.map((o,i)=>{
   const g=new T.Group(),shell=new T.Group(),k=kit(shell),slot={g,shell};
   life.add(g);g.add(shell);car(k.add,0,0,PI/2*o.s,i+1);k.flush();
   const key=o.market?'suv':i===0?'suv':'sedan';
   market.vehicle(key,i===2,(model,geometry)=>{
     model.rotation.y=o.s*PI/2;
     g.add(model);slot.model=model;slot.geometry=geometry;shell.visible=false;
   });
   const sh=contactShadow();sh.scale.set(3.45,1.74,1);sh.position.y=.042;g.add(sh);return slot;
 });
 const people=closed?[]:footpaths.map((_,i)=>marketWalker(i)?null:walker(life,i)),walkMarket=closed?null:crowd(life,loadModel);
 const stars=closed?[]:finds.map(p=>{
   const g=new T.Group();life.add(g);g.position.set(p.x,1.2,p.z);
   const ring=new T.Mesh(new T.TorusGeometry(.58,.046,6,24),new T.MeshBasicMaterial({color:0xffc24c}));
   const shape=new T.Shape();for(let i=0;i<10;i++){const r=i%2?.18:.43;shape[i?'lineTo':'moveTo'](Math.sin(i*PI/5)*r,Math.cos(i*PI/5)*r)}
   const star=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:0xffec85,side:T.DoubleSide}));g.add(ring,star);return g;
 });
 // Skip a facade only when the same nearer building screens both ends
 // of its top edge. Test with the actual camera position, including photo orbit.
 function screened(f,eye){
   for(const o of lots){
     const dx=o.x-eye.x,dz=o.z-eye.z;
     const across=Math.abs(dx)>Math.abs(dz);
     const d=across?dx:dz,range=across?f.fx-eye.x:f.fz-eye.z;
     if(d*range<=0||Math.abs(d)>=Math.abs(range))continue;
     let covered=true;
     for(const side of [-7,7]){
       const x=f.fx-eye.x+side*f.c,z=f.fz-eye.z-side*f.s;
       const t=d/(across?x:z);
       if(!(t>0&&t<1)||Math.abs(across?t*z-dz:t*x-dx)>6.6||
          Math.max(eye.y,eye.y+t*(f.h-eye.y))>=o.h){covered=false;break}
     }
     if(covered)return true;
   }
   return false;
 }
 return (state,night,roof,found,cam,bake=false,dusk=false)=>{
   const eye=cam.position;
   market.update(cam,night,roof,bake,dusk);
   const trimRange=!roof&&onJuniper(eye.x,eye.z)?80:120;
   for(const f of facades){
     const dx=eye.x-f.fx,dz=eye.z-f.fz,dist=dx*dx+dz*dz;
     const visible=bake||dx*f.s+dz*f.c>-.8&&dist<trimRange*trimRange&&(dist<625||roof||!screened(f,eye));
     for(const mesh of f.meshes)mesh.visible=visible;
   }
   // Leave headroom along the time trial's outer edges.
   district.scale.y=roof?.71:1;
   for(const {mesh,bounds} of quayCells)mesh.visible=eye.x>1&&bounds.distanceToPoint(eye)<94;
   river.visible=eye.x>1;
   pack(cam);
   if(bake)return;
   life.visible=!roof;lamps.visible=night||dusk;shade.opacity=night?.56:1;
   if(roof)return;
   if(closed){signalPhase(0);return}
   const t=state.clock;
   signalPhase(crossingPhase(state.cars?.[cars.length-1]?.time??t));
   cars.forEach(({g,model,geometry},i)=>{
     const o=traffic[i],car=state.cars?.[i],x=car?.x??trafficX(i,t);
     const dist=Math.hypot(x-eye.x,o.z-eye.z);
     g.visible=dist<85;
     if(!g.visible)return;
     g.position.set(x,0,o.z);
     if(model){
       detailLevel(geometry,dist,8,19);
       model.userData.motion.set(x*o.s/.32,car?.stop?1:0);
     }
   });
   people.forEach((w,i)=>w?.(state.people[i],state.x,state.z));
   walkMarket(state.people,cam);
   stars.forEach((g,i)=>{g.visible=!found.has(i)&&g.position.distanceToSquared(eye)<90*90;g.rotation.y=t*1.7;g.position.y=1.23+.14*Math.sin(t*3+i)});
 };
}
