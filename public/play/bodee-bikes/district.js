import {parkGround,entrance,fences} from './park.js';
// World space: north is +Z, west is +X. Buildings, map and hit tests use metres.
export const streets = [-51,0,51];
export const avenues = ['Copper Ave','Juniper Ave','Mill Ave'];
export const roads = ['Market St','Bell St','Orchard St'];
export const places = [
 {name:'Market Square',x:0,z:-69,a:0,caption:'Pennants • first jump'},
 {name:'Clock Garden',x:-25.5,z:-38,a:0,caption:'Tiled clock tower • bike dock'},
 {name:'Waterworks',x:51,z:57,a:Math.PI,caption:'Tank tower • southbound ramp'},
 {name:'Bell Street',x:-8,z:0,a:-Math.PI/2,caption:'Alley shops • east jump'},
 {name:'Freight Court',x:25.5,z:10,a:0,caption:'Pump ramps • bike dock'},
 {name:'North Pier',x:0,z:78,a:0,caption:'Marina • bike dock'},entrance,
 {name:'River Walk',x:124,z:-58,a:0,caption:'Sun bridge • promenade jump'},
 {name:'Río Cycles',x:126,z:-21,a:Math.PI/2,caption:'Garage • café balconies'},
 {name:'Mission Plaza',x:124,z:57,a:Math.PI,caption:'Bell tower • north garage'}
];
export const finds = [
 {x:25.5,z:-76,name:'The baker’s star'},
 {x:-25.5,z:25.5,name:'Blue alley star'},
 {x:-36,z:-25.5,name:'Garden star'},
 {x:76,z:25.5,name:'Tank crew star'},
 {x:35,z:35,name:'Freight star'},
 {x:119.5,z:70,name:'Boat captain’s star'},
 {x:150,z:-64,name:'Mission alley star'},
 {x:106,z:0,name:'Bell bridge star'}
];
export const docks=[{x:-6.9,z:-69},{x:-28,z:-38},{x:22.8,z:10},{x:-6.9,z:78},{x:130,z:-21},{x:130,z:68}];
export const bikes=[
 {name:'Mint BMX',bike:0x3ef7bd,jersey:0xe9532d,helmet:0xffce53,number:'07',drive:1,hop:1,agility:1,max:19},
 {name:'Comet • sprint',bike:0xff5431,jersey:0x3c86db,helmet:0xfff3db,number:'22',drive:1.15,hop:.93,agility:.88,max:19.75},
 {name:'Grape • air',bike:0xb785ff,jersey:0x8145c4,helmet:0x6df1c4,number:'31',drive:.92,hop:1.17,agility:1.09,max:18.4}
];
export const ramps=[
 {x:0,z:-40,w:7,l:7,h:1.6,a:0},
 {x:0,z:22,w:8,l:10,h:2.5,a:0},
 {x:51,z:37,w:7,l:8,h:1.9,a:Math.PI},
 {x:27,z:0,w:7,l:8,h:2.2,a:Math.PI/2},
 {x:-29,z:0,w:7,l:8,h:1.7,a:-Math.PI/2},
 {x:-51,z:-29,w:8,l:9,h:2.3,a:0},
 {x:25.5,z:19,w:6,l:6,h:1.5,a:0},
 {x:32,z:29,w:5,l:6,h:1.25,a:Math.PI},
 {x:76,z:-51,w:5,l:7,h:1.8,a:Math.PI/2},
 {x:124,z:-36,w:5,l:7,h:1.65,a:0,promenade:true},
 {x:150,z:25,w:6,l:8,h:2,a:Math.PI}
];
export const blocks=[], lots=[], solids=[];
// The garden's tiled pump house faces the first ramp.
export const pavilion={kind:'pavilion',x:-14.1,z:-38.8,w:6.8,d:6.4,h:15.4};
solids.push(pavilion);
const put=(kind,x,z,w,d,h,extra={})=>{const p={kind,x,z,w,d,h,...extra};solids.push(p);return p};
export const centers=[-76,-25.5,25.5,76];
for(const x of centers)for(const z of centers){
 const park=x===-25.5&&z===-25.5, court=x===25.5&&z===25.5;
 blocks.push({x,z,park,court});
 if(park||court){
   if(park)put('clock',-32,-17,3,3,10);
   for(const i of [-1,1])for(const j of [-1,1]){
     if(court&&i===1||park&&i===-1&&j===1)continue;
     put('tree',x+i*11,z+j*10+(park&&i===1&&j===-1?4.8:0),.44,.44,4.8);
   }
   continue;
 }
 for(const i of [-1,1])for(const j of [-1,1]){
   const id=lots.length;
   const floors=2+((id*13+Math.floor(id/4)*7)%5);
   lots.push(put('shop',x+i*8.65,z+j*8.65,13.6,13.6,3.9+floors*2.85,{id,i,j,floors}));
 }
}
for(const v of streets)for(const k of streets){
 for(const s of [-1,1])put('signal',v+s*8.65,k+s*8.65,.29,.29,4.6,{v,k,s});
}
for(const v of streets)for(const k of centers)for(const s of [-1,1]){
 put('tree',v+s*8.8,k-5,.32,.32,4.35);
 put('tree',k+5,v+s*8.8,.32,.32,4.35);
 if((centers.indexOf(k)+streets.indexOf(v)+s)%3===0){
   const detailed=v===0&&k<0;
   const [width,height]=!detailed?[1.78,1.5]:s<0?[1.88,1.57]:[2,1.4];
   put('car',v+s*5.02,k+7,width,4.25,height,{s});
 }
}
// Market Street trees are planted in the curb strip, clear of the dock and pedestrian path.
for(const s of [-1,1])for(const z of [-73,-64,-60.8,-41,-35,-22,-14])
 put('tree',s*8.92,z,.38,.38,6.5);
