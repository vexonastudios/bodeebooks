import * as T from './vendor/three.module.min.js';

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
const lacquer=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.08,side:T.DoubleSide});
export function teamKit(jersey,lid,trim,pants){
 const colors=[jersey,lid,trim,pants,0x101a29,0x384961,0xfff5da,0x28cdef,0x0a4776,0x98fbff,0xb58056,0xa0afbf];
 const key=colors.slice(0,4).join();
 return (parent,name)=>{
   const {g,slots,paint}=kit.get(name);
   if(!paint.has(key)){
     const geo=new T.BufferGeometry().setIndex(g.index);
     for(const [attr,data] of Object.entries(g.attributes))geo.setAttribute(attr,data);
     const ink=colors.map(c=>new T.Color(c)),rgb=new Float32Array(slots.length*3);
     const pos=g.attributes.position,normal=g.attributes.normal,tone=new T.Color();
     slots.forEach((s,i)=>{
       const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
       tone.copy(ink[s]);
       if(name==='suit'&&s===6){
         // Occlusion at the armpit, between the thighs and inside the folds.
         const inner=Math.max(0,-Math.sign(x)*normal.getX(i));
         tone.setScalar(1-.28*inner-.16*Math.max(0,-normal.getY(i)));
       }else if(name==='helmet'){
         if([7,8,9].includes(s)&&z>.045){
           // Cylindrical mirrored lens with a cool horizon and bright sky.
           const a=Math.min(1,Math.abs(x)/.13);
           const t=T.MathUtils.clamp((y+.069-.036*a*a)/(.087-.042*a*a),0,1);
           tone.setHex(0x101a3a).lerp(ink[8],Math.sin(t*Math.PI));
           tone.lerp(ink[7],Math.pow(Math.sin(Math.PI*t),5));
           tone.lerp(ink[9],Math.exp(-Math.pow((t-.73)*8,2))*.88);
           tone.multiplyScalar(1.2-.62*a);
         }else if(s===1){
           tone.multiplyScalar(.72+.34*Math.max(0,normal.getY(i)));
         }
       }
       tone.toArray(rgb,i*3);
     });
     geo.setAttribute('color',new T.BufferAttribute(rgb,3));paint.set(key,geo);
   }
   const part=new T.Mesh(paint.get(key),name==='helmet'?lacquer:cloth);
   part.name=name;
   parent.add(part);return part;
 };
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
 // Restrict the helmet view to the forearms, with identical skin weights.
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
 return {bones:refs,view:on=>{mesh.geometry=on?front:geo}};
}
