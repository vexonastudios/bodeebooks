import {requestModel,parkedVehicle,detailLevel} from './street-models.js';
import {arcade} from './mercado.js';
import {surface} from './race-art.js';
import * as T from './vendor/three.module.min.js';
import {packCells} from './streetscape.js';

// Local art for the Market St crossing. The same seeds also place the
// dappled shade and fallen leaves. Nothing is regenerated while riding.
const pi=Math.PI, tau=pi*2;
export const onJuniper=(x,z)=>Math.abs(x)<33&&z> -83&&z< -13;
export function randomSequence(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function paint(w,h){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 return canvas.getContext('2d');
}
function texture(ctx){
 const tex=new T.CanvasTexture(ctx.canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function line(ctx,color,width,...points){
 ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.stroke();
}
// Alpha cutouts of branching sprays, with individual sunlit and shaded leaves.
function spray(){
 const c=paint(512,512),rand=randomSequence(7218);
 function twig(x,y,a,l,n){
   const endX=x+Math.cos(a)*l,endY=y+Math.sin(a)*l;
   line(c,'#483b30',.75+n*n*.29,[x,y],[(x+endX)/2+2,(y+endY)/2],[endX,endY]);
   if(n>0){
     for(const d of [-1,0,1])twig(endX,endY,a+d*(.5+rand()*.64)+rand()*.4-.2,l*(.53+rand()*.24),n-1);
   }
   if(n===0)for(let i=0;i<13;i++){
     const q=rand()*tau,r=rand()**.5*38,px=endX+Math.cos(q)*r,py=endY+Math.sin(q)*r;
     const v=rand()*.48+.18*(1-py/512)+i*.019+.22;
     c.fillStyle='rgb('+Math.floor(255*v)+','+Math.floor(v*241)+','+Math.floor(201*v)+')';
     c.beginPath();c.ellipse(px,py,2+rand()*3,3.5+rand()*5.4,q+rand(),0,tau);c.fill();
     if(i%4===0)line(c,'#ffef9d',.64,[px-1,py],[px+1,py+3]);
   }
 }
 for(let i=-1;i<=1;i++)twig(253,503,-pi*.5+i*.28,133+Math.abs(i)*-10,4);
 return texture(c);
}
function trees(parent,rows){
 const wood=[],foliage=[],rot=new T.Object3D(),rand=randomSequence(72);
 const stand=new T.Group();parent.add(stand);
 const bark=surface({roughness:.93},'oak'),branches=new T.CylinderGeometry(.64,1,1,6,1,true);
 const leaves=new T.MeshBasicMaterial({side:T.DoubleSide,map:spray(),alphaTest:.30});
 const card=new T.PlaneGeometry(),optional=[];
 // Share one geometry and material per layer. Compact visible trees into
 // two draw calls. Distant crowns use fewer overlapping leaf sprays.
 function branch(a,b,r){
   const v=b.clone().sub(a);
   rot.position.lerpVectors(a,b,.5);rot.scale.set(r,v.length()+.02,r);
   rot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
   rot.updateMatrix();wood.push([rot.matrix.clone(),0xe8d6ba]);
 }
 for(const o of rows){
   const {x,z}=o, right=Math.sign(x),root=new T.Vector3(x,0,z);
   const joint=root.clone().add(new T.Vector3(.09,2.45+rand()*.52,.06));
   const fork=root.clone().add(new T.Vector3(-right*.04,1.65,.08));
   branch(root,fork,o.w*.57);branch(fork,joint,o.w*.42);
   const shade=[0x769963,0x98af68,0x73895b,0x819c61,0x8caa76,0x93b276][Math.abs(Math.floor(z+x))%6];
   for(let i=0;i<7;i++){
     const a=i*2.4+z,h=i===6?3.3:.94+rand()*1.67;
     const reach=i===6?.3:2.1+rand()*1.61;
     const tx=Math.cos(a)*reach,tz=Math.sin(a)*reach;
     const limb=joint.clone().add(new T.Vector3(tx*.38-right*.38,h*.46,tz*.42));
     const end=joint.clone().add(new T.Vector3(tx-right*.83,h,tz));
     branch(joint,limb,.106);
     const bend=limb.clone().lerp(end,.55);bend.y-=.24;
     branch(limb,bend,.075);branch(bend,end,.051);
     for(let j=0;j<4;j++){
       const yaw=j*2.4+i*.9,pitch=(rand()-.5)*1.45;
       const scale=2.32+rand()*1.72;
       rot.rotation.set(pitch,yaw,(rand()-.5)*1.85,'YXZ');
       rot.scale.set(scale*1.15,scale,1);
       rot.position.set(0,scale*.42,0).applyQuaternion(rot.quaternion).add(end);
       rot.updateMatrix();
       const color=new T.Color(shade).multiplyScalar(.71+.34*rand()+.13*h);
       foliage.push([rot.matrix.clone(),color]);
     }
   }
   instances(branches,bark,wood);
   instances(card,leaves,foliage.filter((_,i)=>i%2===0));
   optional.push({x,z,canopy:instances(card,leaves,foliage.filter((_,i)=>i%2===1))});
   foliage.length=wood.length=0;
 }
 function instances(geo,material,items){
   const m=new T.InstancedMesh(geo,material,items.length);
   items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(color))});
   stand.add(m);return m;
 }
 const pack=packCells(stand);
 return (cam,night,bake)=>{
   const eye=cam.position;
   const reach=cam.aspect<.8?32:52;
   for(const o of optional)o.canopy.visible=bake||(eye.x-o.x)**2+(eye.z-o.z)**2<reach*reach;
   leaves.color.setHex(night?0x666b92:0xffffff);
   pack(cam);
 };
}

