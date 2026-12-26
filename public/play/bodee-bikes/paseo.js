// The same riverside businesses, boats and stonework appear on the timed
// route and in the open district. Local +z runs along the bank.
import {trees} from './juniper.js';
import {kit} from './streetscape.js';
import {pointAt} from './race-core.js';
const pi=Math.PI,ink=0x19343d,cream=0xffe4b2,stone=0xe7c799,iron=0x27373a,
 amber=0xffbd46,red=0xda5336,teal=0x007b78,blue=0x18729a;
const paint=[teal,red,0x9e3657,blue,0xe68d28,0x34845f];
const shops=['RÍO CYCLES','PAN DULCE','LUNA CAFÉ','CASA DE FLORES','EL MERCADO','LA PALOMA'];
function block(add,sign,{x,y=0,z,a=0}){
 const dx=Math.cos(a),dz=Math.sin(a);
 function b(u,v,t,w,h,d,col,rot=0,kind='box',mat='',pitch=0){
   add(x+u*dx+t*dz,y+v,z-u*dz+t*dx,w,h,d,col,a+rot,kind,mat,pitch);
 }
 const label=(name,u,v,t,w,h,r,bg='#133d46',c='#fff8d8')=>
   sign(name,x+u*dx+t*dz,y+v,z-u*dz+t*dx,w,h,a+r,bg,c);
 const light=(u,v,t,w,h,d,col)=>b(u,v,t,w,h,d,col,0,'box','light');
 return {b,label,light};
}
function shop({b,label,light},side,i,garage=false){
 const c=paint[i%6],wall=[0xffdfb2,0xd47e52,0xe6bc88,0xf0b0a1,0xf0ba50,0x9fc2b2][i%6];
 const h=8.8+3*(i%3),r=-side*pi/2;
 b(side*5,h/2,0,10,h,14,wall,0,'box',i%3===1?'brick':'stucco');
 b(side*5,h+.1,0,10.45,.27,14.45,cream);b(side*5,h-.42,0,10.24,.2,14.28,stone);
 b(side*5,h+.5,0,9.7,.64,13.8,c);
 for(let j=0;j<3;j++){
   const t=(j-1)*4.42;
   b(-side*.056,1.45,t,.14,2.86,4.12,ink);
   b(-side*.146,1.46,t,.07,2.29,3.71,garage?0x213747:0x396172);
   for(let n=-2;n<=2;n++){
     const v=t+n*.69;
     b(-side*.2,1.37,v,.095,2.23,.048,iron);
     b(-side*.27,.64,v,.12,.5+.21*Math.cos(j+n),.45,[red,cream,teal][(n+2)%3]);
     b(-side*.18,1.9,v,.06,.58,.61,0x60868b);
   }
   light(-side*.23,2.38,t,.1,.09,3.58,0xffbd6c);
   b(-side*.34,2.86,t,.84,.17,4.35,c);
   for(let k=-4;k<=4;k++)b(-side*.76,2.71,t+k*.47,.12,.29,.46,k%2?cream:c);
   for(let f=4.3;f<h-1.9;f+=3){
     for(const t2 of [t-1,t+1]){
       b(-side*.08,f+1.03,t2,.22,2.37,1.52,cream);
       b(-side*.21,f+1.04,t2,.08,2.02,1.24,ink);
       b(-side*.256,f+1.04,t2,.02,1.9,1.1,(i+j)%3?0x31576b:0xffcb88);
       b(-side*.3,f+1.3,t2,.06,.07,1.21,iron);
       b(-side*.3,f+1.08,t2,.06,2,.055,iron);
     }
     b(-side*.56,f,t,1.18,.18,4.32,stone);
     b(-side*1.09,f+.95,t,.1,.1,4.31,iron);
     for(let k=-6;k<=6;k++)b(-side*1.08,f+.49,t+k*.33,.048,.97,.048,iron);
     b(-side*1.16,f+.62,t, .34,.31,2.2,0xab5138);
     for(let k=-3;k<=3;k++)b(-side*1.22,f+.85,t+k*.33,.42,.39,.49,k%3?0x56843d:c,0,'leaf');
   }
 }
 b(-side*.27,3.46,0,.64,.88,13.85,c);
 label(garage?'RÍO CYCLES  •  GARAGE':shops[i%6],-side*.62,3.47,0,garage?9:5.8,.85,r,'#'+c.toString(16).padStart(6,'0'));
 if(garage){
   for(let k=0;k<2;k++)for(let n=0;n<16;n++){
     const t=n*pi/8;
     b(-side*.43,1.14+.6*Math.sin(t),(k?1:-1)*.99+.6*Math.cos(t),.08,.1,.28,amber,0,'box','light',-t);
   }
   for(const k of [-1,1])b(-side*.43,1.55,k*.5,.08,.1,1.27,cream,0,'box','light',k*.64);
 }
}
// A cast stone footbridge. The line beneath is clear up to 5.9 m.
function viaduct({b,label,light},span,name,deck=6.1){
 const half=span/2;
 for(const s of [-1,1]){
   b(s*(half+.73),deck/2,0,1.46,deck,3.5,stone,0,'box','stone');
   for(const y of [.34,deck-2.1,deck-.2])b(s*(half+.73),y,0,1.65,.38,3.85,cream);
 }
 for(let i=0;i<32;i++){
   const u=(i+.5)/16-1,rise=2.02*(1-Math.sqrt(1-u*u));
   b(u*half,deck-.23-rise/2,0,span/32+.008,rise+.48,3.35,i%3?stone:cream);
   for(const s of [-1,1])b(u*half,deck-.49-rise,s*1.73,span/32-.016,.33,.17,cream);
 }
 b(0,deck+.14,0,span+4,.33,3.9,cream);
 for(const s of [-1,1]){
   b(0,deck+1.29,1.72*s,span+4,.12,.13,iron);
   for(let n=-15;n<=15;n++)b(n*(span+2)/30,deck+.8,1.72*s,.064,1,.064,iron);
   light(0,deck-.3,s*1.96,span+2,.075,.085,amber);
   label(name,0,deck+.76,s*1.91,5.8,.9,s<0?pi:0);
 }
}
function lantern({b,light}){
 b(0,1.57,0,.062,3.14,.062,iron,0,'pole');b(0,.38,0,.14,.76,.14,iron,0,'pole');
 b(0,3.1,0,.45,.11,.45,iron);light(0,3.42,0,.33,.56,.33,0xffd685);
 b(0,3.86,0,.42,.34,.42,teal,0,'cap');b(0,4.1,0,.06,.27,.06,iron,0,'pole');
}
function fiesta({b,light},w){
 for(let n=0;n<25;n++){
   const t=n/24-.5,y=5.96+4.7*t*t;
   b(t*w,y,0,w/22,.042,.042,iron);
   if(n%2)light(t*w,y-.087,0,.145,.17,.145,0xffe2a1);
   else{
     const c=paint[n/2%6];
     b(t*w,y-.305,0,w/19,.61,.035,c);
     for(let i=-1;i<=1;i++)b(t*w+i*w/59,y-.628,0,w/80,.11,.035,c);
     for(const v of [-.026,.026])b(t*w,y-.305,v,.115,.115,.014,cream);
   }
 }
}
function barge({b,label},i){
 const c=paint[i%6];
 b(0,.02,0,2.75,.61,8.8,c);b(0,.33,0,2.89,.14,8.98,cream);
 b(0,.4,0,2.54,.08,8.61,0xbd7f4b);
 for(const s of [-1,1]){
   b(s*1.06,.63,0,.44,.44,6.5,0xac613d);
   for(const j of [-3,0,3])b(s*1.17,1.4,j,.074,2,.074,cream);
   label('PASEO',1.398*s,.065,0,2.4,.38,s*pi/2,'#143e49');
 }
 for(let k=-7;k<=7;k++)b(0,2.37,k*.47,2.83,.17,.47,k%2?cream:c);
 for(let k=0;k<8;k++)b(0,-.2,4.9+k*.42,2.5+k*.25,.02,.065,0xa1d9c9);
}
function tower({b}){
 b(0,11,0,5,22,5,0xd9b991,0,'box','stone');
 for(const y of [12,17,21.8])b(0,y,0,5.56,.55,5.56,cream);
 for(let i=0;i<4;i++){
   const a=i*pi/2;
   for(const s of [-.88,.88])b(2.56*Math.sin(a)+s*Math.cos(a),19.5,2.56*Math.cos(a)-s*Math.sin(a),1.2,3.35,.17,ink,a);
 }
 b(0,22.72,0,2.64,1.45,2.64,teal,0,'pole');b(0,25.13,0,3,3.76,3,0x07768a,0,'cap');
 b(0,27.26,0,.13,1.5,.13,amber,0,'pole');
}

