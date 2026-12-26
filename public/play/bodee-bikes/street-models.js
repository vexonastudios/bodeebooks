import {detailing} from './coachwork.js';
import * as T from './vendor/three.module.min.js';

// MM-scale positions and normalized UVs share a vertex stream. Only the index
// buffer changes with distance. The last part of the file is a WebP albedo.
export function unpackMesh(buffer){
 const head=new Uint32Array(buffer,0,6);
 const [magic,count,near,mid,far,bytes]=head;
 if(magic!==0x314d4242||24+count*13+(near+mid+far)*2!==buffer.byteLength)throw Error('Invalid market mesh');
 const pos=Float32Array.from(new Int16Array(buffer,24,count*3),v=>v*.0001);
 const uv=new Uint16Array(buffer,24+count*6,count*2);
 const offset=24+count*10;
 const normal=new Int8Array(buffer,offset+2*(near+mid+far),count*3);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 g.setAttribute('uv',new T.BufferAttribute(uv,2,true));
 let cursor=offset;
 const lods=[near,mid,far].map(n=>{
   const indices=new T.BufferAttribute(new Uint16Array(buffer,cursor,n),1);
   cursor+=2*n;
   return indices;
 });
 g.setIndex(lods[0]);g.computeBoundingBox();g.computeBoundingSphere();
 return {g,lods,bytes};
}

async function fetchModel(key){
 const res=await fetch(new URL('./models/'+key+'.bin',import.meta.url));
 if(!res.ok)throw Error('HTTP '+res.status);
 const data=await res.blob();
 const end=new DataView(await data.slice(0,4).arrayBuffer()).getUint32(0,true)+4;
 const mesh=data.slice(4,end).stream().pipeThrough(new DecompressionStream('gzip'));
 const model=unpackMesh(await new Response(mesh).arrayBuffer());
 if(data.size!==end+model.bytes)throw Error('Incomplete texture');
 const pixels=await createImageBitmap(data.slice(end,data.size,'image/webp'),{colorSpaceConversion:'none'});
 model.map=new T.Texture(pixels);
 model.map.flipY=false;model.map.colorSpace=T.SRGBColorSpace;model.map.anisotropy=2;
 model.map.needsUpdate=true;
 return model;
}

// Start with the existing lightweight models. Poor connectivity or a browser
// without stream decompression must not make any collision objects disappear.
const files=new Map();
export function requestModel(key,install){
 if(typeof window==='undefined'||typeof DecompressionStream==='undefined')return;
 if(!files.has(key))files.set(key,fetchModel(key));
 files.get(key).then(install).catch(err=>console.warn('Using basic model for '+key,err));
}

export function detailLevel(model,distance,near,far){
 const index=model.lods[distance<near?0:distance<far?1:2];
 if(model.g.index!==index)model.g.setIndex(index);
}

// Seat a dished alloy face over the coarse wheel texture, sharing the
// car's geometry and shader. One mesh per car even when seen up close.
// Wheel trim duplicates vertices. Build those buffers only once per source
// asset. Each car retains its own geometry (and independent LOD index).
const dressed=new WeakMap();
function wheelFaces(model,hubs,key){
 const positions=model.g.attributes.position;
 const shared=dressed.get(positions);
 if(shared){
   for(const [name,attr] of Object.entries(shared.attributes))model.g.setAttribute(name,attr);
   model.lods=shared.lods;
   model.g.setIndex(model.lods[0]);return;
 }
 const {g,lods}=model,count=g.attributes.position.count;
 const [rear,front,height,radius]=hubs;
 const x=key==='suv'?.896:key==='hatch'?.898:.889;
 const pos=[],norm=[],index=[],segments=22;
 for(const side of [-1,1])for(const z of [rear,front]){
   const start=count+pos.length/3;
   pos.push(side*(x+.019),height,z);
   norm.push(side*127,0,0);
   for(const [depth,r] of [[.006,.66],[.009,.733],[-.006,.76]]){
     for(let j=0;j<segments;j++){
       const angle=side*j*2*Math.PI/segments;
       pos.push(side*(x+depth),height+Math.cos(angle)*r*radius,z+Math.sin(angle)*r*radius);
       norm.push(side*127,0,0);
     }
   }
   for(let i=0;i<segments;i++){
     const j=start+i+1,k=start+(i+1)%segments+1;
     index.push(start,j,k);
     for(const t of [0,segments])index.push(j+t,j+t+segments,k+t,k+t,j+t+segments,k+t+segments);
   }
 }
 function extend(old,list){
   const data=new old.array.constructor(old.array.length+list.length);
   data.set(old.array);data.set(list,old.array.length);
   return new T.BufferAttribute(data,old.itemSize,old.normalized);
 }
 g.setAttribute('position',extend(g.attributes.position,pos));
 g.setAttribute('normal',extend(g.attributes.normal,norm));
 g.setAttribute('uv',extend(g.attributes.uv,new Uint16Array(pos.length/3*2)));
 // The distant model already resolves to less than a few pixels per rim.
 model.lods=lods.map((l,i)=>i===2?l:extend(l,index));
 g.setIndex(model.lods[0]);
 dressed.set(positions,{attributes:g.attributes,lods:model.lods});
}

