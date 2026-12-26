import * as T from './vendor/three.module.min.js';
import {deck,parkGround,rollers} from './park.js';

// Everything here is authored in metres. The wood slats, paint, tyre marks
// and contact shadows are baked into a single deck texture at park entry.
const pi=Math.PI;
function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function finishDeck(c){
 const rnd=random(732);
 function rect(col,x,z,w,h){
   c.fillStyle=col;c.fillRect(x-w/2,z-h/2,w,h);
 }
 const sea='#116677',ink='#102d41',cream='#fff2cc',sun='#ffbb39',coral='#ed512c';
 function disc(col,x,y,r){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()}
 function arrow(x,y,col,w=1){
   c.save();c.translate(x,y);c.scale(w,w);
   c.fillStyle=col;c.beginPath();
   for(const [u,v] of [[-1,0],[0,.62],[1,0],[1,.34],[0,.96],[-1,.34]])c.lineTo(u,v);
   c.fill();c.restore();
 }
 for(const [pos,dir] of [[141,1],[165,-1]]){
   c.save();c.translate(0,pos);if(dir<0)c.rotate(pi);
   // Staggered birch panels with sun-bleached grain and metal fastenings.
   rect(ink,0,-1.5,13.7,21);
   for(let i=0;i<52;i++){
     const y=-11.8+i*.403;
     rect(['#be7140','#c98750','#ce8e59','#bb7545'][Math.floor(rnd()*4)],0,y,11.7,.389);
     for(let j=0;j<32;j++)rect(j%3?'#642b172c':'#ffe3a52b',rnd()*10-5,y+rnd()*.38-.19,rnd()*1.6,.025);
     const seam=i%3*2-2;rect('#5725139a',seam,y,.046,.386);
     for(const s of [-1,1])disc('#633324',seam+s*.14,y,.041);
   }
   for(const s of [-1,1]){
     rect(cream,3.52*s,-1.5,.13,21);
     rect(sea,4.68*s,-1.5,1.86,21);
     rect(coral,5.93*s,-1.5,.44,21);
     for(let i=0;i<16;i++){
       rect(i%2?cream:ink,s*6.42,-11.33+i*1.31,.49,1.31);
       rect(sun,s*4.62,-11.4+i*1.32,.7,.18);
     }
   }
   // Retro sun, surf and a pair of chevrons. Readable from either approach.
   disc(ink,0,-6.45,3.15);disc(cream,0,-6.45,3);disc(ink,0,-6.45,2.86);
   c.save();c.beginPath();c.arc(0,-6.45,2.67,0,pi*2);c.clip();
   disc(sun,0,-5.63,2.3);
   for(let j=0;j<6;j++)rect(coral,0,-5.66+j*.38,5.34,.24-j*.032);
   for(let i=0;i<6;i++){
     c.fillStyle=[cream,sea,'#16b6b2',cream,'#169398',ink][i];c.beginPath();c.moveTo(-3,-10);
     for(let x=-3;x<3.06;x+=.05)c.lineTo(x,-6.06+.33*Math.sin(x*1.67+i*.46)-i*.36);
     c.lineTo(3,-10);c.fill();
   }
   c.restore();
   for(const y of [-11.56,-3.17,-1.91]){
     arrow(0,y-.11,ink,1.65);arrow(0,y,cream,1.65);
   }
   rect(ink,0,-.22,12,.59);rect(sun,0,-.12,12,.23);
   for(let n=0;n<2;n++)for(let i=0;i<24;i++)rect((n+i)%2?ink:cream,(i-11.5)*.45,-12.21-n*.45,.46,.46);
   for(let j=0;j<16;j++)rect('#56382544',(rnd()-.5)*5,-6,.038+rnd()*.12,4+rnd()*8);
   c.restore();
 }
 rect('#08796c',24,152,22,3.64);
 for(const x of rollers){
   for(const s of [-1,1])rect(cream,x,152+s*1.55,6.9,.087);
   for(let i=0;i<3;i++)rect(i===0?sun:'#befe88',x+i*.46,152,.21,2.74);
 }
 rect(ink,-19,154.5,10,6.72);
 for(let i=-6;i<=6;i++){
   rect(i%2?coral:'#c53724',-19+i*.72,154.5,.71,5.7);
   if(i%2)for(const s of [-1,1])rect(cream,-19+i*.72,154.5+s*2.96,.72,.29);
 }
 rect(sun,-19,154.5,.27,6.7);
 // Concrete expansion lines and the long shadows from the perimeter rail.
 for(const s of [-1,1]){
   for(let i=0;i<38;i++)rect('#23354c09',s*(40-i*.03),154,.1,80);
   for(let z=114;z<194;z+=4){
     rect('#182e4142',s*39.28,z,1.42,.16);
     rect('#182e4142',s*38.62,z+2,.085,4);
   }
 }
 for(let i=0;i<150;i++){
   const x=rnd()*78-39,z=116+rnd()*76;
   c.beginPath();c.arc(x,z,rnd()*3+1,rnd()*6,rnd()*2+2);
   c.strokeStyle=i%4?'#17202b10':'#ffffff0d';c.lineWidth=.035+rnd()*.065;c.stroke();
 }
 for(let i=0;i<26000;i++)rect(i%2?'#fff6d82e':'#1e304022',rnd()*80-40,114+rnd()*80,.033+rnd()*.12,.055);
}

