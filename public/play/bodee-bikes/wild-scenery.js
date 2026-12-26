import {pointAt} from './race-core.js';
import {netY} from './wild-cup.js';

export const wildThemes={
 canyon:{sky:0xffcf85,top:0x3f9bbb,fog:0xf0b078,sun:0xffddab,mark:0xffe085,road:0xdaa371,alt:0xefbe85,finish:'trail',density:.009},
 crane:{sky:0xffc294,top:0x5969ae,fog:0xe6a393,sun:0xffd5aa,mark:0xffd23c,road:0x91919c,alt:0xb2a49e,finish:'concrete',density:.008},
 reef:{sky:0x0576a2,top:0x0dcace,fog:0x056488,night:true,sun:0xa8ffff,fill:0x98fff7,mark:0x5bffff,road:0x55809a,alt:0x47667d,finish:'panel',density:.017},
 magma:{sky:0x79252a,top:0x200e27,fog:0x812632,night:true,sun:0xffb66d,fill:0xffacab,mark:0xff9a31,road:0x716471,alt:0x94756a,finish:'asphalt',density:.014}
};
const iron=0x1a2636,amber=0xffac23;
export function buildWild(c,root,b,signs,strip,rnd){
 const th=wildThemes[c.id],edge=c.half,limit=c.length+27;
 // Local u points left, y points up, s measures distance along the route.
 function put(s,u,y,w,h,d,color,kind='box',lit=false,tilt=0,finish=''){
   const p=pointAt(c,s,u);
   b.add(kind,color,p.x,p.y+y,p.z,w,h,d,p.a,lit,finish,tilt);
 }
 function label(s,u,y,text,w=4.4){
   const p=pointAt(c,s,u);
   signs.add(text,p.x,p.y+y,p.z,w,w*.22,p.a+Math.PI,'#102031',c.accent);
 }
 function beam(s,u,y,v,z,r,col,lit=false){
   put(s,(u+v)/2,(y+z)/2,Math.hypot(v-u,z-y)+.06,r,r,col,'box',lit,Math.atan2(z-y,v-u));
 }
 // Split the actual riding surface at each takeoff. No road remains under
 // the depressed net, whose geometry samples the same curve as the tyres.
 const deck=(a,z,x=0,w=12)=>strip(root,c,a,z,x,w,.006,th.road,th.alt,th.finish);
 let start=-24;
 for(const h of c.hazards.filter(h=>h.type==='net')){
   const side=Math.sign(h.x),a=h.s-h.l/2,z=h.s+h.l/2;
   deck(start,a);deck(a,z,-side*3.85,4.3);
   strip(root,c,a,z,h.x,h.w,0,0x242530,0x53352a,undefined,h);
   for(let i=-4;i<=4;i++)strip(root,c,a,z,h.x+i*.9,.052,.025,0xee772c,0xff9823,undefined,h);
   for(let i=1;i<=12;i++){
     const s=a+h.l*i/12;
     put(s,h.x,netY(h,s)+.044,h.w,.034,.063,0xff743b,'box',true);
   }
   for(let i=0;i<12;i++)put(z+.2,h.x+(i-5.5)*h.w/12,.04,h.w/12,.05,.42,i%2?amber:iron);
   const launch=c.hazards.find(r=>r.type==='ramp'&&r.s===a);
   if(launch.precision){
     const middle=-side*.48;
     for(let i=0;i<9;i++){
       put(a-i*.77,middle,.061,2.19,.055,.34,i%2?0xe74424:iron,'box',true);
     }
     label(a-9,-side*6.96,2.23,'SIDE DECK',2.2);
     put(a-9,-side*6.96,.91,.11,1.94,.11,iron);
   }
   for(const sign of [-1,1]){
     const u=launch.x+sign*(launch.w/2-.17);
     for(let i=0;i<6;i++)put(a-8.5-i*.79,u,.06,.24,.052,.51,amber,'box',true);
   }
   start=z;
 }
 deck(start,limit);
 for(const side of [-1,1]){
   strip(root,c,-20,limit,side*6.25,.5,-.06,iron,iron);
   strip(root,c,-20,limit,side*5.86,.136,.045,th.mark,th.mark);
   for(let s=-12;s<limit;s+=3){
     const p=pointAt(c,s);
     put(s,side*6.22,.55,.14,1.2,.14,iron);
     put(s,side*6.22,1.14,.17,.1,.19,th.mark,'box',true);
     put(s,side*6.22,.82,.125,.14,3.12*p.distanceScale,c.id==='canyon'?0x744227:iron);
     if(c.id!=='canyon')put(s,side*6.22,.54,.07,.065,3*p.distanceScale,th.mark,'box',true);
   }
   for(let s=9;s<limit;s+=9){
     const turn=pointAt(c,s+8).a-pointAt(c,s-7).a;
     if(Math.abs(turn)<.22||Math.sign(turn)===side)continue;
     const x=side*6.49;
     put(s,x,1.66,1.12,1.08,.13,iron);
     for(const k of [-1,1])beam(s-.12,x+side*.23,1.66+k*.36,x-side*.24,1.66,.15,th.mark,true);
   }
 }
 for(const h of c.hazards){
   const title={boulder:'ROCKFALL',sluice:'FIND THE GAP',cart:c.id==='magma'?'ORE CARTS':'FREIGHT'}[h.type];
   if(!title)continue;
   const s=h.s-8.5;
   for(let i=-4;i<=4;i++)put(h.s,i*1.26,.045,.7,.055,.18,th.mark,'box',true);
   label(s,7.22,2.23,title,2.85);
   put(s,7.22,.95,.13,1.98,.13,iron);
 }
 label(16,-8.2,3.24,c.title.toUpperCase(),4.25);
 put(16,-8.2,1.44,.22,3.1,.22,iron);
 const props={c,b,put,beam,rnd,limit,th,label};
 if(c.id==='canyon')canyon(props);
 if(c.id==='crane')skyline(props);
 if(c.id==='reef')aquarium(props);
 if(c.id==='magma')mine(props);
}

