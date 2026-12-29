import * as T from './vendor/three.module.min.js';
import {matchDisplay} from './contest-view.js';
import {styled} from './garage.js';
import {makeBike} from './bmx-model.js';
import {places} from './district.js';
import {uniform} from './bikes.js';
import {groundAt} from './physics.js';
import {lines,practiceLine} from './park.js';
import {tricks} from './stunts.js';
import {contactShadow,placeBikeShadow} from './race-art.js';
import {RiderTrack,encodePose,moves,decodePose} from './free-pose.js';
import {cityBook} from './profile-garage.js';

export const shared=window.parent!==window&&new URLSearchParams(location.search).get('crew')==='1';
const $=id=>document.getElementById(id);
const post=(type,data={})=>parent.postMessage({type,...data},location.origin);
import {colours,maxRiders} from './roster.js';
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
// Only travel to hand-authored starts. A peer may be airborne, on a
// narrow rail or at the bottom of a bowl.
export function meetingPoint(p){
 if(p.z>110){
   const index=practiceLine(p.x,p.z,p.a);
   return {park:true,index,name:lines[index].name,west:p.x<0};
 }
 const targets=places;
 let index=0,best=Infinity;
 for(const [i,t] of targets.entries()){
   const distance=Math.hypot(t.x-p.x,t.z-p.z);
   if(distance<best){index=i;best=distance;}
 }
 return {park:false,index,name:targets[index].name};
}
export function createCrew(scene,launch,onWatch,onMeet,events){
 const hud=matchDisplay(colours,events.cue);
 const group=new T.Group();scene.add(group);
 let frame,lastSent=-Infinity,lastPose,watched=-1,lastUI=0,nextCheck=0;
 const peers=Array.from({length:maxRiders},(_,id)=>{
   const label=document.createElement('div');label.className='riderTag';label.hidden=true;
   label.style.setProperty('--rider',colours[id]);$('game').append(label);
   const row=document.createElement('div'),follow=document.createElement('button'),meet=document.createElement('button');
   follow.type=meet.type='button';row.hidden=true;
   meet.className='meetPeer';row.append(follow,meet);
   row.style.setProperty('--rider',colours[id]);$('crewList').append(row);
   follow.onclick=()=>{if(peers[id].p)watch(id);};
   meet.onclick=()=>{if(peers[id].p)onMeet(meetingPoint(peers[id].p));};
   return {id,label,row,follow,meet,point:new T.Vector3(),track:new RiderTrack()};
 });
 function watch(id){
   watched=id;
   $('game').classList.toggle('watching',id>=0);
   $('backToBike').hidden=id<0;
   onWatch();
 }
 $('backToBike').onclick=()=>watch(-1);
 $('changeRide').onclick=()=>post('crew-exit');
 $('endRide').onclick=()=>post('crew-lobby');
 $('matchLobby').onclick=$('endRide').onclick;
 $('matchLeave').onclick=$('changeRide').onclick;
 $('crewButton').onclick=()=>$('more').click();
 document.body.classList.add('shared');
 $('practiceLink').textContent='Park · Lines';
 $('openPark').textContent='Park · Practice lines';
 $('crewButton').hidden=false;
 $('restartRide').textContent='Restart ride';
 document.querySelector('#actions .exitHint').textContent='Your bike waits here while you watch. Other riders can keep playing.';
 addEventListener('message',e=>{
   if(e.origin!==location.origin||e.source!==parent)return;
   const m=e.data;
   if(m?.type==='crew-error'){$('crewInfo').textContent=m.message;return}
   if(m?.type!=='crew-frame')return;
   const first=!frame;frame=m;
   if(first){
     const save=m.poses[m.seat];
     const book=m.managed?cityBook(m.garage,data=>post('crew-garage',{serial:m.serial,data}),()=>frame.sync):null;
     launch(m.seat,save?decodePose(save):null,m.cityTime,book,m.contest,m.seats[m.seat]?.design??0);
     $('changeRide').textContent=m.managed?'Back to Family Game Room':'Leave family ride';
   }
   if(m.contest){
     events.receive(m.contest,m.seat);
     hud.receive(m);
   }
   $('endRide').hidden=m.owner!==m.seat;
   const now=performance.now();
   for(const r of peers){
     const who=m.seats[r.id],pose=m.poses[r.id];
     if(r.name!==who?.name){r.name=who?.name;r.showUntil=0;r.track=new RiderTrack()}
     r.online=who?.online&&r.id!==m.seat&&(!m.contest||m.contest.rows.some(x=>x.id===r.id&&x.here));
     if(r.online&&pose)r.track.add(pose,now);
     else{
       if(r.track.samples.length)r.track=new RiderTrack();
       r.p=null;r.label.hidden=true;
       if(r.model)r.model.bike.visible=false;
       if(r.shadow)r.shadow.visible=false;
       if(watched===r.id)watch(-1);
     }
   }
 });
 post('crew-ready');
 function update(now,pose,bike,move,rest,replay,look,design){
   if(!frame)return;
   if(frame.contest?.stage!=='done'&&frame.connected&&!replay&&now>=nextCheck){
     nextCheck=now+75;
     const packed=encodePose({...pose,bike,move:Math.max(0,moves.indexOf(move)),rest,look});
     const run=events.packet();
     // Send a changed build until the room echoes it, even when parked.
     const changed=!frame.contest&&design!==(frame.seats[frame.seat]?.design??0);
     if(changed||!lastPose||run===true||run?.length>2||packed.some((v,i)=>v!==lastPose[i])||now-lastSent>=(frame.contest?350:1200)){
       lastSent=now;lastPose=packed;post('crew-pose',{serial:frame.serial,pose:packed,run,design:changed?design:undefined});
     }
   }
   const ui=now-lastUI>160;
   const count=frame.seats.filter(s=>s?.online).length;
   if(ui){
     lastUI=now;
     text($('crewButton'),frame.connected?'Family · '+count:'Reconnecting…');
     text($('crewInfo'),frame.contest?'Riding as '+frame.seats[frame.seat].name:count===1?'Riding as '+frame.seats[frame.seat].name+' · Waiting for family':frame.seats[frame.seat].name+' · Watch or meet nearby');
   }
   const centre=peers[watched]?.p||pose;
   for(const r of peers){
     if(ui)r.row.hidden=!r.online;
     if(!r.online)continue;
     const p=r.p=r.track.sample(now);
     if(!p){if(ui){text(r.follow,r.name+' · Joining…');r.follow.disabled=r.meet.hidden=true;}continue}
     const dist=Math.hypot(p.x-pose.x,p.z-pose.z);
     const action=tricks[moves[p.move]]?.name;
     if(action){r.lastAction=action;r.showUntil=now+1600}
     if(ui){
       const highlight=r.showUntil>now?'  ·  '+r.lastAction:'';
       const target=meetingPoint(p);
       r.follow.disabled=r.meet.hidden=false;
       text(r.follow,'Watch '+r.name+' · '+Math.round(dist)+'\u00a0m');
       text(r.meet,'Meet at '+target.name);
       r.meet.setAttribute('aria-label','Meet '+r.name+' at '+target.name);
       const it=frame.contest?.it===r.id;r.label.classList.toggle('it',it);
       text(r.label,(it?'IT · ':'')+r.name+(highlight||(p.rest===2?'  ·  Parked':p.rest?'  ·  Waiting':'')));
       if(watched===r.id)text($('backToBike'),'Watching '+r.name+highlight+'   ·   Back to bike');
     }
     const range=centre===pose?dist:Math.hypot(centre.x-p.x,centre.z-p.z);
     const visible=!replay&&(watched===r.id||range<68);
     if(r.model)r.model.bike.visible=visible;
     if(r.shadow)r.shadow.visible=visible;
     if(!visible){r.label.hidden=true;continue;}
     // Keep a single rig per seat even when every sibling tries all nine bikes.
     const build=frame.seats[r.id]?.design??0;
     if(!r.model||r.look!==p.look||r.bikeIndex!==p.bike||r.design!==build){
       r.model?.dispose();r.look=p.look;r.bikeIndex=p.bike;r.design=build;
       r.model=makeBike(group,styled(uniform(p.bike,r.id),p.look,build));
       if(!r.shadow){r.shadow=contactShadow();group.add(r.shadow);}
     }
     r.model.bike.visible=true;r.model.body.visible=p.rest!==2;
     p.rise=r.model.rise;
     r.model.model(p);
     const h=groundAt(p.x,p.z).h;
     placeBikeShadow(r.shadow,p,h,p.a,p.lift||p.nose?0:p.pitch);
   }
   if(frame.contest)hud.update(frame,pose,peers,now);
   return peers[watched]?.p;
 }
 function labels(camera){
   camera.updateMatrixWorld();
   for(const r of peers){
     const p=r.p;
     if(!p||!r.model?.bike.visible||watched===r.id){r.label.hidden=true;continue}
     const v=r.point.set(p.x,p.y+2.06+p.rise,p.z).project(camera);
     r.label.hidden=!(v.z<1&&v.z>0&&Math.abs(v.x)<.96&&Math.abs(v.y)<.96);
     if(!r.label.hidden)r.label.style.transform='translate('+Math.round(innerWidth*(1+v.x)/2)+'px,'+Math.round(innerHeight*(1-v.y)/2)+'px) translate(-50%,-100%)';
   }
 }
 function markers(ctx,park,shift=0){
   ctx.save();
   for(const r of peers)if(r.p){
     const p=r.p;
     const x=park?100-p.x:70+.7*(shift-p.x),y=park?100-p.z:70-.7*p.z;
     if(frame.contest?.it===r.id){
       ctx.fillStyle='#ff6823';ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.fill();
     }
     ctx.fillStyle=colours[r.id];ctx.strokeStyle='#112133';ctx.lineWidth=1.5;
     ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();ctx.stroke();
   }
   ctx.restore();
 }
 // The simulation samples each remote at the same delayed time used
 // for rendering. Interpolate across long display frames at 120 Hz.
 const bodies=[];
 function ridersAt(t){
   bodies.length=0;
   for(const r of peers)if(r.online){
     const pose=r.track.sample(t);
     if(pose)bodies.push(pose);
   }
   return bodies;
 }
 return {update,labels,markers,ridersAt,stop:()=>watch(-1),get watching(){return watched>=0},
   get paused(){return !frame?.connected||document.hidden||watched>=0},
   get seat(){return frame?.seat??0},get name(){return frame?.seats[frame.seat]?.name||''}};
}
