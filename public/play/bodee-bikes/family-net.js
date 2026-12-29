import {onlineTransport} from './online.js';
import {maxRiders} from './roster.js';
import {managed,guardNet} from './guard-net.js';
import {clamp,follow} from './presentation.js';
import {downhillCup,streetWidth,keepLane} from './descent.js';
const technicalHills=new Map(downhillCup.filter(c=>c.technical).map(c=>[c.id,c]));
const server=()=>globalThis.document?.documentElement?.dataset?.raceServer;
const tag=server()?'bell-street-online-seat-v1':'curbline-family-seat-v1';
function restored(){
 try{
   const v=JSON.parse(sessionStorage.getItem(tag)??'null');
   if(v&&/^[A-Z0-9]{6}$/.test(v.code)&&/^[A-Za-z0-9_-]{32}$/.test(v.token)&&Number.isInteger(v.seat)&&v.seat>=0&&v.seat<maxRiders)return v;
 }catch{}
 return null;
}
function save(ticket){try{if(ticket)sessionStorage.setItem(tag,JSON.stringify(ticket));else sessionStorage.removeItem(tag);}catch{}}
export async function familyAvailable(){
 // The public game connects only when a rider creates, joins or resumes a room.
 if(globalThis.document?.documentElement?.hasAttribute('data-playtest'))return !!server();
 try{
   const r=await fetch('/api/family/status',{cache:'no-store',signal:AbortSignal.timeout(3500)});
   return r.ok&&(await r.json()).family===true;
 }catch{return false;}
}
export function makeFamilyNet(onSnapshot,onStatus,endpoint=server(),socketFactory){
 let ticket=null,stream=null,generation=0,seq=Date.now()*256, retry=0, pending=false, sent=0;
 let queue=[],newer=null, received=0;
 let queuedHop=false;
 let previous=null,local=null,pose=null,credits=3;
 function resetControls(){
   queuedHop=false;previous=null;local=null;pose=null;credits=3;
 }
 function base(action){return '/api/family/'+ticket.code+'/'+action;}
 async function call(url,method,payload,auth=true){
   const headers={'Content-Type':'application/json'};
   if(auth&&ticket)headers.Authorization='Bearer '+ticket.token;
   const res=await fetch(url,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(3500)});
   let data;
   try{data=await res.json();}catch{data={};}
   if(!res.ok){const e=new Error(data.message??'Could not reach the family host.');e.status=res.status;throw e;}
   return data;
 }
 function store(snapshot){
   if(!newer||newer.value.serial!==snapshot.serial||newer.value.course!==snapshot.course||newer.value.phase!==snapshot.phase){
     queue=[];resetControls();
   }
   received=performance.now();newer={value:snapshot,at:received};
   queue.push(newer);
   if(queue.length>8)queue.shift();
   onSnapshot(snapshot,ticket);
 }
 async function read(gen){
   if(gen!==generation||!ticket)return;
   stream=new AbortController();
   const current=stream;
   try{
     const res=await fetch(base('events'),{headers:{Authorization:'Bearer '+ticket.token},signal:current.signal,cache:'no-store'});
     if(!res.ok){
       if(res.status===401||res.status===404){disconnect();onStatus('expired','That room ended. Start or join a new one.');return;}
       throw Error('Connection interrupted');
     }
     retry=0;onStatus('connected','Connected to family host');
     const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
     let buffer='';
     while(gen===generation){
       const {value,done:end}=await reader.read();if(end||gen!==generation)break;
       // A single read can contain several full 12-rider snapshots.
       buffer+=value;
       let index;
       while((index=buffer.indexOf('\n\n'))>=0){
         if(index>40000)throw Error('Room update exceeded size limit');
         const payload=buffer.slice(0,index);buffer=buffer.slice(index+2);
         if(payload.startsWith('data: '))store(JSON.parse(payload.slice(6)));
         if(gen!==generation)break;
       }
       if(buffer.length>40000)throw Error('Room update exceeded size limit');
     }
     await reader.cancel().catch(()=>{});
   }catch{}
   if(gen!==generation||!ticket)return;
   onStatus('reconnecting','Reconnecting to family host…');
   retry++;setTimeout(()=>read(gen),Math.min(3500,350*2**Math.min(4,retry)));
 }
 function connect(next){
   generation++;stream?.abort();ticket=next;if(!managed)save(ticket);
   queue=[];newer=null;received=0;resetControls();sent=0;
   if(!endpoint){onStatus('connecting','Connecting…');read(generation);}
 }
 function disconnect(){
   generation++;stream?.abort();stream=null;ticket=null;if(!managed)save(null);
   queue=[];newer=null;received=0;resetControls();
 }
 function interpolate(now){
   if(!newer)return null;
   const latest=newer.value;
   if(queue.length<2||!latest.riders.length)return latest;
   const presentation=now-83;
   let i=1;
   while(i<queue.length-1&&queue[i].at<presentation)i++;
   const a=queue[i-1],b=queue[i];
   if(a.value.riders.length!==latest.riders.length||b.value.riders.length!==latest.riders.length)return latest;
   const t=Math.max(0,Math.min(1.22,(presentation-a.at)/Math.max(17,b.at-a.at)));
   const blend=(v,w,f)=>v+(w-v)*f, k=Math.min(1,t);
   const riders=b.value.riders.map((r,i)=>{
     const prev=a.value.riders[i];
     if(r.resetCount!==prev.resetCount)return r;
     const u={...r};
     if(r.heading!==undefined)for(const key of ['x','z','heading'])u[key]=blend(prev[key],r[key],k);
     for(const key of ['s','l','y','pitch','roll','steer','crank','wheel','tuck','compression','speed','vl']){
       u[key]=blend(prev[key],r[key],['crank','wheel'].includes(key)&&r.finishTime===null?t:k);
     }
     return u;
   });
   return {...latest,clock:blend(a.value.clock,b.value.clock,k),riders};
 }
 function frame(now){
   const out=interpolate(now);
   const hill=technicalHills.get(out?.course);
   if(!hill||!local||!ticket||out.phase!=='racing')return out;
   const seat=ticket.seat,r=out.riders[seat],raw=newer.value.riders[seat];
   if(!r||out.clock<0||local.paused||now-received>235||now-local.at>160||
      r.crash||raw.crash||raw.finishTime!=null){
     pose=null;return out;
   }
   // Only anticipate the local bars, weight and lateral motion. Time, distance,
   // contact, takeoff, other bikes and scoring always come from the host.
   pose??={at:local.at,steer:r.steer,brake:0,offset:0};
   const dt=clamp((now-pose.at)/1000,0,.05);
   pose.at=now;
   pose.steer=follow(pose.steer,local.turn*.25,dt,15);
   const delta=pose.steer-r.steer;
   pose.brake=follow(pose.brake,local.brake&&!r.a?1:0,dt,14);
   const anticipation=clamp(r.vl*.053+delta*(r.a?.45:1),-.42,.42);
   pose.offset=follow(pose.offset,anticipation,dt,22);
   const edge=streetWidth(r.s,hill)-.4;
   let l=keepLane(r.s,clamp(r.l+pose.offset,-edge,edge),r.l,hill);
   // Do not visually shift through a neighbour or over a raised ramp edge.
   if(out.riders.some((b,i)=>i!==seat&&b.finishTime==null&&Math.abs(r.s-b.s)<2&&
      Math.abs(b.l-l)<.78&&Math.abs(b.l-l)<Math.abs(b.l-r.l))||
      !r.a&&hill.hazards.some(h=>h.type==='ramp'&&r.s>h.s-h.l&&r.s<=h.s&&
        (Math.abs(l-h.x)<h.w/2)!==(Math.abs(r.l-h.x)<h.w/2))){
     pose.offset=0;l=r.l;
   }
   const preload=clamp(1-(now-local.hopAt)/150,0,1);
   const riders=out.riders.slice();
   riders[seat]={...r,l,steer:pose.steer,roll:clamp(r.roll+.72*delta,-.62,.62),
     compression:Math.max(r.compression,.35*preload,.22*pose.brake)};
   return {...out,riders};
 }
 function send(now,input,hop=false,force=false){
   if(!ticket||newer?.value.phase!=='racing')return;
   const turn=input.turn??(+!!input.left-+!!input.right);
   const technical=technicalHills.has(newer.value.course);
   if(technical)local={at:now,turn,brake:!!input.brake,paused:input.paused,
     hopAt:hop?now:(local?.hopAt??-Infinity)};
   // Reserve a short burst for fast brake / turn / hop transitions. Three
   // initial credits + 29 per second leave room below the 35/s server cap.
   const urgent=technical&&(hop||!previous||Math.sign(turn)!==Math.sign(previous.turn)||
     !!input.brake!==previous.brake);
   const changed=technical&&(!previous||Math.abs(turn-previous.turn)>.12||
     !!input.brake!==previous.brake||!!input.go!==previous.go);
   queuedHop=queuedHop||hop;
   const available=Math.min(3,credits+Math.max(0,now-sent)*.029);
   const interval=urgent?10:queuedHop||changed?34:64;
   if(pending||!force&&(now-sent<interval||technical&&available<1))return;
   if(technical)credits=Math.max(0,available-1);
   if(technical)previous={turn,brake:!!input.brake,go:!!input.go};
   if(online){
     online.input({seq:++seq,go:!!input.go,left:!!input.left,right:!!input.right,turn,brake:!!input.brake,paused:input.paused||undefined,jump:queuedHop});
     sent=now;queuedHop=false;return;
   }
   sent=now;pending=true;
   const wasHop=queuedHop;queuedHop=false;
   const gen=generation;
   call(base('input'),'POST',{seq:++seq,go:!!input.go,left:!!input.left,right:!!input.right,turn,brake:!!input.brake,paused:input.paused||undefined,jump:wasHop}).catch(()=>{
     if(gen===generation&&wasHop&&performance.now()-sent<170)queuedHop=true;
   }).finally(()=>{pending=false;});
 }
 function ride(pose,serial,run,design){
   if(!ticket||pending||newer?.value.phase!=='free'||serial!==newer.value.serial)return;
   const data={seq:++seq,serial,pose,...(run?{run}:{}),...(design!==undefined?{design}:{})};
   if(online){online.input(data);return;}
   pending=true;
   call(base('input'),'POST',data).catch(()=>{}).finally(()=>{pending=false});
 }
 const common={ride,ticket:()=>ticket,received:()=>received,frame,send,restore:()=>restored()};
 const online=endpoint?(managed?guardNet:onlineTransport)(endpoint,{joined:connect,state:store,status:onStatus,reset:disconnect},socketFactory):null;
 if(online)return {...common,...online};
 return {
   ...common,disconnect,
   create:async(data)=>connect(await call('/api/family/create','POST',data,false)),
   join:async(code,name)=>connect(await call('/api/family/'+encodeURIComponent(code)+'/join','POST',{name},false)),
   resume:connect,
   command:async(action,payload={})=>{if(!ticket)throw Error('You are not in a room.');return call(base('command'),'POST',{action,...payload});},
   leave:async()=>{
     // Send with the old ticket, then retire the stream before the host closes it.
     const done=ticket&&call(base('command'),'POST',{action:'leave'});
     disconnect();
     if(done)await done.catch(()=>{});
   },
 };
}
