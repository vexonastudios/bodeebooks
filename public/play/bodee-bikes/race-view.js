import {addTouchIcons,addMenuIcons} from './touch-icons.js';
import {games} from './contest.js';
import {makeChase} from './chase.js';
import {bindName,rememberName} from './rider-name.js';
import {benchmark,runBenchmark} from './benchmark.js';
import {viewLabel,switchView} from './presentation.js';
import {makeSound} from './sound.js';
import {adaptiveResolution,stats,previewLimiter,rendererOptions} from './rendering.js';
const audio=makeSound();
import * as T from './vendor/three.module.min.js';
import {makePadSeats,padsInBrowser} from './pads.js';
import {makeBike} from './bmx-model.js';
import {section} from './descent.js';
import {raceCue} from './cerro.js';
import {maxRiders,hasSpace,colours,jerseys,plate} from './roster.js';
import {slopeCamera} from './descent-view.js';
import {cameraSettings,clamp,follow,viewNames,helmetViewIndex,helmetFraming,startingView} from './presentation.js';
import {cityPoint,clipStreetCamera,drawRoute} from './street-race-view.js';
import {directions,route} from './street-race.js';
import {RACES as COURSES,localCup,cupSummary,RIDERS,DIFFICULTIES,makeRace,tickRace,positions,courseById,pointAt,surfaceY,raceFormat,wildHint,nextThreat,hazardLane,hopCue} from './race-core.js';
import {familyAvailable,makeFamilyNet} from './family-net.js';
import {fabric} from './fabric.js';
import {suitColors} from './bmx-rider.js';
import {workshop,dressing,closeWorkshop,inspectBike,refreshInspection} from './workshop.js';
import {bikes,uniform,validBike} from './bikes.js';
import {garage,styled,plateOf} from './garage.js';
import {managed,garageReady} from './guard-net.js';
import {GhostTape,ghostAt,parseGhost} from './ghost.js';
import {THEMES,mountTrack,trackView,moveProps} from './race-scenery.js';
import {contactShadow,placeBikeShadow,makeSky,courseLighting} from './race-art.js';
const $=id=>document.getElementById(id), stage=$('stage');
const soloName=managed?()=>'':bindName($('soloName')),familyName=managed?()=>'':bindName($('riderName'));
const familyMenu=$('familyMenu');
let leaving=false,connecting=false;
const get=(k,f)=>{try{return localStorage.getItem(k)??f;}catch{return f;}};
const set=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const keyFor=(course,level)=>'curbline-race:'+(course.id==='yard'?'yard-fork':course.street?'rally-gold':course.technical?course.id+'-p6':course.id)+':'+level;
const personal=(c,l)=>Number(get(keyFor(c,l),0))||0;
const ghostKey=(c,l)=>keyFor(c,l)+':ghost';
let trace=null, ghostOn=get('curbline-ghost','1')==='1';$('ghostOn').checked=ghostOn;
const tape=new GhostTape();
const deepCourse=new URLSearchParams(location.search).get('course');
let chosen=courseById(COURSES.some(c=>c.id===deepCourse)?deepCourse:get('curbline-course','canal')), level=get('curbline-competition','club');
if(!Object.hasOwn(DIFFICULTIES,level))level='club';
const touchLayout=matchMedia('(pointer:coarse),(max-width:650px)');
let assist=get('curbline-auto',touchLayout.matches?'1':'0')==='1';
if(touchLayout.matches)$('help').textContent='Hold the green GO button or turn on Auto-pedal. Steer with the arrows, hold Brake to slow down and tap Hop for beams.';
$('familyAssist').checked=$('assist').checked=assist;
document.querySelector('input[name=level][value='+level+']').checked=true;
let soloGarage=managed?null:garage();
const racers=Array.from({length:maxRiders},(_,i)=>{
 const r=RIDERS[i]??{...RIDERS[i%4],name:'Rider '+plate(i),number:String(i+27),jersey:jerseys[i],helmet:parseInt(colours[i].slice(1),16)};
 return {...r,color:'#'+r.jersey.toString(16).padStart(6,'0')};
});
const placeText=['','First place!','Second place','Third place','Fourth place','Fifth place','Sixth place','Seventh place','Eighth place','Ninth place','Tenth place','Eleventh place','Twelfth place'];
const NS='http://www.w3.org/2000/svg';
let gfx;
try{gfx=new T.WebGLRenderer(rendererOptions());}
catch{
 $('run').disabled=true;$('help').textContent='This browser couldn’t start WebGL 2. Open in a browser with hardware acceleration enabled.';
}
if(gfx){
 stage.appendChild(gfx.domElement);
 gfx.domElement.setAttribute('aria-label','3D BMX race track');
 gfx.outputColorSpace=T.SRGBColorSpace;
 gfx.toneMapping=T.ACESFilmicToneMapping;gfx.toneMappingExposure=1.13;

}
const scene=new T.Scene(), cam=new T.PerspectiveCamera(62,1,.16,240);
const light=new T.HemisphereLight(0xffebd6,0x425f57,2.50), sun=new T.DirectionalLight(0xffd4a1,2.25);
sun.position.set(-35,38,-60);scene.add(light,sun);
const sky=makeSky();scene.add(sky);
const equipped=racers.map((_,i)=>i?0:soloGarage?.look??0);
// Human riders share the garage models. CPU entries keep their original kit.
const raceFrames=racers.map((_,i)=>i?null:soloGarage?.bike??null);
const designs=racers.map((_,i)=>i?0:soloGarage?.design??0);
const paint=i=>styled(raceFrames[i]===null?racers[i]:uniform(raceFrames[i],i),equipped[i],designs[i]);
const jerseyColor=i=>'#'+paint(i).jersey.toString(16).padStart(6,'0');
racers[0].color=jerseyColor(0);
const bikeModels=RIDERS.map((_,i)=>makeBike(scene,paint(i)));
function dress(i,look=0,bike=null,design=0){
 if(equipped[i]===look&&raceFrames[i]===bike&&designs[i]===design)return;
 designs[i]=design;
 raceFrames[i]=bike;
 equipped[i]=look;racers[i].color=jerseyColor(i);
 refreshInspection(i,bike===null?null:paint(i));
 bikeModels[i]?.dispose();bikeModels[i]=null;
 shadows[i].visible=tags[i].o.visible=false;
}
$('soloGarage').hidden=managed;
function soloChoice(){
 $('soloFrame').textContent=bikes[soloGarage.bike].name;
 dress(0,soloGarage.look,soloGarage.bike,soloGarage.design);
}
function editSolo(tab){
 workshop(soloGarage,i=>uniform(i,0),soloGarage.bike,(...choices)=>{
   soloGarage.equip(...choices);soloChoice();tags[0].draw(racers[0].name);
 },false,{racing:true,tab});
}
let ghostModel;
function prepareGhost(){
 if(ghostModel)return;
 ghostModel=makeBike(scene,{jersey:0x93ffe0,helmet:0xdefff3,bike:0x8ef7dc});
 const ghostMaterial=new T.MeshBasicMaterial({color:0xa9ffe0,transparent:true,opacity:.30,depthWrite:false});
 ghostModel.bike.traverse(o=>{if(o.isMesh){o.material=ghostMaterial;o.renderOrder=2;}});
 ghostModel.bike.visible=false;
}
let familySeat=0, familySnapshot=null, familyGen=-1, familyRank=[], familyActive=false, famUIKey='', holdNetwork=false;
const tags=racers.map((r,i)=>{
 const c=document.createElement('canvas');c.width=160;c.height=72;
 const ctx=c.getContext('2d'), tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
 function draw(name){
   ctx.clearRect(0,0,160,72);ctx.fillStyle='#14292fee';ctx.fillRect(9,10,142,52);ctx.fillStyle=r.color;ctx.fillRect(9,58,142,4);
   ctx.fillStyle='#fff9e7';ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='900 31px system-ui';ctx.fillText(name,80,37,125);
   tx.needsUpdate=true;
 }
 draw(r.name);

 const o=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthWrite:false,sizeAttenuation:false}));
 o.scale.set(.114,.051,1);o.visible=false;scene.add(o);return {o,draw};
});
const shadows=racers.map(()=>{const s=contactShadow();s.visible=false;scene.add(s);return s;});
const tracks=new Map();
let track, state=makeRace(chosen,level), screen='menu', last=0, acc=0, ui=0, camReady=false, resultReady=false, standingSig='';
let view=startingView(new URLSearchParams(location.search).get('view'),get('curbline-race-camera'),managed);
const chase=makeChase();
const target=new T.Vector3(), camPos=new T.Vector3();
let keyState=new Set(), pointerState=new Map(), hopQueued=false;
const padSeats=makePadSeats(1);
const controlsByCode={KeyW:'go',ArrowUp:'go',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump'};
const humanNames={beam:'HOP THE BEAM',mud:'AVOID MUD',cart:'WATCH THE CART',gate:'WATCH THE MOVING GATE',ramp:'OPTIONAL KICKER',barrel:'WEAVE THE BARRELS',rock:'AVOID THE ROCKS',cones:'FIND A GAP',boost:'GREEN STRIP = BOOST'};
const nowKeys=(key)=>[...keyState].some(code=>controlsByCode[code]===key)||[...pointerState.values()].includes(key);
function clearInput(){hopQueued=false;keyState.clear();pointerState.clear();document.querySelectorAll('[data-down]').forEach(b=>b.removeAttribute('data-down'));}
function show(name){
 if(screen!==name)closeWorkshop();
 if(screen!==name&&familyMenu.open)familyMenu.close();
 screen=name;
 $('routeMap').hidden=!chosen.street||!['ride','familyRace','pause'].includes(name);
 for(const [id,condition] of Object.entries({menu:name==='menu',paused:name==='pause',result:name==='result',
  familyCreate:name==='familyCreate',familyLobby:name==='familyLobby',familyResults:name==='familyResults',
  hud:['ride','result','familyRace','familyResults'].includes(name),quick:['ride','familyRace'].includes(name),
  controls:['ride','familyRace'].includes(name),progressPanel:['ride','familyRace'].includes(name),keys:name==='ride'}))$(id).hidden=!condition;
 if(!['ride','familyRace'].includes(name)){$('hint').hidden=true;$('callout').textContent='';}
 $('pause').textContent=name==='familyRace'?'Menu':'Pause';
 $('pause').classList.toggle('roomMenu',name==='familyRace');
 $('pause').title=name==='familyRace'?'Race menu (Esc)':'Pause and exit options (Esc)';
 if(name!=='familyRace')$('netBanner').hidden=true;
}
function mount(c){
 $('game').classList.toggle('wildRace',!!c.wild||!!c.downhill);
 track=mountTrack(scene,tracks,c);
 courseLighting(scene,sky,light,sun,c.theme,THEMES[c.theme]);
 camReady=false;
}
function viewButton(){
 const el=$('view');el.textContent=viewLabel(switchView(view));$('familyFirst').checked=$('first').checked=view===helmetViewIndex;
 el.setAttribute('aria-label','Switch to '+el.textContent);
}
function cycle(extra=false){const old=view;view=switchView(view,extra===true);if(old!==view)camReady=false;if(!managed)set('curbline-race-camera',viewNames[view]);viewButton();}
viewButton();
function miniRoute(c){
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','courseVisual');
 svg.setAttribute('viewBox','0 0 160 64');svg.setAttribute('aria-hidden','true');
 const points=[];
 if(c.street)for(const p of route)points.push([105-p.x*.64,25-p.z*.42]);
 else for(let i=0;i<=36;i++){const p=pointAt(c,c.length*i/36);points.push([10+i*140/36,c.downhill?54-p.y*33/c.lines[0].y:32+p.x*.65]);}
 const d=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
 const bg=document.createElementNS(NS,'rect');bg.setAttribute('width','160');bg.setAttribute('height','64');
 bg.setAttribute('fill',c.background??(c.id==='paseo'?'#593434':c.id==='yard'?'#43373a':c.id==='pines'?'#294935':c.id==='harbor'?'#283359':'#224748'));svg.appendChild(bg);
 if(c.downhill){
   const shape=(d,col,opacity=1)=>{
     const path=document.createElementNS(NS,'path');
     path.setAttribute('d',d);path.setAttribute('fill',col);path.setAttribute('opacity',opacity);svg.appendChild(path);
   };
   const night=c.id==='skyline',glacier=c.id==='glacier';
   shape('M127 6a10 10 0 1 0 .1 0',night?'#fff2da':c.accent,.92);
   if(night){
     for(let i=0;i<17;i++){
       const x=10*i,y=13+(i*17)%22;
       shape('M'+x+' '+y+'h9v48h-9z','#101935');
       for(let j=0;j<3;j++)shape('M'+(x+2)+' '+(y+3+j*5)+'h4v2h-4z',i%3?c.accent:'#62ffff',.64);
     }
   }else if(glacier){
     shape('M0 42L37 12L59 31L89 4L145 45L160 31V64H0Z','#458ba7');
     shape('M23 24L37 12L54 27L37 21L30 25L29 21ZM64 26L89 4L113 22L92 16L85 24L83 18Z','#e5faff');
   }else if(c.id==='spillway'){
     shape('M0 9H27L33 16V27H48L53 13H68L74 29H80V35H94L99 17H108L118 30H146V12H160V64H0Z','#bb6036');
     shape('M0 19H23V33H41V42H70V64H0ZM105 43H134V35H160V64H105Z','#6e392c');
   }else{
     shape('M0 11H24V17H60V24H78V33H95V40H160V64H0Z','#387284');
     shape('M0 29H59V24L67 16L75 24V42H0ZM85 43H101V26H105V16H108V26H112V46H85Z','#ef9253');
     shape('M85 43H160V64H120Z','#62d8e9');
   }
   const terrain=document.createElementNS(NS,'path');
   terrain.setAttribute('d',d+' L150 64 H10Z');
   terrain.setAttribute('fill',c.accent);terrain.setAttribute('opacity','.19');svg.appendChild(terrain);
   for(const f of c.forks){
     const flag=document.createElementNS(NS,'path'),x=10+f.start*140/c.length;
     const y=54-pointAt(c,f.start).y*33/c.lines[0].y;
     flag.setAttribute('d','M'+x+' '+y+'v-12l7 3-7 3');
     flag.setAttribute('stroke','#fff6ca');flag.setAttribute('fill','#fff6ca');svg.appendChild(flag);
   }
 }
 for(const [width,color] of [[c.downhill?8:12,'#102625'],[c.downhill?3.5:5,c.accent??(c.id==='paseo'?'#ffc170':c.id==='yard'?'#f5bd86':c.id==='pines'?'#c9ff72':c.id==='harbor'?'#b4b2ff':'#6bffe0')]]){
   const path=document.createElementNS(NS,'path');path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width',width);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.appendChild(path);
 }
 for(const i of [0,points.length-1]){
   const dot=document.createElementNS(NS,'circle');dot.setAttribute('cx',points[i][0]);dot.setAttribute('cy',points[i][1]);
   dot.setAttribute('r','4');dot.setAttribute('fill','#fff5df');svg.appendChild(dot);
 }
 return svg;
}
$('familyFirst').onchange=$('first').onchange=()=>cycle();
$('records').onclick=()=>{
 const table=$('localTimes');table.replaceChildren();
 for(const value of ['Course','Rookie','Club','Fast']){
    const el=document.createElement('b');el.textContent=value;table.append(el);
 }
 const original={id:'rally',title:'Original Rally'};
 const history=Object.keys(DIFFICULTIES).some(l=>personal(original,l))?[...COURSES,original]:COURSES;
 for(const c of history){
   const label=document.createElement('strong');label.textContent=c.title;table.append(label);
   for(const l of Object.keys(DIFFICULTIES)){
     const el=document.createElement('span');el.textContent=raceFormat(personal(c,l)||null);table.append(el);
   }
 }
 $('history').showModal();
};
const courseButtons=COURSES.map(c=>{
 const b=document.createElement('button');b.type='button';b.className='course';b.dataset.track=c.id;
 b.appendChild(miniRoute(c));
 const copy=document.createElement('span');copy.className='courseCopy';
 const name=document.createElement('b');name.textContent=c.title;
 const desc=document.createElement('small');desc.textContent=c.grade+' · '+c.length+' m';
 const pb=document.createElement('small');pb.className='pb';
 copy.append(name,desc,pb);b.append(copy);$('courseList').append(b);
 b.addEventListener('click',()=>choose(c));
 return {b,c,pb};
});
$('wildSeries').onclick=()=>choose(COURSES.find(c=>c.wild));
$('hillCup').checked=new URLSearchParams(location.search).get('cup')==='downhill';
$('hillSeries').onclick=()=>{if(!chosen.downhill)$('hillCup').checked=true;choose(courseById('cerro'));};
$('leagueSeries').onclick=()=>choose(COURSES[0]);
const leagueHelp=$('help').textContent;
function menuLabels(){
 $('wildSeries').setAttribute('aria-pressed',String(!!chosen.wild));
 $('hillSeries').setAttribute('aria-pressed',String(!!chosen.downhill));
 $('leagueSeries').setAttribute('aria-pressed',String(!chosen.wild&&!chosen.downhill));
 $('courseList').classList.toggle('descent',!!chosen.downhill);
 $('courseList').classList.toggle('wild',!!chosen.wild);
 $('help').textContent=chosen.wild?'Race against the computer here. For a family Cup, choose a Wild Cup track and the four-race format in your room.':chosen.street?'The map stays north up. Green shows the route. Gold shows Freight Court and Clock Garden shortcuts. Land inside the gold stripes for a boost. Auto-pedal leaves steering to you.':leagueHelp;
 $('hillChoice').hidden=!chosen.downhill;
 if(chosen.technical)$('help').textContent='Hold Brake on orange, release at the target speed. Hop on the mint ramp stripe for extra lift. Gold takes the shortcut, turquoise the bypass.';
 else if(chosen.downhill)$('help').textContent='Gold is the shortcut. Take turquoise to skip gaps and hurdles. For multiplayer, choose Downhill Cup in the family room.';
 for(const {b,c,pb} of courseButtons){
   b.hidden=!!c.wild!==!!chosen.wild||!!c.downhill!==!!chosen.downhill;
   b.setAttribute('aria-pressed',String(c.id===chosen.id));
   const best=personal(c,level);pb.textContent=best?'Best '+raceFormat(best):' ';
 }
 $('run').textContent=chosen.downhill&&$('hillCup').checked?'Start Downhill Cup':'Race '+chosen.title;
 $('courseTip').textContent=chosen.info;
}
function choose(c){
 if(!managed&&soloGarage.persistent)soloGarage=garage();
 if(soloGarage)soloChoice();
 for(let i=1;i<racers.length;i++)dress(i);
 familyActive=false;tags.forEach((t,i)=>t.draw(racers[i].name));
 chosen=c;set('curbline-course',c.id);
 state=makeRace(c,level);mount(c);menuLabels();
}
function menu(){
 soloCup=null;clearInput();
 show('menu');choose(chosen);
 $('courseList').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
function clearRibbon(){
 $('ribbon').querySelectorAll('.tick,.dot').forEach(x=>x.remove());
 for(const s of chosen.checkpoints){
   const tick=document.createElement('i');tick.className='tick';tick.style.left=s/chosen.length*100+'%';$('ribbon').append(tick);
 }
 return racers.slice(0,familyActive?familySnapshot.seats.length:4).map((r,i)=>{
   const el=document.createElement('i');el.className='dot'+(i?'':' player');
   el.style.setProperty('--player',r.color);$('ribbon').append(el);return el;
 });
}
let dots=clearRibbon(),soloCup=null;
$('hillCup').onchange=menuLabels;
function begin(){
 if(!gfx||!$('soloName').reportValidity())return;
 racers[0].name=soloName()||'You';
 if(screen==='menu')soloCup=chosen.downhill&&$('hillCup').checked?localCup(chosen,4):null;
 $('raceRider').textContent=soloCup?'DOWNHILL CUP  ·  '+(soloCup.heat+1)+'/4':soloName()||'BMX RACE LEAGUE';
 clearInput();state=makeRace(chosen,level,RIDERS.length,[soloGarage?.bike]);acc=0;resultReady=false;standingSig='';camReady=false;
 tape.reset();trace=ghostOn?parseGhost(get(ghostKey(chosen,level),''),chosen):null;
 if(trace)prepareGhost();
 $('ghostStatus').hidden=!trace;
 dots=clearRibbon();$('routeName').textContent=chosen.title;$('advance').style.width='0%';
 audio.update(state.riders[0],{active:false});show('ride');$('callout').textContent='3';$('callout').classList.add('burst');
 document.activeElement?.blur();renderUI();
}
function togglePause(){
 if(screen==='ride'){
   clearInput();acc=0;$('pausedDetail').textContent=chosen.title+' · '+DIFFICULTIES[level].label+' competition';
   show('pause');$('resume').focus({preventScroll:true});
 }else if(screen==='pause'){
   clearInput();show('ride');document.activeElement?.blur();
 }
}
$('run').addEventListener('click',begin);$('again').addEventListener('click',()=>{
 if(soloCup){
   if(soloCup.complete)soloCup=localCup(courseById(soloCup.plan[0]),4);
   choose(courseById(soloCup.plan[soloCup.heat]));
 }
 begin();
});
$('view').addEventListener('click',()=>{cycle();$('view').blur()});$('resume').addEventListener('click',togglePause);
$('pause').addEventListener('click',()=>screen==='familyRace'?openExit():togglePause());$('restart').addEventListener('click',begin);
$('pick').addEventListener('click',menu);$('switch').addEventListener('click',menu);
for(const radio of document.querySelectorAll('input[name=level]'))radio.addEventListener('change',()=>{level=radio.value;set('curbline-competition',level);menuLabels();});
for(const id of ['assist','familyAssist'])$(id).addEventListener('change',e=>{
 assist=e.target.checked;
 $('familyAssist').checked=$('assist').checked=assist;
 showPedalMode();
 set('curbline-auto',assist?'1':'0');
});
$('ghostOn').addEventListener('change',()=>{ghostOn=$('ghostOn').checked;set('curbline-ghost',ghostOn?'1':'0');});
addTouchIcons($('controls'));
function showPedalMode(){
 const go=$('controls').querySelector('[data-key="go"]');
 go.querySelector('span').textContent=assist?'AUTO-PEDAL':'HOLD TO GO';
 go.classList.toggle('automatic',assist);
}
showPedalMode();
addMenuIcons($('quick'));
for(const b of document.querySelectorAll('[data-key]')){
 b.addEventListener('pointerdown',e=>{
   if(!['ride','familyRace'].includes(screen))return;e.preventDefault();b.setPointerCapture(e.pointerId);
   pointerState.set(e.pointerId,b.dataset.key);if(b.dataset.key==='jump')hopQueued=true;b.setAttribute('data-down','');
 });
 function release(e){pointerState.delete(e.pointerId);if(!nowKeys(b.dataset.key))b.removeAttribute('data-down');}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,release);
}
addEventListener('keydown',e=>{
 if(dressing()||audio.dialog.open||$('history').open||familyMenu.open)return;
 if(e.code==='Escape'&&!['ride','pause'].includes(screen)){
   e.preventDefault();
   if(e.repeat||connecting||leaving)return;
   if(['familyRace','familyLobby','familyResults'].includes(screen))openExit();
   else if(screen==='result')menu();
   else if(screen==='familyCreate')backToLeague();
   else if(screen==='menu')location.assign('./');
   return;
 }
 if(e.code==='KeyF'&&!e.repeat&&['ride','familyRace'].includes(screen)){cycle(true);return}
 if(e.code==='Escape'&&(screen==='ride'||screen==='pause')){e.preventDefault();if(!e.repeat)togglePause();return;}
 if(!['ride','familyRace'].includes(screen))return;
 if(e.code==='KeyC'){e.preventDefault();if(!e.repeat)cycle();return;}
 if(e.code==='KeyR'&&screen==='ride'){e.preventDefault();if(!e.repeat)begin();return;}
 if(!controlsByCode[e.code])return;
 if(e.code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.closest('#quick'))return;
 e.preventDefault();if(e.code==='Space'&&!e.repeat)hopQueued=true;keyState.add(e.code);
});
addEventListener('keyup',e=>keyState.delete(e.code));
addEventListener('blur',()=>{clearInput();if(screen==='familyRace'){holdNetwork=true;net.send(performance.now(),{brake:true,paused:true},false,true);}});
addEventListener('focus',()=>{holdNetwork=false;});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='ride')togglePause();
 if(screen==='familyRace'){holdNetwork=document.hidden;clearInput();if(holdNetwork)net.send(performance.now(),{brake:true,paused:true},false,true);}});
