// Shared by the paired browser and Windows game galleries. No account credential
// crosses the frame boundary. Use the existing Family Games ledger for every seat.
export function launchBikes({request,finished}) {
  const origin='https://www.bodeebooks.com',id=crypto.randomUUID();
  const dialog=document.createElement('dialog'),frame=document.createElement('iframe');
  dialog.className='bikes-stage';
  dialog.setAttribute('aria-label','Bodee Bikes family race');
  frame.title='Bodee Bikes';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin');
  frame.referrerPolicy='no-referrer';
  const close=document.createElement('button'),note=document.createElement('span');
  close.textContent='← Family Game Room';close.type='button';
  note.textContent='Connecting to your family…';note.setAttribute('role','status');
  dialog.append(close,note,frame);document.body.append(dialog);dialog.showModal();
  let grant,ready=false,ended=false,deadline,renew,started=false;
  const loading=setTimeout(()=>end('Bodee Bikes did not open. Please try again.'),30000);
  function end(reason=''){
    if(ended)return;
    ended=true;clearTimeout(deadline);clearTimeout(renew);clearTimeout(loading);
    window.removeEventListener('message',receive);window.removeEventListener('pagehide',exit);
    dialog.close();dialog.remove();
    if(started)void request('finish',id).catch(()=>{});
    finished(reason);
  }
  function exit(){end();}
  function deliver(){
    if(ready&&grant&&!ended){
      clearTimeout(loading);
      frame.contentWindow.postMessage({type:'bikes-pass',pass:grant.ticket},origin);
      note.textContent='Bodee Bikes · Family only';
    }
  }
  function receive(e){
    if(e.source!==frame.contentWindow||e.origin!==origin)return;
    if(e.data?.type==='bikes-ready'){ready=true;deliver();}
    if(e.data?.type==='bikes-exit')exit();
    if(e.data?.type==='bikes-ended')end('Your race ended. Check your game time and try again.');
  }
  async function save(action){
    const before=Date.now();
    try{
      const next=await request(action,id);
      started=true;
      if(ended){await request('finish',id);return;}
      if(!next?.ticket||next.id!==id||!(next.remainingSeconds>0))throw Error('Family game time ended.');
      grant=next;
      const left=Math.min(45000,next.remainingSeconds*1000)-(Date.now()-before);
      clearTimeout(deadline);
      deadline=setTimeout(()=>end('Game time ended.'),Math.max(0,left));
      if(action==='start')frame.src=origin+'/play/bodee-bikes/race.html?family=1&guard=1';
      deliver();
      if(left>1500)renew=setTimeout(()=>save('renew'),Math.min(15000,Math.max(1000,left-1000)));
    }catch(e){end(e.message||'Could not check Family Games access.');}
  }
  function leave(){
    if(!ready)return exit();
    frame.contentWindow.postMessage({type:'bikes-leave'},origin);
    setTimeout(exit,1200);
  }
  close.onclick=leave;
  dialog.addEventListener('cancel',event=>{event.preventDefault();leave();});
  dialog.addEventListener('close',exit);
  window.addEventListener('pagehide',exit);window.addEventListener('message',receive);
  void save('start');
  return exit;
}
