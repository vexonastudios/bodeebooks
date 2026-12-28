import {games,cityEdge} from './contest.js';
import {bikes} from './bikes.js';

const $=id=>document.getElementById(id);
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const timer=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
const amount=(tag,n)=>tag?(n/1000).toFixed(1)+'s':n.toLocaleString()+' pts';
const same=(a,b)=>a&&a.score===b.score&&a.tags===b.tags&&a.best===b.best&&!a.out&&!b.out;
export function matchDisplay(colours,cue){
 let prev,beat,until=0,ended=false,revision='';
 function signal(label,ms){
   until=performance.now()+ms;
   $('matchSignal').hidden=false;text($('matchSignal'),label);
 }
 function results(frame,tag){
   const {contest:m,seat,owner}=frame;
   const host=owner===seat;
   if(!ended){
     ended=true;cue('finish');
     for(const d of document.querySelectorAll('dialog[open]'))d.close();
     $('matchResult').hidden=false;$('matchHud').hidden=$('matchSignal').hidden=true;
     $('matchTitle').textContent=games[m.kind].name+'  /  '+games[m.kind].where;
     const first=m.rows[0],tied=same(first,m.rows[1]);
     $('matchWinner').textContent=m.reason?'Round stopped':tied?'It’s a tie!':first.id===seat?'You win!':first.name+' wins!';
     $('matchOrder').replaceChildren(...m.rows.map((r,i)=>{
       const li=document.createElement('li');
       const label=document.createElement('strong'),stat=document.createElement('small'),total=document.createElement('b');
       li.style.setProperty('--rider',colours[r.id]);
       label.textContent=r.name+(r.id===seat?' (you)':'');
       const bike=document.createElement('span');bike.className='raceBike';
       bike.textContent=bikes[r.bike??0].name;label.append(bike);
       stat.textContent=r.out?'Left early':tag?r.tags+(r.tags===1?' tag':' tags'):r.best?'Best combo ×'+(1+(r.best-1)*.25):'No combo';
       total.textContent=r.out?'—':amount(tag,r.score);
       li.append(label,stat,total);return li;
     }));
     $('matchLeave').textContent=frame.managed?'Back to Family Game Room':'Leave room';
     $(host?'matchLobby':'matchLeave').focus();
   }
   $('matchLobby').hidden=!host;
   text($('matchHint'),m.reason||(host?'Return everyone to the lobby for another round.':'Waiting for the host to return to the lobby.'));
 }
 function receive(f){
   const m=f.contest,tag=m.kind==='tag',mine=m.it===f.seat;
   if(m.stage==='done'){results(f,tag);return}
   if(!prev){
     document.body.classList.add('contest',tag?'playingTag':'playingJam');
     $('matchHud').hidden=false;
     $('matchMode').textContent=games[m.kind].name;
     $('endRide').textContent='End round for everyone';
     document.querySelector('#actions .exitHint').textContent='The room timer keeps running while your menu is open.';
   }
   const sec=Math.ceil(m.ms/1000),me=m.rows.find(r=>r.id===f.seat);
   const waiting=m.stage==='waiting',count=m.stage==='count';
   text($('matchClock'),waiting?'—':count?timer(games[m.kind].seconds):timer(sec));
   $('matchClock').classList.toggle('urgent',!waiting&&!count&&sec<=10);
   if(tag){
     text($('bell'),mine?(m.bell?'Bell · '+Math.ceil(m.bell/1000)+'s':'Bell · 6 m'):'Bell');
     $('bell').classList.toggle('readyTag',mine&&!m.bell&&!m.lock&&m.stage==='play');
   }
   if(!$('matchHud').classList.contains('nearEdge'))text($('matchGoal'),me.out?'Watching':tag?(mine?'You’re It · Chase!':'Stay free'):'Land tricks');
   $('matchHud').classList.toggle('hunter',mine);
   const key=m.rows.map(r=>[r.id,r.score>>0,r.out,r.here].join('.')).join('/')+':'+m.turn;
   if(revision!==key){
     revision=key;
     const wrap=$('matchScores');
     // Leave space to ride. Always show the local rank and the chaser,
     // with full standings on the results screen.
     const board=m.rows.filter((r,i)=>m.rows.length<=4||i<2||r.id===m.it||r.id===f.seat);
     while(wrap.children.length>board.length)wrap.lastElementChild.remove();
     for(const [i,r] of board.entries()){
       let el=wrap.children[i];
       if(!el){el=document.createElement('div');el.append(document.createElement('span'),document.createElement('b'));wrap.append(el)}
       el.style.setProperty('--rider',colours[r.id]);el.classList.toggle('it',r.id===m.it);
       const rank=m.rows.length>4?(m.rows.indexOf(r)+1)+'. ':'';
       text(el.firstChild,rank+(r.id===m.it?'IT · ':'')+(r.id===f.seat?'You':r.name));
       text(el.lastChild,r.out?'Out':!r.here?'…':amount(tag,r.score));
     }
   }
   if(waiting)signal('Getting bikes ready · '+m.rows.filter(r=>r.here).length+'/'+m.rows.length,1600);
   if(count&&beat!==sec){signal(String(Math.max(1,sec)),1100);cue('tick')}
   if(m.stage==='play'){
     if(prev?.stage!=='play'){signal(tag?(mine?'Go! Tag a rider':'Go! Stay free'):'Go! Queue a trick',950);cue('go')}
     else if(tag&&m.turn!==prev.turn){signal(mine?'Tagged! You’re It':prev.it===f.seat?'Tag! Get away':m.rows.find(r=>r.id===m.it).name+' is It',1150);cue('bell')}
     else if(!tag&&me.score>(prev.rows.find(r=>r.id===f.seat)?.score||0))cue('split');
     if(beat!==sec&&sec>0&&sec<=5)cue('tick');
   }
   beat=sec;prev=m;
 }
 function update(f,pose,peers,now){
   if(now>=until)$('matchSignal').hidden=true;
   const m=f.contest;
   if(m.kind!=='tag'||m.stage!=='play')return;
   const mine=m.it===f.seat,el=$('matchTarget');
   // Give a full turn's warning before the street ends. An approach
   // parallel to the edge should not hide the chase instructions.
   const edge=Math.max(Math.abs(pose.x),Math.abs(pose.z));
   const warning=edge>cityEdge-15&&(
     pose.x*Math.sin(pose.a)>cityEdge-15||pose.z*Math.cos(pose.a)>cityEdge-15);
   if(warning){
     text($('matchGoal'),'Turn · '+Math.ceil(cityEdge-edge)+' m to edge');
     $('matchHud').classList.add('nearEdge');
   }else if($('matchHud').classList.contains('nearEdge')){
     $('matchHud').classList.remove('nearEdge');
     text($('matchGoal'),mine?'You’re It · Chase!':'Stay free');
   }
   let target,nearest=Infinity;
   for(const r of peers)if(r.p&&(mine||r.id===m.it)&&m.rows.some(row=>row.id===r.id&&row.here)){
     const d=Math.hypot(r.p.x-pose.x,r.p.z-pose.z);
     if(d<nearest){target=r;nearest=d}
   }
   el.hidden=!target;
   if(!target)return;
   const angle=pose.a-Math.atan2(target.p.x-pose.x,target.p.z-pose.z);
   el.classList.toggle('inRange',mine&&nearest<=6&&!m.lock&&!m.bell);
   el.firstChild.style.transform='rotate('+angle+'rad)';
   text(el.lastChild,(m.lock?'Safe '+(m.lock/1000).toFixed(1)+'s · ':mine&&nearest<=6&&!m.bell?'Bell! · ':'')+target.name+' · '+Math.round(nearest)+' m');
 }
 return {receive,update};
}
