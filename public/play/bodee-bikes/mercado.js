import {shopWindows} from './shopfront.js';
import * as T from './vendor/three.module.min.js';

// Four corner properties around Juniper and Market. All of the trim at
// walking height fits inside the existing 36 cm storefront collision lip.
const properties=new Map([
 [19,['CASA LUNA','#13515a',0xeec58a]],
 [29,['PAN DULCE','#933b27',0xffefcc]],
 [32,['MERCADO','#88392c',0xffebc3]],
 [33,['LAS PALMAS','#325547',0xf2b98d]]
]);
export const plaster=id=>properties.get(id)?.[2];

// Cutouts, painted iron, tile and recessed arches share one texture.
function artwork(){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const ctx=c.getContext('2d');
 const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 const arc=(x,y,r,color,width,start=0,end=Math.PI*2)=>{
   ctx.beginPath();ctx.arc(x,y,r,start,end);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
 };
 const iron='#232623';
 // Arched door, sidelights, hand-set wedge stones, fanlight and panels.
 rect('#c49a65',0,0,512,640);
 for(let y=0;y<640;y+=44){
   rect('#e8cd99',0,y,512,2);rect('#92775e',0,y+2,512,1);
   for(let x=y%88?66:0;x<512;x+=132)rect('#99816c',x,y,2,44);
 }
 arc(256,258,224,'#604632',59,Math.PI,2*Math.PI);
 for(let i=0;i<19;i++){
   const a=Math.PI+i*Math.PI/19;
   arc(256,258,225,['#ecd4ac','#dec195','#efd6aa','#daba8c'][i%4],54,a+.004,a+Math.PI/19-.004);
 }
 ctx.globalCompositeOperation='destination-out';
 ctx.fillStyle='#000';ctx.beginPath();ctx.arc(256,258,195,Math.PI,Math.PI*2);
 ctx.lineTo(451,642);ctx.lineTo(61,642);ctx.fill();
 ctx.globalCompositeOperation='source-over';
 arc(256,258,181,'#231a12',32,Math.PI,2*Math.PI);
 arc(256,258,167,'#ab7840',4,Math.PI,2*Math.PI);
 for(let i=1;i<=7;i++){
   const a=i*Math.PI/8;
   ctx.beginPath();ctx.moveTo(256,258);ctx.lineTo(256+170*Math.cos(a),258-170*Math.sin(a));ctx.strokeStyle=iron;ctx.lineWidth=5;ctx.stroke();
 }
 arc(256,258,60,'#d3ad68',6,Math.PI,Math.PI*2);
 for(const x of [0,452]){
   rect('#e2c79b',x,253,60,387);rect('#a58761',x+4,264,5,376);
   rect('#896346',x+47,264,6,376);rect('#766047',x,251,60,17);
 }
 rect('#52331e',60,244,392,32);rect('#cf9b53',60,246,392,3);
 for(const x of [61,252,442])rect('#342822',x,276,8,364);
 for(const y of [354,592])rect('#37261d',60,y,392,8);
 for(let x=0;x<512;x+=64){
   rect('#173f56',x,603,64,37);rect('#cfab52',x,603,64,3);
   arc(x+32,622,12,'#e8dbb9',6);arc(x+32,622,4,'#d59637',7);
 }
 // Balcony railing transparency preserves the view through to the windows.
 for(let y of [653,669,814,840])rect(iron,0,y,512,9);
 for(let x=0;x<512;x+=64){
   rect(iron,x,657,6,183);
   for(const y of [707,783])arc(x+34,y,28,iron,6);
   arc(x+34,745,10,iron,6);
 }
 // Trailing bougainvillea in front of the ironwork. Draw into the same
 // cutout atlas so the leaves can cast into the static shadow map.
 let seed=128;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const leaf=(x,y,r,color)=>{
   ctx.beginPath();ctx.ellipse(x,y,r,.59*r,rnd()*Math.PI,0,Math.PI*2);
   ctx.fillStyle=color;ctx.fill();
 };
 for(const x of [58,364]){
   rect('#612c25',x,718,93,44);rect('#bb5c32',x+3,720,87,37);
   rect('#e38d54',x-5,713,102,12);
   for(let j=0;j<180;j++){
     const u=rnd()*129-63,v=rnd()*48+673+.013*u*u;
     leaf(x+44+u,v,6+rnd()*8,['#244c24','#477330','#819d40','#445735'][j%4]);
     if(j%4===0)leaf(x+44+u,v+1,5+rnd()*6,j%8?'#da1751':'#ff7791');
   }
   for(let j=0;j<38;j++)leaf(x+105+Math.sin(j*.5)*6+rnd()*14,722+j*2.7,8,j%3?'#59752b':'#cf1745');
 }
 // Vertical marquees and small illuminated plaques.
 let index=0;
 for(const [name,color] of properties.values()){
   const x=512+index*128;
   rect(color,x,0,128,768);
   for(const a of [4,12,112,120])rect('#d8b369',x+a,6,3,756);
   ctx.fillStyle='#ffecca';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 86px Georgia';
   const letters=name.replace(' ','');
   for(let i=0;i<letters.length;i++)ctx.fillText(letters[i],x+64,384+(i-(letters.length-1)/2)*86,83);
   for(let i=0;i<20;i++)for(const k of [9,119])arc(x+k,15+i*38,2,'#fff3bf',4);
   rect(color,0,856+index*42,512,42);
   ctx.fillStyle='#fff1d2';ctx.font='bold 33px Georgia';
   ctx.fillText(name.split('').join(' '),256,876+index*42,450);index++;
 }
 // Scalloped canvas and weathering along a barrel-tile cornice.
 for(let x=512;x<1024;x+=32){
   rect(x%64?'#ddc6a3':'#236358',x,782,32,82);
   arc(x+16,864,8,x%64?'#ddc6a3':'#236358',16,0,Math.PI);
   rect('#673322',x,902,32,122);
   for(let i=0;i<30;i++)rect('rgb('+(131+61*Math.sin(i*.1))+',74,48)',x+i,903,1,116);
   arc(x+16,1006,12,'#431e19',8);
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

// Cut-paper banners and the suspended bulbs share a cutout texture. The
// slight dip of the cable leaves the traffic lights and takeoff in view.
function garland(parent){
 const c=document.createElement('canvas');c.width=1024;c.height=256;
 const g=c.getContext('2d');
 for(let i=0;i<5;i++){
   const x=i*204;
   g.fillStyle='#302525';g.fillRect(x,0,204,5);
   g.fillStyle=['#dc4a24','#00a99c','#f2a21d','#b43147','#157391'][i];
   g.fillRect(x+9,3,156,108);
   for(let j=0;j<6;j++){g.beginPath();g.arc(x+22+j*26,110,13,0,Math.PI);g.fill()}
   g.globalCompositeOperation='destination-out';
   const cut=(u,v,w,h=w,a=0)=>{g.beginPath();g.ellipse(x+u,v,w,h,a,0,Math.PI*2);g.fill()};
   for(let j=0;j<6;j++){cut(22+j*26,110,5);cut(22+j*26,17,5)}
   for(const u of [35,87,139]){
     const r=u===87?22:12;
     for(let j=0;j<8;j++){
       const a=j*Math.PI/4;
       cut(u+r*Math.cos(a),62+r*Math.sin(a),r*.55,r*.22,a);
     }
     cut(u,62,r*.34);
   }
   g.globalCompositeOperation='source-over';
   g.fillStyle='#25211f';g.fillRect(x+181,3,9,23);
   g.fillStyle='#fff0af';g.beginPath();g.arc(x+185,34,10,0,Math.PI*2);g.fill();
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const pos=[],uv=[],idx=[];
 for(const z of [-60.4,-54.3]){
   for(let j=-10;j<10;j++){
     const k=pos.length/3;
     for(const [u,v] of [[0,1],[1,1],[1,0],[0,0]]){
       const x=(j+u)*1.06;
       pos.push(x,5.33+x*x*.008-.675*v,z+v*.072*Math.sin(j*.81+z));
       uv.push(((j+10)%5+u)*204/1024,1-v*.496);
     }
     idx.push(k,k+1,k+2,k,k+2,k+3);
   }
 }
 const geo=new T.BufferGeometry();geo.setIndex(idx);
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.5,toneMapped:false});
 parent.add(new T.Mesh(geo,mat));return mat;
}

export function arcade(parent,probe,night){
 const flags=garland(parent);
 const halos=[],shine=[],faces=[];
 function light(x,y,z,angle,w,h,ground=false){
   const k=halos.length/3,s=Math.sin(angle),c=Math.cos(angle);
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     const d=ground?v*h:0;
     halos.push(x+c*u*w+s*d,y+(ground?0:v*h),z-s*u*w+c*d);
     shine.push(.5+.5*u,.5+.5*v);
   }
   faces.push(k,k+1,k+2,k,k+2,k+3);
 }
 const windows=shopWindows(parent,probe,night);
 const p=[],uv=[],idx=[];
 function facade(fx,fz,a,id,floors,box,glass){
   const s=Math.sin(a),c=Math.cos(a),which=[...properties.keys()].indexOf(id);
   const band=0xd4b68d,dark=0x322c27;
   function face(x,y,t,w,h,left,top,width,height,angle=0){
     const k=p.length/3;
     for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const U=x+u*w*.5*Math.cos(angle),T=t-u*w*.5*Math.sin(angle);
       p.push(fx+U*c+T*s,y+v*h*.5,fz-U*s+T*c);
       uv.push((left+(u+1)*width*.5)/1024,1-(top+(1-v)*height*.5)/1024);
     }
     idx.push(k,k+1,k+2,k,k+2,k+3);
   }
   const pane=(i,u,y,t,w,h)=>glass.pane(i,fx+u*c+t*s,y,fz-u*s+t*c,w,h,a);
   // Recess the glass behind the arch and place projecting capitals on the piers.
   for(let j=-2;j<=2;j++){
     const u=2.62*j;
     windows.add(fx+u*c,fz-u*s,a,which,j);
     light(fx+u*c+.46*s,.161,fz-u*s+.46*c,a,2.2,1.74,true);
     face(u,1.725,.225,2.62,3.2,2,1,508,638);
     for(const edge of [-1,1]){
       box(u+edge*1.04,1.14,.128,.087,2.04,.21,dark);
       box(u+edge*1.19,1.99,.268,.231,.14,.144,band);
     }
     if(j===0)box(.08,1.07,.23,.028,.45,.1,0xd2a248);
     if(j!==0&&id!==32){
       box(u,2.73,.65,2.15,.09,1.24,0x30564d);
       face(u,2.605,1.279,2.15,.31,513,783,510,103);
     }
     for(let n=0;n<floors;n++){
       const y=5.44+n*2.85;
       box(u,y,.06,1.64,2.17,.14,0x604e3f);
       pane(8+(id+j+n)%8,u,y,.14,1.43,1.99);
       box(u,y+1.083,.16,1.91,.155,.34,band);
       box(u,y-1.067,.18,1.89,.14,.4,band);
       if(n===0){
         for(const side of [-1,1])box(u+side*.88,y,.137,.24,1.95,.17,which%2?0x2a504d:0x643e2f);
         face(u,4.94,1.12,2.625,1.02,1,648,510,203);
       }
     }
   }
   for(const u of [-6.56,-3.93,-1.31,1.31,3.93,6.56]){
     box(u,1.56,.23,.24,2.95,.255,band);
     box(u,.34,.21,.45,.45,.288,0x986d53);
     box(u,4.99,1.11,.052,1.16,.052,dark);
     box(u,2.38,.25,.127,.35,.19,0x392f26);
     box(u,2.38,.315,.099,.225,.081,0xffca76);
     light(fx+u*c+.37*s,2.38,fz-u*s+.37*c,a,.65,.89);
   }
   box(0,3.61,.13,13.56,.55,.28,0x8b5e47);
   box(0,4.31,.57,13.6,.21,1.17,band);box(0,5.486,1.118,13.45,.066,.083,dark);
   for(let j=-2;j<=2;j++){
     for(const s of [-1,1]){
       box(j*2.62+s*.786,4.88,1.00,.485,.215,.225,0xa64c2d);
       box(j*2.62+s*.786,5.01,.99,.538,.07,.242,0xd77b4c);
     }
     box(j*2.62,4.1,.73,.2,.25,.66,0x674024);
   }
   box(0,3.96,.24,13.6,.16,.56,band);
   face(0,3.61,.292,6.06,.513,2,857+42*which,508,40);
   const roof=floors*2.85+3.9;
   for(let i=-2;i<=2;i++)face(i*2.72,roof-.088,.47,2.725,.63,513,904,510,118);
   box(0,roof-.42,.18,13.6,.193,.635,0x995f3a);
   if(id===32&&Math.abs(s)>.5){
     box(-5.42,7.95,1.11,.25,6.52,1.18,dark);
     for(const side of [-1,1])face(-5.42+.136*side,7.95,1.11,1.17,6.42,which*128+513,1,126,766,side*Math.PI/2);
     for(const h of [5.96,9.95])box(-5.42,h,.27,.135,.18,.61,dark);
   }
 }
 const lamp=new T.MeshBasicMaterial({color:0xffb853,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false});
 return {facade,lighting(dark){
   lamp.opacity=dark?.69:.105;
   flags.color.setHex(dark?0xa99ac3:0xffffff);
 },flush(){
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const ctx=cv.getContext('2d'),pool=ctx.createRadialGradient(64,64,0,64,64,64);
   for(const [d,c] of [[0,'#fff'],[.14,'#ffeeb989'],[.46,'#ffd79a49'],[1,'#ffc26400']])pool.addColorStop(d,c);
   ctx.fillStyle=pool;ctx.fillRect(0,0,128,128);lamp.map=new T.CanvasTexture(cv);
   const lit=new T.BufferGeometry();
   lit.setAttribute('position',new T.Float32BufferAttribute(halos,3));lit.setAttribute('uv',new T.Float32BufferAttribute(shine,2));
   lit.setIndex(faces);parent.add(new T.Mesh(lit,lamp));
   windows.flush();
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(idx);g.computeVertexNormals();
   parent.add(new T.Mesh(g,new T.MeshLambertMaterial({map:artwork(),alphaTest:.42,side:T.DoubleSide})));
 }};
}