// Non-uniform grid. Spend vertices at the lips and rails, use longer spans
// on flat decks. Normals are continuous across all four pockets.
export function parkSurface(){
 const xs=new Set(),zs=new Set();
 for(let i=-40;i<=40;i++)xs.add(i);
 for(let i=114;i<=194;i++)zs.add(i);
 for(let i=-39.5;i<40;i++)if(Math.abs(i)<7||Math.abs(i)>11.5&&Math.abs(i)<38)xs.add(i);
 for(let i=114.5;i<194;i++)if(i>123&&i<128||i>136&&i<144||i>148&&i<168||i>179)zs.add(i);
 for(const z of [140.75,141.25,164.75,165.25])zs.add(z);
 const X=[...xs].sort((a,b)=>a-b),Z=[...zs].sort((a,b)=>a-b);
 const pos=[],uv=[],index=[],colors=[];
 for(const z of Z)for(const x of X){
   const i=pos.length/3,g=parkGround(x,z),shade=1-Math.max(0,deck-g.h)*.067;
   pos.push(x,g.h,z-154);uv.push((x+40)/80,(194-z)/80);
   colors.push(shade,shade,Math.min(1,shade+.043));
   if(x<40&&z<194)index.push(i,i+X.length,i+1,i+1,i+X.length,i+X.length+1);
 }
 const mesh=new T.BufferGeometry();
 for(const [name,arr,n] of [['position',pos,3],['color',colors,3],['uv',uv,2]])mesh.setAttribute(name,new T.Float32BufferAttribute(arr,n));
 mesh.setIndex(index);mesh.computeVertexNormals();return mesh;
}

