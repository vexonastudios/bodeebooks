import {garage,cleanGarage,addProgress,packBuild} from './garage.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const empty=cleanGarage(null);
const sameSlot=(a,b,i)=>a.favorites[i]===b.favorites[i]&&a.builds[i]===b.builds[i];
function copySlot(to,from,i){
 to.favorites[i]=from.favorites[i];to.builds[i]=from.builds[i];
}

// Three-way merge. A stale screen earning a badge must never undo a newer
// outfit. For simultaneous edits to one slot the confirmed profile wins.
export function reconcile(local,base,remote){
 if(!remote)return local;
 const choose=(next,old,other)=>old!==undefined&&next!==old&&other===old?next:other;
 const data=addProgress(remote,local);
 for(const key of ['bike','look','design'])data[key]=choose(local[key],base?.[key],remote[key]);
 // A locker slot is one outfit and bike. Never mix halves from two saves.
 if(base)for(let i=0;i<3;i++)if(sameSlot(remote,base,i))copySlot(data,local,i);
 // One-time import of an older per-player garage on a second device.
 if(!base){
   for(const [i,look] of [...local.favorites,local.look||null].entries()){
     const free=data.favorites.indexOf(null);
     if(free<0)break;
     const build=i<3?local.builds[i]:packBuild(local.bike,local.design);
     if(look==null||look===data.look&&(build==null||build===packBuild(data.bike,data.design)))continue;
     if(data.favorites.some((other,j)=>other===look&&data.builds[j]===build))continue;
     data.favorites[free]=look;data.builds[free]=build;
   }
 }
 return data;
}

// Only the signed race frame owns the network connection. The city iframe
// edits a private in-memory copy, also usable when browser storage is blocked.
export function cityBook(initial,onSave,status){
 let data=initial;
 return garage('city',{
   getItem:()=>JSON.stringify(data),
   setItem:(_,text)=>{const before=data;data=JSON.parse(text);onSave(data,before)},
   get status(){return status()}
 });
}

export function profileGarage(slot,initial,command,update=()=>{},storage){
 const key=slot&&'bodee-bikes:garage:v1:'+slot;
 let cache;
 try{
   storage??=globalThis.localStorage;
   if(key)cache=JSON.parse(storage?.getItem(key)??'null');
 }catch{}
 let data=cleanGarage(cache),base=cache?.synced?cleanGarage(cache.synced):null;
 let revision,online=false,enabled=false,timer,busy,retry=0,local=false,dirty=false;
 function label(){
   if(!enabled)return local?'Saved on this device':'This session only';
   if(!online||revision==null||retry)return local?'Saved here · Sync pending':'Sync pending · Keep game open';
   return dirty?'Saving to BodeeGuard…':'Saved to BodeeGuard';
 }
 function persist(refreshed=false){
   dirty=!same(data,base??empty);
   try{
     if(key&&storage){storage.setItem(key,JSON.stringify({...data,synced:base}));local=true}
   }catch{local=false}
   update(label(),refreshed);
 }
 function apply(record){
   const before=data;
   revision=record?.revision;
   if(revision!=null){
     const remote=record.data?cleanGarage(record.data):null;
     data=reconcile(data,base,remote);
     base=remote;
   }
   persist(!same(before,data));
 }
 function schedule(){
   if(!timer&&online&&enabled&&!busy&&(revision==null||dirty)){
     timer=setTimeout(flush,retry?1000*2**retry:120);
   }
 }
 async function flush(){
   clearTimeout(timer);timer=null;
   if(busy)return busy;
   if(!online||!enabled||(revision!=null&&!dirty))return;
   const sent=data,reading=revision==null;
   busy=(async()=>{
     try{
       const response=await command('garage',reading?{}:{revision,data:sent});
       if(!response)throw Error('Missing profile response');
       retry=0;
       // New edits may have arrived while this snapshot was in flight.
       if(!reading&&!response.conflict)base=sent;
       apply(response);
     }catch{retry=Math.min(5,retry+1);update(label())}
   })();
   await busy;
   busy=null;
   schedule();
 }
 function change(next,previous){
   const clean=addProgress(cleanGarage(next),data);
   // A still-open city or editor can be showing an earlier revision.
   // A badge-only update must not also write the old bike or locker back.
   if(previous){
     for(const key of ['bike','look','design'])if(previous[key]===clean[key])clean[key]=data[key];
     for(let i=0;i<3;i++)if(sameSlot(previous,clean,i))copySlot(clean,data,i);
   }
   if(same(clean,data))return;
   data=clean;persist();schedule();
 }
 function resume(record){
   online=true;enabled=record!==undefined;retry=0;
   apply(record);schedule();
 }
 resume(initial);
 return {
   resume,change,
   snapshot:()=>data,status:label,
   book:()=>cityBook(data,change,label),
   pause(){online=false;clearTimeout(timer);timer=null;update(label())},
   async drain(){
     await flush();
     if(!retry&&dirty)await flush();
   }
 };
}