function streetLayer(parent,rows,cars){
 const c=paint(768,2048),rand=randomSequence(33);
 c.scale(32,-32);c.translate(12,16);
 const spot=(x,z,w,h,color)=>{
   c.save();c.translate(x,z);c.scale(w,h);
   const grad=c.createRadialGradient(0,0,0,0,0,1);
   grad.addColorStop(0,color);grad.addColorStop(1,'#10131a00');c.fillStyle=grad;
   c.fillRect(-1,-1,2,2);c.restore();
 };
 // Dashed repairs, cracks, tire tracks and debris caught in the gutter.
 for(const s of [-1,1]){
   for(let i=0;i<4;i++)spot((1.32+i*1.27)*s,-49,.53,38,'#11172232');
   for(let i=0;i<110;i++){
     const z=-80+rand()*64;if(Math.abs(z+51)<8)continue;
     spot(s*7.88,z,.64,1.3,'#231e1966');
     if(i%6===0)spot(s*(1+rand()*6),z,.26+rand()*.7,.2+rand()*.85,'#14182367');
   }
   for(let i=0;i<440;i++){
     const x=s*(7.93-rand()**3*6.8),z=-77+rand()*58;
     c.save();c.translate(x,z);c.rotate(rand()*pi);
     c.fillStyle=['#805431','#c69340','#eac365','#7e833b','#a25128'][i%5];
     c.beginPath();c.moveTo(-.08,0);c.lineTo(.01,.047);c.lineTo(.065,.022);c.lineTo(.11,-.02);c.lineTo(0,-.04);c.fill();c.restore();
   }
 }
 for(let j=0;j<46;j++){
   let x=rand()*15-7.5,z=-78+rand()*60;
   for(let i=0;i<11;i++){
     const a=x+rand()*.33-.09,b=z+rand()*.42;
     line(c,'#100f1890',rand()*.034+.018,[x,z],[a,b]);x=a;z=b;
   }
 }
 for(const [x,z] of [[1.86,-64.5],[-2.5,-51.5],[1,-25]]){
   c.save();c.translate(x,z);c.scale(1,1);
   for(const [r,color] of [[.54,'#48453e'],[.44,'#1c1e1e'],[.39,'#59554b'],[.335,'#302e2b']]){
     c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
   }
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(i*i+j*j<16){
     c.fillStyle='#827970';c.fillRect(i*.08,j*.08,.057,.032);
   }
   c.restore();
 }
 for(const {x,z} of cars){
   for(const end of [-1,1]){
     spot(x,z+end,1.41,1.97,'#090a10ee');
     for(const side of [-1,1])spot(x+side*.8,z+end*1.33,.41,.58,'#08080afb');
   }
 }
 // Set tree wells and small contact marks below the real canopy shadow.
 for(const {x,z} of rows){
   if(Math.abs(x)>10)continue;
   c.fillStyle='#504339';c.fillRect(x-.47,z-.6,.94,1.2);
   for(let j=-4;j<=4;j++)line(c,'#282d2d',.052,[x+j*.097,z-.59],[x+j*.097,z+.59]);
   spot(x,z,.63,.64,'#120f0cdc');
 }
 const tex=texture(c);
 const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
 // Separate height for sidewalks. The asphalt itself remains visible through the overlay.
 const pos=[],uv=[],idx=[];
 for(const [x,z,w,d,y] of [[0,-48,16,64,.033],[-9,-69.25,2,21.5,.154],[9,-69.25,2,21.5,.154],[-9,-29.5,2,27,.154],[9,-29.5,2,27,.154]]){
   const k=pos.length/3;
   for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
     const X=x+u*w*.5,Z=z+v*d*.5;
     pos.push(X,y,Z);uv.push((X+12)/24,(80+Z)/64);
   }
   idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 const mesh=batch(parent,m,pos,uv,idx);mesh.renderOrder=2;
 return m;
}
function batch(parent,material,p,uv,indices){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
 const obj=new T.Mesh(g,material);parent.add(obj);return obj;
}

