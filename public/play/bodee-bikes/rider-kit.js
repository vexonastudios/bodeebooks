import * as T from './vendor/three.module.min.js';

// The Blender file uses separate planar patches for vents and stripes.
// Fit them to the actual baked shell once, including the far-side grille
// that otherwise floats clear of the silhouette at three-quarter angles.
function fitHelmetTrim(g,slots){
 const pos=g.attributes.position,idx=g.index.array;
 // Islands in the export occupy contiguous spans. Track the last vertex
 // reached by each triangle to recover them without hard-coded vertex IDs.
 const ends=new Uint16Array(pos.count),panels=[];
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2],k=Math.min(a,b,c);
   ends[k]=Math.max(ends[k],a,b,c);
 }
 const point=new T.Vector3();
 for(let first=0;first<pos.count;){
   let last=first;
   const box=new T.Box3();
   for(let j=first;j<=last;j++){
     last=Math.max(last,ends[j]);
     box.expandByPoint(point.fromBufferAttribute(pos,j));
   }
   panels.push({first,last,slot:slots[first],...box});
   first=last+1;
 }
 function surface(panel){
   const triangles=[];
   for(let i=0;i<idx.length;i+=3)if(idx[i]>=panel.first&&idx[i]<=panel.last){
     triangles.push([0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,idx[i+k])));
   }
   return triangles;
 }
 const jaw=panels.find(p=>p.slot===1&&p.min.y<-.12);
 const lid=panels.find(p=>p.slot===1&&p.max.y>.13);
 if(!jaw||!lid)return;
 const chin=surface(jaw),crown=surface(lid),hit=new T.Vector3(),ray=new T.Ray();
 for(const {first,last,slot,min,max} of panels){
   const lower=slot===4&&min.z>.10&&max.y<-.07;
   const upper=(slot===4&&max.z<-.12&&min.y>0)||([0,4,6].includes(slot)&&max.y>.07);
   if(!lower&&!upper)continue;
   for(let i=first;i<=last;i++){
     point.fromBufferAttribute(pos,i);
     if(lower)ray.origin.set(0,point.y,.03);
     else ray.origin.set(0,.024,-.01);
     ray.direction.subVectors(point,ray.origin).normalize();
     for(const [a,b,c] of lower?chin:crown){
       if(!ray.intersectTriangle(a,b,c,false,hit))continue;
       hit.addScaledVector(ray.direction,lower?.0013:slot===6?.0038:.002);
       pos.setXYZ(i,hit.x,hit.y,hit.z);break;
     }
   }
 }
}

