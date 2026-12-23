// A managed race is entered only through the parent frame. Keep all credentials in memory.
export const managed=typeof window!=='undefined'&&window.parent!==window&&new URLSearchParams(location.search).get('guard')==='1';
const byId=id=>document.getElementById(id);
export function backToRoom(){parent.postMessage({type:'bikes-exit'},'*');}
export function guardNet(endpoint,{joined,state,status,reset}){
  let ws,pass,seat=null,stopped=false,tries=0,request=0,reconnect,last=0;
  const pending=new Map();
  const send=data=>ws?.readyState===1&&ws.send(JSON.stringify(data));
  const error=text=>{byId('familyFormError').textContent=text;};
  function stop(){
    stopped=true;clearTimeout(reconnect);clearInterval(ping);
    window.removeEventListener('message',receive);ws?.close();reset();
    for(const item of pending.values())item.reject(Error('The race closed.'));
    pending.clear();
  }
  function connect(){
    if(stopped)return;
    const family=JSON.parse(atob(pass.split('.')[0].replaceAll('-','+').replaceAll('_','/'))).family;
    ws=new WebSocket(endpoint,'bg-'+family);
    ws.onopen=()=>{last=performance.now();send({type:'auth',pass});};
    ws.onmessage=e=>{
      last=performance.now();
      const m=JSON.parse(e.data);
      if(m.type==='directory'){
        tries=0;
        if(seat&&m.session==='resume'){send({type:'resume'});return;}
        if(seat){backToRoom();stop();return;}
        const join=m.session==='join',resume=m.session==='resume',busy=m.session==='busy';
        byId('familyIntro').textContent='Riding as '+m.name+' · '+m.online+' online';
        byId('nickHint').textContent=busy?'A race is in progress. Wait here for the next one.':
          resume?'Your bike is waiting.':join?(m.invited?m.host+' invited you to race!':'Race with '+m.riders.join(', ')):
          'Start a race for your family. You can choose one track or the four-course Cup.';
        byId('makeRoom').textContent=join?'Join race':resume?'Rejoin race':busy?'Race in progress':'Create race';
        byId('makeRoom').disabled=busy;
        byId('makeRoom').onclick=()=>{error('');send({type:m.session});};
        byId('familyForm').hidden=false;
      }else if(m.type==='invited'){
        invite.textContent='✓ Invited · waiting for family';invite.disabled=true;
      }else if(m.type==='joined'){
        seat=m.ticket;joined(seat);status('connected','');
      }else if(m.type==='state')state(m.state);
      else if(m.type==='ok'||m.type==='error'){
        const entry=pending.get(m.id);
        if(entry){pending.delete(m.id);if(m.type==='ok')entry.resolve();else entry.reject(Error(m.message));}
        else if(m.type==='error')error(m.message);
      }
    };
    ws.onclose=e=>{
      if(stopped)return;
      if(e.code===4001||tries>=7){stop();parent.postMessage({type:'bikes-ended'},'*');return;}
      status('reconnecting','Reconnecting to your race…');
      reconnect=setTimeout(connect,Math.min(3500,400*2**tries++));
    };
  }
  function receive(event){
    if(event.source===parent&&event.data?.type==='bikes-leave')return leave();
    if(event.source!==parent||event.data?.type!=='bikes-pass'||typeof event.data.pass!=='string')return;
    const first=!pass;pass=event.data.pass;
    if(first)connect();else send({type:'auth',pass});
  }
  function command(action,data={}){
    if(!seat||ws?.readyState!==1)return Promise.reject(Error('Wait for the race to reconnect.'));
    return new Promise((resolve,reject)=>{
      const id=++request;
      pending.set(id,{resolve,reject});
      setTimeout(()=>{if(pending.delete(id))reject(Error('Race did not respond. Try again.'));},4500);
      send({...data,type:'command',id,action});
    });
  }
  const ping=setInterval(()=>{
    if(ws?.readyState===1){if(performance.now()-last>17000)ws.close();else send({type:'ping'});}
  },6000);
  window.addEventListener('message',receive);
  const invite=byId('guardInvite');
  invite.onclick=()=>send({type:'invite'});
  parent.postMessage({type:'bikes-ready'},'*');
  async function leave(){
    if(seat)try{await command('leave');}catch{}
    stop();backToRoom();
  }
  return {command,input:data=>{if(ws?.bufferedAmount<4096)send({...data,type:'input'});},disconnect:stop,leave};
}
