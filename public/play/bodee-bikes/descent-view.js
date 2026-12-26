import * as T from './vendor/three.module.min.js';
import {surface,makeWater} from './race-art.js';
import {streetWidth,stairsAt} from './descent.js';
import {pointAt} from './race-core.js';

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
 const back=wide?6:4.1,station=r.s-back/p.distanceScale;
 const edge=streetWidth(station)-.52;
 const rear=pointAt(c,station,Math.min(edge,Math.max(-edge,r.l+(cam.aspect<.85?.13:.67))));
 const target=pointAt(c,r.s+3.3,r.l*.93+r.vl*.053);
 const y=wide?3.22:2.09+(cam.aspect<.85?.2:0);
 cam.position.set(rear.x,rear.y+y+lift*.76-(r.compression||0)*.066,rear.z);
 look.set(target.x,target.y+(wide?.97:.84)+lift*.47,target.z);
 cam.fov=(wide?68:60)+(cam.aspect<.85?8:0)+rush*8;
}
const paint=[0xf9bd52,0xd45442,0x55bbc0,0x498cc2,0xfb9364,0x9eb66c,0xed8094,0x34a59b,0xffe2a0];
const trim=0xfff0cc,iron=0x253544,ink=0x113545;
const shops=['PAN DEL SOL','EL PUERTO','FLORES','ALMACÉN','BICIS','LA LUNA','CAFÉ AZUL','MIRADOR'];

// One indexed surface per finish. Sample both sides at the exact same
// stations, including the narrowing alleys and the four flights of stairs.
function pavement(c,root){
 const groups=new Map();
 function quad(key,colour,a,b,d,e){
   if(!groups.has(key))groups.set(key,{pos:[],uv:[],rgb:[],idx:[]});
   const {pos,uv,rgb,idx}=groups.get(key),n=pos.length/3;
   const tint=new T.Color(colour);
   for(const [p,h,u,v,t=1] of [a,b,d,e]){
     pos.push(p.x,p.y+h,p.z);uv.push(u/3.6,v/3.6);
     rgb.push(tint.r*t,tint.g*t,tint.b*t);
   }
   idx.push(n,n+1,n+2,n+2,n+1,n+3);
 }
 for(let i=-40;i<1420;i++){
   const s=i*.5,end=s+.5;
   const step=stairsAt(s);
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
   }else band('asphalt',0xa3a5a5,left,streetWidth,0);
   for(const side of [-1,1]){
     const edge=gap=>t=>side*(streetWidth(t)+gap);
     const corner=c.turns.find(([at,dir])=>Math.abs(s-at)<11&&dir===-side);
     const market=s>=365&&s<392, pier=s>623;
     const barrier=corner?.96:pier?.64:.51;
     const paint=corner?(Math.floor(s*1.3)%2?0xffbb27:0x192837):pier?0x1e6873:market?0xb13b39:0xd9c398;
     if(!step){
       band('asphalt',0x797375,edge(-.74),edge(0),.009,.009,1,.38);
       band('',i%10<6?0xffe5a1:0xf6f2da,edge(-.32),edge(-.22),.02);
     }
     band('concrete',paint,edge(0),edge(0),-.09,barrier,.55,1);
     band('',corner?0xffcc52:trim,edge(0),edge(.23),barrier);
     band('concrete',0xbaab93,edge(.21),edge(pier?1.1:8),.15,.15,.84,.52);
     if(!pier)band('stone',0x78665a,edge(7.8),edge(7.8),.16,-9);
   }
 }
 for(const [key,{pos,uv,rgb,idx}] of groups){
   const geo=new T.BufferGeometry();
   for(const [name,arr,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
   geo.setIndex(idx);geo.computeVertexNormals();
   root.add(new T.Mesh(geo,surface({vertexColors:true,side:T.DoubleSide,roughness:.9},key)));
 }
}

export function buildPort(c,root,b,signs,rnd){
 pavement(c,root);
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
 for(const side of [-1,1]){
   for(let n=0;n<85;n++){
     const s=n*7.6-6;
     if(s>612)break;
     const opening=s<33||s>85&&s<112||s>236&&s<270||s>421&&s<458||s>571;
     if(!opening||side===(s>400?-1:1)&&s>15)house(s,side,n);
     if(!opening&&n%2===0)house(s,side,n,true);
   }
   for(const s of [3,33,92,128,171,206,250,283,330,374,434,468,521,583,617,646,676]){
     for(let n=0;n<6;n++)crowd(s+n*.85+rnd()*.21,side,Math.floor(rnd()*90));
   }
   for(let s=2;s<=690;s+=3){
     const l=side*(streetWidth(s)+.13);
     post(s,l,.66,.092,.56,.11,iron);
     post(s,l,.91,.115,.17,.16,s%2?0xff8541:trim,0,'',0,true);
   }
 }
 // Sagging strands of cut fabric and black overhead power lines.
 for(const s of [13,19,38,98,123,181,245,274,298,326,356,365,374,383,444,466,478,527,587,612,643,689]){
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
 // The last turn opens out onto a timber pier and a working port.
 const water=new T.Mesh(new T.PlaneGeometry(480,284),makeWater(0x197984,false));
 water.rotation.x=-Math.PI/2;water.position.set(0,-.45,701);root.add(water);
 for(let i=0;i<65;i++){
   const s=570+i%12*8,x=(i%2?1:-1)*(27+rnd()*60),h=4+rnd()*23;
   add('box',paint[i%paint.length],x,h*.5-1,s,6,h+2,7,0);
 }
 for(const side of [-1,1]){
   const x=side*17;
   for(let j=0;j<6;j++)add('box',j%2?0xecd8b0:0xa53239,x,2+j*2,695,3-j*.16,2,3-j*.16,0);
   add('box',ink,x,13.4,695,3.3,.38,3.3,0);
   add('box',0xffef98,x,14.4,695,2.1,1.6,2.1,0,true);
   add('cone',0xcb472e,x,16,695,2.4,1.87,2.4,0);
   for(let i=0;i<3;i++){
     const z=713+i*17;
     add('box',0x263c53,side*(10+i*7),1.5,z,17,3.5,6,0);
     add('box',trim,side*(10+i*7)-4,4.4,z,4,2.52,5,0);
     for(let j=0;j<5;j++)add('box',paint[j+i],side*(10+i*7)+j*1.52,4,z,1.44,2.27,4.5,0);
   }
 }
}
