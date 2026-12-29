import * as T from './vendor/three.module.min.js';
import {surface,makeWater} from './race-art.js';
import {streetWidth as widthAt,stairsAt,forkAt,median} from './descent.js';
import {pointAt} from './race-core.js';
import {buildMountain} from './mountain-view.js';
import {frameChase} from './chase.js';
import {ease} from './presentation.js';
import {netY} from './wild-cup.js';

export const portTheme={sky:0x9ed3f6,top:0x2278c1,fog:0xffe5c5,sun:0xffe0b2,density:.0062,mark:0xffbe52};
const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
// Read the grade ahead, never the individual stair treads. Use the road
// behind the rider for the boom so it stays inside walls on switchbacks.
export function slopeCamera(cam,look,c,r,p,helmet=false,wide=false){
 const ahead=pointAt(c,r.s+10,r.l),grade=(ahead.y-p.y)/10;
 const rush=reduced?.matches?0:Math.max(0,Math.min(1,(r.speed-11)/17));
 const lift=Math.max(0,r.y-p.y);
 if(helmet){
   cam.fov+=rush*5;
   const yaw=p.a+(ahead.a-p.a)*.24+Math.max(-.18,Math.min(.18,r.vl*.027));
   look.set(cam.position.x+6*Math.sin(yaw),cam.position.y+6*(-.415+grade*.79+r.pitch*.28),cam.position.z+6*Math.cos(yaw));
   return;
 }
 const narrow=1-ease(.54,1.16,cam.aspect);
 const rise=p.rise??0;
 const back=wide?6:2.64+.09*rush+.22*narrow+rise*.93,station=r.s-back/p.distanceScale;
 const edge=widthAt(station,c)-.52;
 const shoulder=wide?(cam.aspect<.85?.13:.67):.96-.59*narrow;
 const rear=pointAt(c,station,Math.min(edge,Math.max(-edge,r.l+shoulder)));
 const target=pointAt(c,r.s+3.3,r.l*.93+r.vl*.053);
 const y=(wide?3.22:1.86+narrow*.32)+rise;
 cam.position.set(rear.x,rear.y+y+lift*(wide?.76:.87)-(r.compression||0)*.066,rear.z);
 look.set(target.x,target.y+.97+lift*.47+rise*.5,target.z);
 if(wide){
   cam.fov=68+(cam.aspect<.85?8:0)+rush*8;
   return;
 }
 cam.fov=59+narrow*6+rush*3;
 frameChase(cam,look,p,r.y,.845-.034*narrow,p.pitch);
}
const paint=[0xf9bd52,0xd45442,0x55bbc0,0x498cc2,0xfb9364,0x9eb66c,0xed8094,0x34a59b,0xffe2a0];
const trim=0xfff0cc,iron=0x253544,ink=0x113545;
const shops=['PAN DEL SOL','EL PUERTO','FLORES','ALMACÉN','BICIS','LA LUNA','CAFÉ AZUL','MIRADOR'];

