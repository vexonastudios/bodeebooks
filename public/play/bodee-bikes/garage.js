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
 ['Marigold',0xffb51e,50],['Orchid',0xba73ff,125],['Lime',0xbafa48,225],['Pearl',0xfff6de,350]
];
export const parts=['bike','rim','jersey','helmet'];
export const names=['Frame','Rims','Jersey','Helmet'];
export const goals={
 cerro:'Finish Cerro Drop',glacier:'Finish Glacier Run',spillway:'Finish Dam Break',skyline:'Finish Neon Skyline',
 bridge:'Cross a river bridge',alley:'Ride Mission Alley',jump:'Land the promenade jump',
 trick:'Land a trick',combo:'Land two tricks in one jump',park:'Visit the BMX park',
 rally:'Finish River City Rally',paseo:'Finish Paseo Rush',canal:'Finish Canal Cut',yard:'Finish Switchyard',
 canyon:'Finish Coyote Canyon',crane:'Finish Crane Alley',reef:'Finish Reef Rush',magma:'Finish Magma Mine',
 pines:'Finish Pine Ridge',harbor:'Finish Harbor Lights',podium:'Place in the top three on Paseo Rush'
};
const stamps=[...Array.from({length:8},(_,i)=>'star'+i),...Object.keys(goals)];
export const tint=(look,i)=>(look>>3*i)&7;
export const repaint=(look,i,n)=>(look&~(7<<3*i))|(n<<3*i);
export function styled(base,look){
 const result={...base};
 parts.forEach((part,i)=>{const n=tint(look,i);if(n)result[part]=colors[n][1]});
 return result;
}
export function garage(slot='local',store){
 try{store??=localStorage}catch{}
 const key=slot&&'bodee-bikes:garage:v1:'+slot;
 const read=k=>{try{return JSON.parse(store.getItem(k))}catch{return null}};
 const saved=key&&read(key);
 const earned=new Set(),merge=data=>{
   if(Array.isArray(data?.badges))for(const b of data.badges)if(stamps.includes(b))earned.add(b);
 };
 merge(saved);
 if(!saved&&slot==='local'){
   const old=read('curbline-stars');
   if(Array.isArray(old))merge({badges:old.filter(Number.isInteger).map(i=>'star'+i)});
 }
 const valid=look=>{
   if(!Number.isInteger(look)||look<0||look>4095)return 0;
   return parts.every((_,i)=>colors[tint(look,i)][2]<=earned.size*25)?look:0;
 };
 const bike=n=>[0,1,2].includes(n)?n:0;
 let paint=valid(saved?.look),model=bike(saved?.bike),persistent=!!(store&&key);
 function save(equip=false){
   if(!key)return;
   const other=read(key);
   merge(other);
   if(other&&!equip){paint=valid(other.look);model=bike(other.bike)}
   try{store.setItem(key,JSON.stringify({bike:model,look:paint,badges:[...earned]}));persistent=true}
   catch{persistent=false}
 }
 return {
   get persistent(){return persistent},get xp(){return earned.size*25},
   get bike(){return model},get look(){return paint},
   has:id=>earned.has(id),
   earn(id){
     if(!stamps.includes(id)||earned.has(id))return false;
     earned.add(id);save();return true;
   },
   equip(n,look){model=bike(n);paint=valid(look);save(true)},
   finish(id,place){
     const gain=this.earn(id);
     return ((id==='paseo'&&place>0&&place<=3&&this.earn('podium'))?25:0)+(gain?25:0);
   }
 };
}
