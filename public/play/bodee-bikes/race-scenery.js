import {wildThemes,buildWild} from './wild-scenery.js';
import {buildPort,portTheme} from './descent-view.js';
import {hillThemes} from './mountain-view.js';
import {streetWidth} from './descent.js';
import {netY} from './wild-cup.js';
import {kit,lettering,storefront,packCells} from './streetscape.js';
import * as T from './vendor/three.module.min.js';
import {cityTrack} from './street-race-view.js';
import {racePaseo} from './paseo.js';
import {pointAt,hazardLane} from './race-core.js';
import {surface,surfaceMeters,dockLamp,makeWater} from './race-art.js';
const GEO={
 box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,10),
 cone:new T.ConeGeometry(1,1,9),tree:new T.ConeGeometry(1,1,7),
 rock:new T.DodecahedronGeometry(1,0),ball:new T.IcosahedronGeometry(1,1)
};
export const THEMES={
 cerro:portTheme,...hillThemes,
 ...wildThemes,
 paseo:{sky:0x94cbe1,fog:0xffddba,sun:0xffe0ad,fill:0xcbe2ed,land:0x928267,road:0x605b58,road2:0x635856,curb:0xf4cc92,mark:0xffdf91,label:0x76f7e5},
 canal:{sky:0xf2ab89,fog:0xf0b295,sun:0xffd49e,fill:0xc6e2de,land:0x7b8e7c,road:0x535e65,road2:0x5c6870,curb:0xb8c6b7,mark:0xffdda0,label:0x77f9dc},
 yard:{sky:0xd5a986,fog:0xd5af91,sun:0xffd4a2,fill:0xaebed6,land:0x7c7167,road:0x574f58,road2:0x685f61,curb:0xa3947b,mark:0xffdc83,label:0xffb479},
 pines:{sky:0xb3dcd9,fog:0xa9c7bf,sun:0xffe4ab,fill:0xc1d8aa,land:0x65775b,road:0x9d7552,road2:0xaa835d,curb:0x857751,mark:0xf3d49a,label:0xc7f682},
 harbor:{sky:0x202a49,fog:0x33415d,sun:0xc2d9ff,fill:0xf2eaff,land:0x162439,road:0x47465b,road2:0x504a63,curb:0x8b6d70,mark:0xffcb81,label:0x61fff3}
};
const matCache=new Map();
function material(key,light=false,finish){
 const k=key+':'+light+':'+finish;if(!matCache.has(k))matCache.set(k,light?new T.MeshBasicMaterial({color:key,toneMapped:false}):!finish?new T.MeshLambertMaterial({color:key}):surface({color:key,roughness:finish==='panel'?.64:.88,flatShading:true},finish,true));
 return matCache.get(k);
}
const box=(g,c,x,y,z,w,h,d)=>object(g,'box',c,x,y,z,w,h,d);
function object(g,kind,c,x,y,z,w,h,d,ry=0){
 const o=new T.Mesh(GEO[kind],material(c));o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=ry;g.add(o);return o;
}
function batch(g,spatial=true){
 const rows=new Map();return {
  add(kind,c,x,y,z,w,h,d,ry=0,light=false,finish='',rz=0){
   const key=[kind,+light,finish,spatial?Math.floor(z/64):0].join(':');if(!rows.has(key))rows.set(key,[]);
   rows.get(key).push([x,y,z,w,h,d,ry,c,rz]);
  },
  flush(){
   const o=new T.Object3D();for(const [key,v] of rows){
     const [kind,l,finish,chunk]=key.split(':');const m=new T.InstancedMesh(GEO[kind],material(0xffffff,l==='1',finish),v.length);
     v.forEach(([x,y,z,w,h,d,a,c,rz],i)=>{m.setColorAt(i,new T.Color(c));o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,a,rz,'YXZ');o.updateMatrix();m.setMatrixAt(i,o.matrix);});
     m.computeBoundingSphere();m.userData.meters=+chunk*64;g.add(m);
   }
  }
 };
}
function strip(g,c,a,b,off,width,h,color,variation,finish,net){
 const positions=[], indices=[], colors=[], uvs=[], lc=new T.Color(), tile=surfaceMeters(finish);
 const count=net?24:Math.ceil((b-a)/1.3), accent=new T.Color(variation??color);
 for(let i=0;i<=count;i++){
   const s=a+(b-a)*i/count,p=pointAt(c,s,off-width/2),q=pointAt(c,s,off+width/2);
   const y=h+(net?netY(net,s):0);
   positions.push(p.x,p.y+y,p.z,q.x,q.y+y,q.z);
   uvs.push((off-width/2)/tile,s/tile,(off+width/2)/tile,s/tile);
   if(i<count){const j=2*i;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
   lc.setHex(color).lerp(accent,(.5+.5*Math.sin(s*.31))*.62);
   colors.push(lc.r,lc.g,lc.b,lc.r,lc.g,lc.b);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,surface({vertexColors:true,side:T.DoubleSide,roughness:finish==='asphalt'?.82:.96},finish));
 g.add(mesh);return mesh;
}
function verge(root,c,side,th){
 // Follow the road elevation for the shoulders, then taper back to the
 // base terrain. The quay drops straight to water along the exposed edge.
 const verts=[], idx=[], end=c.length+31;
 const wet=c.theme==='harbor'||c.theme==='canal'&&side===1;
 const offsets=wet?[.49,1.8]:[.49,2.4,5,11,18];
 for(let s=-31,i=0;s<=end+3;s+=2,i++){
   const edge=pointAt(c,s,side*(c.half+.49));
   for(let k=0;k<offsets.length;k++){
     const u=offsets[k],p=pointAt(c,s,side*(c.half+u));
     const mound=c.theme==='pines'?.65*Math.sin(.14*s+side)*Math.sin(k):0;
     const y=wet?[p.y-.086,-.76]:[p.y-.086,p.y-.19,p.y-.3+mound,p.y-.52+mound,-1.01];
     // Avoid folding the far side of a bank back over the road at a bend.
     const blend=Math.max(0,(u-5)/13);
     verts.push(p.x+(edge.x+side*(u-.49)-p.x)*blend,y[k],p.z+(edge.z-p.z)*blend);
     if(i&&k){
       const j=verts.length/3-1,b=j-offsets.length;
       idx.push(j-1,j,b,b,b-1,j-1);
     }
   }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();
 root.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:c.theme==='pines'?th.land:th.curb,side:T.DoubleSide,roughness:.98,flatShading:true})));
}
function sign(g,string,spec={}){
 const c=document.createElement('canvas');c.width=512;c.height=124;const ctx=c.getContext('2d');
 ctx.fillStyle=spec.bg??'#122a2e';ctx.fillRect(0,0,512,124);
 ctx.strokeStyle=spec.ink??'#c9ff72';ctx.lineWidth=5;ctx.strokeRect(6,6,500,112);
 ctx.fillStyle=spec.ink??'#c9ff72';ctx.font='900 65px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(string,256,64,470);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(spec.width??4.8,(spec.width??4.8)*124/512),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
 m.position.set(spec.x??0,spec.y??2.8,spec.z??0);m.rotation.y=Math.PI;g.add(m);return m;
}
function landMark(c,root,s,text,color,large){
 const p=pointAt(c,s),g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.a;root.add(g);
 const half=c.downhill?streetWidth(s,c):c.half;
 const w=half+.18,top=c.downhill?7.2:c.wild?6.1:c.id==='paseo'?(s===c.length?7:5.5):3.9;
 for(const x of [-w,w]){box(g,0x213638,x,top/2,0,.30,top,.30);box(g,color,x,2.2,-.17,.31,.21,.04);}
 const banner=new T.Group();banner.userData.arch=s;g.add(banner);
 box(banner,color,0,top,0,2*w+.36,.20,.27);sign(banner,text,{y:top,z:-.18,width:large?7.2:4.4,ink:color===0xffc092?'#ffc092':color===0x8be6e5?'#a8f7f3':'#c9ff72'});
 for(let i=0;i<15;i++)for(let j=0;j<2;j++){
   if((i+j)%2===1)continue;
   const z=(j-.5)*.47;
   box(g,large?0xf8f0d6:color,-half+(i+.5)*half*2/15,.025+(c.downhill?z*Math.tan(p.pitch):0),z,half*2/15,.042,.47);
 }
}
function makeRamp(c,b,root,h,soil){
 const w=h.w/2, y0=h.rise??1.16;
 const points=[],indices=[];
 // Follow the same curve and elevation samples as the collision surface.
 for(let i=0;i<=12;i++){
   for(const l of [h.x-w,h.x+w]){
     const p=pointAt(c,h.s-h.l+i*h.l/12,l);
     points.push(p.x,p.y+.019+y0*i/12,p.z,p.x,p.y+.012,p.z);
   }
   if(i===12)continue;
   const a=i*4;
   for(const [u,v] of [[0,2],[1,0],[2,3]])indices.push(a+u,a+u+4,a+v,a+v,a+u+4,a+v+4);
 }
 indices.push(48,49,50,50,49,51);
 const gg=new T.BufferGeometry();
 gg.setAttribute('position',new T.Float32BufferAttribute(points,3));gg.setIndex(indices);gg.computeVertexNormals();
 root.add(new T.Mesh(gg,new T.MeshStandardMaterial({color:h.vault?0x243143:h.finale?0x429f9d:soil?0xb48854:0xd99147,roughness:.9,side:T.DoubleSide})));
 if(h.vault){
   // Paint on the curved deck itself, including pitch and the local crown.
   const pos=[],colors=[],faces=[];
   function mark(x1,x2,t1,t2,rise,col){
     const id=pos.length/3,color=new T.Color(col);
     for(const [x,t] of [[x1,t1],[x1,t2],[x2,t1+rise],[x2,t2+rise]]){
       const p=pointAt(c,h.s-h.l+t,h.x+x);
       pos.push(p.x,p.y+y0*t/h.l+.058,p.z);colors.push(color.r,color.g,color.b);
     }
     faces.push(id,id+1,id+2,id+2,id+1,id+3);
   }
   for(const side of [-1,1]){
     for(let n=0;n<12;n++){
       const d=h.l/12;
       mark(side*(w-.32),side*w,n*d,(n+1)*d,0,n%2?0xffbe3d:0x101823);
     }
     for(let t=1.8;t<h.l;t+=2.22){
       if(!c.technical||t<h.l-4.4)mark(0,side*1.66,t,t+.49,-1.04,0xffd15b);
     }
   }
   if(c.technical){
     // A double stripe begins at the pop window for a 24 m/s approach.
     const stripe=h.l-Math.min(h.l*.55,3.8);
     for(const t of [stripe,stripe+.45])mark(-w+.28,w-.28,t,t+.21,0,0x37f7cf);
   }
   mark(-w+.32,w-.32,h.l-.18,h.l,0,c.technical?0x37f7cf:0xffdf70);
   const paint=new T.BufferGeometry();
   paint.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   paint.setAttribute('color',new T.Float32BufferAttribute(colors,3));paint.setIndex(faces);
   root.add(new T.Mesh(paint,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})));
   return;
 }
 for(let i=1;i<=4;i++){
   const t=i/4.2,p=pointAt(c,h.s-h.l*(1-t),h.x);
   b.add('box',h.finale?0xb8fff6:i===4?0xffdda0:0xf8bf74,p.x,p.y+y0*t+.035,p.z,h.w*.84,.042,.087,p.a);
 }
}
function layHazards(c,root,b){
 const mobile=[];
 for(const h of c.hazards){
   if(h.type==='net')continue;
   if(h.type==='ramp'){makeRamp(c,b,root,h,c.theme==='pines');continue;}
   const p=pointAt(c,h.s,h.x), g=new T.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=p.a;root.add(g);
   if(h.type==='boulder'){
     const stone=new T.Group();g.add(stone);stone.position.y=h.w*.5;
     object(stone,'rock',c.id==='glacier'?0x548cc2:c.id==='magma'?0x532e37:0x803518,0,0,0,1.08,1.08,1.08);
     for(let i=0;i<8;i++){
       const t=i*Math.PI/4;
       object(stone,'rock',c.id==='glacier'?(i%2?0xc2edff:0x8ccfe7):i%2?0xba5a29:0xed894a,Math.sin(t)*.66,Math.cos(t)*.66,.23*Math.sin(3*t),.42,.42,.66,t);
     }
     mobile.push({h,g,stone});
   }else if(h.type==='sluice'){
     for(const side of [-1,1]){
       const edge=side*h.w/2;
       box(g,0x12304a,edge+side*3.65,.91,0,7.3,1.82,.72);
       for(let i=0;i<6;i++)box(g,0x285370,edge+side*(.65+i*1.23),.91,-.38,.93,1.46,.09);
       for(const y of [.15,1.65])box(g,0xff5e38,edge+side*3.65,y,-.44,7.3,.11,.05).material=material(0xff5327,true);
       box(g,0x44ffc7,edge+side*.13,.95,-.46,.23,1.9,.16).material=material(0x44ffc7,true);
       for(let i=0;i<3;i++)box(g,0xffb245,edge+side*(.75+i*.91),.92,-.49,.24,1.12,.07).rotation.z=side*.45;
     }
     mobile.push({h,g});
   }else if(h.type==='boost'){
     strip(root,c,h.s-h.l/2,h.s+h.l/2,h.x,h.w,.025,0x347d69,0x369683);
     for(let d=-h.l/2+.75;d<h.l/2;d+=1.03)for(const side of [-1,1]){
       const q=pointAt(c,h.s+d,h.x+side*.365);
       b.add('box',0xb0ffe2,q.x,q.y+.048,q.z,.11,.044,.83,q.a+(c.wild||c.downhill?-1:1)*side*.84,true);
     }
   }else if(h.type==='detour'){
     strip(root,c,h.s-h.l/2,h.s+h.l/2,h.x,h.w,.030,0x438869,0x55977b);
     for(let d=-h.l/2+1;d<h.l/2;d+=2.15){
       for(const x of [-.31,.31]){
         const q=pointAt(c,h.s+d,h.x+x);
         b.add('box',0xc1efd2,q.x,q.y+.053,q.z,.13,.037,.74,q.a+(c.wild||c.downhill?-1:1)*Math.sign(x)*.86,true);
       }
     }
   }else if(h.type==='mud'){
     strip(root,c,h.s-h.l/2,h.s+h.l/2,h.x,h.w,.026,0x714e38,0x473a35);
     for(let i=0;i<8;i++){
       const q=pointAt(c,h.s-h.l*.4+i*h.l*.1,h.x+Math.sin(i*2.9)*h.w*.26);
       b.add('ball',0x80694f,q.x,q.y+.027,q.z,.25,.027,.44,q.a);
     }
   }else if(h.type==='cones'){
     for(let i=0;i<Math.max(3,Math.round(h.w/.62));i++){
       const n=Math.max(3,Math.round(h.w/.62)),x=(i+.5)/n*h.w-h.w/2;
       box(g,0x44343a,x,.045,0,.38,.085,.38);
       object(g,'cone',0xe87038,x,.33,0,.243,.58,.243);
       object(g,'cyl',0xffe7b5,x,.39,0,.118,.095,.118);
     }
   }else if(h.type==='beam'){
     box(g,0x744831,0,.15,0,h.w,.32,.74);box(g,0xfaac56,0,.342,0,h.w,.074,.64);
     for(let k=-h.w/2+.32;k<h.w/2;k+=.7)box(g,0xffce83,k,.239,-.369,.29,.18,.025).rotation.z=.26;
     if(h.fork){
       for(const [lane,text,ink] of [[c.half+.42,'HOP FOR SPEED','#ffda8d'],[-c.half-.42,'GO AROUND','#bcffe1']]){
         const q=pointAt(c,h.s-12.2,lane),post=new T.Group();post.position.set(q.x,q.y,q.z);post.rotation.y=q.a;root.add(post);
         box(post,0x394c48,0,.88,0,.14,1.78,.15);sign(post,text,{y:1.72,z:-.05,width:1.72,ink});
       }
     }else sign(g,'HOP',{x:-h.w/2-.5,y:1.04,z:-.15,width:1.0,ink:'#ffce85'});
     for(let i=0;i<5;i++){
       const q=pointAt(c,h.s-5.65,h.x+(i-2)*h.w/5.2);
       b.add('box',0xffcc7c,q.x,q.y+.054,q.z,h.w/8,.022,.13,q.a,true);
     }
   }else if(h.type==='barrel'){
     for(let i=0;i<3;i++){
       const x=(i-1)*(h.w-.60)/2;
       object(g,'cyl',0xa84b4d,x,.43,0,.32,.86,.32);
       for(const y of [.14,.36,.63])object(g,'cyl',y===.36?0xffc2a6:0x562f3e,x,y,0,.33,.065,.33);
     }
   }else if(h.type==='rock'){
     for(let i=0;i<3;i++){
       const x=(i-1)*(h.w-.55)/2;
       object(g,'rock',i%2?0x6b6470:0x878073,x,.31,i*.23-.24,.46,.49+(i%2)*.23,.46,i*1.4);
     }
   }else if(h.type==='gate'){
     const railPoint=pointAt(c,h.s,0), rail=new T.Group();
     rail.position.set(railPoint.x,railPoint.y,railPoint.z);rail.rotation.y=railPoint.a;root.add(rail);
     box(rail,0x42566d,0,.035,0,c.half*1.97,.067,.65);
     for(const x of [-c.half+.045,c.half-.045]){
       box(rail,0x4d657a,x,.85,0,.23,1.7,.29);
       object(rail,'ball',0xffca89,x,1.73,0,.19,.19,.19).material=material(0xffca89,true);
     }
     box(g,0x5d4367,0,.37,0,h.w,.63,.63);
     box(g,0xe79561,0,.71,0,h.w,.075,.51).material=material(0xffad80,true);
     for(let x=-h.w/2+.24;x<h.w/2;x+=.65){
       box(g,0xffd6a4,x,.38,-.323,.26,.27,.03).rotation.z=.33;
     }
     for(const x of [-h.w/2+.12,h.w/2-.12]){
       object(g,'ball',0xffba95,x,.79,0,.10,.10,.10).material=material(0xffba95,true);
     }
     mobile.push({h,g});
   }else if(h.type==='cart'){
     box(g,0x59333c,0,.56,0,h.w,.77,h.l*.83);
     box(g,0xe8aa65,0,.65,0,h.w+.035,.34,h.l*.88);
     if(c.id==='magma'){
       for(let i=-2;i<=2;i++)object(g,'rock',i%2?0xff5c19:0x522a35,i*.415,.89,.1,.37,.31,.73);
     }else if(c.id==='skyline'){
       box(g,0x252140,0,.77,0,h.w,.53,h.l*.87);
       for(let i=-1;i<=1;i++)box(g,0x46fff1,i*.67,.78,-h.l*.44,.58,.34,.04).material=material(0x74ffff,true);
       box(g,0xff3b99,0,1.04,0,h.w,.09,h.l*.88).material=material(0xff3b99,true);
     }else if(c.id==='paseo'||c.downhill){
       for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++)
         object(g,'ball',[0x93bf36,0xf05029,0xffb923][j+1],i*h.w*.129,.99,j*h.l*.24,.17,.16,.17);
     }else box(g,0xb65b47,0,.99,.12,h.w*.67,.14,h.l*.58);
     for(const x of [-h.w*.45,h.w*.45])for(const z of [-h.l*.29,h.l*.29]){
       const wheel=object(g,'cyl',0x252930,x,.26,z,.25,.18,.25);wheel.rotation.z=Math.PI/2;
     }
     for(const x of [-.76,.76])box(g,0xffeeae,x,.65,-h.l*.451,.25,.145,.04);
     sign(g,'X',{x:0,y:.91,z:-h.l*.451,width:.53,ink:'#fff097'});
     mobile.push({h,g});
   }
 }
 return mobile;
}
function nextRand(seed){let v=seed;return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};}
// A descent contains several kilometres of road and a private sign atlas.
// Retire it when leaving that hill. Shared tile textures, primitives and
// instance materials continue to serve the next course and the other views.
export function mountTrack(scene,cache,c){
 for(const [id,track] of cache){
   track.root.visible=false;
   if(!track.downhill||id===c.id)continue;
   track.root.removeFromParent();
   const shared=new Set([...Object.values(GEO),...matCache.values()]);
   track.root.traverse(o=>{
     if(!o.isMesh)return;
     if(o.isInstancedMesh)o.dispose();
     if(!shared.has(o.geometry))o.geometry.dispose();
     if(!shared.has(o.material)){
       if(o.material.isMeshBasicMaterial&&o.material.map?.isCanvasTexture)o.material.map.dispose();
       o.material.dispose();
     }
   });
   cache.delete(id);
 }
 if(!cache.has(c.id)){
   const next=buildTrack(c);
   next.downhill=c.downhill;
   cache.set(c.id,next);scene.add(next.root);
 }
 const track=cache.get(c.id);
 track.root.visible=true;
 return track;
}
export function buildTrack(c){
 if(c.street)return cityTrack();
 const root=new T.Group(), signs=lettering(root),facades=[], b=batch(root), th=THEMES[c.theme], rnd=nextRand(c.id.length*373), h=c.half;
 if(c.wild||c.downhill){
   if(c.downhill)buildPort(c,root,b,signs,rnd);
   else buildWild(c,root,b,signs,strip,rnd);
   landMark(c,root,0,'START',th.mark,true);
   c.checkpoints.forEach((s,i)=>landMark(c,root,s,'SPLIT '+String(i+1).padStart(2,'0'),th.mark,false));
   landMark(c,root,c.length,'FINISH',th.mark,true);
   return finishTrack(c,root,b,signs,facades);
 }
 // Keep the mouldings and projecting sills. A pane only needs its outward
 // face. Group details by building face so the far wall is never submitted.
 function facade(x,z,nx,nz,draw){
   const k=kit(root),first=root.children.length;
   draw(k.add);k.flush();
   facades.push({x,z,nx,nz,meshes:root.children.slice(first)});
 }
 const base=box(root,th.land,0,c.theme==='harbor'?-1.22:-1.33,c.length/2,480,.70,c.length+300);
 if(c.theme==='harbor')base.material=makeWater(0x23334e,true);
 if(c.theme==='harbor'){
   const moon=object(root,'ball',0xc7e6ff,-56,42,c.length/2+78,5.2,5.2,5.2);moon.material=new T.MeshBasicMaterial({color:0xc7e6ff,fog:false});
   for(let s=-8;s<c.length+16;s+=10.1){
     const q=pointAt(c,s);
     b.add('box',0x504858,q.x,q.y-.39,q.z,c.half*2+1,.56,2.35,q.a);
     for(const side of [-1,1]){
       const p=pointAt(c,s,side*(c.half+.20));
       b.add('box',0x5b4d66,p.x,(p.y-.9)/2,p.z,.27,p.y+.90,.29,p.a);
       b.add('box',0xffbb85,p.x,p.y+.95,p.z,.23,.25,.23,p.a,true);
     }
   }
 }
 strip(root,c,-28,c.length+27,0,h*2+.52,-.02,0xb7afa3,0xd4c4b2,'concrete');
 const finish=c.theme==='pines'?'trail':c.theme==='harbor'?'concrete':'asphalt';
 const tint={paseo:[0x958678,0xba9477],canal:[0x999ea4,0xb7b3ac],yard:[0xb4a699,0xa19a9a],pines:[0xca9a6b,0xe2b990],harbor:[0x9a9aae,0xa9a4b5]}[c.theme];
 strip(root,c,-28,c.length+27,0,h*2,.015,...tint,finish);
 if(c.theme==='harbor'){
   for(let s=-11;s<c.length+18;s+=4.7){
     const p=pointAt(c,s);
     b.add('box',0x343d4c,p.x,p.y+.019,p.z,h*2,.008,.034,p.a);
   }
   for(let s=-5,i=0;s<c.length+18;s+=16.8,i++){
     const side=i%2?-1:1, p=pointAt(c,s,side*(h+.66)), q=pointAt(c,s,side*(h-1.23));
     b.add('cyl',0x49515c,p.x,p.y+2.3,p.z,.073,4.6,.073,p.a);
     b.add('box',0x424b53,(q.x+p.x)*.5,p.y+4.66,(q.z+p.z)*.5,1.96,.07,.078,p.a);
     b.add('box',0x4d4c54,q.x,p.y+4.66,q.z,.64,.16,.30,p.a);
     b.add('box',0xffcc87,q.x,p.y+4.57,q.z,.56,.06,.24,p.a,true);
     dockLamp(root,q);
   }
 }
 const details=nextRand(0x46584e+c.length);
 for(let s=-7;s<c.length+16;s+=3.8){
   if(c.theme==='pines')break;
   const side=details()>.5?1:-1, q=pointAt(c,s,side*(h-.60-details()*.7));
   if(s>3 && Math.floor(details()*6)===0){
     b.add('cyl',0x343c42,q.x,q.y+.023,q.z,.30,.021,.30,q.a);
     for(let n=-2;n<=2;n++)b.add('box',0x636268,q.x+n*.086,q.y+.037,q.z,.022,.005,.40-Math.abs(n)*.045,q.a);
   }else{
     b.add('box',c.theme==='harbor'?0x60616e:0x3b3d3c,q.x,q.y+.019,q.z,.16+details()*.40,.007,.34+details()*.5,q.a+(details()-.5)*.19,false,finish);
   }
 }

 let drawTrees;
 if(c.theme==='paseo'){
   const band=(x,w,y,color,finish)=>strip(root,c,-28,c.length+27,x,w,y,color,color,finish);
   for(const side of [-1,1])band(side*(h-.18),.13,.042,th.mark);
   band(-16.2,20,.009,0xf3c995,'stone');
   band(7.06,1.72,.009,0xf3c995,'stone');
   band(26,13,.009,0xe7c799,'stone');
   const channel=band(13.7,12.8,-.36,0x2f9588);
   channel.material.dispose();channel.material=makeWater(0x29938b,false);
   const start=root.children.length;
   drawTrees=racePaseo(root,c,signs);
   for(const mesh of root.children.slice(start)){
     if(!mesh.isInstancedMesh)continue;
     mesh.computeBoundingBox();mesh.userData.bank=true;
   }
 }else for(const side of [-1,1]){
   verge(root,c,side,th);
   strip(root,c,-28,c.length+27,side*(h+.48),.64,-.075,0xb7b6ac,0xa3a198,c.theme==='pines'?'trail':'concrete');
   strip(root,c,-20,c.length+18,side*(h-.17),.11,.044,th.mark,th.mark);
   if(c.theme==='harbor'){
     // A broad water plane stays level below the curved pier; reflections are inexpensive light marks.
     for(let s=5;s<c.length+15;s+=7.25){
       const q=pointAt(c,s,side*(h+7.6+rnd()*6.5));
       b.add('box',side>0?0x284151:0x303f55,q.x,-.856,q.z,.30+rnd()*1.1,.008,.03+rnd()*.036,q.a);
     }
   }else if(c.theme==='canal'&&side===1){
     const water=strip(root,c,-45,c.length+52,13.4,13.5,-.80,0x4e9c9f,0x72d6c5);water.material.dispose();water.material=makeWater(0x517d7b,false);
     strip(root,c,-40,c.length+50,6.35,.75,-.29,0x719799,0xacc4b3);
   }
   for(let s=-15;s<c.length+14;s+=4.7){
     const p=pointAt(c,s,side*(h+.46));
     if(c.theme==='pines'){
       if(Math.round(s)%4===0)b.add('box',0xf0c776,p.x,p.y+.37,p.z,.16,.67,.17,p.a);
     }else{
       b.add('box',side===1&&c.theme==='canal'?0x587f82:0x696470,p.x,p.y+.58,p.z,.13,1.17,.13,p.a);
       const q=pointAt(c,s+2.35,side*(h+.46));
       b.add('box',th.curb,q.x,q.y+.79,q.z,.095,.095,4.77*q.distanceScale,q.a);
     }
   }
   for(let s=15;s<c.length+21;s+=c.theme==='pines'?9:21){
     const p=pointAt(c,s+(rnd()-.5)*5,side*(h+3.4+rnd()*11+(c.theme==='canal'&&side===1?13.5:0)));
     if(c.theme==='pines'){
       for(let j=0;j<3;j++){
         let x=p.x+(rnd()-.5)*9;const z=p.z+(rnd()-.5)*10,height=4.3+rnd()*6,edge=pointAt(c,z,side*(h+3.3+height*.21)).x;
         x=side>0?Math.max(x,edge):Math.min(x,edge);
         const top=p.y+height*.43;
         b.add('cyl',0x695646,x,(top-1.1)*.5,z,.20,top+1.1,.20);
         for(let l=0;l<3;l++){
           const k=(1-l*.22)*height*.22;
           b.add('tree',[0x376757,0x3d735c,0x548568][(Math.floor(rnd()*3)+l)%3],x,p.y+height*(.29+l*.2),z,k,height*.52,k,rnd()*2.7);
         }
       }
     }else if(c.theme==='harbor'){
       // Low warehouse silhouettes, dock cranes, and warm navigational points.
       const q=pointAt(c,s,side*(h+19+rnd()*13)), high=4.5+rnd()*5;
       const w=6+3*rnd(), len=9+rnd()*9;
       b.add('box',side>0?0x88939e:0x7a8595,q.x,high*.37,q.z,w,high,len,q.a,false,'panel');
       b.add('box',0x444b58,q.x,high*.87,q.z,w+.32,.18,len+.37,q.a);
       for(let j=-2;j<=2;j++)b.add('box',0xffbf80,q.x-side*(3.9),high*.6,q.z+j*1.22,.11,.48,.65,0,true);
       if(Math.floor(s)%3===0){
         const x=q.x+side*4.3,z=q.z+3.3;
         b.add('box',0x625a73,x,6.7,z,.65,13.4,.76,q.a);
         b.add('box',0x685b70,x-side*2.1,12.6,z,8.2,.46,.65,0);
         b.add('ball',0xfbb494,x-side*6,12.6,z,.24,.24,.24,0,true);
       }
     }else if(c.theme==='yard'){
       const colors=[0x975c56,0x526573,0xaf845e,0x687c6e], c0=colors[Math.floor(rnd()*4)];
       const len=8+rnd()*6, nearest=Array.from({length:5},(_,j)=>pointAt(c,p.z-len/2+j*len/4,side*(h+4.6)).x);
       p.x=side>0?Math.max(p.x,...nearest):Math.min(p.x,...nearest);
       b.add('box',0x504944,p.x,(p.y-1.28)*.5,p.z,3.66,p.y+.94,len-.12,p.a+side*.04);
       b.add('box',c0,p.x,p.y+1.21,p.z,3.8,2.8,len,p.a+side*.04,false,'panel');
       for(const y of [p.y-.11,p.y+2.48])b.add('box',c0,p.x,y,p.z,3.89,.14,len+.14,p.a);
       for(const end of [-1,1]){
         const dz=(len*.5-.07)*end, x=p.x+Math.sin(p.a)*dz,z=p.z+Math.cos(p.a)*dz;
         for(const v of [-1,1])b.add('box',0x625e55,x+v*1.87*Math.cos(p.a),p.y+1.2,z-v*1.87*Math.sin(p.a),.12,2.7,.15,p.a);
       }
       b.add('box',0xb1a28b,p.x,p.y+2.66,p.z,3.9,.11,len+.05,p.a);
       const wpoint=pointAt(c,s,side*(h+8));
       for(let j=-2;j<=2;j++)b.add('box',0x615860,wpoint.x,wpoint.y-.43,wpoint.z+j*1.05,5.1,.12,.21,wpoint.a);
     }else{
       const w=6+rnd()*8, tall=8+rnd()*18, depth=9+rnd()*8;
       const nearest=Array.from({length:8},(_,j)=>pointAt(c,p.z-depth/2+j*depth/7,side*(h+2.4)).x);
       p.x=side>0?Math.max(p.x,Math.max(...nearest)+w/2):Math.min(p.x,Math.min(...nearest)-w/2);
       const brick=[0xb4aaa1,0xc1beb1,0xc6a695,0xad9181][Math.floor(rnd()*4)];
       b.add('box',brick,p.x,p.y+tall/2-.6,p.z,w,tall,depth,0,false,'brick');
       b.add('box',0xa29283,p.x,p.y+tall-.60,p.z,w+.32,.23,depth+.32,0,false,'concrete');
       b.add('box',0xb1a69a,p.x,p.y+.27,p.z,w+.12,1.58,depth+.12,0,false,'concrete');
       const setback=p.x-side*(w/2+.07);
       const sideAngle=-side*Math.PI/2;
       facade(setback,p.z,-side,0,add=>{
         storefront(add,signs.add,setback,p.y,p.z,sideAngle,depth,Math.floor((s+15)/21));
         for(let floor=5;floor<tall-1;floor+=2.45){
           for(let q=-depth/2+1.25;q<depth/2-.75;q+=1.66){
             const lit=rnd()<.19;
             add(setback,p.y+floor,p.z+q,.095,1.47,1.08,0x352f2c);
             add(setback-side*.0665,p.y+floor,p.z+q,.94,1.30,1,lit?0x977c59:0x3d5661,sideAngle,'glass');
             add(setback-side*.075,p.y+floor-.15,p.z+q,.016,.050,.94,0x615950);
             add(setback-side*.038,p.y+floor-.75,p.z+q,.20,.10,1.20,0x9f9386);
           }
         }
       });
       for(const sideZ of [-1,1]){
         const face=p.z+sideZ*(depth/2+.05);
         facade(p.x,face,0,sideZ,add=>{
           for(let floor=2.5;floor<tall-1;floor+=2.45)for(let q=-w/2+1.25;q<w/2-.75;q+=1.66){
             add(p.x+q,p.y+floor,face,1.04,1.47,.09,0x392f2c);
             add(p.x+q,p.y+floor,face+sideZ*.062,.94,1.29,1,0x405059,sideZ===1?0:Math.PI,'glass');
           }
         });
       }
     }
   }
 }
 if(c.theme==='canal'){
   // Embankment, walkway, and trees are outside the legal race line.
   const greens=[0x52694e,0x606e4c,0x707952,0x768155];
   for(let s=-19,i=0;s<c.length+26;s+=4.1,i++){
     const p=pointAt(c,s,h+.96), q=pointAt(c,s,-h-1.35);
     b.add('box',0xabaaa2,p.x,p.y-.59,p.z,.53,.98,4.2*p.distanceScale,p.a,false,'concrete');
     b.add('box',0xc8bfaf,p.x,p.y-.086,p.z,.65,.14,4.17*p.distanceScale,p.a,false,'concrete');
     b.add('box',0xb8b5a9,q.x,q.y-.08,q.z,1.36,.13,4.2*q.distanceScale,q.a,false,'concrete');
     if(i%4===2){
       const tree=pointAt(c,s,-h-1.72), height=2.9+details()*.9;
       b.add('cyl',0x645349,tree.x,tree.y+height*.53,tree.z,.10,height*1.08,.10,tree.a);
       b.add('box',0x827872,tree.x,tree.y+.16,tree.z,.72,.31,.78,tree.a,false,'concrete');
       for(let l=0;l<6;l++){
         const k=l*2.4,j=l===5?0:.56;
         b.add('ball',greens[l%4],tree.x+Math.sin(k)*j,tree.y+height+(.31-l*.08),tree.z+Math.cos(k)*j,.69+details()*.29,.64+details()*.35,.67+details()*.4,k);
       }
     }
   }
 }
 if(c.theme==='harbor'){
   for(let s=3,i=0;s<c.length+12;s+=13.8,i++){
     const lane=i%2?1:-1,p=pointAt(c,s,lane*(h+4.9));
     b.add('box',0x646772,p.x,p.y-.28,p.z,6.95,.37,4.35,p.a,false,'concrete');
     for(const dz of [-1.58,1.58]){
       b.add('cyl',0x3b4044,p.x+lane*2.5,.19,p.z+dz,.18,2.25,.18,p.a);
     }
     if(i%3===0){
       const q=pointAt(c,s-.33,lane*(h+5.75));
       b.add('box',i%2?0x858a7b:0x975f53,q.x,p.y+.79,q.z,2.8,1.78,2.63,p.a+.06,false,'panel');
       b.add('box',0x71665c,q.x,p.y+1.70,q.z,2.84,.09,2.67,p.a+.06,false,'panel');
     }
   }
 }
 for(let s=-10;s<c.length+9;s+=6){
   const p=pointAt(c,s,0);
   if(c.theme!=='pines')b.add('box',0xcbd9cb,p.x,p.y+.041,p.z,.092,.021,1.5*p.distanceScale,p.a);
   if(c.theme==='pines'&&Math.floor(s)%2===0){
     for(const side of [-1,1]){
       const q=pointAt(c,s,side*(h+1.38+Math.abs(s%5)*.32));b.add('rock',0x747468,q.x,q.y-.22,q.z,.65,.41,.52,q.a+s*.11);
       const j=pointAt(c,s+1.7,side*(h+1.17));b.add('ball',0x48745c,j.x,j.y-.11,j.z,.8,.45,.74,q.a);
     }
   }
   if(Math.floor(s)%4===0&&c.theme==='canal'){
    const q=pointAt(c,s,-h-.8);
    b.add('box',0x586d6e,q.x,q.y+2.2,q.z,.15,4.4,.13,q.a);
    b.add('box',0xffd38a,q.x+.44,q.y+4.36,q.z,.95,.13,.33,q.a,true);
   }
 }
 landMark(c,root,0,'START',0xc9ff72,true);
 const welcome=pointAt(c,11,-h-1.8), signRoot=new T.Group();
 signRoot.position.set(welcome.x,welcome.y,welcome.z);signRoot.rotation.y=welcome.a;root.add(signRoot);
 box(signRoot,0x273b36,0,1.15,0,.14,2.8,.16);sign(signRoot,c.title.toUpperCase(),{y:2.35,z:-.12,width:3.5,ink:'#c9ff72'});
 c.checkpoints.forEach((s,i)=>landMark(c,root,s,'SPLIT '+String(i+1).padStart(2,'0'),c.theme==='yard'?0xffc092:0x8be6e5,false));
 landMark(c,root,c.length,'FINISH',0xc9ff72,true);
 if(c.theme==='harbor'){
   for(let s=c.length-24;s<c.length+1;s+=2.2){
     for(const side of [-1,1]){
       const p=pointAt(c,s,side*(h-.47));
       b.add('box',0x78ffe9,p.x,p.y+.064,p.z,.22,.046,.58,p.a,true);
     }
   }
 }
 // Approach boards stand outside the playable lane on every course.
 const accent={paseo:0xff9f25,pines:0xd8f17c,harbor:0x74ffe5,yard:0xffbc4e,canal:0xff904d}[c.id];
 // Course colours and spectators at the approach to each timing arch.
 for(const arch of [0,c.length])for(const side of [-1,1]){
   const post=pointAt(c,arch,side*(h+.18));
   for(let i=0;i<5;i++){
     b.add('box',i%2?accent:0xfbf5d2,post.x,post.y+.29+i*.51,post.z,.36,.28,.36,post.a,true);
   }
   for(let i=0;i<8;i++){
     const dist=arch?arch-1.8-i*1.18:1.8+i*.92;
     const p=pointAt(c,dist,side*(h+1.05)),base=p.y-.08;
     if(c.theme==='harbor')b.add('box',0x514958,p.x,base-.17,p.z,1.32,.35,1.34,p.a);
     const height=1.36+.35*Math.abs(Math.sin(7*i+side));
     const shirt=[0xe9bc51,0x259085,0xd65b3e,0x577ba1,0x954a66][(i+arch)%5];
     const skin=[0xf1b880,0x814a32,0xca875b][i%3];
     b.add('box',0x182e37,p.x,base+.35,p.z,.26,.81,.32,p.a);
     b.add('box',shirt,p.x,base+height*.63,p.z,.32,height*.46,.47,p.a);
     b.add('ball',skin,p.x,base+height-.09,p.z,.2,.24,.185);
     b.add('ball',0x3b2924,p.x,base+height+.041,p.z,.207,.16,.2);
     for(const t of [-1,1]){
       const x=p.x+.29*t*Math.sin(p.a),z=p.z+.29*t*Math.cos(p.a);
       const up=(i+t*side)%3===0;
       b.add('box',shirt,x,base+height*(up?.87:.64),z,.15,.49,.15,p.a);
       b.add('ball',skin,x,base+height*(up?1.06:.48),z,.092,.104,.092);
     }
   }
 }
 for(let s=8;s<c.length;s+=8){
   const turn=pointAt(c,s+12).a-pointAt(c,s).a;
   const side=turn>0?-1:1;
   if(Math.abs(turn)>.12){
     const p=pointAt(c,s,side*(h+.85));
     const a=p.a+Math.PI;
     b.add('box',0x1a3038,p.x,p.y+1.36,p.z,1.3,.9,.12,a);
     b.add('box',0x28353c,p.x,p.y+.56,p.z,.1,1.12,.1,a);
     for(let i=-1;i<=1;i++)for(let k=-3;k<=3;k++){
       const u=i*.36+side*(.09-.062*Math.abs(k));
       b.add('box',accent,p.x+Math.cos(a)*u+.08*Math.sin(a),p.y+1.36+k*.093,p.z-Math.sin(a)*u+.08*Math.cos(a),.14,.108,.015,a,true);
     }
   }
   for(const side of [-1,1]){
     const p=pointAt(c,s,side*(h-.38));
     b.add('box',accent,p.x,p.y+.037,p.z,.21,.019,1.52,p.a,true);
     if(c.id==='yard'){
       const rail=pointAt(c,s,side*(h+2.1));
       for(const dx of [-.58,.58])b.add('box',0x827978,rail.x+dx*Math.cos(rail.a),rail.y-.13,rail.z-dx*Math.sin(rail.a),.14,.24,8.28*rail.distanceScale,rail.a);
       for(let i=-3;i<=3;i++){
         const tie=pointAt(c,s+i*1.13,side*(h+2.1));
         b.add('box',0x68422f,tie.x,tie.y-.28,tie.z,2.22,.18,.33,tie.a);
       }
     }
     if(c.id==='pines'){
       const p=pointAt(c,s,side*(h+.39));
       b.add('cyl',0x684026,p.x,p.y+.47,p.z,.09,1.08,.09);
       b.add('cyl',accent,p.x,p.y+.91,p.z,.095,.16,.095,p.a,true);
       for(let n=0;n<6;n++){
         const q=pointAt(c,s+n,side*(h+2+rnd()));
         b.add('tree',n%2?0x8d9e48:0x446343,q.x,q.y-.14,q.z,.2,.61,.2,q.a);
       }
     }
   }
 }
 for(let i=0;i<6;i++){
   const s=18+i*53;if(s>c.length-5)break;
   const side=i%2?-1:1,q=pointAt(c,s,side*(h+1.65)),y=q.y;
   if(c.id==='pines'){
     for(const side of [-1,1]){
       const p=pointAt(c,s,side*(h+39));
       b.add('tree',0x456666,p.x,4,p.z,20,28+(i%3)*6,19,p.a);
     }
     signs.add(['RIDGE','LOOKOUT','FALLS','SOUTH PASS','FERN BANK','PINE MILL'][i],q.x,y+1.58,q.z,2.8,.71,q.a+Math.PI,'#613d26');
     b.add('box',0x75412c,q.x,y+.64,q.z,.19,1.54,.19,q.a);
   }else if(c.id==='yard'){
     for(const dx of [-1,1]){
       const post=pointAt(c,s,dx*(h+1.1));b.add('box',0x804637,post.x,y+3.6,post.z,.38,7.2,.35,q.a,false,'panel');
       b.add('box',0xffc267,post.x,y+1.26,post.z,.41,1.6,.38,q.a);
       for(let j=0;j<3;j++)b.add('box',0x27262c,post.x,y+.7+j*.51,post.z,.42,.23,.39,q.a);
     }
     const p=pointAt(c,s);b.add('box',0x874337,p.x,y+7,p.z,2*h+3,.66,.51,p.a,false,'panel');
     signs.add('LINE 0'+(i+1),p.x-.34*Math.sin(p.a),y+6.85,p.z-.34*Math.cos(p.a),3.9,.92,p.a+Math.PI,'#2c363c','#ffd481');
   }else if(c.id==='harbor'){
     const p=pointAt(c,s,side*(h+12));
     b.add('cyl',0x762f37,p.x,-.19,p.z,1.01,1.8,1.01,p.a);
     b.add('cyl',0xffd18a,p.x,1.32,p.z,.13,1.32,.13,p.a,true);
     for(let j=0;j<9;j++)b.add('box',0xcf9050,p.x+.2*Math.sin(j),-.776,p.z-1-j*.51,1-j*.09,.02,.18,p.a,true);
     if(i===0||i===4){
       for(let j=0;j<7;j++)b.add('cyl',j%2?0xa94137:0xe7e6d8,p.x+side*5,j*2.1,p.z,2.3-j*.16,2.12,2.3-j*.16);
       b.add('cyl',0xffc857,p.x+side*5,14.5,p.z,1.3,1.85,1.3,0,true);
       b.add('cone',0x95403c,p.x+side*5,16.32,p.z,2.05,2.1,2.05);
     }
   }else if(c.id!=='paseo'){
     const p=pointAt(c,s,h+6.1);
     b.add('box',i%2?0xb55542:0x1c4d58,p.x,y-.39,p.z,2.31,.76,6.05,p.a);
     b.add('box',0xffe5bd,p.x,y+.43,p.z,1.75,1.12,3.2,p.a);
     b.add('box',0x304957,p.x,y+.62,p.z,1.8,.45,3.25,p.a);
     b.add('box',0xf7e1c1,p.x,y+1.15,p.z,2,.15,3.61,p.a);
   }
 }
 return finishTrack(c,root,b,signs,facades,drawTrees);
}
function finishTrack(c,root,b,signs,facades,drawTrees){
 signs.flush();
 const move=layHazards(c,root,b);
 // Flatten fixed arch and obstacle pieces into the existing batches.
 // Animated gates and carts must keep their own local transforms.
 const moving=new Set(move.map(m=>m.g));
 const kinds=new Map(Object.entries(GEO).map(([k,g])=>[g,k]));
 for(const g of root.children){
   if(!g.isGroup)continue;
   const local=moving.has(g),dest=local?batch(g,false):b;
   const axis=local?0:g.rotation.y,co=Math.cos(axis),sn=Math.sin(axis);
   for(const m of [...g.children]){
     const kind=kinds.get(m.geometry);
     if(!kind||m.rotation.x||m.material.map)continue;
     const {x,y,z}=m.position,sz=m.scale;
     dest.add(kind,m.material.color.getHex(),(local?0:g.position.x)+x*co+z*sn,
       (local?0:g.position.y)+y,(local?0:g.position.z)+z*co-x*sn,
       sz.x,sz.y,sz.z,axis+m.rotation.y,!!m.material.isMeshBasicMaterial,'',m.rotation.z);
     m.removeFromParent();
   }
   if(local)dest.flush();
 }
 b.flush();
 const banners=[];
 root.traverse(o=>{if(o.userData.arch!==undefined)banners.push(o)});
 const chunks=root.children.filter(o=>o.userData.meters!==undefined);
 const banks=root.children.filter(m=>m.userData.bank);
 const submit=packCells(root);
 function pack(camera){
   for(const f of facades){
     const dx=camera.position.x-f.x,dz=camera.position.z-f.z;
     const visible=dx*f.nx+dz*f.nz>-.25;
     for(const mesh of f.meshes)mesh.visible=visible;
   }
   for(const m of banks)m.visible=m.boundingBox.distanceToPoint(camera.position)<110;
   drawTrees?.(camera,false,false);
   submit(camera);
 }
 return {root,move,banners,chunks,pack};
}
// Both halves of a split-screen render use this immediately before drawing.
// Clear overhead signs once the rider crosses them, before the chase camera does.
export function trackView(track,s){
 for(const banner of track.banners)banner.visible=s<=banner.userData.arch;
 for(const chunk of track.chunks){
   const delta=chunk.userData.meters-s;
   chunk.visible=delta>-96&&delta<178;
 }
}
export function moveProps(track,course,t){
 for(const {h,g,stone} of track.move){
   if(stone)stone.rotation.z=-hazardLane(h,Math.max(0,t))/(h.w*.5);
   const q=pointAt(course,h.s,hazardLane(h,Math.max(0,t)));
   g.position.set(q.x,q.y,q.z);g.rotation.y=q.a;
 }
}
