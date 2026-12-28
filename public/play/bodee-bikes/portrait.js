// Original rider portraits. Measurements use the Blender head pivot in mm,
// with +Z facing the road. All surfaces go into a single indexed mesh.
import * as T from './vendor/three.module.min.js';
import {skinTones,hairTones} from './garage.js';

const ink=0x132032,white=0xfff6de,alloy=0x8297a8,edge=0x30455c;
const {sin,cos,PI,exp,abs,max,min,pow}=Math,TAU=2*PI;
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const color=n=>new T.Color(n);
const blend=(a,b,t)=>color(a).lerp(color(b),t).getHex();
const clamp=t=>max(0,min(1,t));
const oval=(x,y)=>exp(-x*x-y*y);

function contrastTrim(base,accent){
 const a=color(base),b=color(accent);
 if(abs(a.r-b.r)+abs(a.g-b.g)+abs(a.b-b.b)>.28)return accent;
 return a.g+.32*a.r+.14*a.b>.78?ink:white;
}

// One sheet per equipped head. Right half wraps from brow to nape, mirrored
// at the centre. Paint follows the shell instead of floating above it.
function enamel(c,{helmet,trim,shell}){
 const base=hex(helmet),navy='#101c31',cream='#fff9e9';
 const accent=hex(contrastTrim(helmet,trim));
 const park=shell===1,trail=shell===2,aero=shell===3,ridge=shell===4,flag=shell===5;
 c.save();c.translate(528,496);c.scale(1,-2);
 function fill(dye,d){
   c.fillStyle=dye;c.fill(new Path2D(d));
 }
 function stripe(dye,x,y,w,h){c.fillStyle=dye;c.fillRect(x,y,w,h)}
 function fade(x,y,a,b,...stops){
   const g=c.createLinearGradient(x,y,a,b);
   stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
 }
 function star(x,y,size){
   for(const [r,paint] of [[1,navy],[.86,cream],[.57,accent]]){
     c.beginPath();
     for(let i=0;i<10;i++){
       const a=i*PI/5,t=r*size*(i%2?.47:1);
       c.lineTo(x+t*sin(a),y+t*cos(a));
     }
     c.closePath();c.fillStyle=paint;c.fill();
   }
 }
 // Clear coat over a dark edge, with reflective tape around the liner.
 stripe(base,-10,-6,500,254);
 stripe(fade(0,0,0,209,'#07132785','#14204419','#ffffff15','#ffffff00'),-8,0,496,245);
 fill(navy,'M327 18 L409 112 392 54 477 23 490 24 490 8 321 8Z');
 fill(accent,'M337 16 L399 96 364 21 440 12Z');
 fill(cream,'M316 20 L383 97 332 19Z');
 for(let i=0;i<4;i++)fill(cream,'M'+(383+9*i)+' 19l4 0 8 12 -4 0Z');
 if(park){
   fill(navy,'M72 52 L370 29 370 59 89 102 152 67Z');
   fill(accent,'M98 58 L364 38 364 51 134 83 177 64Z');
   fill(cream,'M80 46 L306 31 260 30Z');
   star(226,74,61);star(0,65,44);
 }else if(flag){
   // A two-row finish ribbon climbs toward the rear spoiler.
   for(let i=0;i<24;i++){
     const height=x=>32+45*pow(x/24,2);
     c.save();c.translate(i*20,height(i));c.transform(1,(height(i+1)-height(i))/20,0,1,0,0);
     stripe(navy,-.25,-5,21,43);
     stripe(cream,0,14*(i%2),20,14);
     stripe(accent,0,31,21,4);stripe(cream,0,-3,21,2);
     c.restore();
   }
   fill(navy,'M-4 72H32L8 232H-4Z');
   fill(accent,'M-4 74H22L5 230H-4Z');
   fill(cream,'M-2 75H6L1 210H-2Z');
 }else if(ridge){
   // Snow caps and layered foothills across the whole temple panel.
   fill(navy,'M46 13L162 85 185 64 251 121 331 51 355 67 438 16 420 9H46Z');
   fill(cream,'M90 46L162 85 185 64 251 121 312 69 266 88 251 74 237 95 187 47 162 65Z');
   fill(accent,'M53 16L158 54 180 43 222 66 305 29 349 49 404 21 348 33 307 16 222 45 174 25 156 38Z');
   for(let i=0;i<3;i++)fill(cream,'M'+(95+i*21)+' 17l22 12 -7 -12Z');
 }else{
   fill(navy,'M47 18 L162 60 146 43 282 84 254 52 368 61 318 17Z');
   fill(accent,'M87 21 L170 42 142 26 262 72 244 48 187 21Z');
   fill(cream,'M180 14 L330 81 271 33 326 52 298 24 248 14 273 35 219 14Z');
   for(let i=0;i<5;i++)fill(cream,'M'+(87+11*i)+' 24l5 0 19 18 -5 0Z');
 }
 if(!flag&&!park){
   fill(navy,'M-8 11 L46 11 19 175 -8 210Z');
   fill(accent,'M-8 20 L35 20 14 177 -8 202Z');
   fill(cream,'M7 20 L13 20 7 166Z');
   fill(navy,'M-5 18L40 18 45 42 -5 42Z');
   for(let j=0;j<3;j++)stripe(cream,4+j*10,24,5,11);
 }
 // Inset air ducts. A bevel, dark inner well and recessed ribs read at
 // different distances. Taper the upper end to follow the crown.
 function duct(x,y,w,h,rake){
   c.save();c.translate(x,y);c.transform(w,0,rake,h,0,0);
   const path=new Path2D('M0 0C-1.3 0 -1.1 .24 -.65 .8Q-.5 1 0 1Q.5 1 .65 .8C1.1 .24 1.3 0 0 0Z');
   for(const col of ['#ffffff88','#071525ad',fade(0,0,0,1,'#253752','#050c18','#101c2c')]){
     c.fillStyle=col;c.fill(path);c.translate(0,.025);c.scale(.82,.935);
   }
   c.clip(path);
   for(let i=1;i<9;i++)stripe('#7589a34a',-1,i*.108,2,.014);
   stripe('#0308138a',-.95,0,.62,1);c.restore();
 }
 for(const sign of [1,-1]){
   const rear=sign===-1;
   duct(rear?425:57,rear?78:park?103:72,aero?23:18,aero?127:91,sign*16);
   duct(rear?349:128,rear?113:flag?116:101,16,76,sign*19);
 }
 if(aero||trail||ridge)duct(206,ridge?132:109,19,aero?118:72,22);
 // A recessed rear reflector, rim gasket and stainless strap fasteners.
 fill(navy,'M419 16 L427 48 488 52 488 15Z');
 fill('#a7bfca','M424 17 L430 45 488 48 488 17Z');
 fill(navy,'M426 18 L432 43 488 46 488 18Z');
 stripe(aero?'#ff543c':accent,437,24,52,15);
 stripe(cream,439,34,50,3);
 for(let j=0;j<8;j++)stripe('#0a173444',437+6*j,24,2,10);
 stripe(navy,-8,-5,496,15);stripe(accent,-8,9,496,4);stripe('#ffffffb0',-8,12,496,1);
 for(const x of [146,310]){
   for(const [r,col] of [[9,navy],[6,'#dde9ec'],[4,'#617789'],[2,navy]]){
     c.beginPath();c.arc(x,24,r,0,TAU);c.fillStyle=col;c.fill();
   }
 }
 c.restore();
}

