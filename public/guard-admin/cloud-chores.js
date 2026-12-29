import { ensureDashboardStyle } from './cloud-dashboard-style.js';
import { CHORE_CATEGORIES, chorePresetDefinition, findChorePresets } from './cloud-chore-library.js';
import { choreOverview, coinLabel, dayLabel, nextDateThrough, prettyNote, targets } from './cloud-chores-model.js';
import { button, icon, node, paintIcons, renderChoreCards } from './cloud-chores-view.js';

const section = (form,title,glyph,copy='') => {const el=node('fieldset','','chore-form-section'),heading=node('legend',title);heading.prepend(icon(glyph));el.append(heading);if(copy)el.append(node('p',copy,'chore-help'));form.append(el);return el;};

export function setupCloudChores({endpoint,navigate}) {
  const root=document.getElementById('tab-chores');if(!root)return {setActive(){},refresh(){},updateCard(){}};
  ensureDashboardStyle('/guard-admin/cloud-chores.css?v=20261212-refunds');
  let data=null,saving=false,reading=false,readVersion=0,view='today',request=null,lastRead=0,active=false,lastChildren=[];
  const status=node('div','','chore-status');status.setAttribute('role','status');
  const tools=node('div','','chore-actions chore-toolbar'),tabs=node('div','','chore-tabs'),list=node('div','','chore-list');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Chore views');
  const settings=node('section','','cloud-panel chore-settings'),choice=node('p');
  const toggle=button('Set up chores',()=>data?.enabled?disable():change({operation:'settings',revision:data?.revision||0,enabled:true}),'btn btn-primary');
  const settingsTitle=node('h2','Chores & Routines');settingsTitle.prepend(icon('list-checks'));
  settings.append(settingsTitle,choice,toggle,button('Open chores',()=>navigate('chores')));
  document.querySelector('#tab-settings .tab-header')?.after(settings);
  const summary=button('Chores & Routines',()=>navigate('chores'),'cloud-panel chore-summary');summary.hidden=true;
  document.querySelector('#overview-grid')?.before(summary);
  const refresh=button('Refresh',()=>{if(!request){notice();return load(true);}},'btn btn-secondary chore-refresh');
  refresh.title='Refresh chores';
  const retry=button('Retry saved change',()=>change(request));
  const discard=button('Refresh without retrying',()=>{request=null;notice();return load(true);});
  const exceptionButton=button('Allow a break',()=>exception(),'btn btn-secondary','key-round');
  exceptionButton.title='Allow a temporary chore exception';
  tools.append(button('Add chore',()=>library(),'btn btn-primary'),exceptionButton,refresh);
  for(const [id,label,glyph] of [['today','Today','sun'],['pending','Review','clipboard-check'],['schedule','Schedule','calendar-days'],['history','History','history']]){
    const tab=button(label,()=>{view=id;renderList();},'btn chore-tab',glyph);tab.dataset.view=id;tabs.append(tab);
  }
  const header=node('header','','chore-header'),heading=node('div','','chore-heading'),intro=node('div'),dateLine=node('p','','chore-description');
  intro.append(node('h1','Chores & Routines'),dateLine);heading.append(intro);
  header.append(heading,tools);
  const childFilter=node('select','','admin-input chore-filter');
  childFilter.setAttribute('aria-label','Show chores for');
  childFilter.onchange=renderList;
  const controls=node('div','','chore-controls');controls.append(tabs,childFilter);
  const feedback=node('div','','chore-feedback'),dismiss=button('Dismiss',()=>notice(),'btn btn-secondary chore-dismiss','x');
  feedback.append(status,dismiss,retry,discard);feedback.hidden=true;
  root.replaceChildren(header,controls,feedback,list);
  paintIcons(root);
  paintIcons(settings);
  const nav=document.querySelector('.sidebar [data-tab="chores"]');
  function showVisibility(){
    const enabled=data?.enabled===true;
    if(nav)nav.hidden=!enabled;summary.hidden=!enabled;tools.hidden=controls.hidden=!enabled;
    choice.textContent=enabled?'Chores are on for your family. School completion and its coins stay separate.':'Optional: assign chores, reward completion, and require chores before entertainment. Chores are currently off.';
    toggle.replaceChildren(icon(enabled?'toggle-right':'toggle-left'),node('span',enabled?'Turn chores off':'Use Chores & Routines'));
    paintIcons(toggle);
    const mobile=document.querySelector('#tab-mobile-more .chore-mobile-entry');
    if(mobile)mobile.hidden=!enabled;
    window.dispatchEvent(new CustomEvent('cloud-chores-updated',{detail:{enabled}}));
  }
  let overview;
  // The overview can redraw on a connection check without fetching chores.
  function updateCard(card) {
    let badge = card.querySelector('.chore-child-summary');
    if (!data?.enabled) {
      badge?.remove();
      return;
    }
    const child = overview.byChild.get(card.dataset.studentId);
    const waiting = child?.dueWaiting || 0;
    const label = `Chores: ${child?.remaining || 0} remaining${waiting ? ` · ${waiting} awaiting approval` : ''}`;
    if (!badge) {
      badge = button('', () => navigate('chores'), 'btn btn-secondary chore-child-summary');
      card.querySelector('.monitor-primary-actions')?.after(badge);
    }
    if (badge.textContent !== label) badge.textContent = label;
  }

  function updateCards() {
    document.querySelectorAll('.monitor-card[data-student-id]').forEach(updateCard);
  }

  function updateSummary() {
    const text = `Chores · ${overview.waiting} waiting for approval · ${overview.blocking} requiring attention`;
    if (summary.title === text) return;
    summary.setAttribute('aria-label', text);
    summary.title = text;
    summary.replaceChildren(icon('list-checks'), node('span', text, 'chore-summary-copy'),
      node('span', 'Chores', 'mobile-overview-shortcut-label cloud-mobile-only'), icon('chevron-right'));
    paintIcons(summary);
  }

  function applySnapshot(next) {
    // Revision alone misses changes as the clock crosses a start time or deadline.
    // Keep the open menu and keyboard focus when the server returns identical data.
    if (active && data && JSON.stringify(data) === JSON.stringify(next)) {
      updateCards();
      return;
    }
    const visibilityChanged = data?.enabled !== next.enabled;
    data = next;
    overview = choreOverview(data);
    if (visibilityChanged) showVisibility();
    updateCards();
    updateSummary();

    // The dashboard and Settings need the counts, but only the open tab needs cards.
    if (!active) {
      list.replaceChildren();
      return;
    }
    renderTab();
  }

  function renderTab() {
    dateLine.textContent = `${dayLabel(data.date, true)} · ${data.timeZone.replaceAll('_', ' ')}`;
    const selected = childFilter.value;
    childFilter.hidden = data.students.length < 2;
    childFilter.replaceChildren(new Option('All children', ''), ...data.students.map(student => new Option(student.name, student.id)));
    if (overview.byChild.has(selected)) childFilter.value = selected;
    renderList();
  }

  function renderList() {
    if (!active || !data) return;
    const selected = childFilter.value;
    const waiting = selected ? overview.byChild.get(selected)?.waiting || 0 : overview.waiting;
    const review = tabs.querySelector('[data-view=pending]');
    review.querySelector('span').textContent = waiting ? `Review (${waiting})` : 'Review';
    review.setAttribute('aria-label', `Review chores, ${waiting} waiting for approval`);
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
    renderChoreCards(list, {data, overview, selected, view}, {
      change, editor, excuseDialog, noteDialog, refundDialog, library, openSettings: () => navigate('settings'),
    });
  }

  function refundDialog(row, child) {
    const {el, form} = dialog('Refund only');
    const copy = `Return ${coinLabel(row.penaltyAmount)} to ${child} for ${dayLabel(row.date)}? This keeps the chore’s status unchanged.`;
    form.append(node('p', copy));
    finishDialog(el, form, () => change({operation:'refund', id:row.id, date:row.date}), 'Refund coins');
  }
  function notice(title='',detail='',kind='success'){
    feedback.hidden=!title;
    feedback.dataset.kind=kind;
    status.replaceChildren();
    if(title)status.append(node('strong',title));
    if(detail)status.append(node('p',detail));
    retry.hidden=discard.hidden=!request;dismiss.hidden=!!request;
    if(!title||!active)return;
    requestAnimationFrame(()=>{
      if(!active||feedback.hidden||document.querySelector('.chore-dialog[open]'))return;
      const bounds=feedback.getBoundingClientRect();
      if(bounds.top<90||bounds.bottom>window.innerHeight-90)feedback.scrollIntoView({block:'center'});
    });
  }
  function receipt(input,previous){
    const isExcuse=['excuse','excuse-through-today','excuse-before-today'].includes(input.operation);
    if(!isExcuse&&input.operation!=='refund')return notice('Saved.');
    const sameDate=r=>r.id===input.id&&r.date===input.date;
    const current=data.items.find(r=>r.id===input.id&&!r.repeat);
    const saved=data.history.find(sameDate)||data.items.find(sameDate);
    const child=overview.byChild.get((saved||previous)?.studentId)?.name||'Child';
    const date=dayLabel(input.date);
    const details=[];
    if(isExcuse&&saved?.status!=='excused')return notice('Check History for this date.',`${child} · ${date}`);
    if(saved?.penaltyRefunded&&saved.penaltyAmount>0){
      details.push(`${coinLabel(saved.penaltyAmount)} ${previous?.penaltyRefunded?'already ':''}refunded for ${date}.`);
    }else if(input.operation==='refund'||previous?.penaltyAmount>0){
      details.push(`Check the deduction for ${date} in History.`);
    }
    if(isExcuse&&current?.date&&current.date>input.date){
      const next=dayLabel(current.date);
      if(current.penaltyAmount>0&&!current.penaltyRefunded){
        details.push(`${next} is also overdue. ${coinLabel(current.penaltyAmount)} ${Number(current.penaltyAmount)===1?'was':'were'} deducted separately.`);
      }else details.push(`Next chore on ${next}${current.status==='overdue'?' (overdue)':''}.`);
    }
    const through=['excuse-before-today','excuse-through-today'].includes(input.operation);
    const outcome=through?(prettyNote(saved.note)||'Excused through today.'):isExcuse?`${date} excused.`:'Chore unchanged.';
    notice(`${child} · ${saved?.definition?.title||previous?.definition?.title||'Chore'} · ${outcome}`,details.join(' '));
  }
  async function call(input){
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'chores',...input}),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok)throw Object.assign(Error(result.error||'Chores could not be loaded.'),{status:response.status});
    return result;
  }
  async function load(force=false){
    if(saving||reading||request||!force&&Date.now()-lastRead<(data?.enabled?30000:300000))return;
    const version=++readVersion;
    reading=refresh.disabled=toggle.disabled=true;
    try{
      const result=await call({operation:'list'});
      if(version!==readVersion)return;
      applySnapshot(result);
      lastRead=Date.now();
      if(['conflict','load-error'].includes(feedback.dataset.kind))notice();
    }catch(error){
      if(version===readVersion)notice('Could not refresh chores.',error.message,'load-error');
    }finally{
      if(version===readVersion)reading=refresh.disabled=toggle.disabled=false;
    }
  }
  async function change(input){
    if(!input||saving)return false;
    if(request&&input!==request){
      notice('A change is waiting for confirmation.','Retry or refresh before making another change.','error');
      return false;
    }
    // Invalidate a slow background read. It cannot swallow a tap or replace a newer write response.
    ++readVersion;reading=false;
    request=request||{...input,requestId:crypto.randomUUID()};
    const sent=request;
    const previous=[...(data?.items||[]),...(data?.history||[])].find(r=>r.id===sent.id&&r.date===sent.date);
    saving=retry.disabled=discard.disabled=refresh.disabled=toggle.disabled=true;
    root.setAttribute('aria-busy','true');list.inert=true;
    try{
      const result=await call(sent);request=null;lastRead=Date.now();
      applySnapshot(result);receipt(sent,previous);return true;
    }catch(error){
      // Keep the exact request ID on an unknown result so retry cannot pay twice.
      if(error.status>=400&&error.status<500&&error.status!==408)request=null;
      if(error.status===409){
        notice('Chore changed. Refresh to see the latest dates.',error.message,'conflict');
      }else notice(request?'Save not confirmed.':'Could not save.',error.message,'error');
      return false;
    }finally{
      saving=retry.disabled=discard.disabled=toggle.disabled=false;refresh.disabled=!!request;
      root.removeAttribute('aria-busy');list.inert=false;
    }
  }
  function excuseDialog(row,child,decide){
    const refund=row.penaltyAmount>0&&!row.penaltyRefunded;
    const {el,form}=dialog(refund?'Excuse & refund':'Excuse chore');
    el.classList.add('chore-excuse');
    const date=dayLabel(row.date),today=data.date,next=row.repeat?null:nextDateThrough(row,today);
    form.append(node('strong',`${child} · ${row.definition.title}`,'chore-excuse-name'));
    form.append(node('p',refund?`Return ${coinLabel(row.penaltyAmount)} to ${child} for ${date}.`:`Excuse ${date} without awarding completion coins.`));
    let earlier,through;
    const awaiting=data.items.filter(r=>r.id===row.id&&r.repeat&&['submitted','returned'].includes(r.status));
    const canClearEarlier=next && next<today && !awaiting.some(r=>r.date<today);
    if(next && (canClearEarlier || !awaiting.length)){
      const group=node('fieldset','','chore-scopes');
      group.append(node('legend','Which dates?'));form.append(group);
      const option=(title,copy,checked)=>{
        const label=node('label'),radio=node('input'),text=node('span');
        radio.type='radio';radio.name='scope';radio.checked=checked;
        text.append(node('strong',title),node('small',copy));label.append(radio,text);group.append(label);
        return radio;
      };
      option(`${date} only`,'Keep other dates. Catching up won’t trigger a new deduction for an overdue date.',true);
      if(canClearEarlier)earlier=option('Earlier dates only','Excuse unfinished dates before today. Keep today’s work and any completed dates.',false);
      if(!awaiting.length)through=option(`Through today, ${dayLabel(today)}`,'Excuse all unfinished dates through today, including today. Completed work and future dates stay saved.',false);
    }
    finishDialog(el,form,async()=>{
      if(data.date!==today)throw Error('The day changed. Cancel and review the dates again.');
      if(earlier||through)form.querySelector('fieldset').disabled=true;
      try{return await decide(earlier?.checked?'excuse-before-today':through?.checked?'excuse-through-today':'excuse',undefined,today);}
      finally{if(earlier||through)form.querySelector('fieldset').disabled=false;}
    },'Confirm');
  }
  function dialog(title){const el=node('dialog','','chore-dialog'),form=node('form'),heading=node('h2',title);heading.id='chore-dialog-'+crypto.randomUUID();heading.prepend(icon('list-checks'));el.setAttribute('aria-labelledby',heading.id);form.append(heading);el.append(form);document.body.append(el);el.addEventListener('close',()=>el.remove());return {el,form};}
  function field(form,label,type,value){const wrap=node('label',label),input=node(type==='textarea'?'textarea':type==='select'?'select':'input');if(input.tagName==='INPUT')input.type=type;input.className='admin-input';if(type!=='select')input.value=value??'';wrap.append(input);form.append(wrap);return input;}
  function check(form,label,value){const wrap=node('label','','chore-check'),input=node('input');input.type='checkbox';input.checked=value;wrap.append(input,node('span',label));form.append(wrap);return input;}
  function finishDialog(el,form,save,label='Save',onAnother=null){
    const error=node('p','','chore-form-error');error.setAttribute('role','alert');const actions=node('div','','chore-actions chore-dialog-actions'),submit=node('button','','btn btn-primary');submit.append(icon(label==='Save'?'check':'check-check'),node('span',label));submit.type='submit';const cancel=button('Cancel',()=>el.close()),another=onAnother?node('button','Save & add another','btn btn-secondary chore-save-another'):null;if(another)another.type='submit';actions.append(cancel,submit,...(another?[another]:[]));form.append(error,actions);
    let saving=false;el.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    form.onsubmit=async event=>{
      event.preventDefault();if(saving)return;
      saving=true;submit.disabled=cancel.disabled=true;if(another)another.disabled=true;
      const addAnother=another&&event.submitter===another;
      try{
        if(await save()){el.close();if(addAnother)onAnother();}
        else if(request||feedback.dataset.kind==='conflict')el.close();
        else error.textContent=status.innerText;
      }catch(failure){error.textContent=failure.message;}
      finally{saving=false;submit.disabled=cancel.disabled=false;if(another)another.disabled=false;}
    };
    paintIcons(el);el.showModal();
  }
  function noteDialog(title,copy,save){const {el,form}=dialog(title);form.append(node('p',copy));const note=field(form,'Note (optional)','textarea','');note.maxLength=300;finishDialog(el,form,()=>save(note.value),'Confirm');}
  function disable(){noteDialog('Turn chores off','Chore restrictions stop when each computer receives the update. Assignments, history and earned coins stay saved.',()=>change({operation:'settings',revision:data.revision,enabled:false}));}
  function library(){
    if(!data?.enabled)return;
    const {el,form}=dialog('Choose a chore or routine');el.classList.add('chore-library-dialog');
    form.append(node('p','Pick a task, choose the children, then review the schedule and coins before assigning.','chore-library-intro'));
    const top=node('div','','chore-library-tools');
    top.append(button('Create a custom chore',()=>{el.close();editor();},'btn btn-secondary','pencil'),button('Close',()=>el.close(),'btn btn-secondary','x'));form.append(top);
    const search=field(form,'Find a chore or routine','search','');search.placeholder='Try teeth, dishes, laundry…';search.autocomplete='off';search.setAttribute('aria-controls','chore-library-results');
    const filters=node('div','','chore-library-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Chore categories');
    let category='all';const grid=node('div','','chore-library-grid');grid.id='chore-library-results';
    const count=node('p','','chore-library-count');count.setAttribute('role','status');
    for(const [id,label] of [['all','All tasks'],...CHORE_CATEGORIES]){
      const filter=button(label,()=>{category=id;renderLibrary();},'chore-library-filter',null);filter.dataset.category=id;filters.append(filter);
    }
    form.append(filters,count,grid);form.onsubmit=event=>event.preventDefault();
    const clock = new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
    const timeLabel = value => clock.format(new Date('2000-01-01T'+value+':00'));
    function renderLibrary(){
      const visible=findChorePresets(category,search.value);
      for(const filter of filters.children)filter.setAttribute('aria-pressed',String(filter.dataset.category===category));
      count.textContent=visible.length+' '+(visible.length===1?'task':'tasks')+' to choose from';grid.replaceChildren();
      for(const preset of visible){
        const tile=button('',()=>{el.close();editor(null,preset);},'chore-library-tile',null),art=node('span','','chore-library-art');
        tile.dataset.presetId=preset.id;tile.dataset.category=preset.category;tile.setAttribute('aria-label','Set up '+preset.title);
        art.append(icon(preset.icon));
        const repeat=preset.days.length===7?'Every day':preset.days.length===5?'Weekdays':'Weekly';
        const suggestedTime=preset.startTime?'Suggested: '+timeLabel(preset.startTime)+(preset.dueTime?' – '+timeLabel(preset.dueTime):''):'Choose a time';
        tile.replaceChildren(art,node('strong',preset.title),node('span',repeat+' · '+preset.coins+' coins','chore-library-meta'),node('span',suggestedTime,'chore-library-meta'));grid.append(tile);
      }
      if(!visible.length){const empty=node('div','','chore-library-empty');empty.append(icon('search'),node('strong','No matching tasks'),node('p','Try another search or create a custom chore.'));grid.append(empty);}
      paintIcons(grid);
    }
    paintIcons(el);
    search.oninput=renderLibrary;renderLibrary();el.showModal();
  }
  function editor(row=null,preset=null){
    if(!data?.enabled)return;const {el,form}=dialog(row?'Edit chore':preset?'Set up '+preset.title:'Add custom chore'),def=row?.nextDefinition||row?.definition||(preset?chorePresetDefinition(preset,data.date):null);
    if(preset){const chosen=node('div','','chore-template-selected');chosen.append(icon(preset.icon),node('p','Suggested details are filled in below. Change anything to suit your family.'));form.append(chosen);}
    const details=section(form,'The chore','list-checks');
    const title=field(details,'Chore','text',def?.title||'');title.required=true;title.maxLength=100;title.placeholder='e.g. Clear the dinner table';
    const instructions=field(details,'Instructions (optional)','textarea',def?.instructions||'');instructions.maxLength=1000;
    let scope;if(row){scope=field(form,'Apply changes to','select');scope.append(new Option('Future repeats after the current chore','future'));if(row.status!=='submitted')scope.append(new Option('Current unfinished chore and future repeats','current'));form.append(node('p','Submitted work keeps its original reward and approval rule. Current edits can immediately change restrictions.'));}
    const children=[];if(!row){const people=section(form,'Who does this chore?','users'),choices=node('div','','chore-choice-grid chore-child-choices');people.append(choices);for(const child of data.students)children.push([child.id,check(choices,child.name,lastChildren.includes(child.id))]);}
    const timing=section(form,'When it happens','calendar-days',`Times follow your family time zone: ${data.timeZone}.`);
    const dates=node('div','','chore-fields');timing.append(dates);
    const start=field(dates,'Start date','date',def?.startDate||data.date);start.required=true;
    const end=field(dates,'Last date (optional)','date',def?.endDate||'');
    timing.append(node('p','Repeat on these weekdays, or leave all unchecked for a one-time chore.','chore-help'));
    const days=node('div','','chore-weekdays');timing.append(days);const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>check(days,d,def?.days.includes(i)||false));
    const times=node('div','','chore-fields');timing.append(times);const from=field(times,'Available at','time',def?.startTime??''),due=field(times,'Due at (optional)','time',def?.dueTime??'');from.required=true;
    if(!row)timing.append(node('p',preset?.startTime?'Suggested times are filled in. Adjust them for your family.':'No suggested time for this task. Choose when it becomes available; a due time is optional.','chore-help'));
    timing.append(node('p','BodeeGuard reminds the child 5 minutes before the start time. If the chore is still unchecked, it reminds them again 5 minutes after the due time, or 1 hour after the start when there is no due time.','chore-help'));
    const access=section(form,'Entertainment access','lock-keyhole','Select the rewards to pause until this chore is resolved. School and messaging stay available.');
    const rewardChoices=node('div','','chore-choice-grid');access.append(rewardChoices);const rewards=targets.map(([id,label])=>[id,check(rewardChoices,label,def?def.targets.includes(id):['videos','games'].includes(id))]);
    const block=field(access,'Pause selected rewards starting at','select');block.append(new Option('Chore start time','start'),new Option('Due time','due'));block.value=def?.blockFrom||'start';
    access.append(node('p','Rewards remain paused after the deadline until this chore is resolved. Leave every reward unchecked for a chore that only earns coins.','chore-help'));
    const earning=section(form,'Coins & approval','coins');
    const coins=field(earning,'Coins for completion','number',def?.coins??20);coins.min='0';coins.max='10000';coins.required=true;
    const missedCoins=field(earning,'Coins to deduct if not checked off by the deadline (optional)','number',def?.missedCoins??0);missedCoins.min='0';missedCoins.max='10000';missedCoins.required=true;
    earning.append(node('p','0 means no deduction. A missed check-in can be charged once after the due time. Catching up on old repeats won’t trigger new deductions. The balance never goes below zero, and you can refund a deduction.','chore-help'));
    const approval=check(earning,'Parent approval required',def?.approvalRequired??true);
    finishDialog(el,form,async()=>{const selected=children.filter(([,c])=>c.checked).map(([id])=>id);if(!row&&!selected.length)throw Error('Choose at least one child for this chore.');if(Number(missedCoins.value)>0&&!due.value)throw Error('Set a due time to deduct coins for a missed check-in.');const saved=await change({operation:row?'edit':'create',...(row?{id:row.id,revision:row.revision,editScope:scope.value}:{studentIds:selected}),definition:{title:title.value,instructions:instructions.value,startDate:start.value,endDate:end.value||null,days:weekdays.flatMap((c,i)=>c.checked?[i]:[]),startTime:from.value,dueTime:due.value||null,blockFrom:block.value,targets:rewards.filter(([,c])=>c.checked).map(([id])=>id),coins:Number(coins.value),missedCoins:Number(missedCoins.value),approvalRequired:approval.checked}});if(saved&&!row)lastChildren=selected;return saved;},row?'Save changes':'Assign chore',row?null:()=>library());
  }
  function exception(){if(!data?.enabled)return;const {el,form}=dialog('Temporary chore exception');form.append(node('p','Allow selected entertainment despite chores. Chores remain unfinished and no coins are awarded. School, time budgets and other parent locks still apply.'));
    const child=field(form,'Child','select');for(const s of data.students)child.append(new Option(s.name,s.id));
    const rewards=targets.map(([id,label])=>[id,check(form,label,['videos','games'].includes(id))]);
    const minutes=field(form,'Minutes (0 cancels the exception)','number',30);minutes.min='0';minutes.max='120';minutes.required=true;
    finishDialog(el,form,()=>change({operation:'exception',studentId:child.value,minutes:Number(minutes.value),targets:rewards.filter(([,c])=>c.checked).map(([id])=>id)}));
  }
  window.addEventListener('cloud-chores-setting-saved',()=>void load(true));
  return {
    updateCard,
    setActive(value) {
      active = value;
      if (!active) return;
      // A read may already be in flight or fail. Show the last good snapshot immediately.
      if (data && !list.hasChildNodes()) renderTab();
      void load(true);
    },
    refresh(force = false) {
      return load(force || active);
    },
  };
}