// Street glass shares a small atlas. Layer shelf stock, lights, reflected
// buildings, muntins and blinds behind the physical lintels and jambs.
function glazing(parent){
 const c=paint(1024,1024),p=[],uv=[],idx=[],rand=randomSequence(927);
 function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
 for(let i=0;i<16;i++){
   c.save();c.translate((i%4)*256,Math.floor(i/4)*256);
   const shop=i<8;
   rect(shop?'#2c211e':'#1b2832',0,0,256,256);
   if(shop){
     for(const x of [46,182]){
       rect('#181211',x,0,3,46);rect('#eaa35e',x-16,42,34,7);rect('#fff8bb',x-11,49,23,4);
       const pool=c.createRadialGradient(x,53,1,x,53,94);
       pool.addColorStop(0,'#ffbe64bc');pool.addColorStop(1,'#c4711b00');
       rect(pool,x-100,30,200,120);
     }
     for(const y of [117,166,215]){
       rect('#976545',0,y,256,5);rect('#160f0e',0,y+5,256,6);
       for(let x=10;x<245;x+=5+rand()*15){
         const h=rand()*27+8;
         rect(['#9d4229','#ab893c','#dfd1a6','#3b5657','#927759','#554536'][Math.floor(rand()*6)],x,y-h,7,h);
         rect('#ffeeab91',x,y-h+4,7,2);
       }
     }
   }else{
     if(i%3===0)rect('#ecc589',0,0,256,256);
     const height=25+rand()*149;
     for(let y=0;y<height;y+=6)rect(i%3?'#8d9896':'#c1aa89',0,y,256,5);
     if(i%2)for(const x of [0,200])for(let n=0;n<7;n++)rect(n%2?'#b9aba1':'#7a7874',x+n*8,0,8,256);
   }
   rect('#6992ab60',0,0,256,157);
   for(let x=0;x<256;x+=65){
     const roof=rand()*68+41;
     rect('#151f2b64',x,roof,65,256-roof);
     for(let n=0;n<4;n++)rect('#cee7ee30',x+n*16,roof+10,8,19);
   }
   for(let x=0;x<256;x++)rect('#101722'+Math.round(150*Math.exp(-x*.044)).toString(16).padStart(2,'0'),x,0,1,256);
   if(!shop){
     for(const x of [5,126,248])rect('#d4cabb',x,0,6,256);
     for(const y of [4,112,244])rect('#b7b5ac',0,y,256,7);
   }else{rect('#071d24',121,0,8,256);rect('#c7dbc9',129,0,1,256)}
   c.restore();
 }
 function pane(i,x,y,z,w,h,a){
   const k=p.length/3;
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     p.push(x+Math.cos(a)*u*w/2,y+v*h/2,z-Math.sin(a)*u*w/2);
     uv.push((i%4*256+128+125*u)/1024,1-(Math.floor(i/4)*256+128-125*v)/1024);
   }
   idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 return {pane,flush(){batch(parent,new T.MeshLambertMaterial({map:texture(c),emissive:0x090703}),p,uv,idx)}};
}

