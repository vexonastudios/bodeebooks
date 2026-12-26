// Original procedural sound design and an eight-bar instrumental loop.
// All nodes are local. A user gesture starts the context on mobile browsers.
export function makeSound(){
 let ctx,master,fx,music,noise,tire,brake,wind,city=false,playing=false,step=0,next=0;
 let musicLevel=.23,effectsLevel=.63,muted=false;
 try{const pref=JSON.parse(localStorage.getItem('curbline-mix'));if(Array.isArray(pref)&&pref.length===3&&pref.slice(0,2).every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&typeof pref[2]==='boolean')[musicLevel,effectsLevel,muted]=pref}catch{}
 const dialog=document.createElement('dialog');
 dialog.className='mixer';
 dialog.innerHTML='<form method="dialog"><h2>Sound</h2><label>Music <input type="range" min="0" max="100"></label><label>Effects <input type="range" min="0" max="100"></label><label><input type="checkbox"> Mute all</label><button type="button">Done</button></form>';
 document.body.append(dialog);
 dialog.querySelector('button').onclick=()=>dialog.close();
 const [song,sfx,off]=dialog.querySelectorAll('input');
 song.value=musicLevel*100;sfx.value=effectsLevel*100;off.checked=muted;
 const css=document.createElement('style');
 css.textContent='.mixer{color:#fff9ec;background:#11262c;border:1px solid #688187;border-radius:18px;padding:1.5rem;width:min(21rem,92vw)}.mixer::backdrop{background:#04101ba8}.mixer h2{margin:0}.mixer form{display:grid;gap:1.3rem}.mixer label{display:flex;gap:1rem;align-items:center;font-weight:700}.mixer input{accent-color:#b9fa6d;flex:1}.mixer input[type=checkbox]{flex:0 0 auto;width:20px;height:20px}.mixer button{background:#bafa74;color:#102429;padding:.7rem;font-weight:800;border:0;border-radius:.6rem}';
 document.head.append(css);
 function mix(){
   if(!ctx)return;
   master.gain.setTargetAtTime(muted||document.hidden?0:.76,ctx.currentTime,.025);
   music.gain.setTargetAtTime(musicLevel,ctx.currentTime,.025);
   fx.gain.setTargetAtTime(effectsLevel,ctx.currentTime,.025);
 }
 dialog.oninput=()=>{
   musicLevel=song.value/100;effectsLevel=sfx.value/100;muted=off.checked;mix();
   try{localStorage.setItem('curbline-mix',JSON.stringify([musicLevel,effectsLevel,muted]))}catch{}
 };
 function gain(bus,volume){const g=ctx.createGain();g.gain.value=volume;g.connect(bus);return g}
 function bed(freq){
   const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(fx,0);
   src.buffer=noise;src.loop=true;f.type='bandpass';f.frequency.value=freq;src.connect(f).connect(g);src.start();
   return {g:g.gain,f:f.frequency};
 }
 function start(){
   if(!window.AudioContext)return;
   if(!ctx){
     ctx=new AudioContext();master=gain(ctx.destination,0);fx=gain(master,0);music=gain(master,0);mix();
     noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
     const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
     tire=bed(450);brake=bed(2150);wind=bed(180);
     setInterval(sequence,85);
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 addEventListener('pointerdown',start,{capture:true});addEventListener('keydown',start,{capture:true});
 document.addEventListener('visibilitychange',mix);
 const open=()=>{start();dialog.showModal()};
 document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=open);
 function note(hz,len,v,type='sine',delay=0,end=hz,bus=fx){
   if(!ctx||!bus)return;
   const t=ctx.currentTime+delay,g=gain(bus,0),n=type==='noise'?ctx.createBufferSource():ctx.createOscillator();
   if(type==='noise'){n.buffer=noise;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=hz;n.connect(f).connect(g)}
   else{n.type=type;n.frequency.setValueAtTime(hz,t);n.frequency.exponentialRampToValueAtTime(end,t+len);n.connect(g)}
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.00001,t+len);
   n.onended=()=>g.disconnect();n.start(t);n.stop(t+len+.012);
 }
 function cue(kind){
   if(kind==='bell')for(const t of [0,.16]){note(1280,.81,.22,'sine',t);note(2416,.51,.105,'sine',t)}
   if(kind==='air')note(680,.17,.12,'noise');
   if(kind==='land'||kind==='hit'){
     note(125,.22,.38,'sine',0,41);note(kind==='land'?490:1120,kind==='land'?.16:.33,.45,'noise');
     if(kind==='hit')note(216,.33,.23,'triangle',0,57);
   }
   const tones={tick:[493],go:[987,1318],split:[660,880],find:[784,988,1175],finish:[523,659,784,1047,1318,1568]}[kind];
   tones?.forEach((f,i)=>note(f,.36,.22,'triangle',.095*i));
 }
 // 120 BPM. Bass and syncopated marimba answer a soft kick and backbeat.
 const roots=[110,87.307,130.813,98,110,87.307,130.813,98];
 const tune=[0,7,12,16,14,12,7,4,0,7,12,19,16,14,12,7];
 function sequence(){
   if(!playing||document.hidden||!ctx||ctx.state!=='running')return;
   if(next<ctx.currentTime)next=ctx.currentTime+.02;
   while(next<ctx.currentTime+.23){
     const t=next-ctx.currentTime,n=step%16,root=roots[Math.floor(step/16)%8];
     if(musicLevel&&!muted){
       if(n%4===0||n===10)note(132,.21,.41,'sine',t,42,music);
       if(n===4||n===12)note(1470,.17,.31,'noise',t,0,music);
       if(n%2===0)note(7800,.063,.095,'noise',t,0,music);
       if([0,3,6,10,12].includes(n))note(root*(n===6?1.5:1),.29,.26,'triangle',t,root,music);
       if([0,3,6,7,10,14].includes(n)){
         let interval=tune[(n+Math.floor(step/16)*2)%16];
         if(root===110&&interval%12===4)interval--;
         const f=root*2*2**(interval/12);
         note(f,.35,.22,'sine',t,f,music);note(2*f,.103,.06,'triangle',t,2*f,music);
       }
     }
     if(city&&step%64===31){note(2140,.19,.035,'sine',t,3290);note(2430,.13,.03,'sine',t+.16,3070)}
     next+=.125;step++;
   }
 }
 let previous={},click=0;
 function events(r,last){
   if(last?.air!==undefined&&r.air!==last.air)cue(r.air?'air':'land');
   if(r.grind&&!last?.grind){
     note(1380,.20,.10,'triangle',0,650);note(2300,.14,.15,'noise');
   }
   if(last?.split<r.checkpoint)cue('split');
   const gold=r.notice==='GOLD LANDING  •  BOOST';
   if(gold&&!last?.gold){
     note(810,.39,.14,'noise');note(310,.27,.12,'sine',.055,1240);
   }
   if((r.crash>0&&!last?.crash)||last?.faults<r.faults||last?.falls<r.falls){
     cue('hit');
     if(r.bail)for(let i=0;i<4;i++){
       note(1250+i*196,.073,.13/(1+i),'triangle',.075+i*.062,680);
       note(1840,.05,.14/(1+i),'noise',.08+i*.062);
     }
   }
   return {gold,air:r.air,grind:!!r.grind,split:r.checkpoint,crash:r.crash>0,faults:r.faults,falls:r.falls};
 }
 function update(r,{active=true,dirt=false,street=false,pedal=true,braking=false,clock,finish=false,second=null}={}){
   city=street;playing=active;
   if(!ctx)return;
   const time=ctx.currentTime,speed=active?Math.max(!r.air?r.speed:0,second&&!second.air?second.speed:0):0;
   const set=(p,v)=>p.setTargetAtTime(v,time,.038);
   set(tire.f,r.grind?1600+speed*42:(dirt?175:400)+speed*(dirt?9:24));set(tire.g,speed*(r.grind?.009:dirt?.013:.005));
   set(brake.g,braking&&speed>1?.14:0);set(wind.g,active?(.0025*r.speed+(city?.046:.013)):0);
   if(!active){previous={};return}
   if(speed>1&&!pedal&&time>=click){note(3900,.024,.085,'noise');click=time+.41/(speed+1)}
   const count=clock===undefined?null:Math.max(0,Math.ceil(-clock));
   if(count!==null&&count!==previous.count&&(clock<.45))cue(count?'tick':'go');
   if(finish&&!previous.finish)cue('finish');
   previous={...events(r,previous),count,finish,second:second&&events(second,previous.second)};
 }
 return {open,update,cue,dialog};
}
