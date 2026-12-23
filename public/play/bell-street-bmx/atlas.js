import {blocks,onMap,ramps,docks,places} from './district.js';

export function drawPlan(ctx,state){
 ctx.setTransform(2.55,0,0,2.55,25,17);ctx.fillStyle='#164858';ctx.fillRect(-10,-7,220,220);
 ctx.fillStyle='#526570';ctx.fillRect(4,4,192,192);
 for(const block of blocks){
   const {x,y}=onMap(block.x,block.z);
   ctx.fillStyle=block.park?'#488b68':block.court?'#7d644e':'#1c3642';
   for(const i of [-1,1])for(const j of [-1,1])ctx.fillRect(x+8.6*i-7.1,y+8.6*j-7.1,14.2,14.2);
 }
 for(const [list,col] of [[ramps,'#ffb74a'],[docks,'#58ffcf']]){
   ctx.fillStyle=col;for(const p of list){const q=onMap(p.x,p.z);ctx.fillRect(q.x-2,q.y-2,4,4)}
 }
 ctx.font='bold 6px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 places.forEach((p,i)=>{
   const q=onMap(p.x,p.z);ctx.fillStyle='#faf4db';ctx.beginPath();ctx.arc(q.x,q.y,5,0,2*Math.PI);ctx.fill();
   ctx.fillStyle='#10262b';ctx.fillText(i+1,q.x,q.y);
 });
 ctx.fillStyle='white';ctx.fillText('N',1,0);ctx.fillStyle='#ffb74a';ctx.fillText('■  Ramp',49,206);
 ctx.fillStyle='#58ffcf';ctx.fillText('■  Dock',100,206);ctx.fillStyle='#cef578';ctx.fillText('▲  You',151,206);
 const q=onMap(state.x,state.z);ctx.translate(q.x,q.y);ctx.rotate(-state.a);
 ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4,4);ctx.lineTo(4,4);ctx.closePath();ctx.strokeStyle='#12212c';ctx.stroke();ctx.fill();
}