export function marketBlock(parent,solids,load=requestModel){
 const group=new T.Group();group.name="Juniper architecture";parent.add(group);
 const rows=solids.filter(o=>o.kind==='tree'&&onJuniper(o.x,o.z));
 const drawTrees=trees(group,rows);
 const cars=solids.filter(o=>o.kind==='car'&&onJuniper(o.x,o.z));
 const probe={value:null},darkness={value:0};
 group.userData.probe=probe;
 const finish=carFinish(probe,darkness);
 const fleet=cars.map(o=>{
   const shell=wagon(group,o,finish);
   const key=o.market?'hatch':o.s<0?'suv':'sedan';
   const slot={shell,o};
   load(key,source=>{
     // Each vehicle picks a detail level independently, even with shared data.
     const g=new T.BufferGeometry();
     for(const [key,attr] of Object.entries(source.g.attributes))g.setAttribute(key,attr);
     g.setIndex(source.lods[0]);g.boundingSphere=source.g.boundingSphere;
     slot.geometry={g,lods:source.lods,map:source.map};
     const car=parkedVehicle(slot.geometry,key,probe,darkness,o.z< -30&&key==='sedan');
     car.position.copy(shell.position);car.rotation.copy(shell.rotation);
     car.visible=false;group.add(car);slot.car=car;
   });
   return slot;
 });
 const arches=arcade(group,probe,darkness),glass=glazing(group),layer=streetLayer(group,rows,cars);
 function detail(fx,fz,a,id,floors,facade){
   const s=Math.sin(a),c=Math.cos(a);
   const pane=(i,u,y,t,w,h)=>glass.pane(i,fx+u*c+t*s,y,fz-u*s+t*c,w,h,a);
   for(let j=-2;j<=2;j++){
     const u=j*2.692;
     if(j){
       pane((id+j+8)%8,u,1.58,.31,2.53,2.16);
       facade(u,2.32,.345,2.58,.055,.065,0x243130);
       facade(u,.48,.27,2.62,.085,.38,0x967453);
     }else pane(id%8,0,1.47,.355,1.4,1.7);
     for(let n=0;n<floors;n++)pane(8+(id*3+n+j+8)%8,j*2.48,5.42+n*2.85,.142,1.34,1.8);
   }
   for(const u of [-6.58,6.58]){
     facade(u,1.84,.31,.31,3.49,.32,0x493931);
     for(const y of [.44,2.64,3.69])facade(u,y,.33,.48,.16,.42,0xc8b497);
     facade(u,4+floors*1.42,.16,.109,floors*2.84,.19,0x383c40);
   }
   for(const y of [3.83,4.12,3.8+floors*2.85])facade(0,y,.21,13.61,.082,.54,0x4f423c);
   for(let i=0;i<20;i++)facade(i*.67-6.39,3.68+floors*2.85,.20,.28,.24,.38,0xbcb19e);
 }
 return {detail,arcade:(...args)=>arches.facade(...args,glass),flush(){glass.flush();arches.flush()},update(cam,night,roof,bake){
   group.visible=!roof;darkness.value=Number(night);arches.lighting(night);
   if(!roof)drawTrees(cam,night,bake);
   for(const {car,shell,geometry,o} of fleet)if(car){
     shell.visible=bake;
     car.visible=!bake;
     if(!bake)detailLevel(geometry,Math.hypot(cam.position.x-o.x,cam.position.z-o.z),11,26);
   }
   layer.opacity=night?.42:1;
 }};
}

