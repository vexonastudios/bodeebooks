import * as T from './vendor/three.module.min.js';

// The same display atlas supplies two depths per property. Each bay looks
// into a continuous room, so shelves move behind the mullions as you ride by.
function displays(){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
 const g=canvas.getContext('2d');
 let seed=1903;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function rect(col,...a){g.fillStyle=col;g.fillRect(...a)}
 function oval(col,x,y,r,h=r,a=0){
   g.fillStyle=col;g.beginPath();g.ellipse(x,y,r,h,a,0,Math.PI*2);g.fill();
 }
 function glow(x,y,r,col){
   const light=g.createRadialGradient(x,y,0,x,y,r);
   light.addColorStop(0,col);light.addColorStop(1,'#ff952600');rect(light,x-r,y-r,r*2,r*2);
 }
 function type(str,x,y,px,color='#ffe4b0'){
   g.font='bold '+px+'px Georgia';g.fillStyle=color;g.textAlign='center';g.fillText(str,x,y,177);
 }
 function stock(shop,x,y,size){
   const c=['#d65827','#ce9e47','#42716a','#8b351d','#e9ca78','#486443','#f48629'][Math.floor(rand()*7)];
   if(shop===1){
     oval('#773517',x,y-2,size*.69,size*.42);
     oval(rand()<.5?'#f2b254':'#d48527',x,y-5,size*.67,size*.39);
     for(let j=-1;j<=1;j++)oval('#ffdda5',x+j*size*.28,y-6,1,size*.28,.63);
   }else if(shop===3){
     for(let i=-2;i<=2;i++)oval(i%2?'#729445':'#384c2a',x+i*size*.44,y-size*1.52,size*.32,size*.85,i*.6);
     rect('#bc622c',x-size*.59,y-size,size*1.18,size);rect('#f89c53',x-size*.67,y-size,size*1.34,3);
   }else{
     const h=size*(.97+rand());
     rect('#150f0c',x-size*.53,y-h,size*1.12,h+2);rect(c,x-size*.5,y-h,size,h);
     rect('#ffcf8590',x-size*.43,y-h,2,h);rect('#ffe9bc',x-size*.38,y-h*.74,size*.81,h*.29);
     rect('#713815',x-size*.28,y-h*.61,size*.65,1);
   }
 }
 for(let shop=0;shop<4;shop++){
   g.save();g.translate(0,shop*256);g.beginPath();g.rect(0,0,1536,256);g.clip();
   rect(['#433327','#602e18','#573622','#39351c'][shop],0,0,768,256);
   for(let x=0;x<768;x+=8)rect('#23170e77',x,0,1,256);
   for(let x=0;x<768;x+=192){
     rect('#291b13',x,40,190,202);rect('#875526',x+3,40,4,195);
     for(let y=83;y<240;y+=38){
       rect('#955633',x+3,y,184,6);rect('#fec373',x+3,y,184,1);
       rect('#2d150c',x+5,y+6,180,6);
       for(let i=0;i<13;i++)stock(shop,x+15+13*i,y-1,7+rand()*5);
     }
     glow(x+96,59,114,'#ffa333bc');
   }
   rect('#261712',273,26,222,107);rect('#c28244',278,30,212,98);rect('#19282a',281,33,206,92);
   type(['Casa Luna','Pan Dulce','Mercado','Las Palmas'][shop],384,67,26);
   type(['C A F É','P A N A D E R Í A','F R U T A S','F L O R E S'][shop],384,88,13);
   type(['coffee    •    tea','conchas     3','oranges    •    limes','fresh cut daily'][shop],384,111,13);
   g.translate(768,0);
   // Glass pastry cases, produce crates and flower stands.
   for(let x=0;x<768;x+=256){
     if(x===256){
       // Keep a clear sightline past the entrance to the menu and register.
       rect('#351d13',x+6,183,55,76);rect('#f5b26e',x+4,181,61,4);
       rect('#1f2422',x+25,158,12,24);rect('#1d1917',x+9,141,47,29);
       rect('#6b8581',x+12,144,41,21);
       for(let i=0;i<4;i++)stock(3,x+206+i*13,211,24+rand()*15);
       rect('#77432e',x+189,192,67,70);rect('#dca865',x+185,192,71,6);
       continue;
     }
     rect('#361e15',x+5,174,237,82);
     for(let i=9;i<242;i+=9)rect('#804521',x+i,181,7,75);
     rect('#e0a359',x,173,247,6);rect('#392015',x,180,248,4);
     if(shop===2&&x===0){
       for(let j=0;j<3;j++){
         const X=x+j*81+6;
         for(let row=0;row<3;row++)for(let i=0;i<5;i++){
           const u=X+11+i*14+rand()*3,v=166-row*10+rand()*4;
           oval(['#ee8415','#b44116','#739332'][j],u,v,8);oval('#ffeeb575',u-3,v-3,2);
         }
         rect('#bc743e',X,163,78,10);rect('#eed99c',X+24,161,32,13);
         type(['CITRUS','APPLES','LIMES'][j],X+40,170,7,'#46240a');
       }
     }else{
       for(let i=0;i<9;i++)stock(shop===2?3:shop,x+15+i*26,173,13+rand()*10);
       if(shop===1){
         rect('#cdf7ff26',x+5,120,237,53);rect('#fff1ac',x+5,120,237,3);
         for(const u of [5,120,238])rect('#ffdfa7',x+u,120,2,54);
         for(let i=0;i<9;i++)stock(shop,x+15+i*26,119,17);
       }
     }
     const u=x+60+rand()*125;
     rect('#1b110e',u,0,2,47);oval('#7f3c14',u,49,23,13);
     rect('#45210c',u-24,49,48,5);oval('#fff9cf',u,55,19,5);
     glow(u,60,53,'#ffcf51da');glow(u,162,104,'#ffb33d46');
   }
   g.restore();
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 return tex;
}

export function shopWindows(parent,probe,night){
 const pos=[],uv=[],normals=[],indices=[];
 function add(x,z,a,shop,bay){
   const s=Math.sin(a),c=Math.cos(a),k=pos.length/3;
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     pos.push(x+1.26*u*c+.063*s,1.69+1.52*v,z-1.26*u*s+.063*c);
     normals.push(s,0,c);uv.push((bay+2.5+u*.48)/5,shop+.5+v*.495);
   }
   indices.push(k,k+1,k+2,k,k+2,k+3);
 }
 function flush(){
   const geo=new T.BufferGeometry();
   for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['normal',normals,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
   geo.setIndex(indices);
   const material=new T.ShaderMaterial({
     uniforms:{atlas:{value:displays()},probe,night},
     vertexShader:`
       varying vec3 ray,wall;varying vec2 windowUV;
       void main(){
         ray=position-cameraPosition;wall=normal;windowUV=uv;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
     fragmentShader:`
       uniform sampler2D atlas;
       uniform samplerCube probe;
       uniform float night;
       varying vec3 ray,wall;varying vec2 windowUV;
       vec4 displayAt(vec2 coord,float layer){
         vec2 st=vec2(fract(coord.x)*.492+.004+.5*layer,
           1.-.25*(floor(windowUV.y)+1.-clamp(coord.y,.015,.985)));
         return texture2D(atlas,st);
       }
       void main(){
         vec3 eye=normalize(ray);
         float facing=max(.06,-dot(eye,wall));
         vec2 slope=vec2(dot(eye,vec3(wall.z,0.,-wall.x)),eye.y)/facing;
         vec2 pane=vec2(windowUV.x,fract(windowUV.y));
         vec2 stepUV=slope/vec2(13.1,3.04);
         vec2 back=pane+stepUV*2.45;
         vec3 room=displayAt(back,0.).rgb*.74;
         if(back.y>1.||back.y<0.)room=mix(room,vec3(.10,.048,.019),.78);
         vec2 mid=pane+stepUV*.67;
         vec4 counter=displayAt(mid,1.);
         room=mix(room,counter.rgb,counter.a*step(0.,mid.y)*step(mid.y,1.));
         vec3 sky=textureCube(probe,reflect(eye,wall),1.).rgb;
         float fresnel=pow(1.-facing,3.);
         vec3 light=room*mix(.74,1.07,night)+sky*(.134+.43*fresnel)*(1.-.82*night);
         gl_FragColor=vec4(mix(light,vec3(.32,.42,.54)*(1.-night*.91),smoothstep(34.,122.,length(ray))),1.);
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
       }`
   });
   parent.add(new T.Mesh(geo,material));
 }
 return {add,flush};
}
