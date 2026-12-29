/* Loaded only for a signed guest receipt. No player credentials or family time. */
(() => {
  "use strict";
  const site = "https://www.bodeebooks.com";
  const { game, receipt:id } = document.currentScript.dataset;
  if (!["family-paintball","tank-battle","family-bikes"].includes(game) ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-8ded-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)) return;
  const bikes = game === "family-bikes";
  const back = site + "/play/" + game + "/";
  let closed=false, started=false, entering=false, pending=null, timer, tick, renew, badge, label;
  let deadline=Infinity, mono=Infinity, expires=0;
  const left=()=>Math.min(deadline-Date.now(),mono-performance.now());
  const report=(action,signal)=>fetch(site+"/api/game-demo/",{
    method:"POST",credentials:"include",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({game,id,action}),signal,
    keepalive:action==="complete",
  });
  function exit(reason) {
    if (closed) return;
    closed=true;
    clearInterval(tick); clearTimeout(timer); clearTimeout(renew);
    document.documentElement.inert=true;
    document.documentElement.style.visibility="hidden";
    if (reason==="complete") void report("complete").catch(()=>{});
    if(reason) location.replace(back+"?demo="+reason);
  }
  const end=()=>exit("complete");
  function draw() {
    if(closed) return;
    if (left()<=0) return end();
    if (Date.now()>=expires) return exit("connection");
    if (!label) return;
    const seconds=Math.ceil(left()/1000);
    label.textContent=started ? "Guest · "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0") : "Guest · 5 min";
    label.style.color=seconds<=30?"#ffdc87":"#fff";
  }
  async function check(action) {
    if(closed) return false;
    if(pending) {
      const ok=await pending;
      if(!ok || action!=="begin" || started) return ok;
    }
    const at=performance.now(), wall=Date.now();
    pending=(async()=>{
      const abort=new AbortController();
      const stop=setTimeout(()=>abort.abort(),7500);
      try {
        const response=await report(action,abort.signal);
        if(closed) return false;
        if(response.status===410) {end();return false;}
        if(response.status===403) {exit("family");return false;}
        if(!response.ok) throw Error();
        const data=await response.json();
        if (closed) return false;
        if (!Number.isInteger(data.left) || data.left<1 || data.left>300000 ||
            typeof data.started!=="boolean" || ((started || action==="begin") && !data.started)) throw Error();
        if(data.started) {
          started=true;
          deadline=Math.min(deadline,wall+data.left);
          mono=Math.min(mono,at+data.left);
        }
        expires=wall+20000;
        clearTimeout(timer); clearTimeout(renew);
        timer=setTimeout(()=>left()<=0?end():exit("connection"),Math.max(0,Math.min(expires-Date.now(),left())));
        // Spread out simultaneous launches. Keep the original 20 s lease,
        // including the 7.5 s network timeout. Never extend either deadline.
        const next=10500+Math.floor(Math.random()*1500);
        if(left()>next) renew=setTimeout(()=>void check("watch"),next);
        draw();
        return !closed;
      } catch {exit("connection");return false;}
      finally {clearTimeout(stop);pending=null;}
    })();
    return pending;
  }
  function begin() {
    if(!started && !entering && !closed) {
      entering=true;
      // Charge from the first field reveal, including the network round trip.
      deadline=Date.now()+300000;mono=performance.now()+300000;
      void check("begin");
    }
  }
  function mount() {
    if(closed) return;
    badge=document.createElement("div");
    badge.style.cssText="position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;align-items:center;gap:10px;padding:4px 5px 4px 12px;border:1px solid #4e807f;border-radius:12px;background:#07192ef5;color:white;font:700 13px system-ui;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 4px 16px #0003";
    label=document.createElement("span");
    label.textContent="Checking demo…";
    const button=document.createElement("button");
    button.type="button";button.textContent="Exit demo";
    button.style.cssText="padding:0 10px;min-height:36px;cursor:pointer;border:0;border-radius:8px;background:#87f3dc;color:#07192e;font:inherit";
    button.addEventListener("click",()=>exit("exit"));
    badge.append(label,button);document.body.append(badge);
    tick=setInterval(draw,250);draw();
  }
  const ready=document.readyState==="loading"?new Promise(resolve=>document.addEventListener("DOMContentLoaded",resolve,{once:true})):Promise.resolve();
  function fieldHook() {
    const prop=game==="family-paintball"?"paintball":"tankBattle";
    const shell=window[prop+"Loading"];
    // The initial menu has generation zero. The engine increments it when
    // constructing a playable arena and calls ready after rendering the field.
    if(!shell || typeof shell.ready!=="function" || typeof shell.begin!=="function" || !Number.isInteger(shell.generation)) throw Error();
    const reveal=shell.ready;
    shell.ready=function(...args) {
      if(this.generation>0) begin();
      return reveal.apply(this,args);
    };
    window[prop+"Lan"]={open(){label.textContent="Solo demo · LAN unavailable";}};
  }
  async function bikeMenu() {
    const race=new URLSearchParams(location.search).has("race");
    const el=document.getElementById(race?"hud":"intro");
    if(!el) throw Error();
    const observer=new MutationObserver(()=>{
      if(el.hidden!==race) {observer.disconnect();begin();}
    });
    observer.observe(el,{attributes:true,attributeFilter:["hidden"]});
    const {holdMenu}=await import("/play/bodee-bikes/menu-start.js");
    await holdMenu(document,import(race?"/play/bodee-bikes/race-view.js":"/play/bodee-bikes/ride.js"));
  }
  function connect(){
    return Promise.all([check("watch"),ready]).then(async ([ok])=>{
      if(!ok || closed) throw Error();
      mount();
      if(bikes) await bikeMenu(); else fieldHook();
    });
  }
  const locks=navigator.locks;
  // Hold the browser lock through navigation, not just during boot.
  window.bodeeDemoReady=new Promise((resolve,reject)=>{
    if (!locks?.request) return resolve(connect());
    locks.request("bb-guest-trial",{ifAvailable:true},lock=>{
      if(!lock){exit("duplicate");reject(Error());return;}
      resolve(connect());
      return new Promise(()=>{});
    }).catch(reject);
  });
  window.bodeeDemoReady.catch(()=>exit("connection"));
  window.bodeeFamilyGameBootFailed=()=>exit("game-error");
  window.addEventListener("pagehide",()=>exit(null));
  window.addEventListener("pageshow",event=>{if(event.persisted)location.replace(back);});
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden && !closed && expires) {draw();if(!closed)void check("watch");}
  });
  if(typeof BroadcastChannel!=="undefined")new BroadcastChannel("family-games-player").onmessage=()=>exit("family");
})();
