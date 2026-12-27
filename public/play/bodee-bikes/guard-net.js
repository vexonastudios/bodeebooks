// A managed race is entered only through the parent frame. Keep all credentials in memory.
import {familySlot} from './garage.js';
import {profileGarage} from './profile-garage.js';
export let garageReady=Promise.resolve(null);
export const managed=typeof window!=='undefined'&&window.parent!==window&&new URLSearchParams(location.search).get('guard')==='1';
export function guardNet(endpoint,{joined,state,status,reset},socketFactory=(url,protocol)=>new WebSocket(url,protocol),frame=window){
  const byId=id=>frame.document.getElementById(id);
  const notify=type=>frame.parent.postMessage({type},'*');
  let ws,pass,profile,seat=null,stopped=false,leaving=false,tries=0,request=0,reconnect,last=0;
  let entering='',failed='',invitation='';
  const pending=new Map();
  const send=data=>{if(!stopped&&ws?.readyState===1)ws.send(JSON.stringify(data));};
  const error=text=>{byId('familyFormError').textContent=text;};
  function rejectPending(){
    for(const item of pending.values())item.reject(Error('The race disconnected.'));
    pending.clear();
  }
  function stop(){
    if(stopped)return;
    stopped=true;clearTimeout(reconnect);clearInterval(ping);
    frame.removeEventListener('message',receive);ws?.close();reset();rejectPending();
    profile?.pause();pass=null;
  }
  function end(){
    if(stopped||leaving)return;
    stop();status('expired','Game time ended.');notify('bikes-ended');
  }
  // The signed directory chooses the action. Two siblings may both see an
  // empty lobby. Wait for a reply before acting on another directory update.
  function directory(m){
    if(entering||leaving||stopped)return;
    const action=m.session,button=byId('makeRoom');
    if(seat&&action!=='resume'){stop();status('expired','Ride ended.');notify('bikes-exit');return;}
    byId('familyIntro').textContent='Riding as '+m.name;
    byId('familyForm').hidden=false;
    button.hidden=true;
    if(action==='busy'){
      failed='';error('');
      byId('nickHint').textContent='The room is full or a race is underway. You’ll join automatically when a seat opens.';
      return;
    }
    if(!['create','join','resume'].includes(action))return;
    const enter=()=>{
      if(entering||stopped||leaving||ws?.readyState!==1)return;
      failed='';entering=action;button.hidden=true;error('');
      invitation=action==='join'&&m.invited?m.host:'';
      byId('nickHint').textContent=action==='create'?'Opening your family race…':
        action==='resume'?'Returning to your bike…':'Joining '+m.host+'…';
      send({type:action});
    };
    // Avoid retry loops on a persistent server error. A changed directory
    // (e.g. create became join) can still resolve the race automatically.
    if(failed!==action)return enter();
    byId('nickHint').textContent='Couldn’t take a seat.';
    button.hidden=false;button.disabled=false;button.textContent='Try again';button.onclick=enter;
  }
  function connect(){
    if(stopped||leaving)return;
    entering=failed='';
    try{
      const family=JSON.parse(atob(pass.split('.')[0].replaceAll('-','+').replaceAll('_','/'))).family;
      if(!/^[a-f0-9]{32}$/.test(family))return end();
      ws=socketFactory(endpoint,'bg-'+family);
    }catch{return end();}
    ws.onopen=()=>{last=performance.now();send({type:'auth',pass});};
    ws.onmessage=e=>{
      if(stopped)return;
      last=performance.now();
      const m=JSON.parse(e.data);
      if(m.type==='directory'){
        directory(m);
      }else if(m.type==='invited'){
        invite.textContent='✓ Invited · waiting for family';invite.disabled=true;
      }else if(m.type==='joined'){
        const {family,player}=JSON.parse(atob(pass.split('.')[0].replaceAll('-','+').replaceAll('_','/')));
        const current=ws;
        garageReady=familySlot(family,player).then(slot=>{
          if(stopped||ws!==current||current.readyState!==1)return null;
          if(profile)profile.resume(m.garage);
          else profile=profileGarage(slot,m.garage,command,(text,refreshed)=>{
            const note=byId('profileSync');
            if(note){note.hidden=false;note.textContent=text}
            if(profile&&refreshed)frame.dispatchEvent(new Event('bikes-profile-refresh'));
          });
          return profile;
        });
        entering='';tries=0;seat=m.ticket;joined(seat);status('connected','');
      }else if(m.type==='state'){
        state(m.state);
        if(invitation&&m.state.phase==='lobby'){
          byId('guardWelcome').textContent=invitation+' invited you to race. You’re in!';
          byId('guardWelcome').hidden=false;
        }
        invitation='';
      }else if(m.type==='ok'||m.type==='error'){
        const entry=pending.get(m.id);
        if(entry){pending.delete(m.id);if(m.type==='ok')entry.resolve(m.garage);else entry.reject(Error(m.message));}
        else if(m.type==='error'&&entering){failed=entering;entering='';error(m.message);}
      }
    };
    ws.onclose=e=>{
      profile?.pause();
      rejectPending();
      if(stopped||leaving)return;
      if(e.code===4001||tries>=7)return end();
      byId('makeRoom').hidden=true;
      status('reconnecting','Reconnecting to your race…');
      reconnect=setTimeout(connect,Math.min(3500,400*2**tries++));
    };
  }
  function receive(event){
    if(event.source!==frame.parent||stopped||leaving)return;
    if(event.data?.type==='bikes-leave')return leave();
    if(event.data?.type!=='bikes-pass'||typeof event.data.pass!=='string')return;
    const first=!pass;pass=event.data.pass;
    if(first)connect();else send({type:'auth',pass});
  }
  function command(action,data={}){
    if(!seat||ws?.readyState!==1)return Promise.reject(Error('Wait for the race to reconnect.'));
    return new Promise((resolve,reject)=>{
      const id=++request;
      const timeout=setTimeout(()=>{if(pending.delete(id))reject(Error('Race did not respond. Try again.'));},4500);
      pending.set(id,{resolve:value=>{clearTimeout(timeout);resolve(value);},reject:err=>{clearTimeout(timeout);reject(err);}});
      send({...data,type:'command',id,action});
    });
  }
  const ping=setInterval(()=>{
    if(ws?.readyState===1){if(performance.now()-last>17000)ws.close();else send({type:'ping'});}
  },6000);
  frame.addEventListener('message',receive);
  const invite=byId('guardInvite');
  invite.onclick=()=>send({type:'invite'});
  notify('bikes-ready');
  async function leave(){
    if(stopped||leaving)return;
    leaving=true;
    if(profile)await Promise.race([profile.drain(),new Promise(done=>setTimeout(done,650))]);
    // A seat request may be in flight when the parent closes the dialog.
    // WebSocket ordering puts leave immediately after that request.
    if(seat||entering)try{await command('leave');}catch{}
    stop();status('expired','Ride ended.');notify('bikes-exit');
  }
  return {command,input:data=>{if(ws?.bufferedAmount<4096)send({...data,type:'input'});},disconnect:stop,leave};
}
