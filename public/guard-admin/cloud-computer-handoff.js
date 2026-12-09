import { requestInstallerCode } from './cloud-installer-code.js?v=20261125-computer-handoff';

import { openPairingDialog } from './cloud-pairing-dialog.js?v=20261206-kiosk-pilot';

// The download code belongs to the open parent guide. Renders can reuse it,
// but closing the guide or reaching its expiry removes it from the screen.
export function computerHandoff({node, button, onApproved}) {
  let grant=null, pending=null, timer=null, message='', update=null;
  let pairingDialog=null, selectedKind=false;
  let iPadMode='guided';
  async function createCode() {
    if(pending || grant)return;
    const request=requestInstallerCode();
    pending=request;message='';update?.();
    try {
      const result=await request;
      if(pending!==request)return;
      grant=result;
      timer=setTimeout(()=>{
        grant=null;message='Download code expired. Create another if you still need to install.';update?.();
      },Math.max(0,Date.parse(result.expiresAt)-Date.now()));
    } catch(failure) {
      if(pending===request)message=failure instanceof TypeError || failure.name==='TimeoutError'
        ? 'Could not reach BodeeGuard. Check your connection and try again.' : failure.message;
    } finally {
      if(pending===request){pending=null;update?.();}
    }
  }
  function clear() {
    pairingDialog?.close();selectedKind=false;iPadMode='guided';
    clearTimeout(timer);grant=pending=timer=null;message='';update?.();update=null;
  }
  function render(hasComputer, invited=false, chromebook=false) {
    const guide=node(hasComputer?'details':'section','','setup-connection-guide parent-start-more');
    if(hasComputer)guide.append(node('summary',invited||chromebook?'Connect another device':'Connect another Windows computer'));
    const list=node('ol','','setup-device-steps');
    function step(title) {
      const item=node('li');item.append(node('strong',title));list.append(item);return item;
    }
    const pc=step('Start on the child’s Windows computer');
    pc.append(node('p','In its browser, open'),node('strong','guard.bodeebooks.com/install','setup-install-address'),node('p','Already installed? Open BodeeGuard to see its pairing code.'));
    const parent=step('Get a download code in your parent dashboard');
    parent.append(node('p','On your phone or computer, create a download code here. Enter it on the install page on the child’s computer.'));
    const create=button('Create download code',createCode,true),createLabel=create.firstChild;
    const output=node('div','','setup-code-result');output.setAttribute('role','status');
    const install=node('p','On the child’s computer, select Get download, then Download BodeeGuard. Run the installer and open BodeeGuard.');
    parent.append(create,output,install);
    const approve=step('Approve the computer in your parent dashboard');
    approve.append(node('p','Leave the pairing code on the child’s screen. On your phone or computer, enter that code below, then choose who uses the child’s computer.'));
    const pairing=button('Enter pairing code',()=>{
      if(pairingDialog?.open)return;
      pairingDialog=openPairingDialog({node,button,opener:pairing,onApproved});
    });
    pairing.setAttribute('aria-haspopup','dialog');
    approve.append(pairing);guide.append(list);
    if(invited || chromebook){
      const chooser=node('div','','setup-platform-choice');
      chooser.setAttribute('role','group');chooser.setAttribute('aria-label','Child’s device');
      list.before(chooser);
      const choices=new Map();
      function add(kind,title,content){
        const b=button(title,()=>choose(kind));
        choices.set(kind,{b,content});chooser.append(b);
      }
      add('','Windows PC',list);
      function pilot(kind,start){
        const content=node('div');
        const steps=node('ol','','setup-device-steps');
        function instruction(title,detail){
          const item=node('li');item.append(node('strong',title),node('p',detail));steps.append(item);return item;
        }
        const first=instruction('On the child’s '+kind,start);
        const here=instruction('In this parent dashboard','Enter the pairing code shown on the '+kind+'.');
        const pair=button('Enter '+kind+' pairing code',()=>{
          if(!pairingDialog?.open)pairingDialog=openPairingDialog({node,button,opener:pair,kind,
            onApproved:name=>onApproved(name,kind)});
        },true);
        pair.setAttribute('aria-haspopup','dialog');here.append(pair);
        instruction('Back on the '+kind,'Select Check approval. Return to this dashboard to choose a child.');
        if(kind==='iPad'){
          const modes=node('fieldset','','setup-activity-group setup-ipad-modes');
          modes.append(node('legend','How will your family use this iPad?'));
          const prepare=node('p');
          first.querySelector('p').before(prepare);
          const finish=instruction('','');
          function showMode(mode){
            iPadMode=mode;
            const dedicated=mode==='dedicated';
            prepare.hidden=!dedicated;
            prepare.textContent=dedicated?'Check the top of Settings for a supervision message. If the iPad is unsupervised, back it up before preparing it with Apple Configurator on a Mac or iMazing on Windows.':'';
            finish.querySelector('strong').textContent=dedicated?'Enable Single App Mode':'Start a Guided Access session';
            finish.querySelector('p').textContent=dedicated
              ? 'After pairing, use the supervising computer or management service to lock the iPad to BodeeGuard Family Test. The iPad will return to the app after a restart.'
              : 'On the iPad, turn on Guided Access in Settings → Accessibility and set a passcode only you know. Open BodeeGuard. Triple-click the Home button (or the top button if there’s no Home button). Choose Guided Access if asked, then tap Start.';
          }
          for(const [mode,title,description] of [
            ['guided','Keep this iPad as it is · Guided Access','Keep your apps and photos. Start school sessions on the iPad without erasing it.'],
            ['dedicated','Dedicate this iPad to school · Single App Mode','If this iPad is already set up and unsupervised, turning on supervision requires erasing everything on it first.']
          ]){
            const label=node('label','','setup-choice'),radio=node('input'),copy=node('span');
            radio.type='radio';radio.name='setup-ipad-use';radio.value=mode;radio.checked=mode===iPadMode;
            radio.addEventListener('change',()=>showMode(mode));
            copy.append(node('strong',title),node('small',description));
            label.append(radio,copy);modes.append(label);
          }
          showMode(iPadMode);
          content.append(modes);
        }
        content.append(steps);guide.append(content);add(kind,kind+' pilot',content);
      }
      if(invited)pilot('iPad','Install BodeeGuard Family Test from your TestFlight invitation. Open the app and tap Get pairing code.');
      if(chromebook)pilot('Chromebook','Start the managed Chromebook. When BodeeGuard opens, select Get pairing code. Google Admin must set up kiosk launch first.');
      function choose(kind){
        selectedKind=kind;
        for(const [key,{b,content}] of choices){
          const selected=key===kind;
          content.hidden=!selected;content.style.display=selected?'':'none';
          b.setAttribute('aria-pressed',String(selected));
          b.classList.toggle('btn-primary',selected);b.classList.toggle('btn-secondary',!selected);
        }
      }
      choose(choices.has(selectedKind)?selectedKind:'');
    }
    update=()=>{
      const focusCode=!!grant && document.activeElement===create;
      create.disabled=!!pending;create.hidden=!!grant;install.hidden=!grant;
      createLabel.textContent=pending?'Creating download code…':'Create download code';
      output.replaceChildren();
      if(grant){
        const code=node('strong',grant.code,'setup-download-code');code.tabIndex=-1;
        output.append(node('span','Download code'),code,node('small','Valid until '+new Date(grant.expiresAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})));
        if(focusCode)code.focus({preventScroll:true});
      }else if(message)output.textContent=message;
      pairing.classList.toggle('btn-primary',!!grant);pairing.classList.toggle('btn-secondary',!grant);
    };
    update();
    return guide;
  }
  return {render,clear};
}