// Buildings and lights sit outside the collision ribbon. Their foundations
// extend beneath the pavement to account for changes in grade.
export function racePaseo(root,c,signs){
 const rows=[],k=kit(root,true),at=(s,l=0)=>block(k.add,signs.add,pointAt(c,s,l));
 for(let i=0;i<29;i++){
   const s=-4+i*18,p=at(s,-12);
   if(i%5!==3){
     p.b(-5,-.54,0,10,1.12,14,stone);
     shop(p,-1,i,i===1);
   }else tower(at(s,-16));
   rows.push({...pointAt(c,s+4,-8.6),w:.41,side:-1,range:82});
   lantern(at(s-2,7.24));
   if(i%2===0)barge(at(s+6,13),i/2);
   rows.push({...pointAt(c,s+6,22),w:.46,side:1,range:82});
   const bank=at(s,28);
   bank.b(0,3.2,0,11,10,19,i%2?0xbb7956:0xe0bb84,0,'box','stucco');
   for(let j=-3;j<=3;j++){
     bank.b(-5.52,5,j*2.42,.12,2,1.44,ink);
     bank.b(-5.59,3.94,j*2.42,.31,.14,1.7,cream);
     bank.b(-5.56,1.3,j*2.42,.23,2.82,1.88,j%2?teal:0x604036);
   }
   bank.b(-5.81,3,0,2.05,.35,18.9,paint[i%6]);
   bank.b(0,8.2,0,11.8,.39,19,cream);
   // Warehouse blocks close the sightline between the river bends.
   for(const side of [-1,1]){
     const h=12+((i+side)*17+47)%19;
     const far=block(k.add,signs.add,{x:side*(53+(i%4)*3),z:s});
     far.b(0,h/2-1,0,19,h+2,18,side===1?0x9c846e:0xb38768,0,'box','stucco');
     far.b(0,h,0,19.7,.58,18.7,stone);
     for(let floor=5;floor<h-2;floor+=3.2)
       far.b(-side*9.54,floor,0,.09,1.69,16.5,0x45525a);
   }
 }
 for(let s=-10;s<c.length+15;s+=2){
   const p=at(s,7.84);
   p.b(0,-.48,0,.4,1.16,2.95,stone);
   p.b(0,.52,0,.1,.88,.1,iron);
   p.b(0,.91,0,.13,.12,2.89,iron);
 }
 for(const [s,name] of [[57,'PUENTE DEL SOL'],[180,'MERCADO'],[348,'LA MISIÓN']])viaduct(at(s),13.2,name,7);
 for(const s of [15,38,84,122,166,202,252,306,381,407,455,469])fiesta(at(s),20);
 k.flush();
 return trees(root,rows);
}

