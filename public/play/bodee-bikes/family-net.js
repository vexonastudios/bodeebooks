import {onlineTransport} from './online.js';
import {maxRiders} from './roster.js';
import {managed,guardNet} from './guard-net.js';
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
   if(!newer||newer.value.serial!==snapshot.serial||newer.value.phase!==snapshot.phase)queue=[];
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
   queue=[];newer=null;received=0;queuedHop=false;sent=0;
   if(!endpoint){onStatus('connecting','Connecting…');read(generation);}
 }
 function disconnect(){
   generation++;stream?.abort();stream=null;ticket=null;if(!managed)save(null);
   queue=[];newer=null;received=0;queuedHop=false;
 }
 function frame(now){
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
 function send(now,input,hop=false,force=false){
   if(!ticket||newer?.value.phase!=='racing')return;
   queuedHop=queuedHop||hop;
   if(pending||!force&&now-sent<(queuedHop?34:64))return;
   if(online){
     online.input({seq:++seq,go:!!input.go,left:!!input.left,right:!!input.right,turn:input.turn??0,brake:!!input.brake,paused:input.paused||undefined,jump:queuedHop});
     sent=now;queuedHop=false;return;
   }
   sent=now;pending=true;
   const wasHop=queuedHop;queuedHop=false;
   const gen=generation;
   call(base('input'),'POST',{seq:++seq,go:!!input.go,left:!!input.left,right:!!input.right,turn:input.turn??0,brake:!!input.brake,paused:input.paused||undefined,jump:wasHop}).catch(()=>{
     if(gen===generation&&wasHop&&performance.now()-sent<170)queuedHop=true;
   }).finally(()=>{pending=false;});
 }
 function ride(pose,serial,run){
   if(!ticket||pending||newer?.value.phase!=='free'||serial!==newer.value.serial)return;
   const data={seq:++seq,serial,pose,...(run?{run}:{})};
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