// Three styles of parked vehicle. Only the coarser shell participates in
// the static shadow pass. Reuse the existing reflection probe and lights.
export function parkedVehicle(source,key,probe,night,red){
 const wheels={hatch:[-1.428,1.234,.312,.317],sedan:[-1.202,1.353,.325,.326],suv:[-1.174,1.326,.343,.347]}[key];
 wheelFaces(source,wheels,key);
 const trimMap=detailing(key),motion={value:new T.Vector2()};
 const mat=new T.MeshStandardMaterial({map:source.map,roughness:.46,metalness:.16});
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{motion,streetProbe:probe,evening:night,trimMap:{value:trimMap},hubs:{value:new T.Vector4(...wheels)},redPaint:{value:+red}});
   shader.vertexShader='varying vec3 bodyPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n bodyPoint=position;');
   shader.fragmentShader='varying vec3 bodyPoint; uniform samplerCube streetProbe; uniform sampler2D trimMap;uniform vec2 motion;uniform vec4 hubs;uniform float evening,redPaint;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 viewDir=normalize(vViewPosition);
     float lum=dot(diffuseColor.rgb,vec3(.27,.60,.13));
     float trim=smoothstep(.86,1.01,bodyPoint.y);
     float glass=trim*(1.-smoothstep(.055,.155,lum))*(1.-smoothstep(1.28,1.38,bodyPoint.y));
     float gloss=smoothstep(.32,.68,bodyPoint.y);
     float facing=abs(dot(normal,viewDir));
     float edge=pow(max(0.,1.-facing),3.);
     vec3 ray=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
     vec3 env=textureCube(streetProbe,ray,mix(2.3,1.1,glass)).rgb*(1.-evening*.86);
     vec2 wheel=vec2(bodyPoint.z-(bodyPoint.z<0.?hubs.x:hubs.y),hubs.z-bodyPoint.y)/hubs.w;
     float rotor=(1.-smoothstep(.87,1.01,length(wheel)))*smoothstep(.65,.78,abs(bodyPoint.x));
     vec4 detail=vec4(0.);
     if(rotor>0.){
       float sn=sin(motion.x),cs=cos(motion.x);
       detail=texture2D(trimMap,vec2(.75,.75)+mat2(cs,-sn,sn,cs)*wheel*.248);
       detail.a*=rotor;
     }else if(bodyPoint.z < -1.89){
       detail=texture2D(trimMap,vec2(.25+bodyPoint.x*.25,1.-bodyPoint.y/3.6));
     }else if(abs(bodyPoint.x)>.53){
       detail=texture2D(trimMap,vec2(.5+bodyPoint.z/4.24,.5-bodyPoint.y/3.6));
     }
     float tail=smoothstep(.17,.44,detail.r-detail.g)*detail.a;
     float lamp=smoothstep(1.79,1.98,bodyPoint.z)*smoothstep(.47,.59,abs(bodyPoint.x))*
       smoothstep(.48,.59,bodyPoint.y)*(1.-smoothstep(.71,.82,bodyPoint.y))*smoothstep(.26,.55,lum);
     float lacquer=smoothstep(.12,.41,lum)*(1.-max(lamp,tail));
     diffuseColor.rgb*=mix(vec3(1.),vec3(.61,.039,.016),redPaint*lacquer);
     diffuseColor.rgb=mix(diffuseColor.rgb,detail.rgb,detail.a);
     diffuseColor.rgb*=mix(.47,1.,smoothstep(.04,.32,bodyPoint.y));
     totalEmissiveRadiance+=detail.rgb*rotor*.135;
     glass*=1.-detail.a;
     gloss*=1.-rotor;

     roughnessFactor=mix(.61,.29,max(gloss*.82,glass));
     totalEmissiveRadiance+=env*mix(vec3(.039+.092*edge)*gloss,vec3(.27,.39,.49)*(.68+edge),glass);
     totalEmissiveRadiance+=motion.y*tail*vec3(1.4,.042,.018);
     totalEmissiveRadiance+=(.24+evening*1.8)*(tail*vec3(.96,.025,.008)+lamp*vec3(1.,.91,.74));
   `);
 };
 const car=new T.Mesh(source.g,mat);car.name='Market car';car.userData.motion=motion.value;car.receiveShadow=true;
 return car;
}
