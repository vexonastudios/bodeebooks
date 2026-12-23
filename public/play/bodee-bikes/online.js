// One connection carries room commands, control samples and authoritative frames.
// Do not put seat credentials, rider names or race state in the URL.
const offline='Could not reach Family Race. Check your connection and try again in a moment.';
export function onlineTransport(url,{joined,state,status,reset},socketFactory=(url,protocol)=>new WebSocket(url,protocol)){
  let socket=null,seat=null,attempts=0,request=0,timer,heartbeat,last;
  const pending=new Map();
  function cleanup(){
    clearTimeout(timer);clearInterval(heartbeat);
    const previous=socket;socket=null;
    try{previous?.close();}catch{}
    for(const entry of pending.values())entry.reject(Error('Connection interrupted.'));
    pending.clear();
  }
  function stop(){cleanup();seat=null;attempts=0;reset();}
  function expire(message){
    stop();status('expired',message||'This room has ended. Create or join another room.');
  }
  function retry(){
    cleanup();
    if(!seat||attempts>=8){expire(offline);return;}
    status('reconnecting','Reconnecting to your race…');
    timer=setTimeout(resumeSeat,Math.min(4000,400*2**attempts++));
  }
  function resumeSeat(){
    if(seat)open(seat.code,{type:'resume',token:seat.token}).catch(retry);
  }
  function open(code,message){
    cleanup();
    status('connecting',seat?'Rejoining your race…':'Connecting…');
    return new Promise((resolve,reject)=>{
      let ws,accepted=false;
      try{ws=socket=socketFactory(url,'bmx-'+(code||'new'));}catch{reject(Error(offline));return;}
      function failed(msg){
        cleanup();
        if(!accepted)reject(Error(msg||offline));
      }
      timer=setTimeout(()=>failed(offline),8500);
      ws.onopen=()=>{
        if(socket===ws)ws.send(JSON.stringify(message));
      };
      ws.onclose=e=>{
        if(socket!==ws)return;
        if(!accepted){failed(offline);return;}
        if(e.code===4001)expire();else retry();
      };
      ws.onmessage=event=>{
        if(socket!==ws)return;
        last=performance.now();
        let data;
        try{data=JSON.parse(event.data);}catch{return;}
        if(!accepted){
          if(data.type==='error'){
            if(seat){expire(data.message);resolve();}else failed(data.message);
            return;
          }
          if(data.type!=='joined')return;
          clearTimeout(timer);accepted=true;seat=data.ticket;attempts=0;
          joined(seat);status('connected','Connected to Family Race');
          heartbeat=setInterval(()=>{
            if(performance.now()-last>15000){retry();return;}
            if(ws.readyState===1)ws.send('{"type":"ping"}');
          },5000);
          resolve();return;
        }
        if(data.type==='state')state(data.state);
        if(data.type==='ok'||data.type==='error'){
          const entry=pending.get(data.id);
          if(!entry)return;
          pending.delete(data.id);
          if(data.type==='ok')entry.resolve();else entry.reject(Error(data.message));
        }
      };
    });
  }
  function command(action,payload={}){
    if(!seat||socket?.readyState!==1)return Promise.reject(Error('Wait for the room to reconnect.'));
    const id=++request;
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{pending.delete(id);reject(Error('No response from the room. Try again.'));},4500);
      pending.set(id,{resolve:()=>{clearTimeout(timeout);resolve();},reject:e=>{clearTimeout(timeout);reject(e);}});
      socket.send(JSON.stringify({...payload,type:'command',action,id}));
    });
  }
  return {
    create:data=>open('',{...data,type:'create'}),
    join:(code,name)=>open(code,{type:'join',name}),
    resume:ticket=>{seat=ticket;resumeSeat();},
    command,disconnect:stop,
    leave:async()=>{try{await command('leave');}catch{}stop();},
    input:data=>{
      if(socket?.readyState===1&&socket.bufferedAmount<4096)socket.send(JSON.stringify({...data,type:'input'}));
    }
  };
}
