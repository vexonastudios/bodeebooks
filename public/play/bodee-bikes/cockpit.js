import * as T from './vendor/three.module.min.js';

// The textures stay on the actual moving gloves, including through tricks.
let leather;
function gloveMaterial(){
 if(leather)return leather;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#37393b';ctx.fillRect(0,0,384,384);
 ctx.fillStyle='#77523a';
 ctx.beginPath();ctx.moveTo(55,76);ctx.lineTo(173,55);ctx.lineTo(326,91);ctx.lineTo(296,247);
 ctx.quadraticCurveTo(198,301,75,238);ctx.fill();
 ctx.fillStyle='#473429';ctx.fillRect(87,87,209,50);
 for(let j=0;j<4;j++){
   const x=109+j*55;
   ctx.fillStyle='#89664d';ctx.beginPath();ctx.roundRect(x-23,79,47,77,17);ctx.fill();
   ctx.fillStyle='#30231b';
   for(let i=0;i<3;i++)for(let k=0;k<2;k++)ctx.fillRect(x+i*9-11,112+13*k,5,6);
 }
 for(let j=0;j<16;j++){
   ctx.strokeStyle='#17191c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(36,277+j*6);ctx.lineTo(340,277+j*6);ctx.stroke();
 }
 function seam(points){
   ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
   ctx.setLineDash([]);ctx.strokeStyle='#231b18';ctx.lineWidth=5;ctx.stroke();
   ctx.setLineDash([7,5]);ctx.strokeStyle='#e4cd9c';ctx.lineWidth=2.4;ctx.stroke();
 }
 for(const x of [0,1])for(const k of [0,9])seam([[x?312-k:65+k,89],[x?296-k:83+k,197],[x?283-k:100+k,241],[190,265-k]]);
 for(const x of [132,246])seam([[x,151],[x,182],[x>200?235:143,216]]);
 seam([[55,289],[188,301],[314,283]]);
 ctx.fillStyle='#171f25';ctx.fillRect(156,176,71,43);
 ctx.fillStyle='#ffbc55';for(let j=0;j<3;j++){
   const x=163+j*17;ctx.beginPath();ctx.moveTo(x,208);ctx.lineTo(x+10,187);ctx.lineTo(x+21,187);ctx.lineTo(x+11,208);ctx.fill();
 }
 let seed=541;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<34000;i++){
   ctx.fillStyle=i%2?'#fff5df35':'#100d0a36';
   ctx.fillRect(rnd()*384,rnd()*384,1+2*rnd(),1.6);
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 leather=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.00027,roughness:.78});
 return leather;
}
export function finishGlove(glove){
 const hand=glove.children[0],g=hand.geometry,pos=g.attributes.position,uv=[];
 for(let i=0;i<pos.count;i++){
   uv.push(.5+pos.getX(i)*6.1,.535+pos.getZ(i)*6.5+(pos.getY(i)-.035)*1.3);
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 hand.material=gloveMaterial();
}
export function hardware(fork,tube,box,mesh,paint){
 const dark=0x1a2228,alloy=0x9da6ac;
 for(const s of [-1,1]){
   const rail=(a,b,r,c)=>tube([s*a,.15,-.021],[s*b,.15,-.021],r,c,fork);
   rail(.085,.108,.026,0x232426);
   for(let j=0;j<5;j++)rail(.076+j*.004,.078+j*.004,.0266,0x50545a);
   rail(.107,.111,.025,alloy);
   rail(.112,.119,.018,paint);
   tube([s*.193,.08,-.019],[s*.215,.141,-.019],.022,0x172129,fork);
   tube([s*.213,.14,-.019],[s*.221,.157,-.019],.0235,alloy,fork);
   for(const z of [-.036,-.006]){
     box(s*.035,.166,z,.031,.022,.034,dark,fork);
     const x=s*.035;
     tube([x,.172,z],[x,.18,z],.0081,alloy,fork);
     tube([x,.18,z],[x,.181,z],.0049,0x16232a,fork);
   }
   tube([s*.218,.184,-.021],[s*.245,.228,-.015],.012,dark,fork);
   tube([s*.24,.225,-.02],[s*.24,.233,-.02],.007,alloy,fork);
   tube([s*.241,.233,-.02],[s*.241,.235,-.02],.004,0x243134,fork);
   const brake=new T.CatmullRomCurve3([[.242,.205,.04],[.262,.213,.073],[.308,.213,.077],[.363,.213,.055]].map(([x,y,z])=>new T.Vector3(s*x,y,z)));
   mesh(new T.TubeGeometry(brake,10,.008,7,false),0xb4bfc5,0,0,0,1,1,1,fork);
 }
 // Brass bell, plastic striker and the clamp on the swept tube.
 const bellX=.213;
 tube([bellX,.141,-.018],[bellX,.19,.005],.013,dark,fork);
 tube([bellX,.188,.006],[bellX,.193,.006],.034,0x584226,fork);
 mesh(new T.SphereGeometry(1,16,9,0,Math.PI*2,0,Math.PI/2),0xe6a944,bellX,.193,.006,.034,.023,.034,fork);
 tube([bellX,.212,.006],[bellX,.218,.006],.006,0x513e29,fork);
 box(.187,.188,-.021,.018,.008,.043,dark,fork);
}