function canyon({put,beam,rnd,limit}){
 for(const side of [-1,1]){
   for(let s=-15;s<limit;s+=7){
     // Flared sandstone stacks and pale sediment bands.
     const bank=13+rnd()*4,ht=5+rnd()*16;
     put(s,side*bank,-2,8,5,8,0xbb6034,'rock');
     for(let j=0;j<4;j++){
       const width=4.7-j*.53+rnd()*.55;
       put(s,side*bank,ht*(.12+.24*j),width,ht*.28,6.2-j*.62,[0x9f4627,0xce6735,0xa34226,0xe07b3e][j],'cyl');
       put(s,side*bank,ht*(.235+.24*j),width+.19,.32,6.4-j*.62,0xffad61,'cyl');
     }
     put(s,side*(35+15*rnd()),4,13,17+rnd()*23,15,0xbc5834,'rock');
     put(s,side*9,-.66,3.1,1.2,6,0xd88740,'rock');
     const x=side*(7.9+rnd()*.8);
     put(s,x,1.13,.21,2.65,.21,0x487252,'cyl');
     for(const n of [-1,1]){
       const y=.58+rnd();
       beam(s,x,y,x+n*.54,y+.21,.23,0x438150);
       put(s,x+n*.54,y+.56,.13,.87,.13,0x4d8a55,'cyl');
       put(s,x+n*.54,y+1.03,.13,.11,.13,0xff6042,'rock');
     }
   }
 }
 for(const s of [32,122,220,308,397]){
   for(const sign of [-1,1]){
     put(s,sign*10,3.4,3.1,8,3.5,0xa9482c,'rock');
     put(s,sign*7,8.6,4.4,3.5,3.9,0xd66a31,'rock',false,-sign*.45);
   }
   put(s,0,10.5,8.9,3.6,3.4,0xb84a24,'rock');
   put(s,0,13.1,7.8,1.5,3.65,0xf79e50,'rock');
 }
}