put('car',-4.91,-63.7,2.025,4.25,1.47,{s:1,market:true});
put('car',5.02,-38.7,2,4.25,1.4,{s:1});
for(const x of [17,-17,68,-68])put('bollard',x,-25.5,.24,.24,.84);
for(const p of docks)put('dock',p.x,p.z,.68,3.2,1.36);
export const quayEdge=96;
for(const s of [-1,1]){
 if(s<0)put('rail',s*quayEdge,0,.35,2*quayEdge,1.1);
 put('rail',s*51.5,quayEdge,89,.35,1.1);
}
put('rail',0,-quayEdge,2*quayEdge,.35,1.1);
for(const [x,z,w,d] of fences)put('rail',x,z,w,d,4.7,{pier:true});
// Bridge cutouts are gaps in the collision wall, not portals. The rail
// continues along each deck, including at the two arches' abutments.
for(const [lo,hi] of [[-96,-57],[-45,-6],[6,45],[57,96]]){
 put('rail',96,(lo+hi)/2,.35,hi-lo,1.1);
 const a=Math.max(-86,lo),b=Math.min(86,hi);
 put('rail',117,(a+b)/2,.35,b-a,1.1);
}
for(const s of [-1,1]){
 put('rail',137.5,s*86,41,.35,1.1);
 for(const z of streets){
   put('rail',106.5,z+6*s,21,.35,1.1);
   put('abutment',106.5,z+6.73*s,3.5,1.46,7);
 }
}
put('rail',158,0,.35,172,1.1);
for(const [shop,z] of [-21,-36,-69,20,35,68].entries()){
 put('casa',137.82,z,10.36,14,8.8+3*(shop%3),{shop,garage:z===-21||z===68});
}
put('mission',138,79,5,5,27);
for(const z of [-76,-60,-40,-13,14,32,62,78]){
 put('oak',131,z,1.6,1.6,5);
 put('lantern',118.25,z,.32,.32,4);
 put('oak',156,z,1.6,1.6,5);
}
// The quay is square. A circular skyline needs extra setback at the corners
// or a distant tower can land across an alley inside the guard rail.
export const skyline=[];
for(let n=0;n<64;n++){
 const a=n*2.4,r=128+14*Math.cos(n),h=10+32*(.5+.5*Math.sin(7*n));
 const x=Math.cos(a)*r,z=Math.sin(a)*r,w=12,d=14;
 if(z>90&&Math.abs(x)<47)continue;
 const scale=Math.max(1,(quayEdge+Math.max(w,d)/2+3)/Math.max(Math.abs(x),Math.abs(z)));
 skyline.push({x:x*scale+(x>80&&Math.abs(z)<105?76:0),z:z*scale,w,d,h,n});
}

