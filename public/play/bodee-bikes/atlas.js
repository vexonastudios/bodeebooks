import {rails,pockets,jumps,rollers} from './park.js';
export function drawPark(ctx){
 ctx.fillStyle='#e4cda1';ctx.fillRect(60,-94,80,80);ctx.fillRect(93,-14,14,18);
 for(const p of pockets){
   const {x,y}=onMap(p.x,p.z);ctx.fillStyle=p.x<0?'#ca523b':'#007e8e';
   ctx.beginPath();
   if(p.pipe)ctx.roundRect(x-p.r,y-p.r,2*p.r,2*p.r,5);
   else ctx.arc(x,y,p.r,0,Math.PI*2);
   ctx.fill();
 }
 ctx.fillStyle='#294554';
 for(const j of jumps)ctx.fillRect(94,100-j.z-8,12,16);
 ctx.fillRect(114,-58,10,7);
 ctx.fillStyle='#1bc997';
 for(const x of rollers)ctx.fillRect(98-x,-54,4,4);
 for(const r of rails)ctx.fillRect(99-r.x,100-r.b,2,r.b-r.a);
}
import {blocks,pavilion,onMap,ramps,docks,places} from './district.js';

import {solids} from './district.js';
export function drawRiver(ctx){
 ctx.fillStyle='#0d8285';ctx.fillRect(-17,4,21,192);
 ctx.fillStyle='#d2aa74';ctx.fillRect(-58,14,41,172);
 ctx.fillStyle='#a05342';ctx.fillRect(-29,14,10,172);
 for(const z of [-51,0,51])ctx.fillRect(-29,94-z,33,12);
 ctx.fillStyle='#503943';
 for(const o of solids)if(o.kind==='casa'||o.kind==='mission'){
   ctx.fillRect(100-o.x-o.w/2,100-o.z-o.d/2,o.w,o.d);
 }
}
export function drawPlan(ctx,state){
 ctx.setTransform(1.68,0,0,1.68,145,176);ctx.fillStyle='#164858';ctx.fillRect(-90,-110,350,350);
 drawPark(ctx);drawRiver(ctx);
 ctx.fillStyle='#526570';ctx.fillRect(4,4,192,192);
 for(const block of blocks){
   const {x,y}=onMap(block.x,block.z);
   ctx.fillStyle=block.park?'#488b68':block.court?'#7d644e':'#1c3642';
   for(const i of [-1,1])for(const j of [-1,1])ctx.fillRect(x+8.6*i-7.1,y+8.6*j-7.1,14.2,14.2);
 }
 const tower=onMap(pavilion.x,pavilion.z);
 ctx.fillStyle='#e48058';ctx.fillRect(tower.x-3.4,tower.y-3.2,pavilion.w,pavilion.d);
 for(const [list,col] of [[ramps,'#ffb74a'],[docks,'#58ffcf']]){
   ctx.fillStyle=col;for(const p of list){const q=onMap(p.x,p.z);ctx.fillRect(q.x-2,q.y-2,4,4)}
 }
 ctx.font='bold 7px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 places.forEach((p,i)=>{
   const q=onMap(p.x,p.z);ctx.fillStyle='#faf4db';ctx.beginPath();ctx.arc(q.x,q.y,5,0,2*Math.PI);ctx.fill();
   ctx.fillStyle='#10262b';ctx.fillText(i+1,q.x,q.y);
 });
 ctx.fillStyle='white';ctx.fillText('N',1,-80);ctx.fillText('BMX PARK',168,-60);ctx.fillStyle='#ffb74a';ctx.fillText('■  Ramp',49,206);
 ctx.fillStyle='#58ffcf';ctx.fillText('■  Dock',100,206);ctx.fillStyle='#cef578';ctx.fillText('▲  You',151,206);
 const q=onMap(state.x,state.z);ctx.translate(q.x,q.y);ctx.rotate(-state.a);
 ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4,4);ctx.lineTo(4,4);ctx.closePath();ctx.strokeStyle='#12212c';ctx.stroke();ctx.fill();
}
