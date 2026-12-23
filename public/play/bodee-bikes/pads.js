const neutral=()=>({connected:false,turn:0,go:false,brake:false,jump:false,pause:false,camera:false});
export function readPad(p){
 if(!p?.connected||p.mapping!=='standard')return neutral();
 const active=(i)=>!!p.buttons[i]?.pressed||(p.buttons[i]?.value??0)>.30;
 const x=Number.isFinite(p.axes[0])?Math.max(-1,Math.min(1,p.axes[0])):0;
 const raw=Math.abs(x)<.18?0:Math.sign(x)*(Math.abs(x)-.18)/.82;
 const turn=active(14)===active(15)?(-raw||0):active(14)?1:-1;
 return {connected:true,turn,go:active(7)||active(5),brake:active(6)||active(4),jump:active(0)||active(1),pause:active(9),camera:active(3)};
}
export function makePadSeats(count=2){
 const seats=Array(count).fill(null);
 let last=seats.map(neutral);
 function poll(pads){
   const list=Array.from(pads??[]).filter(p=>p?.connected&&p.mapping==='standard');
   for(const p of list){
     if(seats.includes(p.index))continue;
     const empty=seats.indexOf(null);
     if(empty>=0)seats[empty]=p.index;
   }
   const now=seats.map((i)=>readPad(list.find(p=>p.index===i)));
   const result=now.map((r,i)=>({...r,jumpTap:r.jump&&!last[i].jump,pauseTap:r.pause&&!last[i].pause,cameraTap:r.camera&&!last[i].camera}));
   last=now;return result;
 }
 return {poll};
}
export function padsInBrowser(){
 try{return navigator.getGamepads?.()??[];}catch{return [];}
}