// The face uses a frontal projection, the remaining vertices a white texel.
function complexion(palette){
 const {skinTone,face,studio}=palette,tone=skinTones[skinTone][1];
 const canvas=document.createElement('canvas'),scale=studio?1:.5;
 canvas.width=1024*scale;canvas.height=512*scale;
 const c=canvas.getContext('2d');
 c.scale(scale,scale);
 enamel(c,palette);
 c.fillStyle=hex(tone);c.fillRect(0,0,512,512);
 c.translate(256,180);c.scale(2.22,-2.22);
 function ellipse(x,y,a,b,col){
   c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill();
 }
 function soft(x,y,a,b,col){
   c.save();c.translate(x,y);c.scale(a,b);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,col);g.addColorStop(1,'transparent');
   ellipse(0,0,1,1,g);c.restore();
 }
 function path(col,d,width){
   const p=new Path2D(d);
   if(width){c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.stroke(p)}
   else {c.fillStyle=col;c.fill(p)}
 }
 const shade='#511d2859',light='#fff5e5',brow='#311e26';
 const iris=['#a95117','#0c756d','#286392','#638040'][face];
 const shine=['#ffc15d','#47edde','#61d3ff','#d0ef6a'][face];
 const focus=face===1,grin=face===2,freckles=face===3;
 // A soft helmet shadow, cheek colour and highlights. Keep the bridge and
 // lips in the texture so the smile reads even on the smaller race mesh.
 soft(0,26,121,45,'#341428bf');
 soft(0,-61,18,6,shade);
 soft(0,-104,32,15,'#ffdeb32d');
 soft(0,-51,10,7,'#ffe4be73');soft(-2,-49,4,2,'#fff3cd54');
 soft(0,-38,6,23,'#ffdfb938');
 soft(0,-93,17,5,shade);
 for(const s of [-1,1]){
   c.save();c.scale(s,1);
   soft(53,-52,36,21,grin?'#ff674f60':'#ff684c47');
   soft(51,-44,23,6,'#ffd8ac54');
   soft(36,-18,34,26,shade);
   soft(13,-43,9,17,'#66252844');
   path('#511f2380','M5 -60 Q12 -56 13 -61 Q10 -59 5 -61Z');
   if(freckles||face===0){
     for(const [x,y,r] of [[43,-48,1.85],[54,-52,1.55],[60,-46,1.75],[49,-55,1.28],[33,-47,1.46],
       [24,-50,1.35],[66,-51,1.03],[38,-54,1.13],[14,-47,.99],[7,-48,.91],[53,-45,.85]]){
       ellipse(x,y+s*sin(x)*1.4,r,r*.88,freckles?'#55201db0':'#7a33153b');
     }
   }
   c.translate(35,-26);c.rotate(focus?.1:freckles?.05:-.035);
   const top=focus?8:grin?12:14,lo=grin?6:10;
   const lid='M-20 -2 C-11 '+(top+3)+' 7 '+(top+4)+' 21 3';
   const eye=new Path2D(lid+' Q5 '+(-2*lo)+' -20 -2Z');
   c.fillStyle=light;c.fill(eye);c.save();c.clip(eye);
   const gradient=c.createLinearGradient(0,-10,0,10);
   gradient.addColorStop(0,shine);gradient.addColorStop(.45,iris);gradient.addColorStop(1,'#15132b');
   ellipse(-2,1,12,13,'#29172a');ellipse(-2,1,10.4,11.6,gradient);
   for(let i=0;i<11;i++){
     const a=PI*(i+1)/12;
     ellipse(-2+8.4*cos(a),1-9.3*sin(a),.62,1.36,'#fff2b44d');
   }
   ellipse(-2,2,6.7,8.1,'#121524');
   soft(0,11,30,12,'#20102ce0');
   // Catchlights stay on the key-light side of both eyes.
   ellipse(-2+s*4,5.2,3.05,3.05,'#fff');
   ellipse(-2-s*4,-3.5,1.15,1.15,light);
   c.restore();
   path('#23172a',lid+' L24 6 Q18 '+(top+3)+' 3 '+(top+3)+' Q-14 '+(top+3)+' -20 -2Z');
   path('#3c18287a','M6 -8 Q15 -5 21 3',1.4);
   path('#5121288f','M-16 6 Q-3 '+(top*1.65)+' 17 9',1.2);
   if(freckles||face===0)path('#25182b','M10 9 Q21 4 26 10 L20 2Z');
   c.translate(0,focus?14:grin?21:20);
   path(brow,focus?'M-21 1 Q-21 -5 -17 -5 L6 2 L23 0 Q13 8 5 8Z':
     'M-20 0Q-19 5 -15 6Q8 14 23 -1Q12 6 -8 2L-18 -1Z');
   c.restore();
 }
 c.save();c.translate(0,-78);
 soft(0,-2,29,11,'#b437445c');
 if(grin||face===0){
   c.scale(grin?1.16:1,grin?1.24:.91);
   path('#572032','M-27 6 Q0 -2 27 6 C21 -13 -15 -15 -27 6Z');
   path('#d26b67','M-13 -6Q-3 -2 9 -7Q0 -11 -13 -6Z');
   path('#fff8e9','M-23 4Q0 -2 23 4Q16 -3 9 -3Q0 -5 -11 -3Q-19 -1 -23 4Z');
 }else{
   const line=focus?'M-19 0 Q0 -3 21 4':'M-26 5 Q-1 -9 26 6';
   path('#672738',line,3.5);path('#391827',line,1.9);
 }
 soft(0,-(grin?14:9),12,3,'#ffcca37d');
 for(const s of [-1,1])soft(s*(focus?20:26),focus?2:5,5,5,shade);
 c.restore();
 c.resetTransform();c.fillStyle='white';c.fillRect(0,0,22,22);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return map;
}

