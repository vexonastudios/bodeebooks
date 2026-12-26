import {pointAt} from './race-core.js';
import {forkAt} from './descent.js';

export const hillThemes={
 glacier:{sky:0xd5f1ff,top:0x2d71b2,fog:0xd2eaff,sun:0xffefdb,density:.0069,mark:0x6fefff},
 spillway:{sky:0xffda98,top:0x56669b,fog:0xf6bf8b,sun:0xffdaa2,density:.0067,mark:0xffba42},
 skyline:{sky:0x66428d,top:0x101334,fog:0x352b58,night:true,fill:0xdacaff,sun:0xc1e1ff,density:.0073,mark:0x39ffe4}
};
const ice=0xc5edff,ink=0x172a41,cyan=0x39ffe4,pink=0xff399a,amber=0xffbf31,white=0xfff8dd;
const neon=[cyan,pink,0x818aff,0xff8846];
const messages=['MOON CLUB','SPIN','SKY LINE','24 • 7','NIGHT OWL','ARCADE','RADIO 88','AFTER DARK'];

// Static scenery is instanced in the same 64 m cells as the road furniture.
// All embankments and pylons use the actual pose of their side of the fork.
export function buildMountain(c,b,signs,rnd,post,width,crowd){
 const snow=c.id==='glacier',city=c.id==='skyline',accent=snow?0xe54530:city?pink:amber;
 const lit=(s,l,y,w,h,d,col,rz=0)=>post(s,l,y,w,h,d,col,0,'',rz,true);
 const beam=(p,q,w,col,light=false)=>{
   const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
   b.add('box',col,(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,Math.hypot(dx,dy,dz)+.025,w,w,
     -Math.atan2(dz,dx),light,'',Math.atan2(dy,Math.hypot(dx,dz)));
 };
 const anchor=(s,l,y)=>{const p=pointAt(c,s,l);p.y+=y;return p;};
 const board=(s,l,y,w,h,text,col,bg='#142439',rot=Math.PI)=>{
   const p=anchor(s,l,y);
   signs.add(text,p.x,p.y,p.z,w,h,p.a+rot,bg,col);
 };
 function arch(s,h,col){
   const w=width(s)+.6;
   for(const side of [-1,1]){
     post(s,side*w,h/2-1,.75,h+2,.84,ink);
     lit(s,side*(w-.386),h*.5,.065,h-.3,.43,col);
     post(s,side*(w-.69),h-.75,2.26,.46,.7,ink,0,'',side*.78);
   }
   post(s,0,h,2*w+1,.58,.83,ink);
   lit(s,0,h-.3,w*1.65,.08,.78,col);
 }
 for(const side of [-1,1]){
   for(let t=3;t<c.length;t+=4){
     const l=side*(width(t)+.12);
     post(t,l,.67,.102,.46,.115,ink);
     lit(t,l,.9,.14,.19,.17,t%8===3?accent:city?cyan:white);
   }
   for(const [s] of c.zones){
     if(forkAt(s+6,c))continue;
     for(let j=0;j<6;j++)crowd(s+j*.86+1,side,Math.floor(rnd()*90));
   }
   for(let j=0;j<15;j++)crowd(c.length-6+j*.91,side,j);
 }
 for(const h of c.hazards){
   if(h.type==='sluice'||h.type==='boulder'||h.type==='cart'){
     const s=h.s;
     for(const d of [-1,1]){
       const l=d*(width(s)+.31);
       post(s,l,1.27,.51,2.64,.63,ink);
       for(let j=0;j<4;j++)lit(s,l,.53+j*.62,.53,.19,.65,j===3?0xff481e:amber);
     }
     for(let i=0;i<4;i++)for(const side of [-1,1]){
       const t=s-5-i*3;
       lit(t,side*(width(t)-.58),.052,.31,.044,.37,amber);
     }
     if(h.type==='cart'){
       for(const z of [-.59,.59])post(s+z,0,.05,width(s)*2,.062,.095,0x85b3bc);
     }
   }
 }
 for(const f of c.forks){
   for(const side of [-1,1]){
     // Steel chords trace the two decks. Supports stop below the net.
     for(let t=f.start;t<f.end;t+=4){
       const end=Math.min(f.end,t+4);
       for(const l of [side*1.22,side*4.52]){
         const a=anchor(t,l,-1.55),z=anchor(end,l,-1.55);
         beam(a,z,.48,ink);
         if((t-f.start)%12===0){
           beam(a,{...a,y:a.y-48},.62,snow?0x96402e:city?0x49317b:0xab7943);
         }
       }
       if(t-f.start>8&&f.end-t>10){
         const inner=side*1.06;
         lit(t,inner,1.06,.17,.51,.17,side===f.fast?amber:cyan);
       }
     }
   }
   for(const {lip,span} of f.gaps){
     // A pair of illuminated half hoops frame the far landing. No overhead bar.
     for(const side of [-1,1]){
       const x=f.fast*2.87+side*2;
       post(lip+span,x,1.47,.16,3.1,.24,ink);
       lit(lip+span,x,1.47,.13,3.05,.26,cyan);
       for(let j=0;j<3;j++){
         const s=lip+span+2+j*2.1;
         lit(s,f.fast*2.87+side*.37,.054,.17,.035,.94,cyan);
       }
     }
     board(lip-6,f.fast*5.24,1.9,1.33,.78,span+' M','#ffe796');
   }
 }
 if(snow)alpine();
 else if(city)metro();
 else gorge();

 function alpine(){
   for(const side of [-1,1]){
     for(let s=-8;s<c.length+42;s+=19){
       const p=pointAt(c,s),x=p.x+side*(58+rnd()*45),h=24+rnd()*54;
       b.add('rock',0x657c96,x,p.y-18,s,32,h,36,s);
       b.add('rock',0xe1f1ff,x,p.y+h*.41-14,s,27,h*.66,30,s);
     }
     for(let s=2;s<c.length+32;s+=5){
       if(forkAt(s,c))continue;
       const l=side*(width(s)+2.8+rnd()*3.5),ht=3+rnd()*7;
       const p=pointAt(c,s,l);
       const village=s<114||s>669&&s<793||s>1722&&s<1928||s>2310;
       if(!village){
         b.add('rock',0xe5f8ff,p.x+side*6,p.y-3.9,p.z,8.4,5.8+rnd()*2.9,6.1,s);
         b.add('cyl',0x563c35,p.x,p.y+ht*.26,p.z,.22,ht*.6,.22,0);
         for(let j=0;j<3;j++){
           const r=ht*(.25-j*.047),y=p.y+ht*(.43+j*.19);
           b.add('tree',0x20535c,p.x,y,p.z,r,ht*.56,r,s);
           b.add('tree',0xeeffff,p.x,y+.31,p.z,r*.92,ht*.53,r*.92,s);
         }
       }else if((s-2)%15===0){
         const l=side*(width(s)+5.15),col=s%2?0xb74529:0x684135;
         post(s,l,1,6.4,8.1,10,col,0,'panel');
         for(const d of [-1,1]){
           post(s,l+d*1.95,5.79,4.7,.55,11,white,0,'',-d*.4);
           post(s,l+d*1.95,6.12,4.7,.26,11,ice,0,'',-d*.4);
           for(const y of [1.2,3.72]){
             for(let k=-1;k<=1;k++){
               post(s,l+k*1.78,y,1.27,1.58,10.15,0x542e2c);
               lit(s,l+k*1.78,y,1.02,1.24,10.2,0xffc463);
               post(s,l+k*1.78,y,.079,1.23,10.25,ink);
             }
             for(const k of [-3,-1,1,3])lit(s+k,l-side*3.21,y,.13,1.21,1.06,0xffcb77);
           }
         }
         post(s,l+side*1.25,6,1.02,3.2,1.1,0x6f574a,0,'stone');
         board(s,l-side*3.34,2.51,4.6,.83,s%2?'LODGE 17':'NORTH PEAK','#ffeca4','#522b25',-side*Math.PI/2);
       }
     }
   }
   // Gondolas suspended across the ski village, clear of the launch paths.
   for(const s of [35,247,570,695,838,1167,1420,1818,2016,2353]){
     const a=anchor(s-7,23,18),z=anchor(s+7,-23,7.5);
     beam(a,z,.11,ink);
     for(const p of [a,z])beam(p,{...p,y:p.y-25},.66,0x415870);
     for(const t of [.27,.64]){
       const x=a.x+(z.x-a.x)*t,y=a.y+(z.y-a.y)*t,z0=a.z+(z.z-a.z)*t;
       b.add('box',ink,x,y-.84,z0,.14,1.7,.13);
       b.add('box',0xe63f20,x,y-2.49,z0,3.43,2.32,2.47);
       b.add('box',ice,x,y-1.34,z0,3.54,.22,2.58);
       for(const j of [-1,0,1])b.add('box',0x16334b,x+j*1.05,y-2.21,z0,.9,1.19,2.55);
     }
   }
   for(const s of [368,497,973,1095,1570,1711,2193,2300])arch(s,8.85,0xff5236);
   for(let s=1160;s<1250;s+=5){
     arch(s,6.7,ice);
     post(s,0,7.6,width(s)*2+3,1.31,6.5,0x629cca,0,'stone');
     for(const d of [-1,1])post(s,d*(width(s)+1.25),3,1.83,8,6.5,0x709fd2,0,'stone');
   }
 }
 function gorge(){
   for(const d of [-1,1]){
     for(let s=-6;s<c.length+35;s+=8){
       const p=pointAt(c,s),f=forkAt(s,c);
       const far=p.x+d*(f?f.bow+24:33+rnd()*25);
       const h=18+Math.sin(s*.025+d)*15+rnd()*6;
       for(let j=0;j<4;j++){
         b.add('rock',[0x7c3733,0xab4930,0xca7145,0xf5a449][j],far,p.y-24+j*h*.44,s,20-j*1.45,12+h*.23,15,s*.016);
       }
       if(f)continue;
       const l=d*(width(s)+6.6+rnd()*1.2);
       if(Math.sin(s*.023)*d>.1){
         post(s,l,1.1,8,15+5*rnd(),8.5,0x9a694d,0,'stone');
         for(const y of [1.2,4.4,7.6])post(s,l,y,8.45,.31,8.6,0xe69858);
         for(const y of [1.97,3.18]){
           beam(anchor(s-4,d*(width(s-4)+1.71),y),anchor(s+4,d*(width(s+4)+1.71),y),.62,0x2b6c79);
           post(s,d*(width(s)+1.71),y,.88,.88,.35,0x213849);
         }
       }else{
         const q=pointAt(c,s,l);
         b.add('rock',0xb85e37,q.x,q.y-1,q.z,4.3,3+rnd()*5,6,s);
         for(let j=0;j<6;j++)post(s,l-d*4.56,1.12,.21,2.3,.32,j%2?0x567244:0x43624a,j*.98,'',.7);
       }
     }
   }
   for(const f of c.forks){
     for(let s=f.start;s<=f.end;s+=6){
       const p=pointAt(c,s);
       b.add('box',0x078d99,p.x,p.y-22,s,92,4.4,7.4);
       for(let j=0;j<7;j++)b.add('box',j%2?0x58e6d3:0x8adfd8,p.x+Math.sin(s+j*72)*22,p.y-19.59,s,.31,.06,1+rnd()*4,0,true);
       if(s>f.start+13&&s<f.end-15){
         const l=f.fast*11;
         for(let j=-2;j<=2;j++)post(s+j,l,-6.2,.65,29,1.4,[0x6cffff,0x23a9ba,0xc1fff4][(s+j)%3],0,'panel');
         post(s,l,8.25,3,.84,7.23,0x738583);
         post(s,l,8.72,2.95,.17,7.23,0x58cbdc);
       }
     }
   }
   for(const s of [40,310,552,702,990,1089,1340,1587,1740,1910,2231,2385,2515]){
     arch(s,8,amber);
     for(const d of [-1,1]){
       const l=d*(width(s)+3.53);
       post(s,l,4.3,5.1,24,5.1,0xb6a082,0,'concrete');
       post(s,l,16.15,5.62,1.04,5.62,0xe98517);
       for(let j=0;j<6;j++)post(s,l,-1.3+3*j,5.35,.29,5.35,ink);
     }
     post(s,0,11,23,4,4.4,0x927758,0,'concrete');
     board(s-2.3,0,11,7.4,1.73,'DAM  /  '+Math.round(s/100).toString().padStart(2,'0'),'#ffe876');
   }
   for(let t=1163;t<1268;t+=6){
     arch(t,6.7,amber);
     post(t,0,7.53,width(t)*2+3,1.21,7.33,0x826348,0,'concrete');
   }
 }
 function metro(){
   for(const d of [-1,1]){
     for(let s=-9;s<c.length+76;s+=13){
       const p=pointAt(c,s),f=forkAt(s,c),open=!!f||Math.sin(s*.021+d)>.48;
       const tone=neon[Math.floor(rnd()*neon.length)];
       const l=d*(open?30+(f?.bow??0)+rnd()*12:width(s)+7.2);
       const h=8+Math.floor(rnd()*10)*3;
       const col=rnd()>.5?0x292443:0x1b3455;
       const x=p.x+l,z=p.z;
       // Distant blocks read as silhouettes. Near facades have offset lit rooms.
       const bx=x+d*(25+rnd()*19);
       b.add('box',0x322653,bx,p.y-16,s,21,70+h,19);
       b.add('box',tone,bx,p.y+19+h*.5,s,21.1,.34,19.2,0,true);
       const face=pointAt(c,s,l);
       post(s,l,h/2-33,10,h+66,11.4,col,0,'panel');
       lit(s,l,h,10.35,.26,11.8,tone);
       post(s,l,h+1,5,2,4,ink);
       for(let j=-3;j<h/3;j++){
         const y=2.8*j+1.5;
         for(let k=-1;k<=1;k++){
           const light=rnd()>.6;
           const color=light?(rnd()>.5?0xffc676:tone):0x465273;
           b.add('box',color,face.x+3*k*Math.cos(face.a),face.y+y,face.z-3*k*Math.sin(face.a),2.32,1.35,11.5,face.a,light);
           b.add('box',color,face.x-d*5*Math.cos(face.a)+3*k*Math.sin(face.a),face.y+y,face.z+d*5*Math.sin(face.a)+3*k*Math.cos(face.a),.11,1.35,2.53,face.a,light);
         }
       }
       if(open)continue;
       lit(s,l-d*5.17,h*.47,.18,h*1.06,.22,tone);
       board(s-2,l-d*5.34,4.44,5.11,1.41,messages[Math.floor(rnd()*8)],s%2?'#83ffee':'#ff9ddd','#201934',-d*1.18);
       if(s>482&&s<707){
         post(s,l-d*5,1.2,2.7,3.64,11.8,0x642253);
         for(let j=-3;j<=3;j++){
           const a=anchor(s+j*1.51,d*(width(s+j*1.51)+1.14),2.12);
           b.add('ball',j%2?pink:amber,a.x,a.y,a.z,.34,.46,.34,0,true);
         }
       }
     }
   }
   for(let s=19;s<c.length;s+=16){
     const w=width(s);
     if(forkAt(s,c))continue;
     post(s,0,-7.8,w*2+1.36,6,16.74,0x2a2750,0,'panel');
     for(const d of [-1,1])lit(s,d*(w+.74),-5,.24,.31,16.53,cyan);
   }
   for(const [from,to] of [[30,60],[803,864],[1345,1464],[1995,2075],[2690,2741]]){
     for(let s=from;s<=to;s+=6){
       const col=neon[(s-from)/6%4];
       arch(s,8.9,col);
       if(from===1345){
         post(s,0,9.9,width(s)*2+3,1.37,8.1,ink);
         for(const side of [-1,1])post(s,side*(width(s)+1.21),3.93,1.47,10.6,7.3,0x27173c,0,'panel');
       }
     }
   }
   for(const s of [418,1089,1739,1810,2599]){
     const p=pointAt(c,s);
     for(let i=0;i<5;i++){
       const x=p.x+(i-2)*12.7;
       b.add('box',0x4b3b68,x,p.y+11,s,12.48,3.13,3.4);
       b.add('box',pink,x,p.y+9.76,s,12.55,.34,3.54,0,true);
       for(let j=-3;j<=3;j++)b.add('box',cyan,x+j*1.71,p.y+11.37,s,1.43,1.38,3.48,0,true);
     }
     b.add('box',ink,p.x,p.y+8.86,s,86,.89,4.32);
     for(const k of [-1,1])b.add('box',ink,p.x+k*41,p.y-20,s,1.8,58,2);
   }
 }
}