// One indexed surface per finish. Sample both sides at the exact same
// stations, including the narrowing alleys, split lanes and stairs.
function pavement(c,root){
 const groups=new Map();
 const streetWidth=t=>widthAt(t,c);
 const nets=c.hazards.filter(h=>h.type==='net');
 const hill=c.id!=='cerro',night=c.id==='skyline',snow=c.id==='glacier';
 const stripe=night?0xff42ad:snow?0x327195:0xbb5c33;
 const pavementTint=night?0x696387:snow?0x94abb9:0xad9480;
 let cell=0;
 function quad(key,colour,a,b,d,e){
   key=cell+'|'+key;
   if(!groups.has(key))groups.set(key,{pos:[],uv:[],rgb:[],idx:[]});
   const {pos,uv,rgb,idx}=groups.get(key),n=pos.length/3;
   const tint=new T.Color(colour);
   for(const [p,h,u,v,t=1] of [a,b,d,e]){
     pos.push(p.x,p.y+h,p.z);uv.push(u/3.6,v/3.6);
     rgb.push(tint.r*t,tint.g*t,tint.b*t);
   }
   idx.push(n,n+1,n+2,n+2,n+1,n+3);
 }
 for(let i=-40;i<(c.length+35)*2;i++){
   const s=i*.5,end=s+.5;
   cell=Math.floor(s/96)*96;
   const step=stairsAt(s,c),island=forkAt(s,c);
   const net=island&&nets.find(h=>Math.abs(s+.25-h.s)<h.l/2);
   const sample=(t,off,y,v=off,dim=1)=>{
     const p=pointAt(c,t,off);
     const shade=.75+.25*Math.tanh(Math.sin(t*.29+off*.19)*4);
     return [p,y,t,v,dim*(step?.88:shade)];
   };
   function band(key,col,l,r,h,k=h,shade=1,shade2=shade){
     const v=(fn,t)=>typeof fn==='number'?fn:fn(t);
     quad(key,col,sample(s,v(l,s),h,0,shade),sample(end,v(l,end),h,0,shade),
       sample(s,v(r,s),k,v(r,s)-v(l,s)||k-h,shade2),sample(end,v(r,end),k,v(r,end)-v(l,end)||k-h,shade2));
   }
   const left=t=>-streetWidth(t);
   if(step){
     const height=pointAt(c,s).y-pointAt(c,end).y;
     const a=sample(s,left(s),.015,0),b=sample(s,streetWidth(s),.015,7);
     const d=sample(end,left(end),height+.015,0),e=sample(end,streetWidth(end),height+.015,7);
     quad('concrete',i%2?0xd0c2aa:0xbeb39e,a,d,b,e);
     quad('',0x8e755e,d,sample(end,left(end),.009,0),e,sample(end,streetWidth(end),.009,7));
     if(!(i%4))band('',0xffbc39,-.06,.06,.19);
   }else if(island){
     const edge=t=>median(island,t);
     for(const dir of [-1,1]){
       const fast=dir===island.fast;
       const inside=t=>dir*edge(t),colour=fast?0xffc52d:0x65eee6;
       const overNet=fast&&net;
       if(overNet){
         const knot=(t,x,h=0)=>sample(t,x,netY(net,t)+h,x);
         quad('',0x3d2830,knot(s,inside(s)),knot(end,inside(end)),
           knot(s,dir*streetWidth(s)),knot(end,dir*streetWidth(end)));
         // Both sets of safety ropes follow the catch surface.
         quad('',0xff772a,knot(s,inside(s),.02),knot(s+.09,inside(s),.02),
           knot(s,dir*streetWidth(s),.02),knot(s+.09,dir*streetWidth(s),.02));
         for(let j=0;j<8;j++){
           const x=inside(s)+dir*(.15+j*.46);
           quad('',0xff982e,knot(s,x,.02),knot(end,x,.02),knot(s,x+dir*.065,.02),knot(end,x+dir*.065,.02));
         }
       }else band(fast?'asphalt':'stone',fast?0x71513d:0x467d7a,inside,t=>dir*streetWidth(t),0);
       band('concrete',i%6<3?colour:ink,inside,inside,overNet?-1.42:0,.82);
       if(island.bow)band('',colour,t=>dir*(edge(t)-.09),inside,.82);
       if(!overNet)band('',colour,t=>dir*(edge(t)+.13),t=>dir*(edge(t)+.29),.035);
     }
     if(!island.bow)band('',trim,t=>-edge(t),edge,.82);
   }else band('asphalt',hill?pavementTint:s>1023&&s<1085?0x39475e:s>1320&&s<1485?0x83959c:0xa3a5a5,left,streetWidth,0);
   if(c.technical&&!step&&!island){
     // Painted into the existing road batches. Follow the same signed inside
     // offset as the physics, including where the street narrows.
     const bend=c.turns.find(([at])=>at-s<=28&&at-s>=-7);
     if(bend){
       const [at,dir]=bend,d=at-s;
       if([27,22,18,15].includes(d)){
         for(const side of [-1,1]){
           const bar=gap=>t=>side*(streetWidth(t)-gap-.62*(t-s));
           band('',0xff5826,bar(.44),bar(1.78),.04);
           band('',0xffedbe,bar(1.78),bar(1.95),.041);
         }
       }
       // Break the suggested line where a crossing train, moving gate or
       // obstacle needs a different line. The live hazard cue takes over.
       if(d<15&&!c.hazards.some(h=>!h.target&&Math.abs(h.s-s)<h.l/2+3)){
         const line=x=>t=>dir*(1.56-Math.min(1.72,.009*(at-t)**2)+x);
         const apex=Math.abs(d)<4;
         if(apex||i%4<2){
           band('',0x0e363c,line(-.19),line(.19),.025);
           band('',0x4affd3,line(-.115),line(.115),.034);
         }
         if(apex)band('',i%4<2?0x42ffce:0xe5fff4,t=>dir*(streetWidth(t)-.72),t=>dir*(streetWidth(t)-.32),.038);
       }
     }
   }
   for(const side of [-1,1]){
     const edge=gap=>t=>side*(streetWidth(t)+gap);
     const corner=c.turns.find(([at,dir])=>Math.abs(s-at)<11&&dir===-side);
     const market=s>=365&&s<392, pier=hill?!!island||night:s>2228||s>=1320&&s<1485;
     const barrier=corner?.96:pier?.64:.51;
     const paint=corner?(Math.floor(s*1.3)%2?0xffbb27:0x192837):hill?stripe:pier?0x1e6873:market?0xb13b39:0xd9c398;
     const overNet=net&&side===island.fast;
     if(!step&&!overNet){
       band('asphalt',0x797375,edge(-.74),edge(0),.009,.009,1,.38);
       band('',i%10<6?0xffe5a1:0xf6f2da,edge(-.32),edge(-.22),.02);
     }
     band('concrete',paint,edge(0),edge(0),overNet?-1.42:-.09,barrier,.55,1);
     band('',corner?0xffcc52:night?0x60fde8:snow?0xd7f6ff:trim,edge(0),edge(.23),barrier);
     band('concrete',hill?(snow?0xf2faff:night?0x25395b:0xb5795d):0xbaab93,edge(.21),edge(pier?1.1:8),.15,.15,.84,.52);
     if(!pier)band('stone',0x78665a,edge(7.8),edge(7.8),.16,-9);
   }
 }
 for(const [id,{pos,uv,rgb,idx}] of groups){
   const [start,key]=id.split('|');
   const geo=new T.BufferGeometry();
   for(const [name,arr,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
   geo.setIndex(idx);geo.computeVertexNormals();
   const mesh=new T.Mesh(geo,surface({vertexColors:true,side:T.DoubleSide,roughness:.9},key));
   mesh.userData.meters=Number(start)+32;
   root.add(mesh);
 }
}

export function buildPort(c,root,b,signs,rnd){
 pavement(c,root);
 const streetWidth=t=>widthAt(t,c),{forks}=c;
 const add=b.add,flags=[],colours=[];
 function post(s,l,y,w,h,d,col,rot=0,finish='',rz=0,lit=false){
   const p=pointAt(c,s,l);
   add('box',col,p.x,p.y+y,p.z,w,h,d,p.a+rot,lit,finish,rz);
 }
 // Terraces step down independently from the roadway. Each building has
 // its own level sills, shaded reveals, balconies and a corrugated roof.
 function house(s,side,n,far=false){
   const market=s>=314&&s<=385;
   const width=far?9:7.4,depth=far?6:5.7;
   const h=far?3+rnd()*6:3.9+Math.floor(rnd()*3)*2.78;
   const front=streetWidth(s)+(far?10:market?1.98:1.54);
   const p=pointAt(c,s,side*front),a=p.a,sn=Math.sin(a),cs=Math.cos(a);
   const wall=paint[(n*5+(side>0?1:4))%paint.length];
   const part=(x,y,z,w,ht,d,col,finish='',rz=0)=>{
     add('box',col,p.x+cs*x*side+sn*z,p.y+y,p.z-sn*x*side+cs*z,w,ht,d,a,false,finish,rz);
   };
   part(depth/2,h/2-2,0,depth,h+4,width,wall,far?'':n%3?'stucco':'panel');
   part(depth/2,h+.09,0,depth+.54,.22,width+.37,n%2?0x8c4b36:0x345161,far?'':'panel');
   for(const end of [-1,1]){
     for(let y=1.65;y<h-.55;y+=2.78){
       const z=end*(width/2+.033);
       for(const j of [1,3.6]){
         part(j,y,z,1.32,1.57,.09,trim);
         part(j,y,z+end*.056,1.15,1.39,.05,0x34576a);
         part(j,y,z+end*.085,.09,1.46,.032,trim);
       }
     }
   }
   if(far)return;
   part(-.04,h-.15,0,.16,.27,width+.14,trim);
   part(-.04,-.56,0,.15,1.7,width,0x695857,'stone');
   part(depth*.74,h+.49,1,1.45,.8,1.5,0xa5b7b0);
   const balcony=n%3===1&&h>6;
   for(let floor=0;floor*2.78+2.6<h;floor++){
     const y=1.74+floor*2.78;
     for(let j=-1;j<=1;j++){
       const z=j*2.26,door=!floor&&!j,w=door?1.6:1.32;
       part(-.044,y-(door?.39:0),z,.14,door?2.7:1.77,w+.19,trim);
       part(-.124,y-(door?.39:0),z,.026,door?2.58:1.57,w,door?0x23353b:0x284853);
       part(-.15,y+.29,z,.03,.8,w-.05,door?0x4d6264:n%2?0x638493:0x526d7e);
       part(-.17,y,z,.058,1.62,.073,trim);
       part(-.21,y-.86,z,.32,.105,w+.25,trim);
       if(j&&floor===1&&n%2)part(-.26,y-.68,z,.25,.32,1.02,0x678435);
     }
     if(balcony&&floor===1){
       part(-.42,y-1,0,1.02,.18,6.3,trim);
       for(let j=0;j<18;j++)part(-.92,y-.57,-3+j*.35,.052,.81,.052,iron);
       part(-.92,y-.14,0,.084,.1,6.2,iron);
     }
   }
   if(n%2===0||market){
     const awning=n%4?0x008077:0xdd4534;
     for(let j=-4;j<=4;j++)part(-.58,2.89,j*.64,1.25,.13,.65,j%2?trim:awning,'',side*.23);
     signs.add(shops[(n+(side>0?1:0))%shops.length],p.x-side*.24*cs,p.y+3.36,p.z+side*.24*sn,3.7,.69,a-side*Math.PI/2,'#173b44','#ffe7aa');
   }
 }
 function crowd(s,side,n){
   const l=side*(streetWidth(s)+.67+rnd()*.18),y=.16;
   const stature=.83+.23*rnd();
   const shirt=paint[n%paint.length],skin=[0x945537,0xe4a279,0xb9784d,0xf1b68a][n%4];
   const p=pointAt(c,s,l);
   for(const j of [-1,1]){
     post(s+j*.1,l,y+.36*stature,.15,.73*stature,.14,0x2b3e4b);
     const cheer=(n+side*j)%3!==0;
     post(s+j*.245,l-side*.12,y+(cheer?1.35:.93)*stature,.112,.49,.116,shirt,0,'',side*(cheer?.64:-.4));
     if(cheer)add('ball',skin,p.x-side*.24*Math.cos(p.a)+j*.245*Math.sin(p.a),p.y+y+1.59*stature,p.z+side*.24*Math.sin(p.a)+j*.245*Math.cos(p.a),.083,.11,.074,p.a);
   }
   post(s,l,y+.98*stature,.31,.64*stature,.4,shirt);
   add('ball',skin,p.x,p.y+y+1.48*stature,p.z,.154,.192,.156,p.a);
   add('ball',n%2?iron:0x5c3423,p.x,p.y+y+1.58*stature,p.z,.167,.144,.162,p.a);
   if(n%3===0)post(s,l-side*.095,y+1.64*stature,.4,.075,.34,shirt);
 }
 if(c.id!=='cerro'){
   buildMountain(c,b,signs,rnd,post,streetWidth,crowd);
 }else{
 for(const side of [-1,1]){
   for(let n=0;n<300;n++){
     const s=n*7.6-6;
     if(s>2217)break;
     if(s>=731&&s<=919||s>=1022&&s<=1086||s>=1120&&s<=1230||s>=1311&&s<=1490||s>=1749&&s<=2120)continue;
     const opening=s<33||s>85&&s<112||s>236&&s<270||s>421&&s<458||s>571&&s<607||s>1681&&s<1745||s>2177;
     if(!opening||side===(s>400?-1:1)&&s>15)house(s,side,n);
     if(!opening&&n%2===0)house(s,side,n,true);
   }
   for(const s of [3,33,92,128,171,206,250,283,330,374,434,468,521,583,630,704,860,941,1107,1243,1289,1512,1597,1694,1876,1962,2127,2188,2222,2251,2281]){
     for(let n=0;n<6;n++)crowd(s+n*.85+rnd()*.21,side,Math.floor(rnd()*90));
   }
   for(let s=2;s<=c.length+15;s+=3){
     const l=side*(streetWidth(s)+.13);
     post(s,l,.66,.092,.56,.11,iron);
     post(s,l,.91,.115,.17,.16,s%2?0xff8541:trim,0,'',0,true);
   }
 }
 // Sagging strands of cut fabric and black overhead power lines.
 for(const s of [13,19,38,98,123,181,245,274,298,326,356,365,374,383,444,466,478,527,587,637,717,807,908,1093,1243,1283,1496,1551,1599,1711,1750,1957,2031,2115,2192,2217,2248,2294]){
   const w=streetWidth(s)+.65,y=7;
   for(const side of [-1,1])post(s,side*w,y/2,.145,y,.145,iron);
   for(let j=-8;j<8;j++){
     const u=j/8,v=(j+1)/8,t=(u+v)/2,p=pointAt(c,s,t*w);
     const yy=y-.76+t*t*.76;
     add('box',iron,p.x,p.y+yy,p.z,w/8+.018,.028,.026,p.a,false,'',Math.atan(1.52*t/w));
     for(const [f,h] of [[u,0],[v,0],[t,-.6]]){
       const a=pointAt(c,s,f*w);
       flags.push(a.x,a.y+y-.76+f*f*.76+h,a.z);
     }
     const rgb=new T.Color(paint[(j+8+s)%paint.length]);
     for(let i=0;i<3;i++)colours.push(rgb.r,rgb.g,rgb.b);
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(flags,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 root.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
 // Three stone spans cover the narrow cut below the second flight.
 for(let s=278;s<=296;s+=3){
   const w=streetWidth(s);
   for(const side of [-1,1]){
     post(s,side*(w+.56),2.9,1.08,6,3.36,0xb9855b,0,'stone');
     post(s,side*(w+.01),1.01,.08,.23,2.89,0xfab939,0,'',0,true);
     post(s,side*(w-.23),5.03,1.21,.65,3.32,0xba8760,0,'stone',side*.74);
   }
   post(s,0,6.25,2*w+2.5,1.62,3.48,0xb49476,0,'stone');
   post(s,0,5.36,1.24,.065,.33,0xffdf9b,0,'',0,true);
 }
 }
 for(const [s,dir] of c.turns){
   for(let j=-1;j<=1;j++){
     const t=s-6+j*3,l=-dir*(streetWidth(t)+.17),p=pointAt(c,t,l);
     const angle=p.a+Math.PI+dir*.58;
     signs.add(dir>0?'❮ ❮ ❮':'❯ ❯ ❯',p.x,p.y+1.45,p.z,1.6,.87,angle,'#172b37','#ffce43');
   }
 }
 for(const f of c.steps){
   const t=f.s-14,p=pointAt(c,t);
   for(const side of [-1,1])post(t,side*(streetWidth(t)+.26),2.7,.18,5.4,.18,iron);
   post(t,0,5.3,2*streetWidth(t)+.58,.17,.18,iron);
   signs.add(f.name.toUpperCase(),p.x,p.y+5.26,p.z-.15,4.7,.87,p.a+Math.PI,'#114852','#ffedb3');
 }
 // Fork boards are visible before commitment. Both road paint and kerbs
 // use the same samples as keepLane. The clear side has no hopping cues.
 for(const f of forks){
   const s=f.start-12,w=streetWidth(s);
   for(const side of [-1,1]){
     const fast=side===f.fast,p=pointAt(c,s,side*2.14);
     post(s,side*(w+.31),2.5,.22,5,.22,iron);
     const plan=[...f.hops.map(t=>[t,'HOP']),...(f.gaps??(f.gap?[f.gap]:[])).map(g=>[g.lip,g.span+' M'])].sort((a,b)=>a[0]-b[0]);
     const label=f.hops.length&&plan.length===f.hops.length?f.hops.length+' × HOP':plan.map(a=>a[1]).join(' / ');
     signs.add(fast?label:'BYPASS',p.x,p.y+4.83,p.z-.11,3.94,1.02,p.a+Math.PI,
       fast?'#ffc342':'#138a8a',fast?'#251a20':'#ffffff');
     for(let i=-4;i<5;i++){
       const st=f.start+i*3;
       for(const j of [-1,1])post(st,side*2.65+j*.33,.085,.16,.052,1,fast?0xffc32f:0x8ffff2,-j*.79,'',0,true);
     }
   }
   post(s,0,4.86,2*w+.75,.31,.13,ink);
   post(f.start,0,.89,.29,1.73,.34,ink);
   post(f.start,0,1.64,.34,.3,.37,0xff6938,0,'',0,true);
   if(f.bow)continue;
   for(let x=f.start+12;x<f.end-9;x+=6){
     post(x,0,1.06,1.6,.5,4.95,0x8c4c30,0,'panel');
     for(let i=-1;i<=1;i++){
       const q=pointAt(c,x+i*1.57);
       add('ball',i===0?0x3b815d:0x688947,q.x,q.y+1.53,q.z,.93,.63,.98,q.a);
       for(const side of [-1,1])post(x+i*1.57,.71*side,1.89,.21,.21,.44,i?0xff9873:0xffdf55);
     }
   }
 }
 if(c.id!=='cerro')return;
 // Hillside gardens and the old tram line, above the covered station.
 for(const side of [-1,1]){
   for(let s=735;s<924;s+=6){
     const lane=side*(streetWidth(s)+2.4+rnd()*1.8);
     const h=3+3.7*rnd();
     post(s,lane,h*.5-1,.58,h+2,.56,0x77513d,0,'stone');
     for(let j=0;j<7;j++){
       const a=j*2.4+s,q=pointAt(c,s+Math.sin(a)*1.49,lane+Math.cos(a)*1.16);
       add('ball',[0x639148,0x347457,0x518047,0x86a64b][j%4],q.x,q.y+h-1.08+j*.31,q.z,1.58,1.32,1.54,q.a);
     }
     post(s,lane,.18,3.05,1.02,5.98,0x799249);
     for(let j=-4;j<5;j++){
       const q=pointAt(c,s+j*.68,side*(streetWidth(s+j*.68)+1.15));
       add('ball',j%2?0x51763c:0x7b9c45,q.x,q.y+.61,q.z,.69,.51,.64,q.a);
       for(let k=-1;k<=1;k++){
         add('ball',j%2?0xe55c63:0xffba37,q.x-.28*side,q.y+1.04+.11*Math.sin(j*5+k),q.z+k*.18,.14,.13,.14,q.a);
       }
     }
   }
   for(let s=936;s<1100;s+=9){
     const l=side*(streetWidth(s)+.47);
     post(s,l,3.53,.17,7.1,.17,iron);
     post(s,l*.5,6.84,Math.abs(l)+.42,.12,.12,iron);
     post(s,side*1.38,6.7,.06,.064,9.6,iron);
   }
   // Ribbed tram cars sit on the platform alongside the second island.
   for(let s=1128;s<1222;s+=16){
     const l=side*6.61,red=side>0?0xbb4334:0x157383;
     post(s,l,1.9,2.84,3.08,14.68,red,0,'panel');
     post(s,l,3.56,3.05,.29,14.92,trim);
     for(let i=-3;i<=3;i++){
       post(s+i*1.91,l-side*1.45,2.49,.16,1.32,1.68,trim);
       post(s+i*1.91,l-side*1.55,2.49,.075,1.12,1.46,ink);
       post(s+i*1.91,l-side*1.57,1.5,.12,.17,1.95,0xffbe48);
     }
     for(const k of [-1,1])post(s,l+k*.64,2.36,1.09,1.18,14.85,ink);
     post(s,l,3.9,1.4,.5,3,iron);
   }
 }
 // The tunnel is lit by a broken line of amber overhead lights.
 for(let s=1026;s<1084;s+=2){
   const w=streetWidth(s);
   for(const dir of [-1,1]){
     post(s,dir*(w+.59),3,1.12,6.6,3.65,0x536578,0,'stone');
     post(s,dir*(w+.07),1.2,.18,.1,3.2,0x44fff1,0,'',0,true);
     post(s,dir*(w-.24),5.28,1.4,.59,3.5,0x304557,0,'',dir*.79);
   }
   post(s,0,6.1,w*2+2,.98,3.8,iron);
   if(s%6===0)post(s,0,5.5,2,.13,.39,0xffd479,0,'',0,true);
 }
 // Two red suspension towers frame the exposed viaduct. Segment cables
 // between their actual world anchors, keeping a clear jump envelope.
 const strut=(a,z,col,w)=>{
   const dx=z.x-a.x,dy=z.y-a.y,dz=z.z-a.z;
   add('box',col,(a.x+z.x)/2,(a.y+z.y)/2,(a.z+z.z)/2,Math.hypot(dx,dy,dz),w,w,
     -Math.atan2(dz,dx),false,'',Math.atan2(dy,Math.hypot(dx,dz)));
 };
 for(const side of [-1,1]){
   const red=0xcd4929;
   for(const s of [1344,1464]){
     post(s,side*5.65,1,1.68,44,2.58,red,0,'panel');
     post(s,side*5.65,22.56,2,.54,2.8,trim);
     for(const y of [12,20])post(s,side*2.8,y,5.72,1.34,1.83,red);
   }
   let last;
   for(let s=1344;s<=1464;s+=4){
     const p=pointAt(c,s,side*5.65),v=(s-1404)/60;
     const a={...p,y:p.y+4+18*v*v};
     if(last)strut(last,a,iron,.27);
     strut(p,a,red,.092);
     last=a;
   }
 }
 // Extend the headland under the abutment so the old quarter sits on rock.
 for(let s=1488;s<1545;s+=6){
   const p=pointAt(c,s);
   add('box',0x816451,p.x,p.y-46,p.z,32,86,10,0,false,'stone');
   for(const side of [-1,1]){
     add('rock',s%4?0x896c59:0x745d4e,p.x+side*13,p.y-26,p.z,12,23,13,s);
     add('ball',s%4?0x627d36:0x45705b,p.x+side*13,p.y-4,p.z,6.5,4,6.3,s);
   }
 }
 // Whitewashed bell towers above the old quarter.
 for(const [s,side] of [[1502,1],[1561,-1],[1610,1]]){
   const l=side*10;
   post(s,l,5.6,5.6,18,5.5,0xffe4b9,0,'stucco');
   for(const y of [11,14.7,20.6])post(s,l,y,6.31,.59,6.25,0xcb743a);
   for(const i of [-1,1])for(const j of [-1,1])post(s+j*2.21,l+i*2.21,17.78,.82,5.71,.81,trim);
   post(s,l,19.55,.36,2,.38,iron);
   const p=pointAt(c,s,l);
   add('cone',0xf3ad42,p.x,p.y+17.4,p.z,1.51,2.93,1.51,p.a);
   add('cone',0x28878a,p.x,p.y+23.05,p.z,3.94,4.41,3.94,p.a);
 }
 // Harbor cranes, loading gantries and stacks of shipping containers.
 for(const h of c.hazards.filter(h=>h.type==='sluice')){
   const width=streetWidth(h.s);
   for(const side of [-1,1]){
     post(h.s,side*(width+.34),1.53,.5,3.18,.83,iron);
     post(h.s,side*(width+.34),3.21,.5,.34,.78,0xffc435,0,'',0,true);
     for(let i=0;i<5;i++)post(h.s,side*(width+.34),.5+i*.54,.46,.15,.87,0xffbc26);
   }
   for(let i=1;i<8;i++)post(h.s-i*2.4,0,.045,.095,.03,1.07,0xaaffee,0,'',0,true);
 }
 for(const side of [-1,1]){
   for(let s=1758;s<2120;s+=7.5){
     for(let j=0;j<2+Math.floor(2*rnd());j++){
       const lane=side*(7.4+(s>1880?1.4:0));
       const colour=[0xb94834,0x307c85,0x294469,0xdc8c38,0xf6d8a0][Math.floor(rnd()*5)];
       post(s,lane,1.26+j*2.57,3,2.53,7.39,colour,0,'panel');
       for(const k of [-1,1])post(s+k*3.54,lane,1.26+j*2.57,3.12,2.5,.09,iron);
       for(const y of [.12,2.45])post(s,lane-side*1.52,y+j*2.57,.07,.105,7.4,iron);
       const panel=pointAt(c,s,lane-side*1.51);
       for(let k=-2;k<=2;k++)add('box',colour,panel.x+k*1.3*Math.sin(panel.a),panel.y+1.26+j*2.57,
         panel.z+k*1.3*Math.cos(panel.a),.09,2.37,.086,panel.a);
       if(j===0){
         const p=pointAt(c,s,lane-side*1.62);
         signs.add(s%3?'PUERTO AZUL':'CARGA',p.x,p.y+1.34,p.z,3.38,.85,p.a-side*Math.PI/2,'#e5d1a5','#222f40');
       }
     }
   }
   for(const s of [1797,1861,1992,2068]){
     const lane=side*13;
     post(s,lane,9,2.1,32,2.1,0xe59726);
     post(s,lane*.76,23.3,23,.86,1.47,0xffaf22);
     post(s,lane*.74,24.82,23,.27,1,0xfdbc36);
     for(let j=-5;j<6;j++)post(s,lane*.74+j*2,24.1,.21,2.14,.56,0xffce47,0,'',j%2?.9:-.9);
     post(s,lane*.19,18,.089,10,.1,iron);
     post(s,lane*.19,13,1.3,1.18,.75,0xf4bc3b);
   }
 }
 // The last turn opens out onto a timber pier and a working port.
 const water=new T.Mesh(new T.PlaneGeometry(480,284),makeWater(0x197984,false));
 water.rotation.x=-Math.PI/2;water.position.set(0,-.45,c.length+26);root.add(water);
 for(let i=0;i<65;i++){
   const s=c.length-105+i%12*8,x=(i%2?1:-1)*(27+rnd()*60),h=4+rnd()*23;
   add('box',paint[i%paint.length],x,h*.5-1,s,6,h+2,7,0);
 }
 for(const side of [-1,1]){
   const x=side*17;
   for(let j=0;j<6;j++)add('box',j%2?0xecd8b0:0xa53239,x,2+j*2,c.length+20,3-j*.16,2,3-j*.16,0);
   add('box',ink,x,13.4,c.length+20,3.3,.38,3.3,0);
   add('box',0xffef98,x,14.4,c.length+20,2.1,1.6,2.1,0,true);
   add('cone',0xcb472e,x,16,c.length+20,2.4,1.87,2.4,0);
   for(let i=0;i<3;i++){
     const z=c.length+38+i*17;
     add('box',0x263c53,side*(10+i*7),1.5,z,17,3.5,6,0);
     add('box',trim,side*(10+i*7)-4,4.4,z,4,2.52,5,0);
     for(let j=0;j<5;j++)add('box',paint[j+i],side*(10+i*7)+j*1.52,4,z,1.44,2.27,4.5,0);
   }
 }
}
