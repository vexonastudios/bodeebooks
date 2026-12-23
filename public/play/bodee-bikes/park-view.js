import * as T from './vendor/three.module.min.js';
import {kit,lettering} from './streetscape.js';
import {parkGround,deck,fences,rails,pockets,jumps,railHeight,exitAngle,exitWidth} from './park.js';

const dark='#19394b',mint='#69eac3',sun='#ffb735',cream='#fff5cf',red='#ec5739';
function paintDeck(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const c=canvas.getContext('2d');c.scale(25.6,25.6);c.translate(40,-114);
 const fill=(color,x,z,w,d)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d)};
 function label(text,x,z,size,color){
   c.save();c.translate(x,z);c.scale(-1,-1);c.fillStyle=color;c.textAlign='center';
   c.font='900 '+size+'px Arial';c.fillText(text,0,0);c.restore();
 }
 fill('#c4bfb1',0,154,80,80);
 for(let i=0;i<80;i+=4){
   fill('#a9a69c',i-40,154,.045,80);fill('#aaa79d',0,i+114,80,.045);
 }
 for(const p of pockets){
   const color=p.x<0?red:'#007e8e';
   function ring(inset,col){
     c.fillStyle=col;c.beginPath();
     if(p.pipe){
       const radius=p.r-p.flat-inset;
       c.roundRect(p.x-5-radius,p.z-p.flat-radius,10+2*radius,2*(p.flat+radius),radius);
     }else c.arc(p.x,p.z,p.r-inset,0,Math.PI*2);
     c.fill();
   }
   for(const [size,col] of [[-1.15,color],[-.47,cream],[-.26,dark],[0,'#607986'],[.16,cream],[.34,color],[1,color],[1.14,cream],[1.24,color],[2,'#abbabd'],[3.5,'#b4c2c1'],[4,'#c2cecc']])ring(size,col);
   for(const dir of [-1,1])for(const side of [-1,1])fill(cream,p.x+side*2.8,p.z+dir*5,.12,6);
   if(!p.pipe){
     c.save();c.translate(p.x,p.z);c.rotate(-Math.sign(p.x)*exitAngle);
     const lip=p.r+1.1,wide=lip*Math.tan(exitWidth);
     c.fillStyle='#056953';c.beginPath();
     c.moveTo(-1.12,-3);c.lineTo(-wide,-lip);c.lineTo(wide,-lip);c.lineTo(1.12,-3);c.fill();
     for(let i=4;i<p.r-4.1;i+=2.15){
       c.fillStyle='#ceff88';c.beginPath();
       for(const [x,y] of [[-1.24,0],[0,-.91],[1.24,0],[1.24,-.62],[0,-1.53],[-1.24,-.62]])c.lineTo(x,-i+y);
       c.fill();
     }
     c.rotate(Math.PI);label('EXIT',0,p.r-2,1.44,cream);c.restore();
   }
   fill(dark,p.x,p.z,7.2,2.3);
   label(p.pipe?'PIPE  //  '+(p.x<0?'01':'02'):'BOWL  //  '+(p.x<0?'03':'04'),p.x,p.z-.45,1.1,cream);
 }
 for(const j of jumps){
   c.save();c.translate(0,j.z);if(j.dir<0)c.rotate(Math.PI);
   fill(dark,0,-2,14,22);fill('#2c5264',0,-1.5,12,21);
   for(const s of [-1,1]){
     fill(sun,s*5,-1.5,.35,21);
     fill(cream,s*3.35,-1.5,.10,21);
     for(let i=-12;i<9;i+=2)fill(red,5.9*s,i,.7,1);
   }
   for(let i=-10;i<0;i+=2){
     c.fillStyle=i===-2?sun:mint;c.beginPath();
     for(const [x,y] of [[-2,0],[0,.91],[2,0],[2,.64],[0,1.55],[-2,.64]])c.lineTo(x,i+y);
     c.fill();
   }
   fill(sun,0,0,12,.25);
   for(let i=-16;i<=16;i++)fill(i%2?cream:dark,i*.36,-12.45,.36,.38);
   label('BIG AIR',0,-15,1.35,dark);c.restore();
 }
 for(const {a,b,x} of rails){
   fill('#008384',x,(a+b)/2,3.6,b-a+3);
   fill(dark,x,(a+b)/2,1.05,b-a+1);
   fill('#082230',x+.15,(a+b)/2,.24,b-a);
   for(const s of [-1,1])for(let z=a;z<b;z+=2)fill(cream,x+s*1.4,z,.14,1);
   label('GRIND',x,a-3,1,dark);
 }
 fill(dark,0,190,28,8);
 fill('#257a86',0,189,24,5);
 for(let x=-12;x<=12;x+=3){
   fill(sun,x,189,.4,5);fill(cream,x,191.6,2.9,.24);
 }
 fill(red,0,192.75,28,1.7);
 for(const s of [-1,1]){
   fill(dark,s*39.4,154,1.2,80);
   for(let z=115;z<194;z+=4)fill(sun,s*39.4,z,.65,2);
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}
export function makePark(scene){
 const group=new T.Group();scene.add(group);
 const {add:b,flush}=kit(group),signs=lettering(group);
 const mat=new T.MeshLambertMaterial({map:paintDeck()});
 const surface=new T.PlaneGeometry(80,80,160,160);surface.rotateX(-Math.PI/2);
 const pos=surface.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setY(i,parkGround(pos.getX(i),154+pos.getZ(i)).h);
 surface.computeVertexNormals();
 const terrain=new T.Mesh(surface,mat);terrain.position.z=154;group.add(terrain);
 const steel=0x19394b,orange=0xff9239,light=0xfff5cf;
 const slope=-Math.atan(deck/18),len=Math.hypot(deck,18);
 const bridge=(x,y,w,h,color)=>b(x,y+deck/2,105,w,h,len,color,0,'box','',slope);
 bridge(0,-.24,14,.49,steel);
 for(let i=-13;i<=13;i++)bridge(i*.5,.006,.48,.018,i%2?0xb58161:0xd69f73);
 for(const s of [-1,1]){
   bridge(s*5.8,.03,.17,.03,light);
   b(s*40,1,154,.35,5,80,steel);
   b(s*23.5,1,114,33,5,.35,steel);
   for(const z of [114,134,154,174,194]){
     const x=s*40;
     b(x,deck+4,z,.11,8,.11,steel,0,'pole');
     b(x,deck+7.8,z,.52,1,2.6,steel);
     for(const dz of [-.86,0,.86])b(x-s*.28,deck+7.8,z+dz,.07,.64,.68,light,0,'box','light');
     b(x+s*1.1,deck+6,z,2.2,1.35,.1,z%40===34?orange:0x118895);
     b(x+s*1.1,deck+6,z,2.2,.22,.13,light);
   }
 }
 b(0,1,194,80,5,.35,steel);
 b(0,deck+1.6,194,27,3.2,.35,steel);
 for(const [x,z,w,d] of fences){
   for(const h of [.25,1]){
     if(z===105)bridge(x,h,w,.16,steel);
     else b(x,deck+h,z,w,.16,d,steel);
     if(z===194)b(0,deck+3.2+h,z,22,.16,d,steel);
   }
   const n=Math.ceil(Math.max(w,d)/4);
   for(let i=0;i<=n;i++){
     const t=i/n-.5,px=x+(w>d?w*t:0),pz=z+(w>d?0:d*t);
     b(px,parkGround(px,pz).h+.56,pz,.24,1.12,.24,i%2?orange:light);
   }
 }
 for(const r of rails){
   for(const [a,bz] of [[r.a,r.a+1.6],[r.a+1.6,r.b-1.6],[r.b-1.6,r.b]]){
     const y1=railHeight(r,a),y2=railHeight(r,bz);
     b(r.x,(y1+y2)/2-.08,(a+bz)/2,.23,.16,Math.hypot(bz-a,y2-y1),orange,0,'box','',-Math.atan2(y2-y1,bz-a));
   }
   for(let z=r.a+1.6;z<=r.b-1.6;z+=2.7)b(r.x,deck+.24,z,.16,.48,.16,steel);
 }
 function board(title,x,y,z,w,h,bg,ink,angle=Math.PI){
   b(x,y,z,w+.26,h+.26,.28,steel);
   signs.add(title,x,y,z+(angle===0?.16:-.16),w,h,angle,bg,ink);
 }
 for(const s of [-1,1])b(7*s,4,96,.31,8,.31,steel);
 board('NORTH PIER  /  BMX PARK',0,7.6,96,14,1.9,dark,mint);
 signs.add('SUNSET DISTRICT',0,7.6,96.16,14,1.9,0,dark,cream);
 for(const s of [-1,1]){
   board(s<0?'HALFPIPE':'MINI PIPE',s*25,deck+1.8,114,10,1.7,dark,cream,0);
   board(s<0?'TIDAL BOWL':'DEEP BOWL',s*25,deck+1.8,194,11,1.7,s<0?'#be4327':'#007e8e',cream);
   for(const z of [114,194])for(const dx of [-4,4])b(s*25+dx,deck+1.35,z,.2,2.7,.2,steel);
   b(s*7,deck+4.1,194,.32,8.2,.32,steel);
 }
 board('NORTH PIER',0,deck+7.55,194,16,3,dark,mint);
 board('B M X    /    P A R K',0,deck+5.2,194,16,1.5,'#cb4229',cream);
 flush();signs.flush();
 return group;
}