// A continuous set of body sections leaves the wheelbase and corners inside
// the existing car footprint. All surfaces share one indexed mesh.
function carFinish(probe,night){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.24,side:T.DoubleSide});
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{probe,night});
   shader.vertexShader='attribute float glazing; varying float glass; varying vec3 localPos,panelBend;\n'+shader.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\n glass=glazing;localPos=position;panelBend=normalMatrix*vec3(.021*position.x,.24*position.y-.173,.043*position.z);');
   shader.fragmentShader='uniform samplerCube probe;uniform float night;varying float glass;varying vec3 localPos,panelBend;\n'+shader.fragmentShader
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 view=normalize(vViewPosition);
     float rim=pow(1.-abs(dot(view,normal)),3.);
     vec3 panelNormal=normalize(normal+panelBend);
     vec3 ray=inverseTransformDirection(reflect(-view,panelNormal),viewMatrix);
     vec3 surroundings=textureCube(probe,ray,glass>.5?.35:1.45).rgb*(1.-night*.85);
     if(glass>.5){
       diffuseColor.rgb=vec3(.009,.017,.026);
       totalEmissiveRadiance+=surroundings*vec3(.47,.65,.78)*(.48+rim);
     }else if(glass<-.5){
       totalEmissiveRadiance+=diffuseColor.rgb*(.38+night*1.7);
     }else if(localPos.y>.32&&glass>0.){
       totalEmissiveRadiance+=surroundings*(.036+rim*.21);
     }`);
 };
 return mat;
}
function wagon(parent,o,finish){
 const p=[],colors=[],indices=[],glass=[];
 const panel=(points,paint,glazed=false)=>{
   const base=p.length/3;
   for(const [i,v] of points.entries()){
     glass.push(+glazed);p.push(...v);const col=new T.Color(Array.isArray(paint)?paint[i]:paint);
     colors.push(col.r,col.g,col.b);
     if(i>1)indices.push(base,base+i-1,base+i);
   }
 };
 const trim=0x202630,steel=0x93999d,sedan=o.x>0;
 const paint=o.market?0x1e5672:sedan?(o.z< -30?0xaa3926:0xb8a88a):0x4b5c59;
 // Height, half-width, tail and nose positions. Narrow shoulders at the roof.
 const rings=[
   [.17,.76,-1.98,1.96,0x19232b],[.29,.87,-2.06,2.08,0x17212b],
   [.39,.89,-2.11,2.12,0x516980],[.45,.89,-2.11,2.12,0x263548],
   [.72,.886,-2.1,2.1,0x526f85],[.84,.865,-2.055,1.91,0x7895af],
   [.91,.84,-1.99,1.17,0x293c55],[.948,.81,-1.94,1.1,trim],
   [1.16,.76,-1.74,.78,0x30404e],[1.39,.666,-1.49,.35,0x678097],
   [1.445,.628,-1.46,.29,trim],[1.49,.56,-1.32,.16,0x7d95ad]];
 for(let i=2;i<rings.length;i++){
   if(sedan&&i>5)rings[i][2]+=[.42,.46,.42,.39,.38,.36][i-6];
   if(i!==7&&i!==10)rings[i][4]=new T.Color(paint).multiplyScalar([0,0,.72,.48,.94,1.7,.83,1,1,1,1,1.25][i]);
 }
 // Crown the hood, rear haunches and roof around the central cabin.
 function ring([y,w,b,f]){
   return [[-w+.18,y,b],[w-.18,y,b],[w-.053,y,b+.053],[w,y,b+.19],[w,y,f-.23],[w-.098,y,f-.052],[w-.24,y,f],[-w+.24,y,f],[-w+.098,y,f-.052],[-w,y,f-.23],[-w,y,b+.19],[-w+.053,y,b+.053]];
 }
 for(let i=1;i<rings.length;i++){
   const a=ring(rings[i-1]),b=ring(rings[i]);
   for(let j=0;j<a.length;j++){
     const k=(j+1)%a.length;
     const low=i===8?0x16232c:rings[i-1][4],high=rings[i][4];
     const finish=(i===8||i===9)&&j%3===0?1:i>=2&&i<=6?.25:0;
     if(j%3===0&&i>=3){
       function mid(v,w){
         const curve=j%6===0?0:(v[1]>.5&&v[1]<1.39?.011:0);
         return [(v[0]+w[0])*.5+(j===3?curve:j===9?-curve:0),
           v[1]+(j%6===0&&v[1]>.85&&v[1]<1.46?.019:0),(v[2]+w[2])*.5+(j===0?-curve:j===6?curve:0)];
       }
       const m=mid(a[j],a[k]),n=mid(b[j],b[k]);
       panel([a[j],m,n,b[j]],[low,low,high,high],finish);
       panel([m,a[k],b[k],n],[low,low,high,high],finish);
     }else panel([a[j],a[k],b[k],b[j]],[low,low,high,high],finish);
   }
 }
 panel(ring(rings.at(-1)),rings.at(-1)[4]);
 const plate=(x,y,z,w,h,col,lit=false)=>panel([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],col,lit?-1:0);
 for(const side of [-1,1]){
   for(const z of [-1.33,1.32]){
     const wheel=(u,r,t)=>[u*side,.342+Math.cos(t)*r,z+Math.sin(t)*r];
     for(let i=0;i<20;i++){
       const a=i*tau/20,b=(i+1)*tau/20;
       for(const [x1,r1,x2,r2,col] of [[.72,.344,.878,.344,0x11151a],[.878,.344,.899,.315,0x272d36],[.899,.315,.903,.211,0x18191d],[.903,.211,.91,.191,steel],[.91,.191,.91,0,0x212c33]]){
         panel([wheel(x1,r1,a),wheel(x1,r1,b),wheel(x2,r2,b),wheel(x2,r2,a)],col);
       }
       if(Math.cos(a+.15)>-.28){
         panel([wheel(.907,.347,a),wheel(.907,.347,b),wheel(.899,.396,b),wheel(.899,.396,a)],trim);
         panel([wheel(.899,.396,a),wheel(.899,.396,b),wheel(.884,.422,b),wheel(.884,.422,a)],paint);
       }
       if(i%2===0)panel([wheel(.918,.042,a),wheel(.918,.061,b+.25),wheel(.918,.193,b),wheel(.918,.193,a+.12)],0xa1a6aa);
       panel([wheel(.92,.061,a),wheel(.92,.061,b),wheel(.92,0,a)],0xc6cacf);
     }
   }
   // Belt seals and polished trim follow the glass instead of floating over it.
   const edge=(w,y,z)=>[side*w,y,z],tail=sedan?-1.265:-1.718;
   for(const [w,y,z,end,color] of [[.852,.919,tail,.94,steel],[.847,.937,tail,.92,trim],[.69,1.389,tail+.394,.156,trim]]){
     panel([edge(w,y,z),edge(w,y,end),edge(w-.004,y+.018,end),edge(w-.004,y+.018,z)],color);
   }
   if(!sedan){
     panel([edge(.514,1.48,-1.28),edge(.514,1.48,.13),edge(.516,1.535,.05),edge(.516,1.535,-1.19)],trim);
     panel([edge(.518,1.535,-1.19),edge(.518,1.535,.05),edge(.518,1.553,.05),edge(.518,1.553,-1.19)],steel);
   }
   for(const z of [sedan?-1.24:-1.71,-.91,-.21,.89]){
     const u=z>.7?.25:z< -1.2?(sedan?-.88:-1.27):z;
     const mid=(u+z)*.5;
     panel([edge(.846,.939,z),edge(.846,.939,z+.074),edge(.778,1.16,mid+.074),edge(.778,1.16,mid)],trim);
     panel([edge(.778,1.16,mid),edge(.778,1.16,mid+.074),edge(.686,1.404,u+.09),edge(.686,1.404,u)],trim);
   }
   for(const z of [-.91,-.185,.90]){
     for(let i=3;i<=7;i++){
       const [y,w]=rings[i-1],[h,t]=rings[i];
       panel([[side*(w+.014),y,z],[side*(w+.014),y,z+.014],[side*(t+.014),h,z+.014],[side*(t+.014),h,z]],trim);
     }
   }
   panel([[.899*side,.334,-.935],[.899*side,.334,.93],[.899*side,.37,.93],[.899*side,.37,-.935]],steel);
   for(const z of [-.86,-.12]){
     panel([[.899*side,.764,z],[.899*side,.764,z+.2],[.895*side,.8,z+.2],[.895*side,.8,z]],steel);
   }
   panel([[.84*side,1,.68],[1*side,.98,.71],[.99*side,1.11,.75],[.82*side,1.09,.71]],paint);
   panel([edge(.887,.64,-1.93),edge(.887,.667,-1.65),edge(.867,.794,-1.73),edge(.876,.794,-1.928)],0x6b1013);
   panel([edge(.892,.71,-1.93),edge(.892,.727,-1.7),edge(.884,.76,-1.73),edge(.884,.76,-1.921)],0xfb2a0e,-1);
   panel([edge(.899,.653,1.56),edge(.892,.651,1.866),edge(.881,.746,1.861),edge(.889,.766,1.69)],steel);
   panel([edge(.901,.684,1.64),edge(.899,.676,1.865),edge(.889,.704,1.865),edge(.892,.724,1.71)],0xffeabe,-1);
   plate(.56*side,.731,-2.105,.435,.168,0x500f19);plate(.56*side,.755,-2.11,.394,.062,0xe73821,true);
   plate(.45*side,.687,-2.114,.18,.027,0xffba89,true);plate(.68*side,.31,-2.09,.22,.04,0xd2372b);
   plate(.56*side,.713,2.108,.41,.147,trim);
   plate(.55*side,.727,2.113,.367,.077,0xffebca,true);
   plate(.55*side,.409,2.123,.19,.042,0xfdf0de);
   plate(.698*side,.722,2.116,.049,.072,0xffad38);
   plate(.933*side,1.044,.676,.208,.119,trim);
   plate(.933*side,1.048,.67,.165,.086,steel);
 }
 plate(0,.577,2.123,1.08,.325,0x101319);
 for(let i=0;i<5;i++)plate(0,.49+i*.051,2.124,1.02,.012,steel);
 plate(0,.61,2.125,.133,.077,steel);
 plate(0,.435,2.126,.46,.135,0xdfd8c0);
 plate(0,.52,-2.117,.5,.164,trim);plate(0,.52,-2.12,.45,.134,0xe7dbb7);
 for(let i=-3;i<=3;i++)plate(i*.048,.52,-2.122,.023,.072,0x293747);
 plate(0,.715,-2.117,.128,.04,steel);
 plate(0,.87,-2.06,1.46,.023,steel);plate(0,1.4,sedan?-1.13:-1.53,.57,.031,0xd03a36);
 const g=new T.BufferGeometry();g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 g.setAttribute('glazing',new T.Float32BufferAttribute(glass,1));
 const mesh=new T.Mesh(g,finish);mesh.name='Market car';mesh.rotation.y=sedan?pi:0;
 mesh.position.set(o.x,0,o.z);parent.add(mesh);return mesh;
}

// Plywood riding surface with a galvanized lip and a worn painted route.
export function buildKicker(parent,r){
 const ctx=paint(768,768),rand=randomSequence(651);
 const fill=(col,x,y,w,h)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
 for(let i=0;i<6;i++){
   const y=i*128;
   fill(['#b96a3b','#a55d34','#ae6336'][i%3],0,y,768,128);
   for(let j=0;j<1400;j++){
     const x=rand()*768,v=y+rand()*128;
     fill(rand()<.5?'#552c181a':'#ffe8ac16',x,v,rand()*111,.9);
   }
   fill('#4d382a',0,y,768,2);
   fill('#e4b983',0,y+2,768,1);
 }
 for(const x of [0,730]){
   fill('#333941',x,0,38,768);
   for(let i=-1;i<12;i++){
     const y=i*72;
     line(ctx,'#ffc153',23,[x+6,y],[x+32,y+26]);
   }
 }
 for(let i=0;i<3;i++){
   const v=136+i*186;
   line(ctx,'#ffedaa',34,[256,v+95],[384,v],[512,v+95]);
 }
 for(const x of [70,289,440,670]){
   for(let i=0;i<320;i++)fill('#261c1806',x+rand()*45,rand()*768,rand()*3,rand()*191);
 }
 for(let i=0;i<4100;i++)fill('#67381970',rand()*768,rand()*768,rand()*5,rand()*3);
 for(const y of [0,748]){
   fill('#9a9b96',0,y,768,20);fill('#e1ddd1',0,y,768,3);
   for(let x=12;x<768;x+=32)fill('#43484b',x,y+8,5,5);
 }
 const mesh=new T.Mesh(new T.PlaneGeometry(r.w,Math.hypot(r.h,r.l)),new T.MeshLambertMaterial({map:texture(ctx)}));
 mesh.rotation.x=-pi/2+Math.atan2(r.h,r.l);mesh.rotation.y=pi;mesh.rotation.order='YXZ';
 mesh.position.set(r.x,r.h/2+.017,r.z);parent.add(mesh);
}
