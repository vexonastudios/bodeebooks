import {addTouchIcons,addMenuIcons} from './touch-icons.js';
import {tagGrid,cityLimit,cityEdge,jamRun,jamStep,jamInput,firstLine,exitPipe,JamTape,games} from './contest.js';
import {moves} from './free-pose.js';
import {parkLane as lane} from './roster.js';
import {makeChase} from './chase.js';
import {shared,createCrew,meetingPoint} from './crew.js';
import {uniform} from './bikes.js';
import {lines,deck,standings,inPark,currentPocket,deckExit} from './park.js';
import {makePark} from './park-view.js';
import {nickname} from './rider-name.js';
import {bindName} from './rider-name.js';
import {chooseTrick,trickPose,chainTime} from './stunts.js';
import {benchmark,runBenchmark} from './benchmark.js';
import {kit} from './streetscape.js';
import {workshop,dressing,closeWorkshop} from './workshop.js';
import {garage,styled} from './garage.js';
import {drawPlan,drawPark,drawRiver} from './atlas.js';
import {makeSound} from './sound.js';
import {buildCity} from './city.js';
import {adaptiveResolution,stats,previewLimiter,rendererOptions} from './rendering.js';
import {cameraReach,bikes,locationName,finds,docks,places} from './district.js';
import {switchView,viewLabel} from './presentation.js';
import {makeBike} from './bmx-model.js';
import {surface,contactShadow,placeBikeShadow,makeSky,courseLighting} from './race-art.js';
import * as T from './vendor/three.module.min.js';
import {ramps,createState,step,groundAt,recoveryTime} from './physics.js';
import {roofs,vents,finish,roofAt,makeRoof,roofStep} from './rooftop.js';
import {JumpTape, cameraSettings, clamp, ease, follow, replaySpeed, samplePose, viewNames, helmetViewIndex, helmetFraming, startingView} from './presentation.js';
const $=id=>document.getElementById(id), stage=$('stage'), play=$('play');
let crew,match,runTape,ringTag=false;
const actions=[];
function receiveMatch(m,seat){
 const row=m.rows.find(r=>r.id===seat);
 if(m.kind==='jam'){
   if(!runTape||row.epoch!==runTape.epoch){
     runTape=new JamTape(row.epoch);actions.length=0;line=0;
     state=jamRun(row);camReady=false;
   }
   runTape.acknowledge(row);
 }
 if(m.stage==='done'&&match?.stage!=='done'){
   if(profileRide&&m.kind==='jam'&&row)book.record('jam',row.score);
   clear();audio.dialog.close();
 }
 if(m.stage!==match?.stage)acc=0;
 match=m;
}
const riderName=shared?()=>crew?.name||'':bindName($('homeName'));
let gfx;
try{gfx=new T.WebGLRenderer(rendererOptions());}
catch{ $('how').textContent='This browser couldn’t start WebGL. Try a desktop browser with hardware acceleration enabled.';play.disabled=true;$('roofPlay').disabled=true;throw new Error('WebGL unavailable');}
stage.append(gfx.domElement);
gfx.domElement.setAttribute('aria-label','3D city bike ride');
gfx.setPixelRatio(Math.min(matchMedia('(pointer:coarse)').matches?1.25:1.5,devicePixelRatio));gfx.outputColorSpace=T.SRGBColorSpace;gfx.toneMapping=T.ACESFilmicToneMapping;gfx.toneMappingExposure=1.15;
const audio=makeSound();
const scene=new T.Scene();scene.background=new T.Color(0xe5a18a);scene.fog=new T.FogExp2(0xd7a798,.0074);
const cam=new T.PerspectiveCamera(61,1,.18,370);
const hemi=new T.HemisphereLight(0xffe8d5,0x496576,2.3);scene.add(hemi);
const sun=new T.DirectionalLight(0xffc376,2.4);sun.position.set(-60,37,-80);scene.add(sun);
const fill=new T.DirectionalLight(0x90cae5,.85);fill.position.set(50,25,60);scene.add(fill);
const sky=makeSky();scene.add(sky);
courseLighting(scene,sky,hemi,sun,'canal',{sky:0xe4a98b,fog:0xd4a58f,sun:0xffcb8e});
const m=new Map(), cube=new T.BoxGeometry(1,1,1);
const stoneColors=new Set([0xa8aeb1,0x9a9d91,0xb8b39c,0xb8a394,0x5b6c73,0x6c858a]);
const brickColors=new Set([0x806f70,0xa38173,0x656f78,0x687d82,0x7d7e82,0x9c8d7d,0x525b68,0x756c72,0x596d76,0x6a626f,0x547277]);
const mat=(c)=>{
 if(!m.has(c)){
   const finish=c===0xadb1b3?'asphalt':stoneColors.has(c)?'concrete':brickColors.has(c)?'brick':null;
   const tint=finish==='brick'?new T.Color(c).lerp(new T.Color(0xe5cfbb),.47):new T.Color(c);
   m.set(c,surface({color:tint,roughness:.88},finish,true));
 }
 return m.get(c);
};
function mesh(geo,color,x,y,z,sx,sy,sz,parent=scene){const o=new T.Mesh(geo,mat(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
const newV=(x,y,z)=>new T.Vector3(x,y,z);
const box=(x,y,z,w,h,d,c,p)=>mesh(cube,c,x,y,z,w,h,d,p);
const city=buildCity(scene);
// Render one directional depth map for the fixed street geometry. Cars in
// motion, walkers and the active bike only receive it. Their contact patches
// follow their wheels and feet independently.
const shadowCenter=new T.Vector3(0,0,-49);
const shadowView=new T.OrthographicCamera(-32,32,32,-32,38,166);
function bakeMarket(){
 gfx.shadowMap.enabled=true;
 gfx.shadowMap.type=T.PCFShadowMap;
 const mapSize=matchMedia('(pointer:coarse)').matches?1024:2048;
 sun.castShadow=true;
 sun.shadow.mapSize.set(mapSize,mapSize);
 sun.shadow.bias=-.00022;sun.shadow.normalBias=.045;sun.shadow.radius=1.65;
 sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
 const pass=shadowView;
 pass.position.copy(sun.position);pass.lookAt(shadowCenter);pass.updateMatrixWorld();
 sun.shadow.camera.copy(pass);
 city(state,false,false,found,pass,true);
 scene.traverse(o=>{
   if(!o.isMesh||o.material.isMeshBasicMaterial&&!o.material.alphaTest)return;
   o.receiveShadow=true;
   o.castShadow=false;
 });
 scene.getObjectByName('Static streets').traverse(o=>{
   if(o.isMesh&&(!o.material.transparent||o.material.alphaTest))o.castShadow=true;
 });
 gfx.render(scene,pass);
 // Reuse the packed static geometry for a single local environment probe.
 // The cars are excluded, and the texture is bound only after all six sides.
 const district=scene.getObjectByName('Static streets');
 const market=district.getObjectByName('Juniper architecture');
 const hidden=[];
 for(const o of [...scene.children,...market.children]){
   if(!o.visible||o===district||o===sky||o.isLight||o===sun.target)continue;
   if(o.parent===scene||o.name==='Market car'){hidden.push(o);o.visible=false}
 }
 const target=new T.WebGLCubeRenderTarget(mapSize/8,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const capture=new T.CubeCamera(.18,130,target);
 capture.position.set(-3.8,1.3,-63.3);sky.position.copy(capture.position);
 capture.update(gfx,scene);
 market.userData.probe.value=target.texture;
 for(const o of hidden)o.visible=true;
}
scene.add(sun.target);
const times=['Day ride','Night ride','Golden hour','Sunset'];
let timeIndex=0,night=false,mode='street';
function lighting(){
 courseLighting(scene,sky,hemi,sun,night?'harbor':'canal',night?
  {sky:0x253159,fog:0x304162,sun:0xb0caff}:{sky:0xcaddf0,fog:0xb4c7db,sun:0xffebcc});
 if(!night){
   sky.material.uniforms.top.value.setHex(0x1767b2);
   hemi.color.setHex(0xc8deff);hemi.groundColor.setHex(0x9a7456);sun.color.setHex(0xffdeb2);
   sun.position.set(-64,62,50);hemi.intensity=1.87;sun.intensity=3.42;
   if(timeIndex>1){
     const sunset=timeIndex===3;
     const skyColor=sunset?0xff945a:0xffdfa8;
     sky.material.uniforms.base.value.setHex(skyColor);
     sky.material.uniforms.top.value.setHex(sunset?0x473b80:0x407fc3);
     scene.fog.color.setHex(sunset?0xdc937f:0xecc39e);
     scene.fog.density=sunset?.009:.0073;
     hemi.color.setHex(sunset?0xa494ee:0xc8d6ff);
     hemi.groundColor.setHex(sunset?0x85505a:0xcf8663);
     hemi.intensity=sunset?1.32:1.74;
     sun.position.set(-44,sunset?22:38,83);
     sun.color.setHex(sunset?0xff9563:0xffc37e);
     sun.intensity=sunset?3.4:4.15;
   }
 }
 sun.target.position.copy(shadowCenter);sun.position.add(shadowCenter);
 sun.shadow.intensity=night||mode==='roof'?0:.87;
 fill.intensity=night?.26:.66;
}
lighting();
const roofSet=new T.Group();roofSet.visible=false;scene.add(roofSet);
const roofKit=kit(roofSet);
const rbox=(x,y,z,w,h,d,c)=>roofKit.add(x,y,z,w,h,d,c,0,'box',stoneColors.has(c)?'concrete':brickColors.has(c)?'brick':'');
for(const o of vents){
 roofKit.add(o.x,o.h+.41,o.z,o.w,.82,o.d,0xa9bbc1,0,'box','panel');
 for(const s of [-1,1]){
   rbox(o.x,o.h+.43,o.z+s*1.01,1.48,.68,.04,0x20333e);
   for(let i=0;i<4;i++)rbox(o.x,o.h+.2+.14*i,o.z+s*1.04,1.44,.046,.06,0x7c989b);
 }
 rbox(o.x,o.h+.83,o.z,1.62,.065,2.1,0xffba58);
}
const roofSigns=[];
function sign(text,x,y,z,color){
 const c=document.createElement('canvas');c.width=384;c.height=92;const cx=c.getContext('2d');if(!cx)return;
 cx.fillStyle='#13272b';cx.fillRect(0,0,384,92);cx.fillStyle=color;cx.fillRect(0,86,384,6);cx.font='bold 45px system-ui';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(text,192,44);
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const f=new T.Mesh(new T.PlaneGeometry(5.7,1.36),new T.MeshBasicMaterial({map:tx}));f.position.set(x,y,z);f.rotation.y=Math.PI;roofSet.add(f);roofSigns.push(f);
}
roofs.forEach((p,i)=>{
 const z=(p.a+p.b)/2,l=p.b-p.a, body=[0x525b68,0x756c72,0x596d76,0x6a626f,0x547277][i];
 rbox(p.x,p.h/2-.2,z,p.w,p.h,l,body);rbox(p.x,p.h-.13,z,p.w,.26,l,0xa8aeb1);
 for(const x of [p.x-p.w/2+.33,p.x+p.w/2-.33]){
  rbox(x,p.h-.48,z,.18,.96,l,0xb8a394);
  for(let n=p.a+1.6;n<p.b-1.5;n+=3.9){
   const face=x<p.x?p.x-p.w/2-.01:p.x+p.w/2+.01;
   rbox(face,p.h-1.88,n,.12,1.30,2.4,0x303c4a);
   rbox(face,p.h-2.54,n,.20,.11,2.6,0xb8a394);
  }
 }
 for(const x of [p.x-p.w/2+.19,p.x+p.w/2-.19]){
  rbox(x,p.h+.04,z,.20,.08,l,0xf2ba65);
  for(let n=p.a+3;n<p.b-1;n+=5){rbox(x,p.h+.23,n,.18,.47,.18,0xc9cfc3);rbox(x,p.h+.5,n,.21,.08,.21,0xffc576);}
 }
 for(let n=p.a+2;n<p.b-2;n+=4){
  rbox(p.x,p.h+.018,n,.14,.036,1.60,0xb1eab9);
 }
 if(p.rise){
  const g=new T.Group();g.position.set(p.x,p.h,p.b-p.len/2);roofSet.add(g);
  const u=p.w/2-1,v=p.len/2,h=p.rise;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-u,0,-v,u,0,-v,-u,h,v,u,h,v,-u,0,v,u,0,v],3));geo.setIndex([0,2,1,1,2,3,2,4,3,3,4,5,0,4,2,1,3,5]);geo.computeVertexNormals();
  g.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0xe4a449,side:T.DoubleSide})));
  for(const x of [-u+.16,u-.16]){const strip=box(x,h/2+.047,0,.23,.03,Math.hypot(p.len,h),0xffe5a7,g);strip.rotation.x=-Math.atan2(h,p.len);}
  for(let k=1;k<=3;k++)box(0,h*k/4+.066,-v+p.len*k/4,2.5,.04,.11,0xffe2a8,g);
  rbox(p.x,p.h+h+.041,p.b-.13,p.w-2,.09,.24,0xffe5a1);
 }else{
  for(const x of [-4.5,4.5])rbox(x,p.h+1.55,finish,.26,3.1,.26,0x7de8af);
  rbox(0,p.h+3.07,finish,9.3,.26,.26,0x7de8af);sign('FINISH',0,p.h+3.8,finish,'#aaffbc');
  for(let j=-9;j<=9;j++)for(let k=0;k<2;k++)if((j+k)%2===0)rbox(j,p.h+.035,finish+k*.55,1,.06,.55,0xc9e5c3);
 }
 for(const s of [-1,1]){
   for(let n=p.a+1;n<p.b-p.len-1;n+=3){
     const x=p.x+s*3.65;
     roofKit.add(x,p.h+.035,n,.3,.03,1.75,0xaaffde,.48*s,'box','light');
   }
 }
 if(i===0){
   const span=p.w/2-.16;
   for(const s of [-1,1])rbox(s*span,p.h+2,p.a+10,.16,4,.21,0x294752);
   rbox(0,p.h+3.7,p.a+10.16,span*2,.18,.2,0x294752);
   sign('ROOFTOP RUN',0,p.h+3.7,p.a+10,'#ffdf91');
 }else if(i<roofs.length-1){
   const side=i%2?1:-1;
   rbox(p.x+side*(p.w/2-.17),p.h+1.25,p.a+5.2,.16,2.5,.19,0x294752);
   rbox(p.x+side*8,p.h+2.15,p.a+5.2,4,.19,.2,0x294752);
   sign('ROOF 0'+(i+1),p.x+side*6,p.h+2.15,p.a+5,'#b2ffcd');
 }
});
roofKit.flush();
let ride;
let book=garage(shared||benchmark?null:'local'),profileRide=false;
const baseBike=i=>shared?uniform(i,crew.seat):bikes[i];
function rank(){
 $('rank').textContent=book.xp+' XP';
 $('bikePlay').querySelector('span').textContent='Parts, paint & decals';
}
rank();
let bikeIndex=0,equippedDesign=0;
let model,eye,setHelmetView;
function selectBike(i,design=book.design){
 if(ride&&i===bikeIndex&&design===equippedDesign)return;
 ride?.dispose();
 bikeIndex=i;
 equippedDesign=design;
 ride=makeBike(scene,styled(baseBike(i),book.look,design));
 ride.bike.traverse(o=>{if(o.isMesh)o.receiveShadow=true});
 ({model,eye,setHelmetView}=ride);
}
if(!shared)selectBike(book.bike);
const found=new Set();
let parked=false;
function restoreStars(){
 found.clear();finds.forEach((p,i)=>{if(book.has('star'+i))found.add(i)});
}
restoreStars();
const sh=contactShadow();scene.add(sh);
let state=createState(),started=false,keys={},acc=0,last=0,flash=0,shown='',camReady=false,best=0,roofBest=0,record=0,lastRespawn=0;
if(!shared)try{best=Number(localStorage.getItem('curbline-best'))||0;roofBest=Number(localStorage.getItem('curbline-rooftop-score'))||0;record=Number(localStorage.getItem('curbline-rooftop-time'))||0;}catch{}
$('best').textContent=best.toLocaleString();
const timeFmt=n=>{const c=Math.floor(n*100+.00001);return Math.floor(c/6000)+':'+String(Math.floor(c/100)%60).padStart(2,'0')+'.'+String(c%100).padStart(2,'0');};
let jumpTap=false;
let view=helmetViewIndex, replayTime=null, replayFromFinish=false, wasAir=false, compression=0, tuck=0, roll=0, steer=0, wheel=0, crank=0, landing=0, displayedClip=null;
const chase=makeChase();
let gazePitch=0,eyeHeight=0;
let settledSpin=0,flipCam=false;
const tape=new JumpTape(), desired=newV(0,0,0), target=newV(0,0,0), origin=newV(0,0,0);
// Previous releases wrote Chase even if the rider never chose a camera.
// Preserve non-default choices and only save explicit switches from now on.
let savedView;
if(!shared)try{
 const old=localStorage.getItem('curbline-view');
 savedView=localStorage.getItem('curbline-view-choice')??(old==='Chase'?null:old);
}catch{}
function setView(i,remember=true){
 if(i!==view)camReady=false;
 $('game').classList.toggle('helmet',i===helmetViewIndex);
 view=i;const b=$('view');b.textContent=viewLabel(switchView(i));b.setAttribute('aria-label','Switch to '+b.textContent);$('first').checked=i===helmetViewIndex;
 if(remember&&!benchmark&&!shared)try{localStorage.setItem('curbline-view-choice',viewNames[i]);}catch{}
}
setView(startingView(new URLSearchParams(location.search).get('view'),savedView,shared),false);
function refreshReplay(){
 if(displayedClip===tape.clip)return;
 displayedClip=tape.clip;$('replay').disabled=$('finishReplay').disabled=!displayedClip;
}
function endReplay(){
 if(replayTime===null)return;
 replayTime=null;clear();camReady=false;$('game').classList.remove('replaying');$('replayHUD').hidden=true;
 if(replayFromFinish&&state.done)$('finishPanel').hidden=false;
 replayFromFinish=false;
}
function startReplay(){
 if(shared||parked||!started||!tape.clip||replayTime!==null)return;
 clear();replayTime=tape.clip[0].t;camReady=false;
 replayFromFinish=!$('finishPanel').hidden;$('finishPanel').hidden=true;
 $('game').classList.add('replaying');$('replayHUD').hidden=false;$('exitReplay').focus({preventScroll:true});
}
$('view').addEventListener('click',()=>setView(switchView(view)));
$('replay').addEventListener('click',startReplay);$('finishReplay').addEventListener('click',startReplay);$('exitReplay').addEventListener('click',endReplay);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function livePose(s,d){
 const floor=mode==='street'?groundAt(s.x,s.z):null;
 const onRamp=floor?floor.r||floor.kicker||floor.spine:roofAt(s.x,s.z)?.ramp;
 if(wasAir&&!s.air)landing=mode==='roof'?1:0;
 if(s.air)settledSpin=s.spin;else if(wasAir)settledSpin=Math.round(settledSpin/(Math.PI*2))*Math.PI*2;
 if(s.air)landing=0;
 landing=Math.max(0,landing-d*4.0);
 tuck=follow(tuck,s.air?ease(0,.22,s.timeAir)*(.37+.63*ease(-7,-.3,s.vy)):onRamp?.36:0,d,10);
 compression=follow(compression,clamp(landing+(s.shock||0)+.24*Math.max(0,s.load||0),0,1),d,28);
 const turn=s.turn??(+!!keys.left-+!!keys.right);
 const fall=s.bail&&!reduced.matches?Math.sin(Math.PI*(s.crash/recoveryTime)**2):0;
 const side=fall*(s.bail?.side||1);
 const helmet=view===helmetViewIndex;
 const sway=(s.drive||0)*Math.sin(s.cadence||0)*(.012+.036*(s.stand||0));
 roll=follow(roll,(s.bank??turn*.29*Math.min(1,s.speed/5))+sway+(s.bail?side*(helmet?.24:1.17):s.crash>0&&!(s.riderBumpUntil>s.clock)?.24:0),d,16);
 steer=follow(steer,turn*(s.air?.12:.43/(1+s.speed*.10))-(s.skid||0)*.26,d,15);
 wheel+=s.speed*d/.319;
 if(mode==='street')crank=s.cadence;else if(keys.go&&!s.air&&s.speed>.08)crank+=Math.min(9,2.5+s.speed*.35)*d;
 const stunt=trickPose(s);
 // Half turns land rolling backwards. A small, assisted pivot straightens
 // the bike while the travel vector and camera stay steady.
 const rollOut=s.fakie?s.spinDir*Math.PI*ease(0,.38,s.fakie):0;
 const grind=s.grind?Math.sin(s.grindDistance*1.65):0;
 return {...stunt,fall:helmet?0:side,nose:s.nose||0,load:s.load||0,lift:s.lift||0,sway,x:s.x,y:s.y,z:s.z,a:s.a+(s.skid||0)*.22,stand:s.stand??.62,airSpin:s.air?s.spin:rollOut||settledSpin,pitch:s.pitch-.095*fall-.041*(s.load||0)-.027*compression,steer:steer+side*.54-grind*.145,crank,wheel,tuck:Math.max(fall,tuck,stunt.curl*.97),compression:Math.max(fall,compression),roll:roll+grind*.105,speed:s.speed,air:s.air};
}
function clearCamera(p){
 if(mode!=='street')return;
 origin.set(p.x,p.y+.9+p.rise,p.z);
 if(p.z>96){
   // A chase camera below the lip would look through the concrete.
   for(let i=1;i<=8;i++){
     const t=i/8;
     const h=groundAt(p.x+(cam.position.x-p.x)*t,p.z+(cam.position.z-p.z)*t).h;
     cam.position.y=Math.max(cam.position.y,origin.y+(h+.23-origin.y)/t);
   }
   return;
 }
 const reach=cameraReach(origin,cam.position);
 if(reach<1)cam.position.lerp(origin,1-reach);
}
function adjustCamera(p,d,clip){
 const dx=Math.sin(p.a),dz=Math.cos(p.a), rightX=dz,rightZ=-dx;
 if(flipCam){
   // Level three-quarter cutaway. Never roll the player's horizon upside down.
   const range=(cam.aspect<.82?4.6:3.3)+p.rise*.55;
   // Hold a fixed world side during a lip return instead of whipping the
   // camera through the same 180 as the frame.
   const yaw=state.vert?.a??p.a;
   const u=Math.sin(yaw),v=Math.cos(yaw);
   const back=state.vert?1.4:1.95;
   cam.position.set(p.x-back*u+v*range,p.y+1.55+p.rise*.5,p.z-back*v-u*range);
   clearCamera(p);cam.fov=62;cam.near=.12;cam.updateProjectionMatrix();
   cam.lookAt(p.x+dx*.36,p.y+.85+p.rise*.5,p.z+dz*.36);camReady=false;return;
 }
 if(started&&!clip&&!parked&&view===helmetViewIndex){
   const v=eye(desired,cam.aspect);
   const street=mode==='street',motion=street&&!reduced.matches;
   // Let the frame pitch under the eyes and filter kerb steps.
   const slope=p.pitch-(p.lift||0)*(bikes[bikeIndex].liftAngle-.06);
   if(!camReady){gazePitch=slope;eyeHeight=v.y;}
   gazePitch=follow(gazePitch,slope,d,10);
   eyeHeight=clamp(follow(eyeHeight,v.y,d,21),v.y-.085,v.y+.085);
   const c=helmetFraming(cam.aspect,p.a,motion?gazePitch:street?0:p.pitch,p.steer);
   cam.position.copy(v);
   if(street){
     const lead=cam.aspect<.8?-.036:.053;
     cam.position.x+=dx*lead;cam.position.z+=dz*lead;
     cam.position.y=eyeHeight+.052+(motion?.005*Math.sin(2*p.crank)*Math.min(1,p.speed/7):0);
   }
   clearCamera(p);camReady=true;
   const down=c.lookDown-(street?(cam.aspect<.8?.006:.062):0)-p.rise*.065;
   target.set(cam.position.x+c.dx*6,cam.position.y+Math.tan(down)*6,cam.position.z+c.dz*6);
   cam.fov=c.fov+(motion?ease(4,20,p.speed)*3.7:0);cam.near=.052;cam.updateProjectionMatrix();cam.lookAt(target);
   if(motion)cam.rotateZ(-clamp(p.roll*.105,-.045,.045));
   return;
 }
 if(started&&!clip&&!parked&&view===0){
   chase(cam,target,p,p,d,!camReady);
   clearCamera(p);
   camReady=true;cam.updateProjectionMatrix();cam.lookAt(target);return;
 }
 cam.near=.18;
 const narrow=cam.aspect<.8;
 const c=cameraSettings(view,narrow,p.speed);
 if(clip){
   const progress=(replayTime-clip[0].t)/Math.max(.001,clip.at(-1).t-clip[0].t);
   const orbit=1.02+ease(0,1,progress)*.54;
   const radius=narrow?5.45:4.25;
   c.back=Math.cos(orbit)*radius;c.side=-Math.sin(orbit)*radius;
   c.up=1.48;c.lead=.25;c.target=.91;c.fov=narrow?70:59;
 }
 desired.set(p.x-dx*c.back+rightX*c.side,p.y+c.up+p.rise*.5,p.z-dz*c.back+rightZ*c.side);
 target.set(p.x+dx*c.lead,p.y+c.target+p.rise*.5,p.z+dz*c.lead);
 if(!camReady){cam.position.copy(desired);cam.fov=c.fov;camReady=true;}
 else{cam.position.lerp(desired,1-Math.exp(-d*(clip?10:7)));cam.fov=follow(cam.fov,c.fov,d,9);}
 // Clip after interpolation: a smooth turn can cut through a corner
 // even when both the old and the desired camera position are clear.
 clearCamera(p);
 cam.updateProjectionMatrix();cam.lookAt(target);
}
const mapping={KeyW:'go',ArrowUp:'go',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',ShiftLeft:'stand',ShiftRight:'stand',KeyX:'wheelie',KeyQ:'spinL',KeyE:'spinR'};
function start(route='street'){
 jam=null;lesson=-1;
 $('game').classList.remove('atHome');
 mode=route;lighting();if(mode==='street'&&!shared)selectBike(book.bike);if(mode==='roof'){selectBike(0);$('dock').hidden=true;}roofSet.visible=mode==='roof';$('game').classList.toggle('rooftops',mode==='roof');$('modeLabel').textContent=mode==='roof'?'BMX · ROOFTOP RUN':'BMX · FREE RIDE';
 if(riderName())$('modeLabel').textContent=riderName()+' · '+(mode==='roof'?'Rooftop Run':'Street Ride');
 $('intro').hidden=true;$('race').hidden=mode!=='roof';started=true;reset();document.activeElement?.blur();
}
function reset(){
 $('impact').hidden=true;
 endReplay();clear();tape.reset();refreshReplay();wasAir=false;settledSpin=0;landing=roll=steer=tuck=compression=wheel=crank=0;
 state=mode==='roof'?makeRoof():createState();state.bike=bikeIndex;parked=false;camReady=false;flash=0;shown='';lastRespawn=0;acc=0;$('feedback').textContent='';$('finishPanel').hidden=true;
}
function choose(){
 rank();$('impact').hidden=true;jam=null;
 $('game').classList.add('atHome');
 $('dock').hidden=true;
 endReplay();started=false;camReady=false;clear();$('finishPanel').hidden=true;$('intro').hidden=false;$('race').hidden=true;
 $(mode==='roof'?'roofPlay':'play').focus({preventScroll:true});
}
$('first').onchange=()=>setView($('first').checked?helmetViewIndex:0);
function ringBell(){
 if(match?.kind==='tag'&&match.stage==='play'&&match.it===crew.seat&&!match.bell&&!match.lock)ringTag=true;
 state.bell=.72;audio.cue('bell');
}
$('bell').onclick=ringBell;
play.addEventListener('click',()=>start('street'));$('roofPlay').addEventListener('click',()=>start('roof'));
$('choose').addEventListener('click',choose);$('again').addEventListener('click',()=>start('roof'));
addTouchIcons($('game'));
addMenuIcons($('game'));
const stuntButtons=[...document.querySelectorAll('[data-stunt]')];
let advanced=false;
function trickPage(next){
 advanced=next;
 for(const [i,b] of stuntButtons.entries())b.hidden=(i>=4)!==next;
 $('moreAir').textContent=next?'‹ 1–4':'More ›';
}
$('moreAir').onclick=()=>{trickPage(!advanced);$('moreAir').blur()};
function selectStunt(button){
 if(!started||state.done||parked||photo||replayTime!==null||dressing()||guide.open||audio.dialog.open)return;
 if(button.hidden){
   if(mode!=='street'||!inPark(state))return;
   trickPage(!advanced);
 }
 if(match?.kind==='jam'){
   if(actions.length<3)actions.push(moves.indexOf(button.dataset.stunt));
 }else chooseTrick(state,button.dataset.stunt);
 button.blur();
}
for(const button of stuntButtons)button.onclick=()=>selectStunt(button);
addEventListener('keydown',e=>{
 if(dressing())return;
 if(e.code==='Escape'&&e.repeat){e.preventDefault();return}
 if(!started||audio.dialog.open||$('guide').open)return;
 if(crew?.watching){if(e.code==='Escape')crew.stop();return}
 if(photo){if(e.code==='Escape'||e.code==='KeyP')endPhoto();return}
 if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^(Digit|Numpad)[1-8]$/.test(e.code)){
   selectStunt(stuntButtons[Number(e.code.at(-1))-1]);return;
 }
 if(!e.repeat&&replayTime===null&&!state.done){
   if(e.code==='KeyG'&&mode==='street'){leavePocket();return}
   if(e.code==='KeyM'&&mode==='street'){panel('travel');return}
   if(!shared&&e.code==='KeyP'&&mode==='street'){startPhoto();return}
   if(!shared&&e.code==='KeyT'&&mode==='street'){changeTime();return}
 }
 if(parked&&mapping[e.code]==='go')parked=false;
 if(parked){if(e.code==='Escape'){e.preventDefault();panel('actions')}return}
 if(e.code==='KeyB'&&!e.repeat&&mode==='street')ringBell();
 if(e.code==='KeyF'&&!e.repeat)setView(switchView(view,true));
 if(replayTime!==null){if(['Escape','KeyV'].includes(e.code)){e.preventDefault();endReplay();}return;}
 if(!e.repeat&&e.code==='KeyC'){e.preventDefault();setView(switchView(view));return;}
 if(!e.repeat&&e.code==='KeyV'){e.preventDefault();startReplay();return;}
 if(e.code==='Escape'&&started){e.preventDefault();if(state.done)choose();else panel('actions');return;}if(e.code==='KeyR'&&started&&!e.repeat){retry();return;}
 const k=mapping[e.code];if(!k||!started||state.done)return;e.preventDefault();keys[k]=true;if(k==='jump'&&!e.repeat)jumpTap=true;
});
addEventListener('keyup',e=>{if(mapping[e.code])keys[mapping[e.code]]=false;});
function clear(){keys={};jumpTap=false;document.querySelectorAll('[data-down]').forEach(b=>b.removeAttribute('data-down'));}
addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
for(const b of document.querySelectorAll('[data-key]')){
 b.addEventListener('pointerdown',e=>{
   e.preventDefault();b.setPointerCapture(e.pointerId);
   const key=b.dataset.key;
   if(key==='go')parked=false;
   if(key==='jump')jumpTap=true;
   keys[key]=true;b.setAttribute('data-down','');
 });
 const up=()=>{keys[b.dataset.key]=false;b.removeAttribute('data-down');};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);
}
const guide=$('guide');
let photo=false;
const action=(title,run)=>{const el=document.createElement('button');el.textContent=title;el.onclick=run;return el};
let line=0,results=[],result='',jam=null,parkScene;
const scoresKey='bodee-pier-jam-1';
if(!shared)try{results=standings(JSON.parse(localStorage.getItem(scoresKey)))}catch{}
const tips=[
 'Queue up to 3 tricks. Tap More for a tailwhip. Keep pedaling and land another move before the combo runs out.',
 'Pedal up both walls. Let go at the lip to ride out.',
 'Ride straight onto the orange rails. Hop off early for a barspin.',
 'Follow the green EXIT arrows to ride out. Tap Exit bowl or press G for the deck. Pedal up the other walls for tricks.',
 'Ride toward the city and flip over the gap. Coast after landing.',
 'Keep pedaling to go back and forth. Queue a trick before each lip.',
 'Start easy · Hold Stand and pedal across all three rollers.',
 'Take the red ridge head on. Try a tabletop, then land straight.',
 'Keep pedaling around the walls. Hold Spin briefly for a 180 or longer for a 360. Follow green to exit.'
];
function selectLine(i){
 line=i;
 for(const [j,b] of [...$('lines').children].entries())b.setAttribute('aria-pressed',String(j===i));
 $('tip').textContent=tips[i];
 $('practice').textContent=(jam?'Switch to ':'Practice · ')+lines[i].name;
}
lines.forEach((l,i)=>$('lines').append(action(l.name,()=>selectLine(i))));
let lesson=-1,passed=false;
const lessons=[
 [0,'Tap Barspin, then pedal to land it',s=>s.lastMoves?.includes('bars')],
 [0,'Pick Backflip + Barspin, then pedal',s=>s.lastMoves?.includes('back')&&s.lastMoves.includes('bars')],
 [2,'Pedal straight to grind both rails',s=>s.grinds>=2],
 [3,'Tap More, pick Tailwhip and pedal',s=>s.lastMoves?.includes('whip')]
];
function nextLesson(){
 if(++lesson===lessons.length){lesson=-1;state.trick='Trick school complete!';return}
 line=lessons[lesson][0];trickPage(false);lineStart();
}
$('learn').onclick=()=>{lesson=-1;nextLesson()};
$('coach').onclick=()=>{if(passed)nextLesson();else lesson=-1;$('coach').blur()};
function showSession(){
 $('learn').hidden=!!jam;
 $('jamResult').textContent=result;
 $('jamName').value=jam?.name||riderName();
 $('jamName').setCustomValidity('');
 $('leaders').replaceChildren();
 for(const {name,score} of results.slice(0,5)){
   const item=document.createElement('li'),points=document.createElement('strong');
   points.textContent=score.toLocaleString();item.append(points,name);$('leaders').append(item);
 }
 if(!results.length)$('leaders').textContent='Finish a Jam to set the first score.';
 $('runJam').textContent=jam?'End Jam & practice':'Start Jam';
 $('jamName').disabled=!!jam;
 selectLine(line);
}
function lineStart(){
 if(match){
   if(guide.open)closeGuide();
   if(match.kind==='jam'){actions.length=0;actions.push(firstLine+line)}
   return;
 }
 passed=false;
 const {clock,people,cars,score}=state;
 if(guide.open)closeGuide();
 $('dock').hidden=true;
 reset();
 const p=lines[line];
 Object.assign(state,{clock,people,cars,score,x:p.x,z:p.z,a:p.a,y:deck,jam:!!jam});
 if(shared&&(line===0||line===4))state.x+=lane(crew.seat);
 state.trick=lesson>=0?'':jam&&!jam.ticks?'Pedal to start · 60s':tips[line].split('.')[0];
}
function retry(){
 if(match?.kind==='tag')return;
 if(mode==='street'&&(jam||inPark(state)))lineStart();
 else reset();
}
$('riverPlay').onclick=()=>{start();$('places').children[7].click()};
$('garagePlay').onclick=()=>openStudio('Outfits',true);
$('bikePlay').onclick=()=>openStudio('Bike',true);
$('openGarage').onclick=$('paintBike').onclick=()=>panel('studio');
$('openBike').onclick=()=>panel('bike');
$('parkPlay').onclick=()=>{start();line=0;lineStart()};
$('retryLine').onclick=retry;
$('parkMenu').onclick=$('openPark').onclick=()=>panel('session');
$('practice').onclick=()=>{lesson=-1;lineStart()};
$('jamName').oninput=()=>$('jamName').setCustomValidity('');
$('runJam').onclick=()=>{
 if(shared)return;
 if(jam){jam=null;state.score=0;lineStart();return}
 const name=nickname($('jamName').value);
 if(!name){
   $('jamName').setCustomValidity('Enter a nickname with letters or numbers.');$('jamName').reportValidity();return;
 }
 $('homeName').value=name;$('homeName').dispatchEvent(new Event('input'));
 lesson=-1;result='';jam={name,ticks:0,longest:0};state.score=0;lineStart();
};
function finishJam(){
 const {name}=jam,score=state.score;
 try{results=standings(JSON.parse(localStorage.getItem(scoresKey))||results)}catch{}
 const previous=results.find(r=>r.name.toLowerCase()===name.toLowerCase())?.score||0;
 results=standings(results,name,score);
 result=name+' · '+score.toLocaleString()+' pts'+(jam.longest>1?' · Best combo ×'+(1+(jam.longest-1)*.25):'')+(score>previous?' · New best!':'');
 try{localStorage.setItem(scoresKey,JSON.stringify(results))}catch{result+=' · Session only'}
 jam=null;state.jam=false;state.score=0;audio.cue('finish');panel('session');
}
function leavePocket(){
 if(!started||jam&&!jam.ticks||guide.open||photo||replayTime!==null||mode!=='street')return;
 if(match?.kind==='jam'){if(actions.length<3)actions.push(exitPipe);return}
 const p=deckExit(state);
 if(!p)return;
 const {score,people,cars,clock}=state;
 reset();Object.assign(state,p,{score,people,cars,clock,jam:!!jam,trick:'Back on deck'});
}
$('leavePocket').onclick=leavePocket;
function pierUI(){
 const here=mode==='street'&&inPark(state);
 $('game').classList.toggle('inPier',here);
 if($('moreAir').hidden===here)$('moreAir').hidden=!here;
 if(!here){if(advanced)trickPage(false);lesson=-1}
 const coach=$('coach'),chain=$('chain');
 coach.hidden=lesson<0;
 if(lesson>=0){
   const [,hint,test]=lessons[lesson];
   passed||=!!test(state);
   const title=passed?(lesson===3?'Nice! Finish school ✓':'Landed! Next lesson ›'):(lesson+1)+'/4  '+hint+'  ×';
   if(coach.textContent!==title){coach.textContent=title;coach.classList.toggle('passed',passed)}
 }
 chain.hidden=!here||!(state.linkTime>0);
 if(!chain.hidden){
   const title='COMBO   ×'+(1+(state.chain-1)*.25);
   if(chain.firstChild.textContent!==title)chain.firstChild.textContent=title;
   chain.lastChild.style.transform='scaleX('+state.linkTime/chainTime+')';
 }
 const pocket=here&&currentPocket(state);
 const exit=$('leavePocket');
 if(exit.hidden===!!pocket)exit.hidden=!pocket;
 if(pocket){
   const label=pocket.pipe?'Exit pipe':'Exit bowl';
   if(exit.textContent!==label)exit.textContent=label;
 }
 if($('pierTools').hidden===here)$('pierTools').hidden=!here;
 const title=shared?'Park · Lines':jam?'Jam · '+Math.ceil(60-jam.ticks/120)+'s':'Park · 60s Jam';
 if($('parkMenu').textContent!==title){
   $('parkMenu').textContent=title;
   $('parkMenu').classList.toggle('running',!!jam);
 }
 const label=(riderName()||'BMX')+' · '+(jam?'Pier Jam':here?'North Pier':mode==='roof'?'Rooftop Run':'Street Ride');
 if($('modeLabel').textContent!==label)$('modeLabel').textContent=label;
}
function closeGuide(){guide.close();clear();last=0;document.activeElement?.blur()}
// The managed launcher disallows form submission, including dialog forms.
$('resumeRide').onclick=closeGuide;
guide.onclose=()=>{clear();last=0};
function openStudio(tab,fromHome=false){
 workshop(book,baseBike,bikeIndex,(i,look,...parts)=>{
   if(look!==book.look){ride?.dispose();ride=null}
   book.equip(i,look,...parts);
   if(fromHome){start();$('places').children[8].click()}
   selectBike(i);state.bike=i;
   parked=false;camReady=false;rank();closeGuide();
   state.trick=profileRide?'Bike equipped':book.persistent?'Bike saved':'Bike changed · Ride only';
 },profileRide,{tab});
}
function panel(which){
 if(match&&(match.stage==='done'||!(which==='actions'||which==='session'&&match.kind==='jam')))return;
 if(!started||replayTime!==null||state.done||photo)return;
 clear();
 if(which==='studio'||which==='bike')return openStudio(which==='bike'?'Bike':'Outfits');
 for(const id of ['actions','rack','travel','session'])$(id).hidden=id!==which;
 if(which==='session')showSession();
 $('restartRide').textContent=jam||match?'Retry line':'Restart ride';
 $('area').textContent=match&&which==='actions'?games[match.kind].name:shared&&which==='actions'?'Family Free Ride':which==='session'?'North Pier BMX Park':which==='actions'?'Ride paused':which==='rack'?'Bike dock':'Sunset District';
 $('watch').disabled=!tape.clip||parked;
 $('findCount').textContent=jam?'Fast travel ends your Jam. Use the Jam button to switch lines.':found.size+' / '+finds.length+' stars · '+bikes[bikeIndex].name;
 $('park').textContent=parked?'Ride again':'Park bike';
 if(which==='travel')drawPlan($('plan').getContext('2d'),state);
 if(!guide.open)guide.showModal();guide.scrollTop=0;
}
places.forEach((p,i)=>{
 const el=action((i+1)+'  '+p.name,()=>{
   lesson=-1;
   if(jam){jam=null;state.score=0}
   if(p.z>96)line=0;
   closeGuide();const {score,clock,people,cars}=state;reset();
   const seat=shared?crew.seat:0;
   const x=p.x+((i===0||i===6)?lane(seat):i===7||i===9?lane(seat)*.8:0);
   const z=p.z+(i===8?lane(seat):0);
   Object.assign(state,{score,clock,people,cars,x,z,a:p.a,y:groundAt(x,z).h});
 });
 const detail=document.createElement('small');detail.textContent=p.caption;el.append(detail);$('places').append(el);
});
bikes.forEach((p,i)=>$('cycles').append(action(p.name,()=>{
 book.equip(i,book.look);selectBike(i);state.bike=i;parked=false;state.speed=0;camReady=false;closeGuide();
})));
$('park').onclick=()=>{parked=!parked;state.speed=0;state.lift=state.skid=state.turn=0;state.pitch=0;camReady=false;closeGuide()};
$('dock').onclick=()=>panel('rack');
$('map').onclick=$('atlas').onclick=()=>{if(mode==='street')panel('travel')};
$('more').onclick=()=>panel('actions');
$('wide').onclick=()=>{closeGuide();setView(switchView(view,true))};
$('changeRide').onclick=()=>{closeGuide();choose()};
$('restartRide').onclick=()=>{closeGuide();retry()};
$('watch').onclick=()=>{closeGuide();startReplay()};
function changeTime(){
 timeIndex=(timeIndex+1)%times.length;
 night=timeIndex===1;
 lighting();
 // Repack the fixed geometry from the new sun direction only on demand.
 // Keep the environment cube and GPU targets across time changes.
 if(!night){
   const pass=shadowView;
   pass.position.copy(sun.position);pass.lookAt(shadowCenter);pass.updateMatrixWorld();
   city(state,false,false,found,pass,true);
   sun.shadow.needsUpdate=true;
   gfx.render(scene,pass);
 }
 $('clock').textContent=times[(timeIndex+1)%times.length];
}
$('clock').onclick=()=>{changeTime();closeGuide()};
function startPhoto(){
 if(guide.open)closeGuide();
 $('snap').hidden=true;
 photo=true;clear();$('game').classList.add('replaying');$('photoTools').hidden=false;
}
function endPhoto(){
 $('print').removeAttribute('src');$('savePhoto').removeAttribute('href');
 photo=false;camReady=false;last=0;clear();$('photoTools').hidden=true;$('game').classList.remove('replaying');
}
$('photo').onclick=startPhoto;$('back').onclick=endPhoto;
// Keep the player in control of the download, including in browsers that
// require a fresh gesture to save. The renderer excludes the HUD.
$('capture').onclick=()=>{
 const ratio=gfx.getPixelRatio();
 // A single still can use a larger drawing buffer than the live ride.
 const pixels=stage.clientWidth*stage.clientHeight;
 let png;
 try{
   gfx.setPixelRatio(Math.max(ratio,Math.min(2,Math.sqrt(2400000/Math.max(1,pixels)))));
   gfx.render(scene,cam);png=gfx.domElement.toDataURL('image/png');
 }finally{gfx.setPixelRatio(ratio);resize()}
 $('print').src=png;$('savePhoto').href=png;
 $('snap').hidden=false;
};
for(const field of ['orbit','zoom'])$(field).oninput=()=>{$('snap').hidden=true};
function explore(){
 const near=p=>Math.hypot(state.x-p.x,state.z-p.z);
 const dock=docks.some(p=>near(p)<=4.1);
 const button=$('dock'),hide=!dock||state.air||state.speed>4;
 if(button.hidden!==hide)button.hidden=hide;
 const prompt=parked?'Parked · Ride or switch':state.x>117?'Garage · Park':'Bike dock';
 if(!benchmark){
   let gain=0;
   const earn=id=>{if(book.earn(id))gain+=25};
   if(state.x>110&&state.x<116&&state.speed>1)earn('bridge');
   if(state.x>145&&state.speed>1)earn('alley');
   if(inPark(state))earn('park');
   if(state.lastMoves?.length)earn('trick');
   if(state.lastMoves?.length>1)earn('combo');
   if(state.promenade)earn('jump');
   if(gain)state.trick=(state.trick?state.trick+' · ':'')+'+'+gain+' XP';
 }
 if(!hide&&button.textContent!==prompt)button.textContent=prompt;
 for(const [i,p] of finds.entries()){
   if(found.has(i)||near(p)>1.8||state.y>2.6)continue;
   found.add(i);state.score+=500;state.trick=p.name+'  +500';audio.cue('find');
   if(!benchmark&&book.earn('star'+i))state.trick+=' · +25 XP';
 }
}
const mini=$('map').getContext('2d');function map(){
 if(mode==='roof'&&mini){
  const q=z=>128-(z+100)*.49;mini.clearRect(0,0,140,140);
  roofs.forEach((r,i)=>{mini.fillStyle=i<=state.checkpoint?'#60968a':'#62717c';mini.fillRect(70+r.x*1.4-r.w*.68,q(r.b),r.w*1.36,q(r.a)-q(r.b));});
  mini.fillStyle='#ffde7c';mini.fillRect(58,q(finish),24,2);mini.fillStyle='#a5ffcf';mini.beginPath();mini.arc(70+state.x*1.4,q(state.z),4,0,Math.PI*2);mini.fill();return;
 }
 if(!mini)return;const shift=Math.min(65,Math.max(0,state.x-55)),p=n=>(n+100+shift)*.7,q=n=>(n+100)*.7;mini.clearRect(0,0,140,140);mini.fillStyle='#52646b';
 for(const v of [-51,0,51]){mini.fillRect(p(v)-4,0,8,140);mini.fillRect(shift*.7,q(-v)-4,140,8);}
 if(shift){mini.save();mini.setTransform(.7,0,0,.7,shift*.7,0);drawRiver(mini);mini.restore()}
 mini.fillStyle='#f6ba58';for(const r of ramps)mini.fillRect(p(-r.x)-2,q(-r.z)-2,4,4);
 mini.save();
 if(state.z>89){
   mini.clearRect(0,0,140,140);mini.setTransform(1.2,0,0,1.2,-50,119);
   mini.fillStyle='#52646b';mini.fillRect(0,4,200,30);drawPark(mini);
   crew?.markers(mini,true);
   mini.translate(100-state.x,100-state.z);
 }else{
   if(match?.kind==='tag'){
     mini.strokeStyle='#ff9865';mini.lineWidth=2;mini.setLineDash([4,3]);
     mini.strokeRect(p(-cityEdge),q(-cityEdge),cityEdge*1.4,cityEdge*1.4);mini.setLineDash([]);
   }
   crew?.markers(mini,false,shift);mini.translate(p(-state.x),q(-state.z));}mini.rotate(-state.a);mini.fillStyle='#a5ffcf';mini.beginPath();mini.moveTo(0,-6);mini.lineTo(4,4);mini.lineTo(-4,4);mini.closePath();mini.fill();mini.restore();
}
function resize(){const w=stage.clientWidth,h=stage.clientHeight;gfx.setSize(w,h,false);cam.aspect=w/Math.max(h,1);cam.updateProjectionMatrix();}
const adapt=adaptiveResolution(gfx,stage,resize);
const redraw=previewLimiter(),measure=gfx&&stats(gfx);
resize();
bakeMarket();
let ui=0;
function frame(t){
 const d=Math.min(.18,last?(t-last)/1000:0);last=t;
 const locked=match&&(match.stage!=='play'||match.ms<=0||match.rows.some(r=>r.id===crew.seat&&r.out));
 const paused=dressing()||guide.open||audio.dialog.open||photo||parked||crew?.paused||locked;
 const active=(started&&!paused&&!state.done)||replayTime!==null||!!crew?.watching;
 adapt(d,t,active);
 if(!redraw(t,active)){if(!benchmark)requestAnimationFrame(frame);return}
 if(started&&!match&&replayTime===null&&mode==='street'&&!crew?.watching)explore();
 if(started&&replayTime===null&&!paused){
   acc+=d;while(acc>=1/120){
     if(jam&&!jam.ticks&&!keys.go){acc=0;break}
     const controls=jumpTap?{...keys,jump:true}:keys;
     if(mode==='roof')roofStep(state,controls,1/120);
     else if(runTape){
       if(runTape.data.length>=120){acc=0;break}
       const input=jamInput(controls,actions.shift()||0);
       runTape.data.push(input);
       const next=jamStep(state,input);
       if(next!==state){camReady=false;wasAir=false;landing=0;line=next.line;}
       state=next;
     }else{
       state.chasing=!!match&&match.it===crew.seat;
       step(state,controls,1/120,crew?.ridersAt(t-(acc-1/120)*1000));
       if(match)cityLimit(state,controls);
     }
     jumpTap=false;acc-=1/120;
     if(jam){
       jam.longest=Math.max(jam.longest,state.longest||0);
       jam.ticks++;
       if(jam.ticks>=7200){finishJam();break}
       if(!inPark(state)){lineStart();break}
       if(jam.ticks>=6600&&jam.ticks%120===0)audio.cue('tick');
     }
   }
   if(mode==='roof'){
    if(state.respawns!==lastRespawn){lastRespawn=state.respawns;camReady=false;tape.abort();wasAir=false;landing=0;}
    if(state.score>roofBest){roofBest=state.score;try{localStorage.setItem('curbline-rooftop-score',roofBest);}catch{}}
    if(state.done&&$('finishPanel').hidden){
     const pr=!record||state.elapsed<record;
     if(pr){record=state.elapsed;try{localStorage.setItem('curbline-rooftop-time',record);}catch{}}
     $('result').textContent=timeFmt(state.elapsed)+(pr?' · New best':'')+' · '+state.score.toLocaleString()+' points · '+state.falls+' '+(state.falls===1?'fall':'falls');
     $('finishPanel').hidden=false;clear();
    }
   }else if(!match&&!jam&&!benchmark&&state.score>best){
     best=state.score;
     if(profileRide)book.record('street',Math.floor(best));
     if(!shared)try{localStorage.setItem('curbline-best',best);}catch{}
   }
   if(state.trick&&state.trick!==shown){shown=state.trick;$('feedback').textContent=shown;flash=1.85;}
   if(!state.trick)shown='';
   flash=Math.max(0,flash-d);$('feedback').style.opacity=Math.min(1,flash*2.4);
 }
 const s=state, clip=replayTime!==null?tape.clip:null;
 const down=started&&!paused&&!clip&&!!s.bail;
 if($('impact').hidden===down)$('impact').hidden=!down;
 if(down)$('impact').style.opacity=reduced.matches?1:Math.min(1,s.crash*5);
 let pose;
 if(clip){
   replayTime+=d*replaySpeed;
   pose=samplePose(clip,replayTime);
 }else{
   pose=livePose(s,paused?0:d);
   if(started&&!paused&&d>0){tape.push(d,pose,s.air,mode==='street'?s:null);refreshReplay();}
   wasAir=s.air;
 }
 audio.update(s,{active:started&&!paused&&replayTime===null,street:mode==='street',pedal:keys.go,braking:keys.brake,finish:s.done});
 ride.body.visible=!parked;
 flipCam=started&&!clip&&!photo&&s.air&&
   (s.vert&&view===helmetViewIndex||s.move==='back'||s.move==='front'||s.doneMoves?.some(id=>id==='back'||id==='front')||
    inPark(s)&&(s.move||s.doneMoves?.length||Math.abs(s.spin)>.3));
 if(s.fakie&&started&&!clip&&!photo)flipCam=true;
 const watching=crew?.update(t,pose,bikeIndex,s.move,parked?2:paused?1:0,clip,book.look,equippedDesign);
 setHelmetView(!watching&&started&&!clip&&!photo&&!parked&&!flipCam&&view===helmetViewIndex);
 $('stunts').hidden=parked||s.done;
 const highlighted=(s.queued||s.move||'')+(s.followUp?' '+s.followUp:'')+(s.plan?.length?' '+s.plan.join(' '):'');
 if($('stunts').dataset.active!==highlighted){
   $('stunts').dataset.active=highlighted;
   const active=highlighted.split(' ');
   for(const b of stuntButtons)b.setAttribute('aria-pressed',String(active.includes(b.dataset.stunt)));
 }
 pose.rise=ride.rise;
 model(pose);
 const surface=mode==='roof'?roofAt(pose.x,pose.z):groundAt(pose.x,pose.z);
 sh.visible=!!surface;
 if(surface)placeBikeShadow(sh,pose,surface.h,pose.a,
   surface.r||surface.ramp||mode==='street'&&pose.z>96?pose.pitch:0);
 if(watching){
   const p=watching;
   desired.set(p.x-Math.sin(p.a)*4.2+Math.cos(p.a)*2.15,p.y+2.1+p.rise*.65,p.z-Math.cos(p.a)*4.2-Math.sin(p.a)*2.15);
   if(!camReady||cam.position.distanceToSquared(desired)>100)cam.position.copy(desired);
   else cam.position.lerp(desired,1-Math.exp(-d*9));
   camReady=true;cam.near=.12;cam.fov=59;cam.updateProjectionMatrix();clearCamera(p);cam.lookAt(p.x,p.y+.91+p.rise*.5,p.z);
 }else if(photo){
   const a=pose.a+Number($('orbit').value)*Math.PI/180,l=Number($('zoom').value);
   const focus=pose.y+pose.rise*.5;
   cam.position.set(pose.x-Math.sin(a)*l,focus+1.2+l*.13,pose.z-Math.cos(a)*l);
   clearCamera(pose);cam.fov=53;cam.updateProjectionMatrix();cam.lookAt(pose.x,focus+.88,pose.z);
 }else adjustCamera(pose,d,clip);
 if(mode==='roof')for(const sign of roofSigns)sign.visible=pose.z<sign.position.z||pose.z>sign.position.z+16;
 const showPark=mode==='street'&&(watching||pose).z>15;
 if(showPark&&!parkScene)parkScene=makePark(scene);
 if(parkScene)parkScene.visible=showPark;
 crew?.labels(cam);
 city(watching?{...state,x:watching.x,z:watching.z}:clip&&mode==='street'?pose:state,night,mode==='roof',found,cam,false,timeIndex===3);
 sky.position.copy(cam.position);
 if((ui++%3)===0){pierUI();$('speed').textContent=Math.round(s.speed*2.237);$('score').textContent=s.score.toLocaleString();$('best').textContent=(jam?results[0]?.score||0:mode==='roof'?roofBest:best).toLocaleString();$('ground').textContent=s.air?'IN THE AIR':s.grind?'GRIND':mode==='roof'?'ON ROOF':s.skid&&Math.abs(s.skid)>.3?'SKID':s.nose>.25?'NOSE MANUAL':s.lift>.25?(keys.go?'WHEELIE':'MANUAL'):s.stand>.45?'STANDING':locationName(s.x,s.z);if(mode==='roof'){$('timer').textContent=timeFmt(s.elapsed);$('progress').textContent=s.checkpoint+' / 4';$('record').textContent=record?timeFmt(record):'—';}map();}
 gfx.render(scene,cam);measure(active);if(clip&&replayTime>=clip.at(-1).t+.36)endReplay();if(!benchmark)requestAnimationFrame(frame);
}
if(shared){
 $('meetCity').onclick=()=>$('places').children[0].click();
 $('meetPark').onclick=()=>$('places').children[6].click();
 crew=createCrew(scene,(seat,saved,cityTime,profileBook,game,lockedDesign)=>{
   profileRide=!!profileBook;book=profileBook??garage();restoreStars();
   if(profileRide){best=book.best('street');$('best').textContent=best.toLocaleString()}
   start('street');
   const entry=game?.rows.find(r=>r.id===seat);
   selectBike(entry?entry.bike??0:saved?.bike??book.bike,entry?lockedDesign:book.design);state.bike=bikeIndex;
   state.x=lane(seat%4);state.z+=2.6*Math.floor(seat/4);
   if(game?.kind==='tag'){
     state.tag=true;
     if(!saved)Object.assign(state,tagGrid[seat]);
   }
   if(saved){
     state.x=saved.x;state.z=saved.z;state.a=saved.a;
     if(saved.z>110)line=meetingPoint(saved).index;
   }
   state.y=groundAt(state.x,state.z).h;state.clock=cityTime;
   for(const car of state.cars)car.time=cityTime;
   $('replay').hidden=true;
   requestAnimationFrame(frame);
 },()=>{closeWorkshop();if(guide.open)closeGuide();clear();camReady=false;last=0;},target=>{
   if(target.park){
     lesson=-1;line=target.index;lineStart();
     if(line===2&&target.west)state.x=-state.x;
   }else $('places').children[target.index].click();
 },{receive:receiveMatch,packet:()=>{if(ringTag){ringTag=false;return true}return runTape?.packet()},cue:id=>audio.cue(id)});
}else if(benchmark)runBenchmark(gfx,frame,()=>{
 last=0;setView(helmetViewIndex);start('street');keys.go=true;
},'Street Ride',()=>state.clock);
else requestAnimationFrame(frame);