// Exported by tools/build-rider.py. All paint variants share positions,
// normals, UVs and indices. Only the colour attribute varies by uniform.
export function parseKit(buffer){
 const input=new DataView(buffer),parts=new Map();
 if(input.getUint32(0)!==0x42425234)throw Error('Unknown rider format');
 let pos=12;
 const label=()=>new TextDecoder().decode(new Uint8Array(buffer,pos,16)).replace(/\0+$/,'');
 const bind=new Map();
 for(let i=0;i<input.getUint32(8,true);i++){
   const name=label();pos+=16;
   bind.set(name,new T.Vector3(input.getFloat32(pos,true),input.getFloat32(pos+4,true),input.getFloat32(pos+8,true)));pos+=12;
 }
 for(let part=0;part<input.getUint32(4,true);part++){
   const name=label();
   const n=input.getUint32(pos+16,true),count=input.getUint32(pos+20,true);pos+=24;
   if(!n||!count||count%3||buffer.byteLength<pos+12*n+2*count)throw Error('Bad rider mesh');
   const xyz=new Float32Array(3*n),normal=new Int8Array(3*n),uv=new Uint8Array(2*n),slots=new Uint8Array(n);
   for(let i=0;i<n;i++,pos+=12){
     for(let j=0;j<3;j++){
       xyz[i*3+j]=input.getInt16(pos+j*2,true)/10000;
       normal[i*3+j]=input.getInt8(pos+6+j);
     }
     slots[i]=input.getUint8(pos+9);uv[i*2]=input.getUint8(pos+10);uv[i*2+1]=input.getUint8(pos+11);
   }
   const g=new T.BufferGeometry();
   if(name==='suit'){
     const joints=new Uint8Array(4*n),weights=new Uint8Array(4*n);
     for(let i=0;i<n;i++){
       const a=input.getUint8(pos++),b=input.getUint8(pos++),mix=input.getUint8(pos++);
       if(a>=bind.size||b>=bind.size)throw Error('Bad rider influence');
       joints[4*i]=a;joints[4*i+1]=b;
       weights[4*i]=255-mix;weights[4*i+1]=mix;
     }
     pos+=n%2;
     g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
     g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
   }
   g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,pos,count),1));pos+=count*2;
   g.setAttribute('position',new T.BufferAttribute(xyz,3));
   g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
   g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
   if(name==='helmet')fitHelmetTrim(g,slots);
   // Smooth the print seam at the centre of the chest.
   if(name==='suit'){
     const seam=new Map(),norm=g.attributes.normal;
     for(let i=0;i<n;i++)if(!uv[i*2]||uv[i*2]===255){
       const key=xyz.slice(i*3,i*3+3).join(),j=seam.get(key);
       if(j===undefined){seam.set(key,i);continue}
       const v=new T.Vector3().fromBufferAttribute(norm,i).add(new T.Vector3().fromBufferAttribute(norm,j)).normalize();
       for(const k of [i,j])norm.setXYZ(k,v.x,v.y,v.z);
     }
   }
   parts.set(name,{g,slots,bind,paint:new Map()});
 }
 if(pos!==buffer.byteLength)throw Error('Unexpected rider data');
 return parts;
}
async function load(){
 const url=new URL('./models/pier-rider.bin',import.meta.url);
 // Exercise the identical baked mesh in the Node animation tests.
 if(typeof window==='undefined'&&url.protocol==='file:'){
   const {readFile}=await import('node:fs/promises');
   const bytes=await readFile(url);
   return parseKit(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
 }
 const file=await fetch(url);
 if(!file.ok)throw Error('Could not load rider model');
 return parseKit(await file.arrayBuffer());
}
const kit=await load();
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
// A shared strip of mirrored sky, buildings and road in the wraparound lens.
// Keeping this static avoids a scene capture for every racer in the field.
function mirroredLens(){
 const w=256,h=128,data=new Uint8Array(w*h*4);
 const bands=[0x090d25,0x153d66,0x149abe,0x0a486a,0xffe4b4,0x42f2fe,0x2a97e9,0x382b76,0x121733].map(n=>new T.Color(n));
 const tint=new T.Color(),shade=new T.Color(0x0c1f39),white=new T.Color(0xffffff);
 for(let i=0;i<w;i++){
   const a=i/w*2-1,b=Math.abs(a);
   const block=Math.floor(i/13),height=.05+.11*Math.abs(Math.sin(block*81));
   for(let j=0;j<h;j++){
     const t=j/h,sky=t+.16*a*a-.035*a,k=Math.min(7.99,Math.max(0,sky*8));
     tint.copy(bands[Math.floor(k)]).lerp(bands[Math.floor(k)+1],k%1);
     if(sky>.35&&sky<.35+height*b&&b>.18)tint.lerp(shade,.88);
     if(Math.abs(b-.054-.62*(.37-sky))<.009&&sky<.37)tint.lerp(white,.45);
     if(Math.abs(a-.51+.45*t)<.045||Math.abs(a-.6+.45*t)<.009)tint.lerp(white,.76*t);
     tint.multiplyScalar(1-.75*b*b);
     if(i<20&&j>108)tint.copy(white);
     tint.convertLinearToSRGB();
     const o=(j*w+i)*4;
     data[o]=255*tint.r;data[o+1]=255*tint.g;data[o+2]=255*tint.b;data[o+3]=255;
   }
 }
 const map=new T.DataTexture(data,w,h);
 map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;return map;
}
const lacquer=new T.MeshStandardMaterial({map:mirroredLens(),vertexColors:true,roughness:.3,metalness:.08,side:T.DoubleSide});
export function teamKit(jersey,lid,trim,pants,shoes,neckTone=null){
 const colors=[jersey,lid,trim,pants,0x101a29,0x384961,0xfff5da,0x28cdef,0x0a4776,0x98fbff,0xb58056,0xa0afbf];
 const used=new Set();
 function wear(parent,name,mirrored=false){
   const {g,slots,paint}=kit.get(name);
   // The padded seat and upper neck are vertex painted on the Blender rig.
   // Separate these colours when two different riders are in the same scene.
   const key=name==='suit'?[pants,neckTone].join():name==='glove'?mirrored:[jersey,lid,trim,pants,shoes].join();
   if(!paint.has(key)){
     const geo=new T.BufferGeometry().setIndex(g.index);
     for(const [attr,data] of Object.entries(g.attributes))geo.setAttribute(attr,data);
     const ink=colors.map(c=>new T.Color(c)),rgb=new Float32Array(slots.length*3);
     const pos=g.attributes.position,normal=g.attributes.normal,tone=new T.Color();
     if(name==='helmet')geo.setAttribute('uv',g.attributes.uv.clone());
     if(name==='suit'&&neckTone!=null)geo.setAttribute('position',pos.clone());
     slots.forEach((s,i)=>{
       const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
       tone.copy(ink[s]);
       if(name==='boot'&&s===4&&shoes)tone.setHex(shoes);
       else if(name==='suit'&&s===4&&neckTone!=null&&y>1.55){
         // Narrow the seal above the collar on uncovered riders. Never
         // mutate the shared Blender positions or the full-face version.
         const scale=y<1.56?.83:.76;
         geo.attributes.position.setXYZ(i,x*scale,y,z*scale);
         const front=Math.max(0,normal.getZ(i));
         if(y>1.56)tone.setHex(neckTone).multiplyScalar((y>1.61?.21:.65)-.12*front);
       }else if(name==='suit'&&s===6){
         // Occlusion at the armpit, between the thighs and inside the folds.
         const inner=Math.max(0,-Math.sign(x)*normal.getX(i));
         tone.setScalar(1-.28*inner-.16*Math.max(0,-normal.getY(i)));
       }else if(name==='helmet'){
         if(s===7&&z>.045){
           const a=Math.asin(T.MathUtils.clamp(x/.143,-1,1))/1.105;
           const t=(y+.026-.021*a*a)/(.09*(1-.48*a*a))+.5;
           geo.attributes.uv.setXY(i,.5+a*.4,T.MathUtils.clamp(t,0,1));
           tone.setScalar(1);
         }else{
           geo.attributes.uv.setXY(i,.025,.97);
           if(s===1)tone.multiplyScalar(.62+.45*Math.max(0,normal.getY(i)));
           if(s===0&&z<.03)tone.lerp(ink[2],Math.pow(.5+.5*Math.cos(x*166),6)*.75);
         }
       }
       tone.toArray(rgb,i*3);
     });
     geo.setAttribute('color',new T.BufferAttribute(rgb,3));paint.set(key,{geo,users:0,key,paint});
   }
   const entry=paint.get(key);
   if(!used.has(entry)){entry.users++;used.add(entry)}
   const part=new T.Mesh(entry.geo,name==='helmet'?lacquer:cloth);
   part.name=name;
   parent.add(part);return part;
 };
 wear.dispose=()=>{
   for(const e of used)if(--e.users===0){e.geo.dispose();e.paint.delete(e.key)}
   used.clear();
 };
 return wear;
}

// Bones are evaluated in rider-local space by the bike solver. Inverse binds
// translate the garment to each pivot from the Blender rest pose.
export function bindSuit(parent,wear,material){
 const {bind}=kit.get('suit'),template=wear(parent,'suit');
 parent.remove(template);
 const geo=template.geometry;
 const refs={},inverses=[];
 for(const [name,p] of bind){
   const bone=new T.Bone();
   bone.name=name;bone.position.copy(p);refs[name]=bone;
   inverses.push(new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
 }
 const mesh=new T.SkinnedMesh(geo,material);
 mesh.name='Pier team · skinned kit';mesh.frustumCulled=false;
 const bones=Object.values(refs);
 mesh.add(...bones);parent.add(mesh);
 mesh.bind(new T.Skeleton(bones,inverses),new T.Matrix4());
 // Show just the forearms on the same rig in either view.
 // In particular, do not resubmit the torso right on the camera near plane.
 const front=new T.BufferGeometry(),indices=[];
 for(const [name,attr] of Object.entries(geo.attributes))front.setAttribute(name,attr);
 const {skinIndex,skinWeight}=geo.attributes;
 const cuff=i=>bones[skinIndex.getX(i)].name.startsWith('fore')&&skinWeight.getX(i)>.25;
 for(let i=0;i<geo.index.count;i+=3){
   const [a,b,c]=geo.index.array.subarray(i,i+3);
   if(cuff(a)||cuff(b)||cuff(c))indices.push(a,b,c);
 }
 front.setIndex(indices);
 return {bones:refs,view:on=>{mesh.geometry=on?front:geo},dispose:()=>front.dispose()};
}
