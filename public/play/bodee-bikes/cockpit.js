import * as T from './vendor/three.module.min.js';

// The textures stay on the actual moving gloves, including through tricks.
const leathers=new Map();
function gloveMaterial(color){
 if(leathers.has(color))return leathers.get(color);
 const dye=color?'#'+color.toString(16).padStart(6,'0'):null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=dye||'#141f26';ctx.fillRect(0,0,384,384);
 ctx.fillStyle=dye||'#243943';
 ctx.beginPath();ctx.moveTo(55,76);ctx.lineTo(173,55);ctx.lineTo(326,91);ctx.lineTo(296,247);
 ctx.quadraticCurveTo(198,301,75,238);ctx.fill();
 ctx.fillStyle='#0d191e';ctx.fillRect(87,87,209,50);
 for(let j=0;j<4;j++){
   const x=109+j*55;
   ctx.fillStyle=dye?'#293a49':'#42515a';ctx.beginPath();ctx.roundRect(x-23,79,47,77,17);ctx.fill();
   ctx.fillStyle='#121a22';
   for(let i=0;i<3;i++)for(let k=0;k<2;k++)ctx.fillRect(x+i*9-11,112+13*k,5,6);
 }
 for(let j=0;j<16;j++){
   ctx.strokeStyle='#17191c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(36,277+j*6);ctx.lineTo(340,277+j*6);ctx.stroke();
 }
 function seam(points){
   ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
   ctx.setLineDash([]);ctx.strokeStyle='#10171d';ctx.lineWidth=5;ctx.stroke();
   ctx.setLineDash([7,5]);ctx.strokeStyle='#c6d5d6';ctx.lineWidth=2.4;ctx.stroke();
 }
 for(const x of [0,1])for(const k of [0,9])seam([[x?312-k:65+k,89],[x?296-k:83+k,197],[x?283-k:100+k,241],[190,265-k]]);
 for(const x of [132,246])seam([[x,151],[x,182],[x>200?235:143,216]]);
 seam([[55,289],[188,301],[314,283]]);
 ctx.fillStyle='#171f25';ctx.fillRect(156,176,71,43);
 ctx.fillStyle='#66e9bc';for(let j=0;j<3;j++){
   const x=163+j*17;ctx.beginPath();ctx.moveTo(x,208);ctx.lineTo(x+10,187);ctx.lineTo(x+21,187);ctx.lineTo(x+11,208);ctx.fill();
 }
 // Knuckle vents and a diagonal, double-stitched wrist strap.
 ctx.save();ctx.translate(190,266);ctx.rotate(-.09);
 ctx.fillStyle='#111b20';ctx.fillRect(-104,-24,208,46);
 ctx.fillStyle=dye||'#3ec798';ctx.fillRect(-101,-21,202,5);
 ctx.fillStyle='#edf7ea';ctx.font='italic 900 25px Arial';ctx.textAlign='center';ctx.rotate(Math.PI);ctx.fillText('BODEE',0,6);
 ctx.restore();
 for(let y=150;y<246;y+=8)for(let x=121;x<262;x+=11){
   if(Math.abs(x-194)<41&&y>168&&y<226)continue;
   ctx.fillStyle='#0e171c';ctx.fillRect(x+(y%16<8?0:4),y,4,3);
 }
 let seed=541;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<19000;i++){
   ctx.fillStyle=i%2?'#fff5df35':'#100d0a36';
   ctx.fillRect(rnd()*384,rnd()*384,1+2*rnd(),1.6);
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const leather=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.00027,roughness:.78});
 leathers.set(color,leather);
 return leather;
}
export function finishGlove(glove,color,mirrored=false){
 const hand=glove.children[0],g=hand.geometry;
 hand.material=gloveMaterial(color);
 if(g.userData.gloveUV)return;
 const pos=g.attributes.position,uv=[];
 for(let i=0;i<pos.count;i++){
   // Mirror the print back on the right hand so both wrist labels read forward.
   uv.push(.5+pos.getX(i)*(mirrored?-6.1:6.1),.535+pos.getZ(i)*6.5+(pos.getY(i)-.035)*1.3);
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.userData.gloveUV=true;
}
export function hardware(fork,tube,box,mesh,paint){
 const dark=0x1a2228,alloy=0x9da6ac;
 // Forged stem faceplate, split seam and inset hex heads. The three
 // enamel stripes sit on the clamp so they follow the fork through spins.
 box(0,.151,-.021,.118,.048,.082,0x26313a,fork);
 box(0,.165,-.021,.114,.023,.08,0x4a565e,fork);
 for(let j=-1;j<=1;j++){
   const x=j*.012;
   tube([x-.006,.178,-.033],[x+.006,.178,-.009],.0043,j===0?0xe5eee7:paint,fork);
 }
 tube([0,.086,-.070],[0,.121,-.070],.037,0x19232b,fork);
 tube([0,.121,-.070],[0,.125,-.070],.032,paint,fork);
 tube([0,.125,-.070],[0,.128,-.070],.029,0x2b333d,fork);
 tube([0,.128,-.070],[0,.133,-.070],.012,alloy,fork);
 tube([0,.133,-.070],[0,.134,-.070],.007,0x151718,fork);
 for(const s of [-1,1]){
   const rail=(a,b,r,c)=>tube([s*a,.15,-.021],[s*b,.15,-.021],r,c,fork);
   rail(.085,.108,.026,0x232426);
   for(let j=0;j<5;j++)rail(.076+j*.004,.078+j*.004,.0266,0x50545a);
   rail(.107,.111,.025,alloy);
   rail(.112,.119,.018,paint);
   tube([s*.253,.205,-.021],[s*.263,.205,-.023],.032,0x10191e,fork);
   tube([s*.254,.205,-.021],[s*.257,.205,-.022],.033,paint,fork);
   tube([s*.382,.205,-.044],[s*.397,.205,-.047],.03,0x101a21,fork);
   for(let i=0;i<3;i++)tube([s*(.381+.005*i),.205,-.044-i*.001],[s*(.383+.005*i),.205,-.044-i*.001],.0308,0x606b6b,fork);
   tube([s*.261,.189,.056],[s*.217,.18,.084],.010,0x63747b,fork);
   tube([s*.224,.184,.079],[s*.21,.18,.088],.0115,alloy,fork);
   tube([s*.193,.08,-.019],[s*.215,.141,-.019],.022,0x172129,fork);
   tube([s*.213,.14,-.019],[s*.221,.157,-.019],.0235,alloy,fork);
   for(const z of [-.036,-.006]){
     box(s*.035,.166,z,.031,.022,.034,dark,fork);
     const x=s*.035;
     tube([x,.172,z],[x,.184,z],.0081,alloy,fork);
     tube([x,.18,z],[x,.185,z],.0049,0x16232a,fork);
   }
   tube([s*.218,.184,-.021],[s*.245,.228,-.015],.012,dark,fork);
   tube([s*.24,.225,-.02],[s*.24,.233,-.02],.007,alloy,fork);
   tube([s*.241,.233,-.02],[s*.241,.235,-.02],.004,0x243134,fork);
   const brake=new T.CatmullRomCurve3([[.242,.205,.04],[.262,.213,.073],[.308,.213,.077],[.363,.213,.055]].map(([x,y,z])=>new T.Vector3(s*x,y,z)));
   mesh(new T.TubeGeometry(brake,10,.008,7,false),0x748389,0,0,0,1,1,1,fork);
 }
 // Brass bell, plastic striker and the clamp on the swept tube.
 const bellX=.213;
 tube([bellX,.141,-.018],[bellX,.19,.005],.013,dark,fork);
 tube([bellX,.188,.006],[bellX,.193,.006],.034,0x584226,fork);
 mesh(new T.SphereGeometry(1,16,9,0,Math.PI*2,0,Math.PI/2),0xe6a944,bellX,.193,.006,.034,.023,.034,fork);
 tube([bellX,.212,.006],[bellX,.218,.006],.006,0x513e29,fork);
 box(.187,.188,-.021,.018,.008,.043,dark,fork);
}