function skyline({c,b,put,beam,rnd,limit}){
 for(const side of [-1,1]){
   for(let s=-16;s<limit;s+=11){
     const x=side*(15+rnd()*7),top=-7+rnd()*17;
     put(s,x,top-27,13,54,12,0x514b65);
     put(s,x,top,13.4,.42,12.5,0xdab295);
     put(s,x,top+1.3,6,2.5,4,0x998689,'box',false,0,'panel');
     put(s,x,top+4,.1,6,.1,iron);
     put(s,x,top+7,.18,.18,.18,0xff3e00,'ball',true);
     // Recessed glazing, bright penthouses and vertical mullions on the
     // street and cross-street faces of the closer roof blocks.
     for(let i=1;i<=6;i++){
       const lit=(i*13+s*7)%5===1;
       put(s,x-side*6.56,top-i*2.7,.14,1.48,10.6,lit?0xffbd7c:0x354970,'box',lit);
       const p=pointAt(c,s,x);
       b.add('box',lit?0xffcd8e:0x39547c,p.x-6.03*Math.sin(p.a),p.y+top-i*2.7,p.z-6.03*Math.cos(p.a),11.52,1.63,.13,p.a,lit);
     }
     for(let i=-2;i<=2;i++){
       const p=pointAt(c,s,x),dx=-6.16*side,dz=i*2.2;
       b.add('box',0xb3a6a3,p.x+dx*Math.cos(p.a)+dz*Math.sin(p.a),p.y+top-8.5,p.z-dx*Math.sin(p.a)+dz*Math.cos(p.a),1,17,.17,p.a);
       b.add('box',0x807288,p.x+dz*Math.cos(p.a)-6.16*Math.sin(p.a),p.y+top-8.5,p.z-dz*Math.sin(p.a)-6.16*Math.cos(p.a),.19,17,.24,p.a);
     }
   }
   // Keep distant towers off the entire winding playable envelope.
   for(let s=-16;s<limit+60;s+=9){
     const top=5+rnd()*50,x=side*(69+rnd()*36);
     put(s,x,top-45,14,90,13,0x453c60);
     for(let i=0;i<17;i++)put(s,x,top-i*3-1.5,14.12,1.1,13.15,i%3?0x596083:0xf8ba69,'box',i%3===0);
   }
 }
 for(let n=0;n<6;n++){
   const s=35+n*81,x=(n%2?1:-1)*9.3;
   for(const off of [-.79,.79])put(s,x+off,-2,.3,31,.42,amber);
   for(let i=-6;i<14;i+=2)beam(s,x-.79,i,x+.79,i+2,.23,amber);
   put(s,0,12.8,31,.46,1.6,amber);
   put(s,0,14.3,31,.27,.53,amber);
   for(let i=-15;i<15;i+=2)beam(s,i,12.9,i+1.99,14.3,.17,amber);
   put(s,x,15,.4,6,.4,amber);
   for(const k of [-1,1])beam(s,x,18,14.9*k,14.3,.083,iron);
   put(s,x*1.4,12,3,1.8,2.2,0x42465b);
   put(s,-x*.34,9.98,.1,5.6,.1,iron);
   put(s,-x*.34,7.09,.28,.42,.32,amber,'rock');
   put(s,x,11.7,2.7,2.1,2.6,0xffb13a);
   put(s,x,11.86,2.4,1.15,2.72,0x193348);
 }
}

