import {bindName} from './rider-name.js';
import {benchmark,runBenchmark} from './benchmark.js';
import {makeSound} from './sound.js';
import {adaptiveResolution,stats,previewLimiter,rendererOptions} from './rendering.js';
const audio=makeSound();
import * as T from './vendor/three.module.min.js';
import {workshop,dressing} from './workshop.js';
import {garage,styled} from './garage.js';
import {bikes as lineup,uniform} from './bikes.js';
import {makeBike} from './bmx-model.js';
import {cityPoint,clipStreetCamera,drawRoute} from './street-race-view.js';
import {directions,startCity} from './street-race.js';
import {raceCue} from './cerro.js';
import {RACES as COURSES,localCup,cupSummary,courseById,makeRace,tickRace,positions,pointAt,hopCue,wildHint,nextThreat,raceFormat,surfaceY} from './race-core.js';
import {mountTrack,trackView,moveProps,THEMES} from './race-scenery.js';
import {contactShadow,placeBikeShadow,makeSky,courseLighting} from './race-art.js';
import {makePadSeats,padsInBrowser} from './pads.js';
import {clamp,helmetFraming} from './presentation.js';
import {makeChase} from './chase.js';
import {slopeCamera} from './descent-view.js';
const chase=[makeChase(),makeChase()];
const $=id=>document.getElementById(id), stage=$('stage');
const names=[bindName($('aName')),bindName($('bName'),2)];
let labels=['Rider 1','Rider 2'];
let gfx;
try{gfx=new T.WebGLRenderer(rendererOptions());}
catch{$('error').textContent='This browser cannot start WebGL 2. Try a browser with hardware acceleration enabled.';$('start').disabled=true;}
const scene=new T.Scene(), hemi=new T.HemisphereLight(0xfde4d2,0x46625f,2.5), sun=new T.DirectionalLight(0xffcc91,2.18);
sun.position.set(-35,55,-73);scene.add(hemi,sun);
const cams=[new T.PerspectiveCamera(66,1,.18,190),new T.PerspectiveCamera(66,1,.18,190)];
const closets=[garage(),garage('split-2')];
const bikes=closets.map((book,i)=>{
 const base=n=>uniform(n,i),key=i?'b':'a';
 const build=()=>{
   $(key+'Frame').textContent=lineup[book.bike].name;
   return makeBike(scene,styled(base(book.bike),book.look,book.design));
 };
 const edit=tab=>workshop(book,base,book.bike,(...choices)=>{
   book.equip(...choices);bikes[i].dispose();bikes[i]=build();
 },false,{racing:true,tab});
 $(key+'Kit').onclick=()=>edit('Outfits');
 $(key+'Bike').onclick=()=>edit('Bike');
 return build();
});
if(gfx){gfx.toneMapping=T.ACESFilmicToneMapping;gfx.toneMappingExposure=1.13;}
const sky=makeSky();scene.add(sky);
const shades=bikes.map(()=>{const o=contactShadow();scene.add(o);return o;});
const padSeats=makePadSeats(2);
const cached=new Map(), down=new Set(), taps=[false,false], keys=[
 {go:'KeyW',left:'KeyA',right:'KeyD',brake:'KeyS',jump:'Space'},
 {go:'ArrowUp',left:'ArrowLeft',right:'ArrowRight',brake:'ArrowDown',jump:'Slash'}
];
const allKeys=new Set(keys.flatMap(k=>Object.values(k)));
let course=courseById(new URLSearchParams(location.search).get('course')), track, state, screen='menu', last=0, acc=0, viewsReady=false, ui=0;
let w=1,h=1,stack=false;
const wanted=[new T.Vector3(),new T.Vector3()], sight=new T.Vector3();
const helmet=[true,true], switched=[false,false];
function cameraLabel(i){
 const el=$(i?'bCamera':'aCamera'), mode=helmet[i]?'Chase':'First Person';
 el.textContent='P'+(i+1)+' '+mode;el.setAttribute('aria-label','Rider '+(i+1)+' camera: Switch to '+mode);
 el.setAttribute('aria-pressed',String(helmet[i]));
}
function cameraToggle(i){
 helmet[i]=!helmet[i];switched[i]=true;cameraLabel(i);
 $(i?'bCamera':'aCamera').blur();
}
cameraLabel(0);cameraLabel(1);
$('aCamera').addEventListener('click',()=>cameraToggle(0));
$('bCamera').addEventListener('click',()=>cameraToggle(1));
for(const q of COURSES){const o=document.createElement('option');o.value=q.id;o.textContent=(q.wild?'Wild Cup / ':q.downhill?'Downhill Cup / ':'')+q.title+' · '+q.length+' m';$('course').append(o);}
let splitCup=null;
$('course').value=course.id;
$('course').onchange=()=>{$('splitCupChoice').hidden=!courseById($('course').value).downhill;};
$('course').onchange();
for(const b of ['courses','choose'])$(b).addEventListener('click',()=>{clear();show('menu');});
$('start').addEventListener('click',begin);$('again').addEventListener('click',()=>{
 if(splitCup){
   if(splitCup.complete)splitCup=localCup(courseById(splitCup.plan[0]),2);
   $('course').value=splitCup.plan[splitCup.heat];
 }
 begin();
});$('restart').addEventListener('click',begin);
$('pause').addEventListener('click',pause);$('resume').addEventListener('click',pause);
function clear(){down.clear();taps.fill(false);}
function show(s){
 screen=s;$('menu').hidden=s!=='menu';$('live').hidden=s!=='go';$('paused').hidden=s!=='pause';$('results').hidden=s!=='results';
}
function pause(){
 if(screen==='go'){clear();show('pause');$('resume').focus();}
 else if(screen==='pause'){clear();show('go');document.activeElement?.blur();}
}
function prepare(c){
 track=mountTrack(scene,cached,c);
 courseLighting(scene,sky,hemi,sun,c.theme,THEMES[c.theme]);
 state=makeRace(c,'club',2,closets.map(book=>book.bike));state.humans=[0,1];state.entries=[0,1];
 for(let i=0;i<2;i++){const r=state.riders[i];r.s=-1.1;r.l=i ? .92 : -.92;if(c.street)startCity(r,r.l);else r.y=surfaceY(c,r.s,r.l);}
 viewsReady=false;acc=0;
}
function begin(){
 if(!gfx)return;
 if(screen==='menu'&&!benchmark){
   if(!$('aName').reportValidity()||!$('bName').reportValidity())return;
   labels=names.map((read,i)=>read()||'Rider '+(i+1));
   if(labels[0].toLowerCase()===labels[1].toLowerCase()){
     $('error').textContent='Choose different nicknames for the two riders.';$('bName').focus();return;
   }
   $('error').textContent='';
 }
 course=courseById($('course').value);
 if(screen==='menu')splitCup=course.downhill&&$('splitCup').checked?localCup(course,2):null;
 prepare(course);clear();show('go');
 $('aRider').textContent=labels[0];$('bRider').textContent=labels[1];
 $('courseName').textContent=(splitCup?(splitCup.heat+1)+'/4 · ':'')+course.title;document.activeElement?.blur();renderUI();
}
function resize(){
 if(!gfx)return;w=Math.max(1,stage.clientWidth);h=Math.max(1,stage.clientHeight);stack=w<660&&h>w;
 gfx.setSize(w,h,false);viewsReady=false;
}
const adapt=gfx&&adaptiveResolution(gfx,stage,resize);
const redraw=previewLimiter(),measure=gfx&&stats(gfx);
addEventListener('keydown',e=>{
 if(dressing()||audio.dialog.open)return;
 if(e.code==='Escape'&&!e.repeat&&screen==='menu'){location.assign('./');return}
 if(e.code==='Escape'&&!e.repeat&&screen==='results'){clear();show('menu');return}
 if(e.code==='Escape'&&['go','pause'].includes(screen)){e.preventDefault();if(!e.repeat)pause();return;}
 if(screen==='go'&&['KeyC','KeyP'].includes(e.code)){e.preventDefault();if(!e.repeat)cameraToggle(e.code==='KeyP'?1:0);return;}
 if(screen!=='go'||!allKeys.has(e.code))return;
 e.preventDefault();down.add(e.code);
 const i=keys.findIndex(k=>k.jump===e.code);if(!e.repeat&&i>=0)taps[i]=true;
});
addEventListener('keyup',e=>down.delete(e.code));
addEventListener('blur',clear);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='go')pause();});
function renderUI(){
 const byPlace=positions(state);
 $('clock').textContent=raceFormat(state.clock);
 $('count').textContent=state.clock<0?String(Math.ceil(-state.clock)):state.clock<.53?'GO!':'';
 for(let i=0;i<2;i++){
   const r=state.riders[i], key=i?'b':'a', place=byPlace.indexOf(r)+1;
   $(key+'Place').textContent=r.finishTime!==null?raceFormat(r.finishTime):place+' / 2';
   $(key+'Speed').textContent=Math.round(r.speed*2.237)+' MPH';
   $(key+'Progress').style.width=clamp(r.s/course.length,0,1)*100+'%';
   const map=$(key+'Map');map.hidden=!course.street;
   if(course.street){
     drawRoute(map,r,state.riders,state.entries);
     $(key+'Hint').textContent=(r.notice==='RIDER BUMP'||r.notice?.includes('BOOST'))&&r.noticeUntil>state.clock?r.notice:directions(r);continue;
   }
   const threat=nextThreat(course,r,state.clock), cue=hopCue(course,r,threat,state.clock);
   $(key+'Hint').textContent=r.finishTime!==null?'FINISHED':cue?'HOP NOW':wildHint(course,r,threat,state.clock)||(course.technical&&raceCue(r))||(r.noticeUntil>state.clock?r.notice:r.splits.length?'Split '+r.checkpoint+' · '+raceFormat(r.splits.at(-1)):'');
 }
}
function results(){
 const ranks=positions(state), first=ranks[0], second=ranks[1], gap=(second.finishTime??Infinity)-(first.finishTime??Infinity);
 $('resultLabel').textContent=course.title.toUpperCase()+' / SPLIT SCREEN';
 $('winner').textContent=first.finishTime===null?'Race ended':gap<.01?'Photo finish tie!':labels[first.index]+' wins!';
 $('times').replaceChildren(...ranks.map(r=>{
   const li=document.createElement('li');
   li.textContent=labels[r.index]+' · '+lineup[r.bike].name+' · '+(r.finishTime===null?'Did not finish':raceFormat(r.finishTime)+(r.airFinish?' · Airborne finish':''));
   return li;
 }));
 $('splitCupBoard').hidden=!splitCup;
 $('again').textContent='Rematch';
 if(splitCup){
   splitCup.finish(state);
   $('splitCupBoard').textContent=cupSummary(splitCup,labels);
   $('again').textContent=splitCup.complete?'Race Cup again':'Next · '+courseById(splitCup.plan[splitCup.heat]).title;
 }
 clear();show('results');$('again').focus();
}
function draw(dt){
 moveProps(track,course,state.clock);
 for(let i=0;i<2;i++){
   const r=state.riders[i], p=course.street?cityPoint(r):pointAt(course,r.s,r.l);
   const a=p.a+clamp(r.vl*.054,-.34,.34);
   bikes[i].model({x:p.x,y:r.y,z:p.z,a,airSpin:0,wheel:r.wheel,crank:r.crank,speed:r.speed,tuck:r.tuck,compression:r.compression??0,roll:r.roll,steer:r.steer,pitch:r.pitch});
   const ground=course.street?p.y:surfaceY(course,r.s,r.l);
   placeBikeShadow(shades[i],p,ground,a,p.pitch,r.y);
 }
 gfx.setScissorTest(true);
 for(let i=0;i<2;i++){
   const x=stack?0:i===0?0:Math.floor(w/2), y=stack?(i===0?Math.floor(h/2):0):0;
   const width=stack?w:i===0?Math.floor(w/2):w-Math.floor(w/2), height=stack?(i===0?h-Math.floor(h/2):Math.floor(h/2)):h;
   const camera=cams[i],r=state.riders[i], p=course.street?cityPoint(r):pointAt(course,r.s,r.l), isHelmet=helmet[i]&&screen!=='menu';
   p.rise=bikes[i].rise;
   camera.aspect=width/height;
   if(isHelmet){
     const c=helmetFraming(camera.aspect,p.a+clamp(r.vl*.04,-.22,.22),r.pitch,r.steer), v=bikes[i].eye(wanted[i],camera.aspect);
     camera.position.copy(v);
     sight.set(camera.position.x+c.dx*6,camera.position.y+Math.tan(c.lookDown)*6,camera.position.z+c.dz*6);
     camera.near=.065;camera.fov=c.fov;
     if(course.downhill)slopeCamera(camera,sight,course,r,p,true);
     camera.lookAt(sight);
   }else if(screen!=='menu'){
     chase[i](camera,sight,p,r,dt,!viewsReady||switched[i],true);
     if(course.downhill)slopeCamera(camera,sight,course,r,p);
     if(course.street)clipStreetCamera(r,camera);
     camera.lookAt(sight);
   }else{
     const v=wanted[i],back=7.25+r.speed*.08;
     v.set(p.x-Math.sin(p.a)*back,r.y+3.05,p.z-Math.cos(p.a)*back);
     if(viewsReady&&!switched[i])camera.position.lerp(v,1-Math.exp(-dt*7));else camera.position.copy(v);
     const q=course.street?{x:p.x+4*Math.sin(p.a),z:p.z+4*Math.cos(p.a)}:pointAt(course,r.s+4,r.l);
     if(course.street)clipStreetCamera(r,camera);
     camera.near=.18;camera.fov=66;camera.lookAt(q.x,r.y+1.15,q.z);
   }
   switched[i]=false;camera.updateProjectionMatrix();
   trackView(track,r.s);bikes[i].setHelmetView(isHelmet);
   sky.position.copy(camera.position);gfx.setViewport(x,y,width,height);gfx.setScissor(x,y,width,height);track.pack(camera,r,state.clock);gfx.render(scene,camera);
   bikes[i].setHelmetView(false);
 }
 viewsReady=true;gfx.setScissorTest(false);
}
function frame(t){
 const dt=Math.min(.20,last?(t-last)/1000:0);last=t;
 const assignment=padSeats.poll(padsInBrowser()), pads=$('firstPad').value==='1'?[assignment[1],assignment[0]]:assignment;
 if((ui%5)===0){
   for(let i=0;i<2;i++){
     const label=labels[i]+(pads[i].connected?' · Controller':'');
     $(i?'bRider':'aRider').textContent=label;
     $(i?'bPad':'aPad').textContent=pads[i].connected?'Controller connected':'Keyboard ready';
   }
 }
 if(!document.hidden&&pads.some(p=>p.pauseTap)&&['go','pause'].includes(screen))pause();
 if(screen==='go'){
   if(!document.hidden)for(let i=0;i<2;i++)if(pads[i].cameraTap)cameraToggle(i);

   for(let i=0;i<2;i++)if(pads[i].jumpTap)taps[i]=true;
   acc+=dt;
   const auto=$('auto').checked;
   while(acc>=1/120){
     const buttons=keys.map((k,i)=>{
       const p=pads[i], turn=+down.has(k.left)-+down.has(k.right);
       return {go:auto||down.has(k.go)||p.go,turn:turn||p.turn,brake:down.has(k.brake)||p.brake,jump:taps[i]||down.has(k.jump)||p.jump};
     });
     taps.fill(false);tickRace(state,buttons,1/120);acc-=1/120;
   }
   if((ui++%3)===0)renderUI();
   if(state.phase==='results')results();
 }
 const r=state.riders[0],other=state.riders[1];
 audio.update(r,{second:other,active:screen==='go'||screen==='results',dirt:course.id==='pines'||course.id==='canyon',clock:state.clock,finish:r.finishTime!=null||other.finishTime!=null,
   pedal:$('auto').checked||down.has(keys[0].go)||pads[0].go||pads[1].go||down.has(keys[1].go),braking:keys.some((k,i)=>down.has(k.brake)||pads[i].brake)});
 const active=screen==='go';
 if(!active)ui++;
 adapt(dt,t,active);
 if(redraw(t,active)){draw(dt);measure(active)}
 if(!benchmark)requestAnimationFrame(frame);
}
if(gfx){stage.append(gfx.domElement);gfx.domElement.setAttribute('aria-label','Two split-screen racing views');resize();prepare(course);
 if(benchmark){
   $('auto').checked=true;cameraToggle(0);
   runBenchmark(gfx,frame,()=>{last=0;begin();state.clock=0},'Split '+course.title,()=>state.clock);
 }else requestAnimationFrame(frame);
}
