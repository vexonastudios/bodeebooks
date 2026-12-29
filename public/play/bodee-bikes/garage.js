import {validBike} from './bikes.js';
import {validDesign,finishBike} from './bike-design.js';
// No names or credentials belong in a save. Family keys are stable across
// renewed tickets and seat changes, scoped to one family and one player.
export async function familySlot(family,player){
 if(![family,player].every(k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k)))return null;
 try{
   const bytes=new TextEncoder().encode('bodee-bikes/garage/v1/'+family+'/'+player);
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   return 'family-'+Array.from(hash.slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
 }catch{return null}
}
export const colors=[
 ['Original',0,0],['Lagoon',0x17deb7,0],['Guava',0xff5944,0],['Bluebonnet',0x3c87ff,0],
 ['Marigold',0xffb51e,50],['Orchid',0xba73ff,125],['Lime',0xbafa48,225],['Pearl',0xfff6de,350],
 ['Midnight',0x182438,0],['Snow',0xf3f7ff,0],['Candy',0xff4185,0],['Pool',0x2bdbff,0],
 ['Mango',0xff7824,0],['Iris',0x7545ef,0],['Pine',0x108363,0],['Sunbeam',0xffdb32,0]
];
export const parts=['bike','rim','jersey','helmet','trim','pants','gloves','shoes'];
export const names=['Frame','Rims','Jersey','Helmet','Trim','Pants','Gloves','Shoes'];
export const prints=['Classic','Checks','Lightning','Sunset','Stripes','Stars','Split','Waves'];
// Presets use starter colors so a new rider can design a complete kit.
// Jersey, helmet, trim, pants, gloves, shoes. Keep bike paint and plate.
export const kits=[
 ['Pit crew',1,9,8,15,8,15,9],['Voltage',2,13,11,11,8,13,11],
 ['Sundown',3,12,15,10,13,10,15],['Track club',4,3,9,9,3,9,2],
 ['Starlight',5,8,10,10,13,11,10],['Wild mint',6,1,14,14,8,1,9],
 ['High tide',7,11,3,3,8,11,3],['Hot lap',2,2,8,15,8,2,9]
];
export const goals={
 cerro:'Finish Cerro Drop',glacier:'Finish Glacier Run',spillway:'Finish Dam Break',skyline:'Finish Neon Skyline',
 bridge:'Cross a river bridge',alley:'Ride Mission Alley',jump:'Land the promenade jump',
 trick:'Land a trick',combo:'Land two tricks in one jump',park:'Visit the BMX park',
 rally:'Finish River City Rally',paseo:'Finish Paseo Rush',canal:'Finish Canal Cut',yard:'Finish Switchyard',
 canyon:'Finish Coyote Canyon',crane:'Finish Crane Alley',reef:'Finish Reef Rush',magma:'Finish Magma Mine',
 pines:'Finish Pine Ridge',harbor:'Finish Harbor Lights',podium:'Place in the top three on Paseo Rush'
};
const stamps=[...Array.from({length:8},(_,i)=>'star'+i),...Object.keys(goals)];
// Legacy paint has four 3-bit swatches. New looks use a tagged safe integer
// with eight nibbles, a three-bit print and a two-digit plate. Arithmetic
// keeps the high fields intact when JS bitwise operators would truncate.
const tag=2**42,printUnit=2**32,plateUnit=2**35;
// Each block above the original studio layout is one portrait. Mixed
// radices preserve every old code without extending the network packet.
// Stored look codes depend on these six positions. Redesigns keep their slots.
export const helmets=['Full face','Park Star','Trail Pro','Velocity','Ridgeline','Checkered Flag'];
export const faces=['Sunny','Focused','Grin','Freckles'];
export const haircuts=['Sweep','Curls','Braids'];
export const skinTones=[['Honey',0xc98254],['Porcelain',0xffd6b5],['Peach',0xf1b38c],['Sand',0xdea36e],
 ['Copper',0xae6745],['Chestnut',0x8e4f34],['Umber',0x693b2a],['Espresso',0x4c2c23]];