// Pedestrians share a simulation clock with the bike. Keep each route on
// the curb side of the trees, away from the projecting shop windows.
export const footpaths=centers.flatMap((z,row)=>streets.map((v,col)=>{
 const i=row*streets.length+col;
 return {x:v+(i%2?8.26:-8.26),center:z,phase:i*7};
}));
// Short stretches between the crossing signals. Keep the same path object
// for collision, animation and replay. A shorter path has a faster phase.
footpaths.push(
 {x:8.26,center:-61.86,phase:0,span:1.36,pace:.65},
 {x:-8.26,center:-40.1,phase:0,span:1.6,pace:.69},
 {x:-8.26,center:-61.48,phase:0,span:1.14,pace:.79},
 {x:8.26,center:-37.9,phase:0,span:3.55,pace:.35},
 {x:128.44,center:-24,phase:1.6,span:7,pace:.18},
 {x:129,center:24,phase:1.5,span:13,pace:.11},
 {x:121,center:65,phase:1.45,span:8,pace:.16},
);
export function createWalkers(){
 return footpaths.map(p=>({...p,kind:'person',w:.60,d:.58,h:1.75,
   z:p.center+(p.span??12)*Math.sin(p.phase),facing:Math.sign(Math.cos(p.phase)),stride:0}));
}
export function walk(people,bike,dt){
 for(const p of people){
   const dx=bike.x-p.x,dz=bike.z-p.z;
   const alert=bike.bell>0&&dx*dx+dz*dz<72;
   const near=dx*dx+dz*dz<10;
   const turn=alert||near?Math.sign(dx)*p.facing:0;
   p.look=(p.look||0)+(turn-(p.look||0))*Math.min(1,dt*8);
   p.greeting=(p.greeting||0)+(+alert-(p.greeting||0))*Math.min(1,dt*7);
   p.wait=Math.max(0,(p.wait||0)-dt);
   if(alert)p.wait=.42;
   if(p.wait>0)continue;
   const phase=p.phase+(p.pace??.12)*dt,z=p.center+(p.span??12)*Math.sin(phase);
   // A walker waits for a bike that has stopped across the footpath.
   // Do not move either object through the other to make progress.
   if(Math.abs(bike.x-p.x)<1.28&&Math.abs(bike.z-z)<1.4&&
      (z-p.z)*(bike.z-p.z)>0&&bike.y<p.h+.12)continue;
   if((z<p.z?-1:1)!==p.facing)p.wait=.45;
   p.facing=z<p.z?-1:1;
   p.stride+=Math.abs(z-p.z)*5;
   p.phase=phase;p.z=z;
 }
}
export const traffic=[
 {kind:'car',x:0,z:48.4,w:4.25,d:1.88,h:1.57,s:1},
 {kind:'car',x:0,z:53.6,w:4.25,d:2,h:1.4,s:-1},
 {kind:'car',x:0,z:48.4,w:4.25,d:2,h:1.4,s:1},
 // Market eastbound uses the outer lane to miss the Waterworks kicker.
 {kind:'car',x:0,z:-46.25,w:4.25,d:1.88,h:1.57,s:-1,market:true}
];
// One smooth acceleration, cruise and braking cycle. The stop line is
// 10.75 m west of Juniper. Both ends wrap beyond the quay.
export function crossingPhase(t){const phase=t%36;return phase<3||phase>=14?2:phase<5?1:0}
export function trafficX(i,t){
 if(!traffic[i].market)return traffic[i].s*((t*6.2+[28,92,136][i])%218-109);
 const u=(t+31)%36,v=218/30;
 const x=10.75-v*(u<1?u*u/2:u<30?u-.5:u<31?30-(31-u)**2/2:30);
 return x< -109?x+218:x;
}
export function moveTraffic(state,d){
 for(let i=0;i<traffic.length;i++){
   const o=traffic[i],car=state.cars[i];
   const x=trafficX(i,car.time),ahead=(state.x-x)*o.s;
   // Yield to a bicycle occupying the lane, including a stationary one.
   let blocked=ahead>0&&ahead<4.6&&Math.abs(state.z-o.z)<o.d/2+1.01&&state.y<o.h+.12;
   for(let j=0;j<traffic.length;j++){
     if(j===i||traffic[j].z!==o.z)continue;
     const gap=(state.cars[j].x-x)*o.s;
     if(gap>0&&gap<5.7)blocked=true;
   }
   if(!blocked)car.time+=d;
   car.x=trafficX(i,car.time);
   car.stop=blocked||!!o.market&&(car.time%36<5||car.time%36>35);
 }
}
export function rampLocal(r,x,z){
 const dx=x-r.x,dz=z-r.z,s=Math.sin(r.a),c=Math.cos(r.a);
 return {u:dx*c-dz*s,v:dx*s+dz*c+r.l/2};
}
export function pavement(x,z){
 if(x>=8&&x<=43&&z>=8&&z<=43)return 0;
 const gap=q=>Math.abs(Math.abs(q)-(Math.abs(q)>50.75?76:25.5));
 return Math.max(gap(x),gap(z))<=17.5?.12:0;
}
export function groundAt(x,z,layout=ramps){
 if(z>96)return parkGround(x,z);
 for(const r of layout){
   if(Math.abs(x-r.x)>6||Math.abs(z-r.z)>6)continue;
   const {u,v}=rampLocal(r,x,z);
   if(Math.abs(u)<=r.w/2&&v>=0&&v<=r.l)return {h:pavement(r.x,r.z)+r.h*v/r.l,r};
 }
 return {h:pavement(x,z),r:null};
}
// Only the two street-facing walls carry doors, shelves and trim. Keep
// the original rear walls so the alleys retain their full width.
const shopFront=.36;
export const buildings=solids.filter(o=>o.kind==='shop'||o.kind==='clock').map(o=>
 o.kind==='clock'?{...o,w:3.42,d:3.42,h:11.71}:
 {...o,x:o.x+o.i*shopFront/2,z:o.z+o.j*shopFront/2,w:o.w+shopFront,d:o.d+shopFront});