function aquarium({put,beam,rnd,limit}){
 // Circular pressure ribs and luminous glass seams trace the route.
 for(let s=-12;s<limit;s+=9){
   for(let i=0;i<16;i++){
     const a=Math.PI*i/16,b=a+Math.PI/16;
     beam(s,7.4*Math.cos(a),7.45*Math.sin(a),7.4*Math.cos(b),7.45*Math.sin(b),.39,0x163452);
     beam(s-.24,7.4*Math.cos(a),7.45*Math.sin(a),7.4*Math.cos(b),7.45*Math.sin(b),.073,i%4?0x2496bc:0x7affff,true);
   }
 }
 for(const side of [-1,1]){
   for(let s=-18;s<limit;s+=5){
     const x=side*(9+rnd()*3);
     for(let i=0;i<3;i++){
       const u=side*(10+rnd()*4),h=.3+rnd()*2.1,col=i%2?0x27b6bd:0xf25f6b;
       beam(s,u,-.3,u,h,.26,col);
       for(const sign of [-1,1]){
         beam(s,u,h*.62,u+sign*.64,h+.4,.16,col);
         beam(s,u+sign*.64,h+.4,u+sign*.64,h+.9,.14,col);
       }
     }
     put(s,x,-1.42,5,2,5.9,0x114973,'rock');
     for(let i=-3;i<=3;i++){
       put(s,x+i*.33,.35,.2,1.8+rnd()*3,.18,i%2?0x16b7aa:0xe4678a,'cone',false,i*.18);
       put(s,x+i*.42,1+rnd()*8,.06,.06,.06,0x8cfdef,'rock',true);
     }
   }
   for(let s=12;s<limit;s+=19){
     const x=side*(10.6+rnd()*4),y=3+rnd()*5;
     put(s,x,y,1.22,.87,1.12,0xfc7ec8,'ball',true);
     put(s,x,y-.23,1.48,.32,1.26,0xc742b3,'ball');
     for(let i=-2;i<=2;i++)beam(s,x+i*.39,y-.3,x+i*.39+.36,y-1.4-rnd(),.07,0xff8dd9,true);
     for(let j=0;j<6;j++){
       const v=side*(10+rnd()*11),h=1+rnd()*6;
       put(s+j,v,h,.81,.29,.2,0xffbb48,'rock',true);
       put(s+j,v+.77,h,.23,.52,.13,0xff8050,'cone',true,1.57);
       put(s+j,v-.37,h+.03,.06,.06,.24,iron,'rock');
     }
   }
 }
}

function mine({put,beam,rnd,limit}){
 for(let s=-12;s<limit;s+=6){
   put(s,0,14,18,5.2,8.3,0x2d1c39,'rock');
   for(const side of [-1,1]){
     const x=side*(11.9+rnd()*2);
     put(s,x,4,5.2,12,7.4,0x3d2030,'rock');
     put(s,side*9,-1.05,5,.61,8,0xfb4010,'rock',true);
     for(let j=0;j<7;j++){
       const v=side*(7.15+rnd()*3.41);
       put(s,v,-.34,.15,.13,.82,0xffbc12,'rock',true);
       put(s,v,rnd()*5,.035,.083,.035,0xff9818,'box',true);
       put(s,v,9,.52,1.8+rnd()*3,.62,0x5c2e3e,'cone',false,Math.PI);
     }
     for(let i=-1;i<=1;i++){
       const k=side*(8.3+rnd()*.45);
       put(s,k,.66,.24,1.59+rnd(),.38,i?0xb42b34:0xff8b21,'rock',!i,i*.36);
     }
     if(s%24===0){
       put(s,side*9.1,3.47,1.5,8,1.1,0xff591e,'box',true);
       put(s,side*9.1,3.39,.51,8.6,1.16,0xffbe27,'box',true);
     }
   }
 }
 for(let s=6;s<limit;s+=12){
   for(const side of [-1,1]){
     const x=side*6.95;
     put(s,x,3.8,.64,8,.77,0x39292d);
     beam(s,x,4,side*4.25,7.1,.49,0x674236);
     for(const y of [1.55,5.7])put(s,x,y,.8,.27,.86,amber);
     put(s,side*5.5,5.79,.66,.32,.76,0xff972b,'box',true);
   }
   put(s,0,7.28,15,.54,.91,0x6c4131);
   put(s,0,6.98,5,.065,.41,0xff8424,'box',true);
 }
}
