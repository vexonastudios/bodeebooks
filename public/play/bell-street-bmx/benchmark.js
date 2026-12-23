// Opt-in, local diagnostics. No network logging or changes to saved rides.
export const benchmark=new URLSearchParams(location.search).has('bench');
const now=()=>performance.now();
const avg=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
const rounded=v=>Math.round(v*10)/10;
export function percentile(a,q){
 if(!a.length)return 0;
 return a.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*q)-1)];
}

export function runBenchmark(gfx,frame,start,mode,progress){
 const gl=gfx.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
 const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 const gpu=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const report=document.body.appendChild(document.createElement('section'));
 report.style.cssText='position:fixed;z-index:999;top:20%;left:2%;width:min(96%,42rem);padding:12px;background:#081c23f5;border-radius:8px;color:white;pointer-events:none;font:14px/1.5 system-ui';
 function line(text){const p=report.appendChild(document.createElement('div'));p.textContent=text;return p}
 const size=()=>innerWidth+'×'+innerHeight;
 const original=size();
 line('Chrome test · '+mode+' · '+size()+' · DPR '+Number(devicePixelRatio.toFixed(2)));
 line(renderer);
 const status=line('');
 const params=new URLSearchParams(location.search);
 const phases=params.get('bench')==='probe'?[['Idle',2500],['WebGL clear',2500]]:[];
 phases.push(['Warmup',3000],['Ride',7000]);
 let phase=-1,begin=0,prev=0,focused=0;
 let intervals=[],cpu=[],draws=[],triangles=[],queries=[],gpuMs=[],buffers=new Set();
 const next=()=>{
   phase++;begin=prev=0;focused=0;
   intervals=[];cpu=[];draws=[];triangles=[];buffers=new Set();
   if(phase===phases.length){
     status.textContent='Benchmark complete · Reload to repeat';
     return;
   }
   const name=phases[phase][0];status.textContent=name+' · Keep this tab visible';
   if(name==='Warmup'||name==='Ride')start();
   requestAnimationFrame(sample);
 };
 function collect(){
   if(!gpu)return;
   if(gl.getParameter(gpu.GPU_DISJOINT_EXT)){
     for(const q of queries)gl.deleteQuery(q);
     queries=[];gpuMs=[];return;
   }
   while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
     const q=queries.shift();
     gpuMs.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
   }
 }
 function sample(t){
   if(document.hidden||size()!==original){status.textContent='Test interrupted · Reload and keep size and tab unchanged';return}
   const [name,duration]=phases[phase],at=now();
   if(!begin)begin=at;
   if(prev)intervals.push(at-prev);
   prev=at;
   if(name==='Ride')collect();
   const elapsed=at-begin;
   if(elapsed>=duration){
     if(name!=='Warmup'){
       line(name+' · '+rounded(intervals.length*1000/elapsed)+' fps · '+intervals.length+' frames / '+Math.round(elapsed)+' ms · p95 '+rounded(percentile(intervals,.95))+' ms · focused '+Math.round(focused*100/intervals.length)+'%');
       if(name==='Ride'){
         line('Frame work · '+rounded(avg(cpu))+' ms JS/submission · '+(gpuMs.length?rounded(avg(gpuMs))+' ms GPU':'GPU timer unavailable')+' · game '+rounded(progress())+' s');
         line('Scene · '+Math.round(avg(draws))+' draws · '+Math.round(avg(triangles))+' triangles · '+[...buffers].join(' / '));
       }
     }
     for(const q of queries)gl.deleteQuery(q);
     queries=[];next();return;
   }
   if(document.hasFocus())focused++;
   if(name==='WebGL clear')gfx.clear();
   if(name==='Warmup'||name==='Ride'){
     const q=name==='Ride'&&gpu&&queries.length<8?gl.createQuery():null;
     if(q)gl.beginQuery(gpu.TIME_ELAPSED_EXT,q);
     gfx.info.reset();
     const before=now();
     frame(t);
     cpu.push(now()-before);
     if(q){gl.endQuery(gpu.TIME_ELAPSED_EXT);queries.push(q)}
     draws.push(gfx.info.render.calls);triangles.push(gfx.info.render.triangles);
     buffers.add(gfx.domElement.width+'×'+gfx.domElement.height);
   }
   requestAnimationFrame(sample);
 }
 gfx.info.autoReset=false;
 next();
}
