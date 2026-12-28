import {bikes} from './bikes.js';
// A rounded footprint reaches the ends of the tires and both grips.
// Heights are tire contact heights, in metres. The narrower upper part
// represents the rider above the bike. A sufficiently high jump clears it.
export function bikeContact(a,b){
 const x=a.x-b.x,z=a.z-b.z,y=a.y-b.y;
 if(x*x+z*z>3.77)return null;
 // The lower rider sets jump clearance. Raising the airborne rider's
 // saddle does not raise the bottoms of their wheels.
 const rise=bikes[(y>0?b:a).bike]?.rise??0;
 if(Math.abs(y)>=1.68+rise)return null;
 const ha=(a.a||0)+(a.airSpin||0),hb=(b.a||0)+(b.airSpin||0);
 const ax=Math.sin(ha),az=Math.cos(ha),bx=Math.sin(hb),bz=Math.cos(hb);
 const aboveFrame=Math.abs(y)>.76+rise;
 const al=aboveFrame&&y<0?.24:.58,bl=aboveFrame&&y>0?.24:.58;
 const width=aboveFrame?.68:.78;
 let depth=Infinity,nx=0,nz=0;
 // The separating axes for two capsules are the normals of both
 // segments and the directions between their endpoint pairs.
 function test(u,v){
   const projection=x*u+z*v;
   const d=width+al*Math.abs(u*ax+v*az)+bl*Math.abs(u*bx+v*bz)-Math.abs(projection);
   if(d<=0)return false;
   if(d<depth){
     const sign=projection<0?-1:1;
     nx=u*sign;nz=v*sign;depth=d;
   }
   return true;
 }
 if(!test(az,-ax)||!test(bz,-bx))return null;
 for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
   const u=x+i*ax*al-j*bx*bl,v=z+i*az*al-j*bz*bl;
   const length=Math.sqrt(u*u+v*v);
   if(length>1e-7&&!test(u/length,v/length))return null;
 }
 const va=into(a,nx,nz),vb=into(b,-nx,-nz);
 return {nx,nz,depth:depth+.0001,va,vb,closing:Math.max(0,va+vb)};
}

// Signed velocity toward the other bike. Only the closing component
// matters: wheels brushing at matching speed don't cause a pile-up.
function into(p,x,z){
 const h=p.path??p.a,dx=Math.sin(h),dz=Math.cos(h);
 return p.rest?0:-p.speed*(dx*x+dz*z)-(p.vl||0)*(dz*x-dx*z);
}

// Tuck the inside shoulder at bar contact. Keep the lean when the
// rider is already turning away, or the other wheel is directly ahead.
export function brace(roll,side){
 if(Math.abs(side)<.55||side*roll>=0)return roll;
 return Math.sign(roll)*Math.min(Math.abs(roll),.075);
}

// Turn the front wheel out of a shallow scrape instead of applying
// the same slowing impulse every tick until both bikes stall.
export function glance(s,nx,nz){
 if(s.air||s.grind||s.speed<1)return;
 const dx=Math.sin(s.a-s.slip),dz=Math.cos(s.a-s.slip);
 const inward=-nx*dx-nz*dz;
 if(inward>0&&inward<.55)s.a+=Math.sign(nx*dz-nz*dx)*Math.min(.028,inward);
}

export function freeContact(s,peers){
 if(!peers?.length)return;
 const p={x:s.x,y:s.y,z:s.z,bike:s.bike,a:s.a+s.skid*.22,airSpin:s.air?s.spin:0,path:s.a-s.slip,speed:s.speed};
 for(const other of peers){
   const hit=bikeContact(p,other);
   if(!hit)continue;
   const {nx,nz,depth,va,closing}=hit;
   // Only the local bicycle is writable. Limit correction if a peer
   // just spawned, warped or reconnected at the same spot.
   const correction=Math.min(.22,depth);
   p.x=s.x+=nx*correction;p.z=s.z+=nz*correction;
   s.bank=brace(s.bank,nx*Math.cos(s.a)-nz*Math.sin(s.a));
   if(va<=0||closing<=0)continue;
   glance(s,nx,nz);
   const into=Math.min(1,va/Math.max(.01,s.speed));
   p.speed=s.speed=Math.max(0,s.speed-Math.min(va,closing)*into);
   if(Math.min(va,closing)>=2.4&&s.clock>=(s.riderBumpUntil??0)){
     s.riderBumpUntil=s.clock+.48;
     s.trick='Rider bump';s.crash=Math.max(s.crash,.12);
     s.shock=Math.max(s.shock,.44);s.impacts++;
     if(s.air)s.stuntHit=true;
   }
 }
}
