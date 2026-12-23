// The simulation stays at 120 Hz. Only change the drawing buffer when a
// window of active frames shows persistent pressure or sustained headroom.
export function scaleController(){
 let scale=1,total=0,late=0,fast=0,recheck=0;
 function clear(){total=late=fast=0}
 function sample(dt,t){
   if(dt<=0){clear();return scale}
   if(t<recheck)return scale;
   total++;
   if(dt>.022)late++;
   if(dt<.019)fast++;
   if(total<40)return scale;
   const old=scale;
   if(late>=12)scale=Math.max(.68,scale-.12);
   else if(fast>=37)scale=Math.min(1,scale+.04);
   if(old!==scale)recheck=t+(scale<old?650:2400);
   clear();
   return scale;
 }
 return {sample,clear};
}

// On touch screens in landscape, the high-DPI buffer already samples
// above CSS resolution. Avoid allocating a second multisample framebuffer.
export function rendererOptions(){
 const aa=devicePixelRatio>=1&&innerWidth>680&&!matchMedia('(pointer:coarse)').matches;
 return {antialias:aa,powerPreference:'high-performance'};
}

export function adaptiveResolution(gfx,stage,resize){
 let control=scaleController(),scale=1;
 function apply(){
   const area=Math.max(1,stage.clientWidth*stage.clientHeight);
   gfx.setPixelRatio(Math.min(devicePixelRatio,1.4,Math.sqrt(1550000/area))*scale);
 }
 apply();
 addEventListener('resize',()=>{control=scaleController();scale=1;apply();resize()});
 return (dt,t,active=true)=>{
   if(!active||document.hidden){control.clear();return}
   const next=control.sample(dt,t);
   if(scale!==next){scale=next;apply();resize()}
 };
}

// Static menus and paused views can sleep between inputs. Poll controllers
// and keep network traffic running on the ordinary animation loop.
export function previewLimiter(){
 let until=0,last=-Infinity;
 const wake=()=>{until=performance.now()+250};
 for(const event of ['resize','input','click','keydown','visibilitychange'])
   addEventListener(event,wake,{passive:true,capture:true});
 return (t,playing)=>{
   if(playing)until=t+250;
   if(t>until&&t-last<500)return false;
   last=t;return true;
 };
}

// Count completed scene submissions. One split frame includes both viewports.
export function stats(gfx){
 const params=new URLSearchParams(location.search);
 if(!params.has('stats')||params.has('bench'))return ()=>{};
 const readout=document.body.appendChild(document.createElement('output'));
 readout.style.cssText='position:fixed;z-index:99;left:1em;top:36%;background:#101820;color:white;padding:.5em;pointer-events:none;font:12px monospace';
 let start=0,last=0,intervals=[],calls=0,tris=0;
 function reset(){
   start=last=0;intervals=[];calls=tris=0;readout.hidden=true;
 }
 addEventListener('resize',reset);
 document.addEventListener('visibilitychange',reset);
 gfx.info.autoReset=false;
 return active=>{
   const {calls:n,triangles:m}=gfx.info.render;
   gfx.info.reset();
   if(!active||document.hidden){if(start)reset();return}
   const t=performance.now();
   if(!start){start=last=t;return}
   intervals.push(t-last);last=t;calls+=n;tris+=m;
   if(t-start<2000)return;
   const count=intervals.length,late=intervals.sort((a,b)=>a-b)[Math.ceil(count*.95)-1];
   readout.textContent=(count*1000/(t-start)).toFixed(1)+' fps · p95 '+late.toFixed(1)+' ms · '+gfx.domElement.width+'×'+gfx.domElement.height+' · '+Math.round(calls/count)+' draws · '+Math.round(tris/count)+' triangles';
   readout.hidden=false;
   start=t;intervals=[];calls=tris=0;
 };
}