export const hairTones=[['Black',0x241c25],['Brown',0x653728],['Auburn',0xb04e24],['Gold',0xefbb67]];
const portraitUnit=100*plateUnit;
const traits={shell:helmets,face:faces,skinTone:skinTones,hair:haircuts,hairTone:hairTones};
const offsets={};
let capacity=1;
for(const [key,options] of Object.entries(traits)){offsets[key]=capacity;capacity*=options.length}
export const maxLook=tag+capacity*portraitUnit-1;
if(!Number.isSafeInteger(maxLook))throw Error('Outfit exceeds the pose channel');
// Another portrait radix would overflow a safe integer. Only tagged looks
// use the sign for the girl rider. Every previous code keeps its meaning.
export const validLook=n=>Number.isSafeInteger(n)&&((n>=0&&n<=4095)||(Math.abs(n)>=tag&&Math.abs(n)<=maxLook));
export const tint=(look,i)=>Math.abs(look)>=tag?Math.floor(Math.abs(look)/16**i)%16:Math.floor((look||0)/8**i)%8;
export const printOf=look=>Math.floor(Math.abs(look||0)/printUnit)%8;
export const plateOf=look=>Math.abs(look)>=tag?Math.floor((Math.abs(look)-tag)/plateUnit)%100:0;
const extend=look=>Math.abs(look)>=tag?Math.abs(look):parts.reduce((v,_,i)=>v+tint(look,i)*16**i,tag);
export const isGirl=look=>look<0;
export const setGirl=(look,on)=>on?-extend(look):Math.abs(look);
const edit=(look,delta)=>(isGirl(look)?-1:1)*(extend(look)+delta);
export function trait(look,key){
 const value=Math.abs(look);
 return value>=tag?Math.floor(Math.floor((value-tag)/portraitUnit)/offsets[key])%traits[key].length:0;
}
export function setTrait(look,key,index){
 if(!Object.hasOwn(traits,key)||!Number.isInteger(index)||index<0||index>=traits[key].length)return look;
 return edit(look,(index-trait(look,key))*offsets[key]*portraitUnit);
}
export const repaint=(look,i,n)=>edit(look,(n-tint(look,i))*16**i);
export const setPrint=(look,n)=>edit(look,(n-printOf(look))*printUnit);
export const setPlate=(look,n)=>edit(look,(n-plateOf(look))*plateUnit);
export function applyKit(look,[,pattern,...swatches]){
 return swatches.reduce((v,n,i)=>repaint(v,i+2,n),setPrint(look,pattern));
}
export function styled(base,look,design=0){
 const result={...base};
 if(!validLook(look))return result;
 parts.forEach((part,i)=>{const n=tint(look,i);if(n)result[part]=colors[n][1]});
 if(isGirl(look))result.girl=true;
 if(Math.abs(look)>=tag+portraitUnit)for(const key of Object.keys(traits))result[key]=trait(look,key);
 if(printOf(look))result.print=printOf(look);
 if(plateOf(look))result.number=String(plateOf(look)).padStart(2,'0');
 return finishBike(result,design);
}
// A null slot is an older outfit-only favorite. It should leave the
// current bike alone. New favorites restore the whole bike as well.
export const packBuild=(bike,design)=>design*16+bike;
export const unpackBuild=code=>({bike:code%16,design:Math.floor(code/16)});
const validBuild=n=>Number.isSafeInteger(n)&&validBike(n%16)&&validDesign(Math.floor(n/16));
export function garage(slot='local',store){
 try{store??=localStorage}catch{}
 const key=slot&&'bodee-bikes:garage:v1:'+slot;
 const read=k=>{try{return JSON.parse(store.getItem(k))}catch{return null}};
 const saved=key&&read(key);
 const records={},earned=new Set(),merge=data=>{
   if(Array.isArray(data?.badges))for(const b of data.badges)if(stamps.includes(b))earned.add(b);
   for(const id of recordIds){
     const n=data?.records?.[id];
     if(validRecord(id,n)&&beats(id,n,records[id]))records[id]=n;
   }
 };
 merge(saved);
 if(!saved&&slot==='local'){
   const old=read('curbline-stars');
   if(Array.isArray(old))merge({badges:old.filter(Number.isInteger).map(i=>'star'+i)});
 }
 const valid=look=>{
   if(!validLook(look))return 0;
   return parts.every((_,i)=>colors[tint(look,i)][2]<=earned.size*25)?look:0;
 };
 const bike=n=>validBike(n)?n:0;
 const closet=list=>Array.from({length:3},(_,i)=>{
   const entry=Array.isArray(list)?list[i]:null;
   return entry!=null&&entry===valid(entry)?entry:null;
 });
 let favorites=closet(saved?.favorites);
 const locker=list=>favorites.map((look,i)=>look!=null&&Array.isArray(list)&&validBuild(list[i])?list[i]:null);
 let builds=locker(saved?.builds),design=validDesign(saved?.design)?saved.design:0;
 let paint=valid(saved?.look),model=bike(saved?.bike),persistent=!!(store&&key);
 const snapshot=()=>({bike:model,look:paint,design,favorites:favorites.slice(),builds:builds.slice(),badges:stamps.filter(id=>earned.has(id)),records:{...records}});
 function save(equip=false,designs,frames){
   if(designs){favorites=closet(designs);builds=locker(frames)}
   if(!key)return;
   const other=read(key);
   merge(other);
   if(other&&!designs){favorites=closet(other.favorites);builds=locker(other.builds)}
   if(other&&!equip){paint=valid(other.look);model=bike(other.bike);design=validDesign(other.design)?other.design:0}
   try{store.setItem(key,JSON.stringify(snapshot()));persistent=true}
   catch{persistent=false}
 }
 return {
   snapshot,
   get status(){return store?.status},
   record(id,value){
     if(!recordIds.includes(id)||!validRecord(id,value)||!beats(id,value,records[id]))return false;
     records[id]=value;save();return true;
   },
   best:id=>records[id]||0,
   get persistent(){return persistent},get xp(){return earned.size*25},
   get favorites(){return favorites.slice()},
   get design(){return design},get builds(){return builds.slice()},
   get bike(){return model},get look(){return paint},
   has:id=>earned.has(id),
   earn(id){
     if(!stamps.includes(id)||earned.has(id))return false;
     earned.add(id);save();return true;
   },
   equip(n,look,designs,code=design,frames){
     model=bike(n);paint=valid(look);design=validDesign(code)?code:0;save(true,designs,frames);
   },
   finish(id,place,seconds){
     if(seconds>0&&id!=='street'&&id!=='jam')this.record(id,Math.round(seconds*1000));
     const gain=this.earn(id);
     return ((id==='paseo'&&place>0&&place<=3&&this.earn('podium'))?25:0)+(gain?25:0);
   }
 };
}

// Scores count up, race times are integral milliseconds and count down.
export const recordIds=['street','jam','canal','yard','pines','harbor','paseo','rally','canyon','crane','reef','magma','cerro','glacier','spillway','skyline'];
const isScore=id=>id==='street'||id==='jam';
const validRecord=(id,n)=>Number.isSafeInteger(n)&&n>0&&n<=(isScore(id)?999999999:3600000);
const beats=(id,n,old)=>!old||(isScore(id)?n>old:n<old);
export function cleanGarage(value){
 return garage('read',{getItem:()=>JSON.stringify(value)}).snapshot();
}

export function addProgress(data,other){
 const records={...data.records};
 for(const id of recordIds){
   const n=other.records[id];
   if(validRecord(id,n)&&beats(id,n,records[id]))records[id]=n;
 }
 return cleanGarage({...data,records,badges:[...data.badges,...other.badges]});
}
