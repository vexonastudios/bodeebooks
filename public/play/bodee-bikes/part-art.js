import {printMotif} from './bike-design.js';

// Small drawings let the garage show every option without building six
// extra riders or allocating a WebGL renderer per card.
export function partArt(key,id,base,trim){
 const canvas=document.createElement('canvas');
 canvas.width=208;canvas.height=116;
 const c=canvas.getContext('2d'),metal='#cff0ee',dark='#101d2a',rubber='#253645';
 const circle=(r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill()};
 const line=(color,w,...pts)=>{
   c.strokeStyle=color;c.lineWidth=w;c.beginPath();
   for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
   c.stroke();
 };
 c.lineCap='round';c.lineJoin='round';
 const bg=c.createRadialGradient(104,50,10,104,50,119);
 bg.addColorStop(0,'#537887');bg.addColorStop(1,'#102933');
 c.fillStyle=bg;c.fillRect(0,0,208,116);
 c.translate(104,58);
 if(key==='wheels'){
   circle(54,'#131e27');circle(46,metal);circle(44,base);circle(37,id===5?dark:'#365360');
   const count=[12,24,3,5,10,3][id];
   for(let i=0;i<count;i++){
     c.rotate(2*Math.PI/count);
     if(id<2)line(metal,1.7,0,0,id?i%2?8:-8:0,-40);
     else{
       const offset=id===4?10:id===2?5:0;
       line(id===5?base:metal,id===4?6:11,0,0,offset,-37);
       line(trim,3,offset*.36,-12,offset*.85,-32);
     }
   }
   circle(id===4?15:9,dark);circle(5,base);
 }else if(key==='tires'){
   c.translate(0,65);circle(111,'#0b1520');circle(102,rubber);
   circle(94,[dark,'#111922','#fff8da','#dc9556',dark,'#ffe042'][id]);
   circle(id===1?88:id===5?89:75,dark);circle(id===1?85:71,metal);circle(id===1?80:66,base);
   c.rotate(-1.2);
   for(let i=0;i<22;i++){
     c.rotate(.115);
     if(id===4)line('#526474',8,-2,-110,1,-99);
     if(!id||id===3)line('#526474',3,-4,-108,4,-101);
   }
 }else if(key==='bars'){
   for(const side of [1,-1]){
     c.save();c.scale(side,1);
     const y=[-16,-18,-2,-37,-12,-25][id];
     const pts=id===5?[0,22,18,22,28,16,45,-13,73,-25]:[0,id===2?8:25,27,id===2?7:25,44,y,79,y];
     if(id===4)line(metal,8,74,y,86,0,86,18,77,28,61,28);
     line(dark,12,...pts);line(metal,7,...pts);
     if(id===1||id===3)line(base,5,0,4,36,4);
     line(dark,16,55,y,83,y);line(base,10,55,y,83,y);
     line(metal,3,49,y,54,y+12,75,y+16);
     c.restore();
   }
   c.fillStyle=base;c.fillRect(-9,id===2?0:17,18,16);
 }else{
   c.rotate(-.13);c.fillStyle=base;c.fillRect(-125,-26,250,52);
   c.fillStyle=dark;c.fillRect(-87,-21,174,42);
   if(id)printMotif(c,id,trim,-72,-17,144,34);
   else for(let i=0;i<3;i++)line(i===2?metal:base,9,-22+i*19,13,-10+i*19,-13);
 }
 return canvas;
}

const symbols={
 model:'M7 16a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M23 16a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M3 16l5-8h8l-5 8H3m8 0L6 5H4m15 11L15 4h4',
 wheels:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M12 2v20M2 12h20M5 5l14 14M19 5L5 19',
 tires:'M6 21V6q0-4 4-4h4q4 0 4 4v15 M6 6l6 3 6-3 M6 11l6 3 6-3 M6 16l6 3 6-3',
 bars:'M2 5h5l2 7h6l2-7h5 M12 12v9M9 20h6M2 8h3m14 0h3',
 paint:'M9 3l11 11-8 8L1 11l9-7M4 12h14 M21 16q-4 6 0 6t0-6 M6 2l5 6',
 decal:'M14 2L3 14h8l-1 8 11-13h-8z'
};
export function partIcon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','-2 0 28 24');svg.setAttribute('aria-hidden','true');
 path.setAttribute('d',symbols[key]);svg.append(path);return svg;
}