// All spectators and decorative structures stand beyond the perimeter.
// Use one set of instance batches with the existing steelwork and lights.
export function pierFestival(b,signs){
 const rnd=random(956),teal=0x0c817e,cream=0xffefca,navy=0x163448,red=0xed542b,gold=0xffbe32;
 const box=(x,y,z,w,h,d,col,a=0,p=0)=>b(x,deck+y,z,w,h,d,col,a,'box','',p);
 const rod=(x,y,z,r,h,col)=>b(x,deck+y,z,r,h,r,col,0,'pole');
 const canopy=(x,y,z,w,col)=>{
   for(const s of [-1,1]){
     box(x,y+.6,z+s*1.84,w,.16,3.95,col,0,s*.34);
     for(let i=0;i<w-1;i+=2.6)box(x-w*.5+i+.6,y+.72,z+s*1.84,1.18,.065,3.91,cream,0,s*.34);
     box(x,y-.21,z+s*3.68,w,.4,.13,col);
     for(const t of [-1,1])rod(x+t*(w*.5-.27),y/2,z+s*3.42,.092,y,navy);
   }
 };
 function fan(x,y,z){
   const c=[red,cream,gold,teal,0x73bcd9,0xe76879][Math.floor(rnd()*6)];
   const skin=[0xc5794e,0x83492d,0xedab74,0x9a573b][Math.floor(rnd()*4)];
   box(x,y+.46,z,.31,.91,.27,navy);
   box(x,y+1.07,z,.45,.59,.33,c);
   b(x,deck+y+1.52,z,.32,.39,.32,skin,0,'leaf');
   box(x,y+1.68,z,.33,.125,.32,rnd()>.35?0x342626:c);
   const wave=rnd()>.69;
   for(const s of [-1,1]){
     box(x+s*.269,y+1.11,z,.111,.33,.182,c);
     box(x+s*.283,y+(wave?1.48:.89),z-.101,.094,.45,.122,skin,0,wave?-.18:.39);
   }
 }
 for(const side of [-1,1]){
   const x=side*25;
   box(x,.8,201,24,1.6,11,navy);
   for(let i=0;i<4;i++){
     box(x,1.4+i*.68,197+i*1.65,23,.71,1.7,i%2?teal:navy);
     for(let j=0;j<19;j++)if(rnd()>.25)fan(x-10.5+j*1.16,1.76+.68*i,197+i*1.65+rnd()*.46);
   }
   canopy(x,6.34,201,23.6,side>0?teal:red);
   // Trackside finish pylons frame the main landing without a low crossbar.
   const px=side*11;
   box(px,5.75,195.8,2.4,11.5,1.17,navy);
   for(let j=0;j<6;j++)box(px,4.5+j,195.15,2.1,.54,.14,j%2?cream:side>0?teal:red);
   box(px,11.34,195.7,2.55,.48,1.52,gold);
   for(const z of [128,152,178,196]){
     const x=side*(44+rnd()*3),h=7+rnd()*5;
     rod(x,h/2,z,.22,h,0x845936);
     for(let j=0;j<9;j++){
       const a=j*2.4,reach=2.1+rnd(),tilt=.6*rnd()-.54;
       b(x+Math.sin(a)*reach*.58,h+deck+.4,z+Math.cos(a)*reach*.58,1.58,.58,reach*1.8,j%2?0x347557:0x54983e,a,'leaf','',tilt);
     }
   }
   for(const z of [141,163,185]){
     const x=side*41;
     rod(x,3,z,.095,6,navy);
     for(let i=0;i<6;i++)box(x+side*1.43,5.83-i*.41,z,2.8,.4,.11,[red,gold,cream,teal,navy,teal][i]);
   }
 }
 // Breakwater beacon, lantern room and gallery.
 const x=36,z=226;
 for(let i=0;i<6;i++)b(x,deck+i*3+1.5,z,3.72-i*.26,3.02,3.98-i*.26,i%2?cream:red,0,'pole');
 rod(x,18.1,z,3.37,.52,navy);rod(x,19.7,z,1.81,3.12,0xffc864);
 for(let j=0;j<10;j++)rod(x+1.88*Math.sin(j*.628),19.7,z+1.88*Math.cos(j*.628),.125,3,navy);
 b(x,deck+22.1,z,2.68,2.4,2.68,red,0,'cap');
 rod(x,24,z,.12,3,navy);
 // Elevated championship sign, set clear of the quarter.
 box(0,16,196,24,4.7,.6,navy);
 signs.add('NORTH PIER',0,deck+16,195.61,23,4.42,pi,'#123848','#fcedc2');
 box(0,18.42,196,24,.23,.65,gold);
 for(const s of [-1,1])box(s*6.9,8,196,.53,16,1,navy);
}
