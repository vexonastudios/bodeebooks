// Local replay trace, sampled at 10 Hz and stored only for a new personal best.
const every=.10, limit=210, scale=1000, width=11;
const encode=(n)=>Math.round(n*scale);
const decode=(n)=>n/scale;
const pack=(t,r)=>[t,r.s,r.l,r.y,r.vl,r.pitch,r.roll,r.steer,r.tuck,r.compression??0,r.speed,...(r.heading===undefined?[]:[r.x,r.z,r.heading,r.resetCount])].map(encode);
export class GhostTape {
 constructor(){this.reset();}
 reset(){this.frames=[];this.next=0;this.tooLong=false;}
 push(t,r,finish=false){
   if(t<0||this.tooLong)return;
   if(t>limit){this.frames=[];this.tooLong=true;return;}
   if(t+1e-5<this.next&&!finish)return;
   const f=pack(t,r);
   if(f[0]>=(this.frames.at(-1)?.[0]??-1)+1)this.frames.push(f);
   else if(finish&&this.frames.length)this.frames[this.frames.length-1]=f;
   this.next=t+every;
 }
 serialize(){return this.frames.length>2?JSON.stringify({v:this.frames[0].length===width?1:2,frames:this.frames}):'';}
}
export function parseGhost(serialized,course){
 try{
   const {v,frames}=JSON.parse(serialized);
   if(v!==(course.street?2:1)||!Array.isArray(frames)||frames.length<3||frames.length>limit*10+5)return null;
   if(frames[0][0]<0||frames[0][0]>300||frames.at(-1)[0]>limit*scale||frames.at(-1)[1]<(course.length-1)*scale)return null;
   if(frames.some((f,i)=>!Array.isArray(f)||f.length!==(v===2?15:width)||f.some((x,j)=>!Number.isSafeInteger(x)||Math.abs(x)>(j===1?course.length+1:j===13?650:j===3&&course.downhill?course.lines[0].y+15:400)*scale)
       ||Math.abs(f[2])>(course.half+.20)*scale||(i&&f[0]<=frames[i-1][0])))return null;
   return frames;
 }catch{return null;}
}
export function ghostAt(frames,t){
 if(!frames||t<-.1||t>decode(frames.at(-1)[0])+.3)return null;
 let lo=0,hi=frames.length-1, now=t*scale;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(frames[mid][0]<=now)lo=mid;else hi=mid;}
 const a=frames[lo],b=frames[hi], v=Math.max(0,Math.min(1,(now-a[0])/(b[0]-a[0])));
 const val=i=>decode(a[i]+(b[i]-a[i])*(a[14]===b[14]?v:0));
 return {...(a.length===15?{x:val(11),z:val(12),heading:val(13)}:{}),s:val(1),l:val(2),y:val(3),vl:val(4),pitch:val(5),roll:val(6),steer:val(7),tuck:val(8),compression:val(9),speed:val(10)};
}