export function portraitGeometry(palette){
 const {shell=1,face=0,hair=0,skinTone=0,hairTone=0,helmet=0xffc544,trim=0x35dbba}=palette;
 const detailed=!!palette.studio;
 const skin=skinTones[skinTone][1],locks=hairTones[hairTone][1];
 const hairDark=blend(locks,0x0d0813,.38),liner=0x111927;
 const stripe=contrastTrim(helmet,trim);
 const contrast=blend(helmet,ink,.77);
 const pts=[],rgb=[],uv=[],indices=[];
 // Parametric grids share vertices within a surface. Separate patches
 // preserve crisp paint boundaries and seams along the shell.
 function patch(nx,ny,at,dye,paint=false){
   const start=pts.length/3,fixed=typeof dye==='number'?color(dye):null;
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     const u=i/nx,v=j/ny,[x,y,z]=at(u,v);
     pts.push(x*.001,y*.001,z*.001);
     const value=fixed||dye(u,v,x,y,z);
     rgb.push(value.r,value.g,value.b);
     if(paint==='shell')uv.push((528+960*abs(u-.5))/1024,(16+480*v)/512);
     else if(paint)uv.push((256+2.22*x)/1024,1-(180-2.22*y)/512);
     else uv.push(.009,.982);
     if(i<nx&&j<ny){
       const a=start+j*(nx+1)+i,b=a+nx+1;
       indices.push(a,a+1,b,a+1,b+1,b);
     }
   }
 }
 function bead(x,y,z,rx,ry,rz,dye,tilt=0,segments=9){
   patch(detailed?segments:Math.max(6,Math.round(segments*.57)),detailed?7:4,(u,v)=>{
     const a=TAU*u,t=(v-.5)*3.13,dx=rx*sin(a)*cos(t),dy=ry*sin(t);
     return [x+dx*cos(tilt)-dy*sin(tilt),y+dy*cos(tilt)+dx*sin(tilt),z+rz*cos(a)*cos(t)];
   },dye);
 }
 function band(points,width,dye){
   patch(points.length-1,1,(u,v)=>{
     const [x,y,z]=points[Math.round(u*(points.length-1))];
     return [x+(v-.5)*width[0],y+(v-.5)*width[1],z+(v-.5)*width[2]];
   },dye);
 }
 const jaw=[.98,1.08,1,.87][face],cheek=[1.02,.96,1.04,.98][face];
 // Chin through temple. Radius, depth and offset change independently.
 const rings=[[-124,12,21,45],[-120,33,46,33],[-112,49,66,24],[-100,65,80,15],
   [-87,77,90,11],[-78,81,95,9],[-68,85,98,7],[-62,87,100,6],[-59,88,101,6],
   [-54,89,102,6],[-49,90,102,6],[-43,91,102,6],[-36,92,102,6],[-28,92,102,6],
   [-17,91,103,6],[-7,91,104,6],[5,92,103,5],[20,93,101,2],[43,88,86,1],[64,65,74,0]];
 for(const side of [1,-1]){
   patch(side===1?(detailed?64:22):10,rings.length-1,(u,v)=>{
     const [y,rx,rz,shift]=rings[Math.round(v*(rings.length-1))],a=(u-.5)*PI;
     const x=sin(a)*rx*(1+(jaw-1)*clamp((-y-60)/50)+(cheek-1)*oval(0,(y+48)/34));
     let z=shift+side*rz*pow(max(0,cos(a)),.74);
     if(side===1){
       z+=14*oval(x/14,(y+53)/11)+8*oval(x/12,(y+38)/23);
       z+=4*oval((abs(x)-11)/8,(y+58)/6)+5*oval((abs(x)-48)/29,(y+47)/19);
       z-=3*oval((abs(x)-36)/24,(y+24)/13);
       z+=5*oval(x/27,(y+78)/10)+7*oval(x/25,(y+106)/14);
     }
     return [x,y,z];
   },(u,v,x,y)=>color(side===1?0xffffff:skin).multiplyScalar(.98-.19*pow(abs(2*u-1),4)-.28*clamp((-y-97)/26)),side===1);
 }
 patch(24,1,(u,v)=>[12*cos(TAU*u)*v,-125+v,45+21*sin(TAU*u)*v],blend(skin,ink,.2));
 bead(0,-96,-6,54,34,58,blend(skin,ink,.32),0,14);
 // Comb the nape down the back of the skull with a tapered edge behind
 // the ears. The lower layers tuck inside the neck instead of over it.
 patch(detailed?52:14,detailed?12:4,(u,v)=>{
   const a=(u-.5)*PI,t=PI*v;
   const tip=sin(21*a)*2+cos(12*a)*1.8;
   const edge=-91+38*abs(sin(a))**4+tip;
   const taper=clamp(v*5);
   return [(82+14*sin(t))*sin(a),edge+(39-edge)*v,
     6-(80+22*taper+17*sin(t))*pow(max(0,cos(a)),.75)];
 },(u,v)=>color(hairDark).multiplyScalar(.81+.27*v+.09*sin(u*76+5*v)));
 for(const s of [-1,1]){
   bead(s*92,-37,-7,16,26,15,skin,.19*s,15);
   bead(s*101,-37,-3,7,17,10,blend(skin,0x621d1b,.39),.2*s);
   if(detailed)bead(s*105,-42,1,4,9,6,skin,.24*s);
   // Straps form a Y under each ear and meet the adjustable chin band.
   const strap=[[s*106,5,47],[s*98,-41,33],[s*86,-78,16],[s*73,-101,27],[s*45,-119,39],[s*22,-125,42],[0,-127,47]];
   band(strap,[0,0,15],ink);
   band(strap.map(([x,y,z])=>[x,y,z+7]),[s*3,3,0],edge);
   band([[s*105,-19,-63],[s*98,-51,-29],[s*85,-78,16]],[0,0,12],ink);
   if(detailed)for(const d of [-5,5]){
     band([[s*108,5,47+d],[s*100,-41,33+d],[s*87,-78,16+d]],[0,0,1.6],alloy);
   }
   bead(s*86,-77,16,6,10,11,edge);
   bead(s*90,-77,17,5,5,6,trim);
 }
 // Tapered, individually shaded locks. Offset the phase of the ridges
 // to break up the fringe without adding a separate strand material.
 function strand(u,v,k=0){
   const ridge=sin(PI*u),glint=.09*sin(PI*(7*u+v+k));
   return color(locks).multiplyScalar(.43+.62*ridge+.18*sin(PI*v)+glint);
 }
 if(hair===1){
   for(let i=-6;i<=6;i++){
     const a=i*.242;
     patch(detailed?16:7,detailed?9:4,(u,v)=>{
       const t=TAU*u+.9*v,k=PI*(v-.5);
       const r=(17+2*cos(3*t+2*k))*cos(k);
       return [96*sin(a)+r*sin(t),18+4*cos(i*3)-11*abs(sin(a))+(17+3*sin(i*3))*sin(k),109*cos(a)+r*cos(t)];
     },(u,v)=>strand(u,v,i).multiplyScalar(.86+.22*cos(TAU*3*u+v)));
   }
   for(const s of [-1,1])for(let i=0;i<5;i++)bead(s*(94-i*9),-47+6*sin(i*7),-31-i*16,19,22,19,i%2?hairDark:locks);
 }else{
   for(const s of [-1,1]){
     bead(s*87,0,39,13,35,29,hairDark,s*.18);
     // Sideburns taper instead of ending in a round bead.
     patch(detailed?14:4,detailed?5:3,(u,v)=>[s*(79+9*sin(PI*u)+3*v-10*u),20-52*v+6*u,34+u*49*(1-.67*v)+8*v],
        (u,v)=>strand(u,v));
   }
   for(let i=0;i<7;i++){
     const sweep=hair===0,sign=sweep?-1:i%2?1:-1;
     const root=sweep?65-i*20:sign*(75-11*i);
     patch(detailed?15:6,detailed?8:3,(u,v)=>{
       const x=root+sign*(v*23-7-7*sin(v*PI))+(u-.5)*42*pow(1-v,.68);
       const y=28-v*(sweep?30+8*sin(i*1.3):25+7*cos(i));
       const z=9+107*pow(max(.02,1-(x/99)**2),.39)+8*sin(u*PI)-3*v+i*.68;
       return [x,y,z];
     },(u,v)=>strand(u,v,i));
   }
   if(hair===2&&!palette.girl)for(const s of [-1,1]){
     // Three interleaved strands pass alternately in front and behind.
     for(let i=0;i<3;i++)patch(detailed?10:5,detailed?52:12,(u,v)=>{
       const t=u*TAU,p=v*PI*4.6+i*TAU/3,r=12-5*v;
       return [s*(83+48*v+r*(sin(t)+.76*sin(p))),-34-113*v,
         -64-35*v+r*(cos(t)+.55*sin(2*p))];
     },(u,v)=>strand(u,v,i).multiplyScalar(1-.11*i));
     bead(s*130,-145,-99,17,8,15,trim);
     patch(detailed?18:8,4,(u,v)=>{
       const a=TAU*u,r=12+6*sin(PI*v)-8*v;
       return [s*(131+v*15)+r*sin(a),-148-v*(30+4*cos(4*a)),-99-7*v+r*cos(a)];
     },(u,v)=>strand(u,v));
   }
 }
 // The brow, ear cutouts, spoiler and low rear skirt use one continuous
 // crown. Decals follow that surface even on the longer racing shell.
 const park=shell===1,trail=shell===2,aero=shell===3,ridge=shell===4,flag=shell===5;
 function crown(a,v,d=0){
   const t=v*PI*.5,r=cos(t),front=max(0,cos(a)),back=max(0,-cos(a));
   const bottom=(park?-14:ridge?-19:-8)+front*(park?34:ridge?47:31)-back*(trail?39:ridge?48:18);
   const tail=back*back*(aero?57:trail?20:flag?24:0)*pow(1-v,2);
   const bulge=1+(park?.06:flag?.035:0)*sin(PI*v*1.6);
   return [(128+d)*sin(a)*r*bulge,bottom+(143+d-bottom)*sin(t),
     -10+(150+d)*cos(a)*r*bulge-tail];
 }
 const edges=detailed?80:32;
 patch(edges,detailed?26:11,(u,v)=>crown((u-.5)*TAU,v),
   (u,v)=>color(0xffffff).multiplyScalar(.91+.09*clamp(v*4)),'shell');
 patch(edges,1,(u,v)=>{
   const p=crown((u-.5)*TAU,0,-13*v);
   p[1]-=v*12;return p;
 },liner);
 // Curved shroud inside the rim, including a recessed brow.
 patch(edges,1,(u,v)=>{
   const p=crown((u-.5)*TAU,0,-12-39*v);p[1]+=-11+24*v;return p;
 },ink);
 for(const s of [-1,1]){
   if(trail||aero){
     // Raised side exhaust behind the temple.
     patch(aero?10:7,3,(u,v)=>crown(s*(1.71+.52*u),.16+.1*u+.084*v,
       1+sin(PI*v)*sin(PI*u)*(aero?14:7)),(u,v)=>color(v>.38?contrast:liner));
   }else if(ridge){
     // A shallow, wraparound trail visor with a rolled outer edge.
     const peak=(u,v,h)=>{
       const a=s*u*1.46,r=(1-u*u)*v;
       return [(130+17*r)*sin(a),31-39*u*u+12*r+h,(151+44*r)*cos(a)-10];
     };
     patch(14,3,(u,v)=>peak(u,v,-5),liner);
     patch(14,3,(u,v)=>peak(u,v,2),contrast);
     patch(14,1,(u,v)=>peak(u,1,7*v-5),stripe);
     bead(s*129,0,34,5,8,8,alloy);
   }else if(flag){
     // Molded trailing lip and two recessed vent surrounds on each side.
     patch(12,4,(u,v)=>crown(s*(PI-u*.95),.045+v*.13,
       1+20*sin(v*PI)*(1-u*u)),(u,v)=>color(v<.52?ink:stripe));
     for(const a of [1.28,1.62])patch(4,7,(u,v)=>crown(s*(a+u*.16+v*.12),
       .37+.33*v,1+sin(PI*v)*sin(PI*u)*5),(u,v)=>color(u<.26||u>.74?contrast:liner));
   }
 }
 if(trail){
   // Curved sun peak with a contrasting underside and two side fasteners.
   function peak(u,v,h){
     const x=2*u-1;
     return [x*(129-26*v),27+22*v-26*x*x+h,43+174*v-44*x*x];
   }
   patch(detailed?20:12,2,(u,v)=>peak(u,v,0),liner);
   patch(detailed?20:12,2,(u,v)=>peak(u,v,8),helmet);
   patch(20,1,(u,v)=>peak(u,1,8*v),trim);
   for(const s of [-1,1]){
     patch(1,6,(u,v)=>peak((s+1)*.5,v,u*8),contrast);
     patch(2,6,(u,v)=>peak(.5+s*(.06+.17*v+.033*u),.47+.53*v,10),trim);
     bead(s*127,18,34,7,10,10,alloy);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setIndex(indices);
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();
 return geo;
}

// A single mesh attached at the nape, below the rear edge of the shell.
// Bunch the locks into the elastic, then let them separate towards the tips.
export function ponytail(head,{hair=0,hairTone=0,trim,studio,shell}){
 const points=[],dyes=[],indices=[];
 const base=color(hairTones[hairTone][1]);
 const shine=base.clone().lerp(color(0xffcc93),.075);
 function strand(path,radius,tint,steps,sides){
   const curve=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)));
   for(let j=0;j<=steps;j++){
     const t=j/steps,centre=curve.getPoint(t),tangent=curve.getTangent(t);
     const across=new T.Vector3(1,0,0).cross(tangent).normalize();
     const lateral=new T.Vector3().crossVectors(tangent,across);
     for(let k=0;k<sides;k++){
       const a=k*TAU/sides,r=radius(t,a),i=points.length/3;
       const pt=centre.clone().addScaledVector(lateral,r*cos(a)).addScaledVector(across,r*sin(a));
       points.push(pt.x*.001,pt.y*.001,pt.z*.001);
       const dye=tint(t,a);dyes.push(dye.r,dye.g,dye.b);
       if(j){
         const next=k===sides-1?i+1-sides:i+1;
         indices.push(i-sides,i,next,next,next-sides,i-sides);
       }
     }
   }
 }
 const root=[[0,0,20],[0,-2,-21],[0,0,-46],[0,-2,-64]];
 strand(root,t=>35-16*t,()=>base,6,10);
 strand([[0,0,-37],[0,0,-48],[0,-1,-60]],t=>27+3*sin(t*PI),
   t=>color(t<.21||t>.79?ink:trim),6,12);
 const braid=hair===2,curls=hair===1;
 for(let i=0;i<3;i++){
   const phase=i*TAU/3;
   const path=Array.from({length:15},(_,j)=>{
     const t=j/14,r=7+14*sin(PI*t),a=phase+t*(braid?13:curls?6:1.55);
     return [9*t+r*cos(a),-4+36*sin(PI*t)-178*t*t+sin(a)*r,
       -55-191*t+19*t*t*t+sin(a)*r*t-(i-1)*14*t];
   });
   strand(path,(t,a)=>(13+(braid?6:15)*sin(PI*t))*(1-.82*t**4)*(1+.077*sin(a*5+t*3)),
     (t,a)=>shine.clone().lerp(base,.55+.38*sin(5*a+t*4+i)).multiplyScalar(.91+.24*cos(a*3+t*2)),
     studio?28:16,studio?14:8);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(dyes,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const tail=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide}));
 tail.name='Ponytail';tail.position.set(0,shell?-.057:-.075,shell?-.104:-.124);head.add(tail);
 return tail;
}

// Share a skin texture among active riders, and release it with the last rig.
const skins=new Map();
export function openHelmet(parent,palette){
 const {skinTone=0,face=0,studio=false,shell=1,helmet=0xffc544,trim=0x35dbba}=palette;
 const key=[skinTone,face,studio,shell,helmet,trim].join(':');
 if(!skins.has(key)){
   const map=complexion({skinTone,face,studio,shell,helmet,trim});
   skins.set(key,{users:0,material:new T.MeshStandardMaterial({
     map,roughness:.51,vertexColors:true,side:T.DoubleSide
   })});
 }
 const item=skins.get(key);item.users++;
 const head=new T.Mesh(portraitGeometry(palette),item.material);
 head.name='helmet';parent.add(head);
 return {head,dispose(){
   head.geometry.dispose();
   if(--item.users===0){
     item.material.map.dispose();item.material.dispose();skins.delete(key);
   }
 }};
}
