import * as T from './vendor/three.module.min.js';

// Orthographic trim projected onto the actual body and wheel surfaces.
// The upper strip is the door elevation. The lower half contains lights,
// plate, trim and rim. This preserves the car's single draw call at all LODs.
const sheet=new Map();
export function detailing(key){
 if(sheet.has(key))return sheet.get(key);
 const suv=key==='suv',compact=key==='hatch';
 const cv=document.createElement('canvas');cv.width=cv.height=1024;
 const c=cv.getContext('2d');
 const rect=(color,...p)=>{c.fillStyle=color;c.fillRect(...p)};
 function poly(color,points){
   c.fillStyle=color;c.beginPath();
   for(const [x,y] of points)c.lineTo(x,y);
   c.closePath();c.fill();
 }
 function line(color,width,pts){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();
   for(const [x,y] of pts)c.lineTo(x,y);
   c.stroke();
 }
 function circle(x,y,r,color){
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
 }
 // Side view covers z = -2.12 .. 2.12 and y = 1.8 .. 0.
 const black='#0d1016',edge='#050712c9',silver='#afbac5',rim='#606d78',red='#ff281a';
 const belt=suv?236:compact?249:262,top=suv?108:compact?123:134;
 const pillar=compact?464:suv?478:496;
 const left=compact?211:suv?157:231,right=compact?764:775;
 // Tinted safety glass and narrow weather seals.
 const corners=compact?[[203,224],[235,142],[266,126],[547,125],[633,143],[746,239],[724,243]]:
   suv?[[159,210],[165,126],[193,113],[580,113],[657,156],[760,233]]:
   [[243,226],[375,153],[449,136],[583,144],[716,218],[767,258]];
 poly('#101c30a0',corners);
 line('#17181d',5,[...corners,corners[0]]);
 line('#aabcd29c',2,corners);
 line(edge,8,[[left,belt-16],[pillar,belt-5],[right,belt]]);
 line(silver,2,[[left,belt-12],[pillar,belt-1],[right,belt+4]]);
 poly(black,[[pillar-23,top],[pillar+4,top],[pillar+23,belt-1],[pillar-5,belt-1]]);
 line(rim,2,[[pillar-12,top],[pillar+7,belt-3]]);
 for(const [x,base] of [[left+48,left+110],[pillar+7,pillar+7],[right-23,right-53]]){
   line(edge,3,[[x,belt-6],[x-3,323],[base,407],[base,428]]);
   line('#eeeeff65',1,[[x+2,belt-5],[x,323],[base+2,407]]);
 }
 for(const x of [left+67,pillar+28]){
   rect(black,x,belt+15,44,8);rect(silver,x+2,belt+14,40,4);
   rect('#edf0f2',x+3,belt+14,33,1);
 }
 rect(edge,330,432,354,7);rect(rim,330,431,354,2);
 const tailY=suv?239:compact?249:270;
 poly('#460b11',[[23,tailY-14],[122,tailY-20],[87,tailY+16],[25,tailY+21]]);
 line(red,9,[[27,tailY-2],[99,tailY-10],[81,tailY+4],[26,tailY+10]]);
 line('#ffada1',2,[[30,tailY-4],[99,tailY-12]]);
 // Rear fascia, recessed plate and separate brake and reverse lenses.
 c.save();c.translate(256,512);
 const y=suv?233:compact?255:271;
 rect('#141922ac',-182,y-18,364,38);
 rect('#333841',-24,y-15,48,31);
 rect(silver,-13,y-6,26,11);
 for(const s of [-1,1]){
   c.save();c.scale(s,1);
   poly(black,[[85,y-21],[223,y-31],[217,y+23],[114,y+21]]);
   poly('#83151d',[[94,y-17],[221,y-26],[215,y+18],[117,y+17]]);
   line(red,9,[[113,y-9],[208,y-16],[201,y+7],[132,y+7]]);
   line('#ffb69a',2,[[118,y-10],[208,y-18]]);
   rect('#fff3df',120,y-3,33,6);
   rect(black,153,405,43,11);rect('#e52915',156,407,37,5);
   c.restore();
 }
 rect('#101219cc',-67,y+40,134,56);rect('#f7e9cb',-59,y+45,118,39);
 c.textAlign='center';c.fillStyle='#163144';c.font='bold 11px Arial';c.fillText('TEXAS',0,y+56);
 c.font='bold 23px Arial';c.fillText(compact?'JNR 162':suv?'HIL 295':'RVR 410',0,y+79);
 rect('#242528e0',-155,416,310,14);rect(rim,-142,419,284,3);c.restore();
 // Alloy wheel, rotor, recessed bolt holes and sidewall bands.
 c.save();c.translate(768,768);
 for(const [r,col] of [[235,'#141619'],[225,'#272932'],[215,'#1b1e22'],[180,black],[171,silver],[165,rim],[158,black],[136,'#43454a'],[132,'#26282d']])circle(0,0,r,col);
 for(let i=0;i<32;i++){
   c.rotate(Math.PI/16);circle(0,119,4,black);
   rect('#363841',-6,207,15,3);
 }
 rect('#ad3925',-133,-48,38,91);
 const count=compact?5:suv?6:9;
 for(let i=0;i<count;i++){
   c.rotate(Math.PI*2/count);
   poly('#555c67',[[-14,15],[-32,151],[-12,161],[3,71],[23,161],[39,159],[16,22]]);
   poly(silver,[[-14,16],[-38,154],[-26,158],[0,63],[24,159],[34,151],[11,22]]);
   line('#eaece9',3,[[-10,27],[-36,156]]);
 }
 circle(0,0,44,silver);circle(0,0,22,black);circle(0,0,16,rim);
 for(let i=0;i<5;i++){
   c.rotate(Math.PI*.4);circle(0,32,7,black);circle(0,32,4,'#a8b0ba');
 }
 c.restore();
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
 sheet.set(key,tex);
 return tex;
}