// The bike fits under awnings but a raised chase camera can cross them.
const cameraWalls=[pavilion,...solids.filter(o=>['casa','mission','abutment'].includes(o.kind)),
 ...solids.filter(o=>o.kind==='casa').map(o=>({x:132.33,z:o.z,w:1.34,d:14,base:2.4,h:o.h})),...buildings,...lots.flatMap(b=>[
 {x:b.x+b.i*(b.w/2+.67),z:b.z,w:1.34,d:13.46,base:2.53,h:3.14},
 {x:b.x,z:b.z+b.j*(b.d/2+.67),w:13.46,d:1.34,base:2.53,h:3.14}
])];
// Clip the whole segment, including a corner that falls between samples.
// Return a fraction so the same test serves chase, replay and photo views.
export function cameraReach(from,to){
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,pad=.2;
 let limit=1;
 for(const b of cameraWalls){
   const x=b.x-from.x,z=b.z-from.z,w=b.w/2+pad,d=b.d/2+pad;
   if(Math.abs(x)>w+Math.abs(dx)||Math.abs(z)>d+Math.abs(dz))continue;
   const low=(b.base??0)-pad-from.y,high=b.h+pad-from.y;
   if(Math.min(0,dy)>high||Math.max(0,dy)<low)continue;
   let enter=0,exit=limit;
   if(dx){
     const left=(x-w)/dx,right=(x+w)/dx;
     enter=Math.max(enter,Math.min(left,right));exit=Math.min(exit,Math.max(left,right));
   }
   if(dz){
     const near=(z-d)/dz,far=(z+d)/dz;
     enter=Math.max(enter,Math.min(near,far));exit=Math.min(exit,Math.max(near,far));
   }
   if(dy){
     const bottom=low/dy,top=high/dy;
     enter=Math.max(enter,Math.min(bottom,top));exit=Math.min(exit,Math.max(bottom,top));
   }
   if(enter>0&&enter<=exit)limit=enter;
 }
 return limit;
}
// Bucket the fixed footprints for repeated wheel probes.
const cells=new Map(),key=(x,z)=>Math.floor(x/10)*64+Math.floor(z/10);
for(const o of [...buildings,...solids.filter(o=>o.kind!=='shop'&&o.kind!=='clock')]){
 for(let x=o.x-o.w/2-2;x<=o.x+o.w/2+12;x+=10)
 for(let z=o.z-o.d/2-2;z<=o.z+o.d/2+12;z+=10){
    const id=key(x,z);if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push(o);
 }
}
const empty=[];
export function nearby(x,z){return cells.get(key(x,z))??empty}
export function onMap(x,z){return {x:100-x,y:100-z}}
export function locationName(x,z){
 if(x>96)return x<117?'RIVER BRIDGE':x>143?'MISSION ALLEY':z>50?'MISSION PLAZA':Math.abs(z+21)<7?'RÍO CYCLES':'RIVER WALK';
 if(z>=114)return 'BMX PARK';
 if(z>96)return 'PARK BRIDGE';
 const near=n=>streets.findIndex(v=>Math.abs(v-n)<8.4);
 const a=avenues[near(x)],b=roads[near(z)];
 if(a||b)return [a,b].filter(Boolean).join(' / ');
 if(Math.max(Math.abs(x),Math.abs(z))>93)return 'Quay Walk';
 return blocks.find(p=>Math.abs(x-p.x)<17.6&&Math.abs(z-p.z)<17.6&&p.park)?'Clock Garden':
 x>8&&x<43&&z>8&&z<43?'Freight Court':'Lantern Alley';
}
