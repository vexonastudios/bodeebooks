import * as T from './vendor/three.module.min.js';
import {surface} from './race-art.js';

// A single atlas holds shop fascia, street names and route markers.
export function lettering(parent){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=2048;
 const ctx=canvas.getContext('2d'),keys=new Map(),pos=[],uv=[],idx=[];
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const geometry=new T.BufferGeometry();
 function add(text,x,y,z,w,h,angle=Math.PI,bg='#144c50',ink='#fff9dc'){
   const key=text+bg+ink;
   if(!keys.has(key)){
     const i=keys.size,tx=(i%4)*512,ty=Math.floor(i/4)*128;
     if(i>=64)throw Error('Sign atlas full');
     keys.set(key,[tx,ty]);ctx.fillStyle=bg;ctx.fillRect(tx,ty,512,128);
     ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(tx+9,ty+9,494,110);
     ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.font='900 68px "Segoe UI", sans-serif';ctx.fillText(text,tx+256,ty+59,450);
   }
   const [tx,ty]=keys.get(key),base=pos.length/3;
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     pos.push(x+Math.cos(angle)*u*w/2,y+v*h/2,z-Math.sin(angle)*u*w/2);
     uv.push((tx+256+u*252)/2048,1-(ty+64-v*60)/2048);
   }
   idx.push(base,base+1,base+2,base,base+2,base+3);
 }
 function flush(){
   geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(idx);
   parent.add(new T.Mesh(geometry,new T.MeshBasicMaterial({map:tex,toneMapped:false})));
 }
 return {add,flush};
}
const shapes={box:new T.BoxGeometry(),glass:new T.PlaneGeometry(),stripe:new T.PlaneGeometry().rotateX(-Math.PI/2),pole:new T.CylinderGeometry(1,1,1,9),leaf:new T.IcosahedronGeometry(.5),cap:new T.ConeGeometry(1,1,12)};
const materials=new Map();
export function kit(parent,spatial=false){
 const bins=new Map();
 function add(x,y,z,w,h,d,c,angle=0,kind='box',finish='',pitch=0){
   if(spatial&&kind==='box'&&!finish&&h<=.022&&!pitch){
     kind='stripe';y+=h/2;h=1;
   }
   // Boxes give long curbs and narrow vertical faces much tighter bounds
   // than spheres. Keep upper floors separate from ground-level shop detail.
   const cell=spatial==='facade'?Math.floor((y+2)/6)
     :spatial&&w<36&&d<36?Math.floor((x+10)/20)+','+Math.floor((z+10)/20):'all';
   const key=kind+'/'+finish+'/'+cell;
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push({x,y,z,w,h,d,c,angle,pitch});
 }
 function flush(){
   const o=new T.Object3D(),color=new T.Color();
   for(const [key,rows] of bins){
     const [kind,finish]=key.split('/');
     if(!materials.has(finish))materials.set(finish,finish==='light'?new T.MeshBasicMaterial({toneMapped:false}):finish?surface({roughness:.88},finish,true):new T.MeshLambertMaterial());
     const m=new T.InstancedMesh(shapes[kind],materials.get(finish),rows.length);
     rows.forEach(({x,y,z,w,h,d,c,angle,pitch},i)=>{
       o.position.set(x,y,z);o.rotation.set(pitch,angle,0,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
       m.setMatrixAt(i,o.matrix);m.setColorAt(i,color.setHex(c));
     });
     m.computeBoundingSphere();parent.add(m);
   }
   bins.clear();
 }
 return {add,flush};
}
const shops=[
 ['SPOKE & CO.',0x136e75],['FLOUR MILL',0xc95239],['MOSS  •  TEA',0x467451],
 ['PIER  N° 5',0x21618a],['BELL BOOKS',0x904255],['CITRUS',0xe48522],
 ['FILM LAB',0x2e405a],['SUNDAE',0xaf5163],['MARKET',0x167261],['VINYL',0x364271]
];
export function storefront(add,sign,x,y,z,a,width,id){
 const [name,color]=shops[id%shops.length],s=Math.sin(a),c=Math.cos(a);
 const at=(u,v,t,w,h,d,col,lit=false)=>add(x+u*c+t*s,y+v,z-u*s+t*c,w,h,d,col,a,'box',lit?'light':'');
 const border=0x253639;
 at(0,1.81,.063,width,3.62,.12,border);
 at(0,1.36,.13,width-.38,2.47,.025,0x52737a);
 at(0,.35,.17,width,.52,.15,color);
 at(0,2.25,.16,width-.35,.38,.05,0xb4cec5);
 for(let j=-2;j<=2;j++){
   const u=j*width/5;
   at(u,.98,.18,width/5-.12,.7,.06,j%2?0x354a51:0x36454a);
   at(u,1.53,.205,width/5-.1,.058,.08,border);
   at(u,2.5,.24,width/9,.055,.06,0xffd38a,true);
   if(!j)continue;
   for(let k=-1;k<=1;k++)at(u+k*.34,.96,.25,.25,.42+Math.abs(k)*.2,.14,[0xb86e4c,0xe8cea1,0x768f6c][k+1]);
 }
 for(let j=0;j<=5;j++)at((j/5-.5)*width,1.42,.21,.13,2.84,.2,border);
 at(0,1.15,.27,1.7,2.3,.09,0x193138);
 at(0,1.35,.32,1.46,1.74,.04,0x42606a);at(.56,1.14,.38,.042,.6,.08,0xffd992);
 at(0,3.26,.26,width,.91,.4,color);
 sign(name,x+.47*s,y+3.26,z+.47*c,Math.min(width*.8,6),.9,a,'#'+color.toString(16).padStart(6,'0'));
 // A solid awning needs no internal seams between identical canvas strips.
 const strips=id%3===0?1:16;
 for(let i=0;i<strips;i++){
   const u=((i+.5)/strips-.5)*width, col=i%2||strips===1?color:0xffe9bd;
   add(x+u*c+.72*s,y+2.8,z-u*s+.72*c,width/strips,.09,1.21,col,a,'box','',.25);
   at(u,2.53,1.29,width/strips,.22,.08,col);
 }
}
export function crown(add,x,y,z,h,seed){
 for(let i=0;i<7;i++){
   const a=i*2.4+seed,scale=h*(.53+.13*Math.sin(i*3.4)),r=i===0?0:h*.235;
   const palette=seed%4?[0x3e7451,0x71974c,0x91ac55,0x547c46]:[0xd88130,0xc85a28,0xedab39,0xe39333];
   add(x+r*Math.sin(a),y+h*(i===0?1.16:.82+i*.032),z+r*Math.cos(a),scale,scale*1.14,scale,palette[i%4],a,'leaf');
 }
}
// Share a draw call across visible spatial cells. Source instance transforms
// stay immutable. Upload only when the visible set changes, including on turns.
export function packCells(parent){
 const bins=new Map(),groups=[];
 for(const m of parent.children){
   if(!m.isInstancedMesh||!m.instanceColor)continue;
   const id=m.geometry.uuid+m.material.uuid;
   if(!bins.has(id))bins.set(id,[]);
   bins.get(id).push(m);
 }
 for(const cells of bins.values()){
   if(cells.length<2)continue;
   const size=cells.reduce((n,m)=>n+m.count,0);
   for(const m of cells)m.computeBoundingBox();
     parent.remove(...cells);
   groups.push({cells,size,views:new WeakMap(),last:null});
 }
 const frustum=new T.Frustum(),transform=new T.Matrix4();
 return camera=>{
   camera.updateMatrixWorld();parent.updateWorldMatrix(true,false);
   transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(parent.matrixWorld);
   frustum.setFromProjectionMatrix(transform);
   for(const group of groups){
     const {cells,size,views}=group;
     // A separate buffer per camera prevents alternating uploads every frame
     // when split-screen riders see different parts of a course.
     if(!views.has(camera)){
       const batch=new T.InstancedMesh(cells[0].geometry,cells[0].material,size);
       batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(size*3),3);
       batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
       batch.instanceColor.setUsage(T.DynamicDrawUsage);
       // The sun pass is configured first. Retain its receiving policy
       // when packing the same walls, branches and curbs for the rider.
       batch.receiveShadow=group.last?.receiveShadow??cells[0].receiveShadow;
       batch.frustumCulled=false;batch.count=0;
       parent.add(batch);
       views.set(camera,{batch,mask:new Uint8Array(cells.length)});
     }
     const {batch,mask}=views.get(camera);
     if(group.last!==batch){
       if(group.last)group.last.visible=false;
       group.last=batch;batch.visible=batch.count>0;
     }
     let changed=false;
     for(let i=0;i<cells.length;i++){
       const m=cells[i],show=+(m.visible&&frustum.intersectsBox(m.boundingBox));
       if(show!==mask[i]){mask[i]=show;changed=true}
     }
     if(!changed)continue;
     let count=0;
     for(let i=0;i<cells.length;i++){
       if(!mask[i])continue;
       const m=cells[i];
       batch.instanceMatrix.array.set(m.instanceMatrix.array,count*16);
       batch.instanceColor.array.set(m.instanceColor.array,count*3);
       count+=m.count;
     }
     batch.visible=count>0;batch.count=count;
     if(!count)continue;
     for(const attr of [batch.instanceMatrix,batch.instanceColor]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
     }
   }
 };
}