export function riverWalk(add,sign,solids){
 const at=(x,z,a=0,y=0)=>block(add,sign,{x,z,a,y});
 const bank=at(124,0);
 bank.b(13.5,-.83,0,41,1.66,172,0xe6be94,0,'box','stone');
 bank.b(0,.005,0,10,.012,171.9,0xbd7960,0,'box','brick');
 bank.b(26,.005,0,10,.012,171.9,0x977c66,0,'box','concrete');
 for(const s of [-1,1])bank.b(4.8*s,.015,0,.19,.01,171.9,cream);
 for(let z=-84;z<85;z+=3){
   bank.b(0,.019,z,9.52,.012,.038,0x955144);
   bank.b(0,.021,z,.13,.011,1.44,cream);
   bank.b(16,.01,z,32,.01,.033,0x906950);
 }
 for(const z of [-51,0,51]){
   const deck=at(106.5,z,pi/2);
   deck.b(0,-.4,0,12,.8,21,0xdbac76,0,'box','stone');
   for(let n=-9;n<=9;n++)deck.b(0,.002,n*1.1,11.6,.014,1.08,0xbb8061);
   for(const s of [-1,1]){
     deck.b(s*4.8,.018,0,.19,.012,21,cream);
     deck.b(s*5.14,.017,0,.16,.012,21,teal);
   }
   viaduct(deck,12,['MARKET  •  RIVER WALK','BELL  •  RIVER WALK','ORCHARD  •  RIVER WALK'][(z+51)/51],7);
   for(let n=-3;n<=3;n++)bank.b(n*1.15,.023,z,.6,.01,6.7,cream);
 }
 for(const o of solids){
   const p=at(o.x,o.z);
   if(o.kind==='casa')shop(at(133,o.z),1,o.shop,o.garage);
   if(o.kind==='mission')tower(p);
   if(o.kind==='oak'){
     p.b(0,.18,0,.79,.36,.79,0x984636,0,'pole');
     p.b(0,.37,0,.82,.09,.82,stone,0,'pole');
     p.b(0,.42,0,.68,.035,.68,0x614131,0,'pole');
   }
   if(o.kind==='lantern')lantern(p);
 }
 for(const z of [-73,-63,-44,-27,-16,11,26,39,62,71])fiesta(at(125,z),16);
 for(const [i,z] of [-70,-28,20,68].entries())barge(at(106.5,z,0,-.86),i+1);
 for(const z of [-51,0,51]){
   add(96,1.16,z+8,.1,2.32,.1,iron);
   sign('RIVER WALK',95.8,1.87,z+8,3.8,.82,-pi/2);
 }
}