function resize(){
 if(!gfx)return;
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
 gfx.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
}
const adapt=gfx&&adaptiveResolution(gfx,stage,resize);
const redraw=previewLimiter(),measure=gfx&&stats(gfx);
resize();
function showFinish(){
 resultReady=true;clearInput();const r=state.riders[0], place=positions(state).findIndex(x=>x===r)+1;
 const best=personal(chosen,level), pb=!best||r.finishTime<best;
 if(pb){
   set(keyFor(chosen,level),r.finishTime);
   const recording=tape.serialize();set(ghostKey(chosen,level),recording);
 }
 $('resultLabel').textContent=chosen.title.toUpperCase()+' / '+DIFFICULTIES[level].label.toUpperCase();
 $('resultTitle').textContent=placeText[place];
 const winner=positions(state)[0], behind=winner.finishTime===null?0:r.finishTime-winner.finishTime;
 $('resultStats').textContent=raceFormat(r.finishTime)+' · '+(pb?'New personal best · ':'')+(r.airFinish?'Airborne finish · ':'')+(behind>0&&behind<.5?behind.toFixed(2)+' s off first · ':'')+(chosen.technical?(r.apexes||0)+' clean turns · ':'')+r.clears+' clean '+(r.clears===1?'hop':'hops')+' · '+r.faults+' '+(r.faults===1?'clip':'clips');
 if(chosen.street)$('resultStats').textContent+=' · '+(r.boosts??0)+'/2 gold landings';
 $('mySplits').textContent='Splits  ·  '+r.splits.map(raceFormat).join('  /  ');
 if(soloGarage&&r.finishTime!=null){
   const xp=soloGarage.finish(chosen.id,place);
   if(xp)$('resultStats').textContent+=' · +'+xp+' Garage XP';
 }
 $('soloCupBoard').hidden=!soloCup;
 $('again').textContent='Race again';
 if(soloCup){
   // Resolve the remaining bots immediately so a winning rider can continue.
   while(state.phase!=='results')tickRace(state,{},1/120);
   soloCup.finish(state);
   $('soloCupBoard').textContent=cupSummary(soloCup,racers.map(r=>r.name));
   $('again').textContent=soloCup.complete?'Race Cup again':'Next · '+courseById(soloCup.plan[soloCup.heat]).title;
 }
 show('result');$('again').focus({preventScroll:true});
}
function renderStandings(){
 const standings=positions(state);
 const sig=standings.map(r=>r.index+':'+r.finishTime).join(',')+'|'+state.phase;
 if(sig===standingSig)return;
 standingSig=sig;const nodes=standings.map((r,i)=>{
   const item=document.createElement('li');if(!r.index)item.className='you';
   const place=document.createElement('b');place.textContent=i+1;
   const color=document.createElement('i');color.className='swatch';color.style.setProperty('--player',racers[r.index].color);
   const name=document.createElement('span');name.textContent=racers[r.index].name;
   if(!r.index){
     const bike=document.createElement('small');bike.className='raceBike';bike.textContent=bikes[r.bike].name;
     name.append(bike);
   }
   const time=document.createElement('strong');time.textContent=r.finishTime!==null?raceFormat(r.finishTime):state.phase==='results'?'DNF':'Racing';
   item.append(place,color,name,time);return item;
 });
 $('standings').replaceChildren(...nodes);
}
function renderUI(){
 const r=state.riders[screen==='familyRace'||screen==='familyResults'?familySeat:0], rank=familyActive?familyRank.indexOf(r.index)+1:positions(state).findIndex(x=>x===r)+1;
 $('place').textContent=(rank>0?rank:'—')+' / '+(familyActive?familyRank.length||4:4);
 $('raceTime').textContent=raceFormat(r.finishTime??state.clock);
 if(screen==='result'){renderStandings();return;}
 if(!['ride','familyRace'].includes(screen))return;
 const progress=clamp(r.s/chosen.length,0,1)*100;
 $('advance').style.width=progress+'%';
 state.riders.forEach((x,i)=>{
   dots[i].hidden=familyActive&&!familyRank.includes(i);
   dots[i].classList.toggle('player',i===(familyActive?familySeat:0));
   dots[i].style.left=clamp(x.s/chosen.length*100,0,100)+'%';
 });
 if(chosen.street)drawRoute($('routeMap'),r,state.riders,familyActive?familyRank:null);
 const cue=chosen.technical?raceCue(r):'';
 const meter=$('raceCue');
 meter.hidden=!cue;
 if(cue){
   if(meter.textContent!==cue)meter.textContent=cue;
   meter.classList.toggle('lostGrip',r.slide>.45);
   const power=r.slide>.45?r.slide:r.sling>0?r.sling/.82:r.draft;
   meter.style.setProperty('--charge',Math.round(100*(power||0))+'%');
 }
 $('mph').textContent=Math.round(r.speed*2.237);
 if(chosen.downhill)$('routeName').textContent=section(r.s,chosen);
 $('remaining').textContent=Math.min(chosen.length,Math.max(0,Math.ceil(chosen.length-r.s)))+' m to go';
 $('splits').textContent='Split '+r.checkpoint+' / '+chosen.checkpoints.length+(r.splits?.length?' · '+raceFormat(r.splits.at(-1)):'');
 if(trace){
   const replay=ghostAt(trace,state.clock), gap=replay?Math.round(r.s-replay.s):0;
   $('ghostStatus').textContent=gap?'VS BEST · '+Math.abs(gap)+' m '+(gap>0?'ahead':'behind'):'BEST GHOST';
 }
 const count=state.clock<0?String(Math.ceil(-state.clock)):state.clock<.64?'GO!':'';
 let label=screen==='familyRace'&&r.finishTime!==null?'FINISHED':count||(r.noticeUntil>state.clock?r.notice:'');
 if(label&&label.startsWith('GATE ')&&r.checkpoint){
   const at=r.splits.at(-1);
   const times=state.riders.filter(other=>!familyActive||familyRank.includes(other.index))
    .map(other=>other.splits?.[r.checkpoint-1]).filter(Number.isFinite);
   const delta=at-Math.min(...times);
   if(Number.isFinite(delta))label+='  ·  '+(delta<.005?'FIRST':('+'+delta.toFixed(2)+' s'));
 }
 if($('callout').textContent!==label)$('callout').textContent=label;
 $('callout').classList.toggle('burst',!!count);
 $('callout').classList.toggle('starting',state.clock<0);
 const h=nextThreat(chosen,r,state.clock);
 const dist=h?h.s-r.s:0, headingPrompt=h&&dist>1.6&&dist<Math.max(16,r.speed*1.30)&&r.noticeUntil<state.clock;
 const hop=hopCue(chosen,r,h,state.clock);
 const hint=$('hint');
 const prompt=chosen.wild||chosen.downhill?wildHint(chosen,r,h,state.clock):'';
 const action=chosen.technical?prompt.split(' ')[0]:'';
 if(hint.dataset.action!==action)hint.dataset.action=action;
 $('hint').hidden=!headingPrompt;$('hint').classList.toggle('jumpNow',hop);
 if(screen==='familyRace'&&r.finishTime!==null){
   $('hint').hidden=false;$('hint').classList.remove('jumpNow');$('hint').textContent='Waiting for the other riders…';
 }else if(chosen.street){
   const prompt=directions(r);
   $('hint').hidden=state.clock<.64;
   $('hint').textContent=prompt;
   $('hint').classList.toggle('jumpNow',prompt.endsWith('NOW'));
 }else if(chosen.wild||chosen.downhill){
   $('hint').hidden=!prompt||state.clock<.64;
   $('hint').textContent=prompt;
   $('hint').classList.toggle('jumpNow',prompt.startsWith('BRAKE')||prompt==='HOP NOW');
 }else if(headingPrompt){
   const lane=hazardLane(h,state.clock);
   const side=h.w>chosen.half*1.52?'':Math.abs(lane)<1?' · Center':lane>0?' · Left':' · Right';
   $('hint').textContent=hop?'HOP NOW':h.fork?'HOP LEFT / GO AROUND RIGHT · '+Math.round(dist)+' m':h.type==='ramp'&&h.finale?'FINISH RAMP · '+Math.round(dist)+' m':(chosen.id==='paseo'&&h.type==='cart'?'FRUIT CART':humanNames[h.type])+side+' · '+Math.round(dist)+' m';
 }
}
function renderScene(d){
 const t=state.clock;
 moveProps(track,chosen,t);
 const riders=state.riders, main=familyActive&&riders[familySeat]?familySeat:0;
 for(let i=riders.length;i<bikeModels.length;i++){
   if(bikeModels[i])bikeModels[i].bike.visible=shadows[i].visible=tags[i].o.visible=false;
 }
 trackView(track,riders[main].s);
 const helmet=view===helmetViewIndex&&['ride','pause','familyRace','result','familyResults'].includes(screen);
 let a=0;
 for(const r of riders){
   const participating=!familyActive||!['familyRace','familyResults'].includes(screen)||familyRank.includes(r.index);
   if(!participating&&!bikeModels[r.index])continue;
   bikeModels[r.index]??=makeBike(scene,paint(r.index));
   bikeModels[r.index].bike.visible=shadows[r.index].visible=participating;
   bikeModels[r.index].setHelmetView(helmet&&r.index===main);
   const gap=r.s-riders[main].s;
   // Keep the view clear when a rider sits directly on the camera boom.
   const behind=!chosen.street&&r.index!==main&&gap<(helmet?-.85:-6);
   const blocks=!chosen.street&&view===0&&r.index!==main&&gap< -2.2&&gap> -5.4&&
     Math.abs(r.l-riders[main].l-.52)<.92;
   if(behind||blocks||Math.abs(gap)>115)bikeModels[r.index].bike.visible=shadows[r.index].visible=false;
   if(!bikeModels[r.index].bike.visible){tags[r.index].o.visible=false;continue;}
   const p=chosen.street?cityPoint(r):pointAt(chosen,r.s,r.l);
   const theta=p.a+clamp(r.vl*.061,-.34,.34);
   bikeModels[r.index].model({x:p.x,y:r.y,z:p.z,a:theta,airSpin:0,pitch:r.pitch,roll:r.roll,steer:r.steer,
    wheel:r.wheel,crank:r.crank,speed:r.speed,tuck:r.tuck,compression:r.compression??0});
   const b=chosen.street?p.y:surfaceY(chosen,r.s,r.l);
   placeBikeShadow(shadows[r.index],p,b,theta,p.pitch,r.y);
   const {o:tag}=tags[r.index];
   tag.position.set(p.x,r.y+2.05+bikeModels[r.index].rise,p.z);tag.visible=r.index!==main&&['ride','familyRace'].includes(screen)&&gap>(helmet?1.6:-.6)&&gap<24&&(!chosen.street||Math.hypot(p.x-riders[main].x,p.z-riders[main].z)<26);
   if(r.index===main)a=p.a;
 }
 const ghost=screen==='ride'?ghostAt(trace,state.clock):null;
 if(ghostModel)ghostModel.bike.visible=!!ghost&&(Math.abs(riders[0].s-ghost.s)>.9||Math.abs(riders[0].l-ghost.l)>.62);
 if(ghostModel?.bike.visible){
   const q=chosen.street?cityPoint(ghost):pointAt(chosen,ghost.s,ghost.l);
   ghostModel.model({...ghost,x:q.x,z:q.z,a:q.a+clamp(ghost.vl*.061,-.34,.34),airSpin:0,wheel:ghost.s/.319,crank:ghost.s*.48});
 }
 const r=riders[main], p=chosen.street?cityPoint(r):pointAt(chosen,r.s,r.l), narrow=cam.aspect<.8;
 p.rise=bikeModels[main].rise;
 $('game').classList.toggle('helmetCam',helmet);
 $('game').classList.toggle('chaseCam',view===0);
 if(helmet){
   const c=helmetFraming(cam.aspect,p.a+clamp(r.vl*.045,-.26,.26),r.pitch,r.steer);
   bikeModels[main].eye(camPos,cam.aspect);
   cam.position.copy(camPos);camReady=true;
   target.set(cam.position.x+c.dx*6,cam.position.y+Math.tan(c.lookDown)*6,cam.position.z+c.dz*6);
   cam.near=.065;cam.fov=c.fov;
   if(chosen.downhill)slopeCamera(cam,target,chosen,r,p,true);
   cam.updateProjectionMatrix();cam.lookAt(target);sky.position.copy(cam.position);
   track.pack(cam,r,state.clock);gfx.render(scene,cam);return;
 }
 if(view===0&&screen!=='menu'){
   chase(cam,target,p,r,d,!camReady);
   camReady=true;
 }else{
   cam.near=.16;
   const c=cameraSettings(view,narrow,r.speed);
   const side=screen==='menu'?(narrow?-4.5:-7.3):c.side, back=screen==='menu'?8.9:c.back+(narrow?1.2:2.1);
   const dx=Math.sin(a),dz=Math.cos(a);
   const heading=chosen.street?{x:p.x+dx*4,z:p.z+dz*4}:pointAt(chosen,r.s+5,r.l);
   const y=chosen.street?r.y+.26:Math.max(r.y,pointAt(chosen,r.s-back,r.l).y+.44);
   camPos.set(p.x-dx*back+dz*side,y+c.up+p.rise,p.z-dz*back-dx*side);
   target.set(heading.x+.17*(p.x-heading.x),r.y+c.target+p.rise*.5-(r.air?.30:0),heading.z);
   if(!camReady){cam.position.copy(camPos);cam.fov=c.fov;camReady=true;}
   else{cam.position.lerp(camPos,1-Math.exp(-d*7));cam.fov=follow(cam.fov,c.fov,d,8);}
 }
 if(chosen.street)clipStreetCamera(r,cam);
 if(chosen.downhill&&screen!=='menu')slopeCamera(cam,target,chosen,r,p,false,view!==0);
 cam.updateProjectionMatrix();cam.lookAt(target);sky.position.copy(cam.position);
 track.pack(cam,r,state.clock);gfx.render(scene,cam);
}
function frame(ts){
 if(screen==='free'){last=ts;requestAnimationFrame(frame);return;}
 const d=Math.min(.25,last?(ts-last)/1000:0);last=ts;
 const pad=padSeats.poll(padsInBrowser())[0], driving=['ride','familyRace'].includes(screen)&&!document.hidden&&document.hasFocus()&&!familyMenu.open&&!leaving;
 if(driving&&pad.jumpTap)hopQueued=true;
 if(driving&&pad.cameraTap)cycle();
 if(!document.hidden&&pad.pauseTap){
   if(['ride','pause'].includes(screen))togglePause();
   else if(screen==='familyRace')familyMenu.open?familyMenu.close():openExit();
 }
 const active=screen==='ride'||screen==='familyRace'||(screen==='result'&&state.phase!=='results');
 adapt(d,ts,active);
 if(screen==='ride'||(screen==='result'&&state.phase!=='results')){
   acc+=d;
   const buttons={go:assist||nowKeys('go')||(driving&&pad.go),turn:(+nowKeys('left')-+nowKeys('right'))||(driving?pad.turn:0),brake:nowKeys('brake')||(driving&&pad.brake)};
   while(acc>=1/120){
     buttons.jump=hopQueued||nowKeys('jump')||(driving&&pad.jump);hopQueued=false;
     tickRace(state,buttons,1/120);acc-=1/120;
     if(!resultReady){
       const player=state.riders[0];
       tape.push(player.finishTime??state.clock,player,player.finishTime!==null);
     }
   }
   if(state.doneAt!==null&&!resultReady)showFinish();
 }
 if(screen==='familyRace'){
   const f=net.frame(ts);if(f?.riders[familySeat])setNetworkFrame(f);
   const input=holdNetwork||familyMenu.open||leaving?{brake:true,paused:true}:{go:assist||nowKeys('go')||(driving&&pad.go),left:nowKeys('left'),right:nowKeys('right'),turn:(+nowKeys('left')-+nowKeys('right'))||(driving?pad.turn:0),brake:nowKeys('brake')||(driving&&pad.brake)};
   net.send(ts,input,hopQueued);hopQueued=false;
   const delayed=ts-net.received()>1300;
   if(delayed&&$('netBanner').hidden)$('netBanner').textContent='Waiting for the host…';
   $('netBanner').hidden=!delayed;
 }
 const listener=state.riders[familyActive?familySeat:0];
 if(listener)audio.update(listener,{active:['ride','familyRace','result','familyResults'].includes(screen),clock:state.clock,
   finish:listener.finishTime!=null,dirt:chosen.id==='pines'||chosen.id==='canyon',pedal:assist||nowKeys('go')||pad.go,braking:nowKeys('brake')||pad.brake});
 if(redraw(ts,active)){
   if(!active||ui++%3===0)renderUI();
   renderScene(d);measure(active);
 }
 if(!benchmark||managed)requestAnimationFrame(frame);
}
// Keep the authenticated transport in the lobby. The same-origin city receives
// render snapshots, never a pass, code, token, session ID or profile ID.
let world,notice,loadTimer,rideReady=false,rideConnected=true,cityProfile,citySave;
const net=makeFamilyNet(handleRoom,handleConnection);
function closeWorld(){
 cityProfile=citySave=null;
 clearTimeout(loadTimer);world?.remove();notice?.remove();world=notice=null;rideReady=false;
}
async function shareWorld(){
 const profile=managed?await garageReady:null;
 if(!world||!rideReady||familySnapshot?.phase!=='free')return;
 const {seats,poses,cityTime,owner,serial,contest}=familySnapshot;
 const first=profile&&cityProfile!==profile;
 if(first)citySave=profile.snapshot();
 cityProfile=profile;
 world.contentWindow.postMessage({type:'crew-frame',seats,poses,cityTime,owner,serial,contest,
   seat:familySeat,connected:rideConnected,managed,garage:first?citySave:undefined,
   sync:profile?.status()},location.origin);
}
let citySerial;
function openWorld(){
 if(world&&citySerial!==familySnapshot.serial)closeWorld();
 if(!world){
   citySerial=familySnapshot.serial;
   clearInput();show('free');famUIKey='';
   world=document.createElement('iframe');world.id='rideWorld';world.title=games[familySnapshot.mode]?.name||'Family Free Ride';
   notice=document.createElement('div');notice.id='rideNotice';notice.setAttribute('role','status');
   notice.textContent='Meeting your family…';
   world.src='index.html?crew=1&view='+viewNames[view].toLowerCase();
   document.body.append(world,notice);
   loadTimer=setTimeout(()=>{
     if(!world||rideReady)return;
     notice.textContent='City taking a while to load? ';
     for(const [title,fn] of [['Try again',()=>{closeWorld();openWorld()}],
       [managed?'Back to Family Game Room':'Leave room',()=>leaveFamily()]]){
       const b=document.createElement('button');b.textContent=title;b.onclick=fn;notice.append(b);
     }
   },16000);
 }
 shareWorld();
}
addEventListener('message',e=>{
 if(!world||e.source!==world.contentWindow||e.origin!==location.origin||leaving)return;
 const m=e.data;
 if(m?.type==='crew-ready'){
   cityProfile=null;
   clearTimeout(loadTimer);rideReady=true;notice.hidden=rideConnected;world.focus();shareWorld();
 }else if(m?.type==='crew-garage'&&managed&&cityProfile&&m.serial===citySerial){
   cityProfile.change(m.data,citySave);citySave=m.data;
 }else if(m?.type==='crew-pose'&&rideConnected)net.ride(m.pose,m.serial,m.run,m.design);
 else if(m?.type==='crew-exit')leaveFamily();
 else if(m?.type==='crew-lobby'&&rideConnected)net.command('lobby').catch(err=>{
   if(world)world.contentWindow.postMessage({type:'crew-error',message:err.message},location.origin);
 });
});
function handleConnection(mode,msg){
 if(leaving)return;
 rideConnected=mode==='connected';
 if(world){
   if(mode==='expired')closeWorld();
   else{notice.hidden=rideReady&&rideConnected;notice.textContent=rideConnected?'Meeting your family…':'Reconnecting to your family…';shareWorld();}
 }
 if(mode==='connected')famUIKey='';
 if(mode==='expired'){
   setConnecting(false);
   familyActive=false;familySnapshot=null;famUIKey='';familyGen=-1;
   show('familyCreate');$('familyFormError').textContent=msg;menuLabels();return;
 }
 if(screen==='familyCreate')$('familyFormError').textContent=mode==='connected'?'':msg;
 if(screen==='familyLobby'&&mode!=='connected')$('lobbyNote').textContent=msg;
 if(screen==='familyRace'&&mode!=='connected'){$('netBanner').textContent=msg;$('netBanner').hidden=false;}
}
function setNetworkFrame(snap){
 familyRank=snap.order;
 const riderRows=snap.riders.map(r=>({...r,air:r.a,passed:new Set(),noticeUntil:r.notice?snap.clock+1:0}));
 state={clock:snap.clock,riders:riderRows};
}
function copyStyleList(id,data,own,ranking=false){
 $(id).replaceChildren(...data.map((d,i)=>{
   const row=document.createElement('li');if(d.id===own)row.className='you';
   const swatch=document.createElement('i');swatch.className='swatch';swatch.style.setProperty('--player',racers[d.id].color);
   if(id==='familySeats'&&familySnapshot.seats[d.id]){
     const palette=paint(d.id),cv=document.createElement('canvas');
     cv.width=96;cv.height=60;cv.setAttribute('aria-hidden','true');
     const trim='#'+suitColors(palette).trim.toString(16).padStart(6,'0');
     fabric(cv.getContext('2d'),palette.print,racers[d.id].color,trim,0,0,96,60);
     swatch.className='teamPatch';swatch.append(cv);
   }
   const name=document.createElement('strong');name.textContent=d.name+(d.id===own?' (you)':'');
   if((id==='familySeats'||id==='familyStanding')&&raceFrames[d.id]!==null){
     const visit=id==='familySeats';
     const frame=document.createElement(visit?'button':'small');frame.className='raceBike';
     frame.textContent=bikes[raceFrames[d.id]].name;name.append(frame);
     if(visit){
       frame.type='button';frame.setAttribute('aria-label','View '+d.name+' on '+frame.textContent);
       frame.onclick=()=>inspectBike(d.id,d.name,paint(d.id));
     }
   }
   const label=document.createElement('span');label.textContent=d.info;
   if(ranking){const place=document.createElement('b');place.textContent=i+1;row.append(place);}
   row.append(swatch,name,label);return row;
 }));
}
// Peers see only the equipped look and bike, never the profile's locker.
// Ignore a late result after a room change.
let closetRequest=0;
addEventListener('bikes-profile-refresh',()=>{
 if(managed&&screen==='familyLobby'&&!leaving)lobbyCloset();
});
async function lobbyCloset(){
 const generation=++closetRequest,seat=familySeat;
 const button=$('lobbyKit'),bikeButton=$('lobbyBike');
 button.disabled=bikeButton.disabled=true;
 const profile=managed?await garageReady:null;
 if(generation!==closetRequest||screen!=='familyLobby'||familySeat!==seat)return;
 let book=managed?profile?.book():garage();
 if(!book)return;
 if(!managed)soloGarage=book;
 const publish=()=>{
   const current=familySnapshot.seats[seat];
   const {look,bike,design}=managed?profile.snapshot():book;
   if((current?.look??0)!==look||(current?.bike??0)!==bike||(current?.design??0)!==design){
     roomAction('outfit',{look,bike,design});
   }
 };
 button.disabled=bikeButton.disabled=false;
 const edit=tab=>{
   // A guest editing their setup needs time to save before the host starts.
   if(seat!==familySnapshot.owner&&familySnapshot.seats[seat]?.ready)roomAction('ready',{value:false});
   if(managed)book=profile.book();
   workshop(book,i=>uniform(i,seat),book.bike,(...choices)=>{
     book.equip(...choices);publish();
   },managed,{racing:true,tab});
 };
 button.onclick=()=>edit('Outfits');
 bikeButton.onclick=()=>edit('Bike');
 publish();
}
function handleRoom(snap,ticket){
 if(!ticket||leaving)return;
 if(connecting)setConnecting(false);
 familySnapshot=snap;familySeat=ticket.seat;familyActive=true;rideConnected=true;
 if(snap.phase==='free'){openWorld();return}
 if(world)closeWorld();
 const changed=chosen.id!==snap.course;if(changed){chosen=courseById(snap.course);mount(chosen);}
 const players=snap.seats.map((p,i)=>p?.name??(i===0?'Rider 07':racers[i].name));
 const key=[snap.phase,snap.mode,snap.serial,snap.course,snap.level,snap.owner,JSON.stringify(snap.cup),JSON.stringify(snap.seats)].join('|');
 if(famUIKey!==key)racers.forEach((_,i)=>{
   const seat=snap.seats[i];
   dress(i,seat?.look,!seat?null:validBike(seat.bike)?seat.bike:0,seat?.design);
 });
 if(snap.phase==='lobby'){
   const entering=screen!=='familyLobby';
   if(changed||entering)state=makeRace(chosen,snap.level);
   if(entering){show('familyLobby');clearInput();$('lobbyCode').focus();}
   // On reconnect a garage save may have landed without the room update.
   if(entering||!famUIKey)lobbyCloset();
   if(famUIKey===key)return;
   const me=snap.seats[familySeat], host=familySeat===snap.owner;
   $('mySeat').textContent='Riding as '+players[familySeat]+(host?' · Host':'');
   $('lobbyCode').textContent=managed?'Family race':snap.code;$('lobbyTitle').textContent=chosen.title.toUpperCase()+(snap.cup?' / CUP HEAT '+(snap.cup.heat+1)+' OF '+snap.cup.plan.length:' / FAMILY ROOM');
   const game=games[snap.mode];
   $('lobbyBike').querySelector('span').textContent=game?game.name:'Race + Free Ride';
   const chooseGame=host&&!snap.cup?.locked;
   for(const [id,mode] of [['pickTag','tag'],['pickJam','jam']]){
     $(id).hidden=!chooseGame;$(id).setAttribute('aria-pressed',String(snap.mode===mode));
   }
   $('gamePreview').hidden=!game;$('pickRace').hidden=!host;
   $('familyStart').textContent=game?'Start '+game.name:snap.cup&&chosen.downhill?'Start heat '+(snap.cup.heat+1)+'/4':'Start race';
   if(game){
     $('gameName').textContent=game.name+' · '+game.where+' · '+game.seconds+'s';
     $('gameTip').textContent=game.tip;
     $('lobbyTitle').textContent=game.name.toUpperCase()+' / FAMILY ROOM';
   }
   $('hostSetup').hidden=!host||!!game;$('hostCourse').value=snap.course;$('hostLevel').value=snap.level;
   if(managed){
     $('guardInvite').hidden=!host||!!snap.cup?.locked||!hasSpace(snap.seats);
     document.querySelector('.lobbyHelp').textContent=host?
       'Siblings join automatically when they open Bodee Bikes in Family Game Room.':
       'Choose Ready when you’re ready to play. The host starts the game.';
   }
   $('startRide').hidden=!host||!!snap.cup;
   for(const [id,active] of [['pickHill',chosen.downhill],['pickWild',chosen.wild]]){
     $(id).hidden=!chooseGame;
     $(id).setAttribute('aria-pressed',String(!!(active&&snap.cup)));
   }
   $('hostFormat').value=snap.cup?'cup':'single';
   $('wildPreview').hidden=!!game||!chosen.wild&&!chosen.downhill;
   $('hostFormat').options[1].textContent=chosen.downhill?'Downhill Cup':chosen.wild?'Wild Cup · 4 races':'Four-course cup';
   if(chosen.wild||chosen.downhill){
     $('wildMap').replaceChildren(miniRoute(chosen));
     $('wildName').textContent=chosen.title+' · '+chosen.grade+' · '+chosen.length+' m';
     $('wildTip').textContent=chosen.info;
     $('wildPlan').textContent=snap.cup?snap.cup.plan.map(id=>courseById(id).title).join(' → '):chosen.downhill?(host?'Choose Downhill Cup to race all four descents.':'Downhill · Single race'):host?'Choose Wild Cup in Format to race all four tracks.':'Wild Cup · Single race';
   }
   for(const id of ['hostCourse','hostLevel','hostFormat'])$(id).disabled=!!snap.cup?.locked;
   $('endCup').hidden=!host||!snap.cup?.locked;
   $('familyReady').hidden=host;$('familyStart').hidden=!host;
   $('familyReady').textContent=me?.ready?'Not ready':'Ready';
   const guests=snap.seats.filter(Boolean), all=guests.length>=2&&guests.every(p=>p.ready&&p.online);
   $('familyStart').disabled=!all;
   $('lobbyNote').textContent=guests.length<2?(game?'Invite another rider to play.':'Ride while you wait, or invite another rider to race.'):
     all?(host?'All riders are ready.':'Ready. Waiting for the host to start.'):'Each guest needs to mark Ready before the race starts.';
   $('mySeat').textContent+=' · '+guests.length+' / '+maxRiders+' riders';
   const seats=snap.seats.flatMap((p,i)=>p?[{id:i,name:p.name+(plateOf(p.look)?' #'+paint(i).number:''),info:!p.online?'Offline':i===snap.owner?'Host':p.ready?'Ready':'Not ready'}]:
     i<4&&guests.length<4?[{id:i,name:'Open seat',info:snap.level==='off'||game?'Family only':'Computer if empty'}]:[]);
   copyStyleList('familySeats',seats,familySeat);
 }else if(snap.phase==='racing'){
   const fresh=screen!=='familyRace'||familyGen!==snap.serial;
   if(fresh){
     $('guardWelcome').hidden=true;
     $('raceRider').textContent=players[familySeat]+(snap.cup?' · '+(snap.cup.heat+1)+'/4':'');
     familyGen=snap.serial;holdNetwork=document.hidden;camReady=false;clearInput();trace=null;
     dots=clearRibbon();$('ghostStatus').hidden=true;$('routeName').textContent=chosen.title;
     show('familyRace');document.activeElement?.blur();
   }
   setNetworkFrame(snap);if(fresh)renderUI();
 }else if(snap.phase==='results'){
   setNetworkFrame(snap);
   if(screen!=='familyResults'){show('familyResults');clearInput();}
   const own=snap.riders[familySeat], rank=snap.order.indexOf(familySeat)+1;
   $('raceRider').textContent=players[familySeat]+(snap.cup?' · '+(snap.cup.heat+1)+'/4':'');
   $('routeName').textContent=chosen.title;
   $('familyResultLabel').textContent=chosen.title.toUpperCase()+' / FAMILY FINISH';
   $('familyResultTitle').textContent=own.finishTime===null?'Race complete':placeText[rank];
   $('familyResultNote').textContent=own.finishTime===null?'You did not finish.':raceFormat(own.finishTime)+' · '+(own.airFinish?'Airborne finish · ':'')+(chosen.technical?(own.apexes||0)+' clean turns · ':'')+own.clears+' clean '+(own.clears===1?'hop':'hops')+' · Splits '+(own.splits??[]).map(raceFormat).join(' / ');
   $('rematch').hidden=familySeat!==snap.owner;
   $('rematch').textContent=snap.cup?(snap.cup.complete?'Back to lobby':'Next cup race'):'Open rematch';
   $('cupBoard').hidden=!snap.cup;
   if(snap.cup)$('cupBoardTitle').textContent=snap.cup.complete?'Cup winner: '+(snap.cup.standings[0]?.points?snap.cup.standings[0].name:'No finisher'):'Cup points · Heat '+(snap.cup.heat+1)+' of '+snap.cup.plan.length;
   const sig=key+':'+snap.riders.map(r=>r.finishTime).join(',');
   if(famUIKey===sig)return;
   if(own.finishTime!=null){
     const id=chosen.id;
     if(managed)garageReady.then(profile=>profile?.book().finish(id,rank,own.finishTime));
     else soloGarage.finish(id,rank);
   }
   copyStyleList('familyStanding',snap.order.map(i=>({id:i,name:players[i]+(snap.seats[i]?'':' · CPU'),info:snap.riders[i].finishTime===null?'DNF':raceFormat(snap.riders[i].finishTime)})),familySeat,true);
   if(snap.cup)copyStyleList('cupStanding',snap.cup.standings.map(row=>({id:row.id,name:row.name,info:row.points+' pts'})),familySeat,true);
   famUIKey=sig;
   return;
 }
 if(famUIKey!==key)players.forEach((name,i)=>tags[i].draw(name));
 famUIKey=key;
}
function setConnecting(value){
 connecting=value;
 for(const id of ['riderName','roomCode','makeRoom','joinRoom'])$(id).disabled=value;
 if(!value)updateRoomButtons();
}
function updateRoomButtons(){
 const joining=!!$('roomCode').value.trim();
 $('makeRoom').classList.toggle('primary',!joining);
 $('joinRoom').classList.toggle('primary',joining);
}
$('roomCode').addEventListener('input',()=>{
 $('roomCode').value=$('roomCode').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
 $('familyFormError').textContent='';updateRoomButtons();
});
function openFamily(code=''){
 if(!gfx)return;
 show('familyCreate');$('familyFormError').textContent='';
 $('roomCode').value=code;updateRoomButtons();
 $('riderName').value=soloName();$('riderName').setCustomValidity('');
 $('riderName').focus({preventScroll:true});
}
function backToLeague(){
 if(managed)return leaveFamily();
 if(net.ticket()){leaveFamily();return}
 if(connecting)return;
 $('soloName').value=familyName();$('soloName').setCustomValidity('');
 menu();
}
function openExit(){
 if(!familySnapshot||familyMenu.open||leaving)return;
 const racing=screen==='familyRace';
 clearInput();
 if(racing)net.send(performance.now(),{brake:true,paused:true},false,true);
 $('leaveTitle').textContent=racing?'Race menu':'Leave room?';
 $('menuRider').textContent=familySnapshot.seats[familySeat].name+(managed?' · Family race':' · Room '+familySnapshot.code);
 $('leaveHint').textContent=(racing?'Your bike will brake while the race continues. ':'')+
   (familySeat===familySnapshot.owner&&familySnapshot.seats.some((s,i)=>s&&!s.retired&&i!==familySeat)
     ?'If you leave, another rider will host.':'Leaving gives up your seat in this room.');
 $('stay').textContent=racing?'Keep racing':'Stay in room';
 familyMenu.showModal();
}
familyMenu.addEventListener('close',()=>{clearInput();if(screen==='familyRace')document.activeElement?.blur()});
$('stay').onclick=()=>familyMenu.close();
$('leaveHome').onclick=()=>leaveFamily(true);
$('leaveGames').onclick=()=>leaveFamily('games');
for(const id of ['lobbyHome','resultsHome'])$(id).onclick=openExit;
async function leaveFamily(home=false){
 if(leaving)return;
 leaving=true;clearInput();closeWorld();
 if(familyMenu.open){
   $('leaveHint').textContent='Leaving the room…';
   $('stay').disabled=$('leaveGames').disabled=$('leaveHome').disabled=true;
 }
 await net.leave();
 if(managed)return;
 if(familyMenu.open)familyMenu.close();
 familyActive=false;familySeat=0;familySnapshot=null;familyGen=-1;famUIKey='';holdNetwork=false;
 leaving=false;setConnecting(false);$('stay').disabled=$('leaveGames').disabled=$('leaveHome').disabled=false;
 $('soloName').value=familyName();$('soloName').setCustomValidity('');
 menu();
 if(home)location.assign(home==='games'?'https://games.bodeebooks.com/':'./');
}
$('familyOpen').addEventListener('click',()=>openFamily());
$('familyBack').addEventListener('click',backToLeague);
for(const id of ['familyLeave','resultLeave'])$(id).onclick=()=>leaveFamily();
$('familyForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(managed)return;
 if(connecting||leaving)return;
 const name=familyName(), code=$('roomCode').value.trim().toUpperCase();
 const join=e.submitter?.id==='joinRoom'||(!e.submitter&&code.length>0);
 if(!name){$('familyFormError').textContent='Choose a nickname first.';$('riderName').focus();return}
 if(join&&!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){$('familyFormError').textContent='Check the six-character code. It never includes I, O, 0 or 1.';$('roomCode').focus();return;}
 if(!join&&code){$('familyFormError').textContent='Choose Join room to use that code, or clear it to create a new room.';$('joinRoom').focus();return}
 $('familyFormError').textContent='';setConnecting(true);
 try{
   rememberName(name);
   if(join)await net.join(code,name);else await net.create({name,course:chosen.id,level:'off'});
 }catch(error){setConnecting(false);$('familyFormError').textContent=error.message;}
});
$('familyForm').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&!e.isComposing){
   e.preventDefault();
   $('familyForm').requestSubmit($($('roomCode').value.trim()?'joinRoom':'makeRoom'));
 }
});
async function roomAction(action,data={},error='lobbyError'){
 $(error).textContent='';try{await net.command(action,data);}catch(e){$(error).textContent=e.message;}
}
const hillGroup=document.createElement('optgroup');hillGroup.label='Downhill Cup';
const wildGroup=document.createElement('optgroup');wildGroup.label='Wild Cup · Harder tracks';
for(const c of COURSES){
 const o=document.createElement('option');o.value=c.id;o.textContent=c.title+(c.downhill?' · '+c.length+' m':'');
 (c.downhill?hillGroup:c.wild?wildGroup:$('hostCourse')).append(o);
}
$('hostCourse').append(hillGroup,wildGroup);
for(const [k,v] of Object.entries({off:{label:managed?'Off':'Off (family only)'},...DIFFICULTIES})){const o=document.createElement('option');o.value=k;o.textContent=v.label;$('hostLevel').append(o);}
for(const id of ['hostCourse','hostLevel','hostFormat'])$(id).addEventListener('change',()=>roomAction('setup',{course:$('hostCourse').value,level:$('hostLevel').value,mode:$('hostFormat').value}));
$('startRide').onclick=()=>roomAction('ride');
for(const [id,mode] of [['pickTag','tag'],['pickJam','jam'],['pickRace','single']]){
 $(id).onclick=()=>{if(mode!==familySnapshot?.mode)roomAction('setup',{course:chosen.id,level:$('hostLevel').value,mode})};
}
$('pickHill').onclick=()=>roomAction('setup',{
 course:chosen.downhill?chosen.id:'cerro',level:$('hostLevel').value,mode:chosen.downhill&&familySnapshot?.cup?'single':'cup'
});
$('pickWild').onclick=()=>roomAction('setup',{
 course:chosen.wild?chosen.id:COURSES.find(c=>c.wild).id,level:$('hostLevel').value,mode:chosen.wild&&familySnapshot?.cup?'single':'cup'
});
$('endCup').addEventListener('click',()=>roomAction('cancelCup'));
$('familyReady').addEventListener('click',()=>roomAction('ready',{value:!familySnapshot?.seats[familySeat]?.ready}));
$('familyStart').addEventListener('click',()=>roomAction('start'));
$('rematch').addEventListener('click',()=>roomAction('rematch',{},'familyResultError'));
if(soloGarage){
 soloChoice();
 $('soloKit').onclick=()=>editSolo('Outfits');
 $('soloBike').onclick=()=>editSolo('Bike');
}
menuLabels();
if(gfx&&benchmark&&!managed){
 level='club';assist=true;ghostOn=false;view=0;viewButton();mount(chosen);
 runBenchmark(gfx,frame,()=>{last=0;begin();state.clock=0},'Solo '+chosen.title,()=>state.clock);
}else if(gfx){
 mount(chosen);requestAnimationFrame(frame);
 const params=new URLSearchParams(location.search),code=(params.get('room')??'').trim().toUpperCase();
 if(managed){
   show('familyCreate');
   $('familyForm').hidden=true;
   $('familyFormError').textContent='';
   $('familyIntro').textContent='Checking Family Game Room…';
   for(const el of document.querySelectorAll('#familyCreate a, #familyForm label[for], #riderName, #roomCode, #joinRoom, #leaveHome, #lobbyHome, #resultsHome'))el.hidden=true;
   $('hostSetup').before(document.querySelector('#familyForm .assists'));
   $('makeRoom').type='button';$('makeRoom').classList.add('primary');
   $('familyBack').textContent=$('leaveGames').textContent=$('familyLeave').textContent=$('resultLeave').textContent='Back to Family Game Room';
   $('familyBack').focus();
 }else{
  const direct=params.has('family')||/^[A-Z0-9]{6}$/.test(code);
  if(direct){openFamily(code);$('familyForm').hidden=true;$('familyFormError').textContent='Opening Family Race…'}
  familyAvailable().then(ok=>{
   $('familyForm').hidden=!ok;
   if(!ok){
     if(screen==='familyCreate'){
       $('familyIntro').textContent='To race on separate devices, ask a parent to start the Bodee Bikes family host on a home computer. Open the Wi-Fi address it shows on each device, then enter the same room code.';
       $('familyFormError').textContent='';
       $('familyLocal').hidden=false;
     }
     return;
   }
   $('familyOpen').hidden=false;
   const last=net.restore();
   if(!['menu','familyCreate'].includes(screen))return;
   if(last&&(!code||last.code===code)){
     openFamily();setConnecting(true);net.resume(last);
   }else if(screen==='familyCreate'){
     $('familyFormError').textContent='';$('riderName').focus({preventScroll:true});
   }
  });
 }
}
