import { setupAbekaParent } from './cloud-abeka-parent.js?v=20261125-report-locks';
import { parentActionFeedback } from './cloud-action-feedback.js';
import { connectionState, connectionExpiresAt, todaySeconds, subjectProgress, assignmentFor, abekaCourseLabel, abekaCourseStatus, abekaRefreshMessage } from './cloud-workspace-model.js?v=20261206-kiosk-pilot';
import { studentAvatar, studentPhotoShortcut } from './cloud-student-profile.js?v=20261007-avatar1';
import { cardColor, activityAccent } from './cloud-activity-colors.js';

const mediaTypes = [['music','Music','music'],['video','Video','video'],['audiobook','Audiobooks','headphones']];
const colors = ['#a78bfa','#34d399','#38bdf8','#f472b6','#fbbf24','#818cf8'];
const seconds = value => Math.max(0, Math.floor(Number(value) || 0));
export function clockTime(value) {
  if (value == null) return '—';
  const n=seconds(value);return `${Math.floor(n/3600)}:${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
}
const duration = value => value < 60 ? '<1m' : value < 3600 ? `${Math.floor(value/60)}m` : `${Math.floor(value/3600)}h ${Math.floor(value/60)%60}m`;
const creativeStudioUrls = new Set(['app://coloring','app://coloring-studio']);
function quickUnlockChoices(goals) {
  const games = {id:'family-games',familyGames:true,label:'Family Game Room',icon:'gamepad-2',color:'#facc15',accent:'#facc15',subjectIds:[]};
  goals = goals.filter(goal => goal.url !== 'app://games');
  const studio = goals.filter(goal => creativeStudioUrls.has(goal.url));
  if (!studio.length) return [...goals.map(goal => ({...goal, subjectIds:[goal.id]})),games];
  let shown = false;
  return [...goals.flatMap(goal => {
    if (!creativeStudioUrls.has(goal.url)) return [{...goal, subjectIds:[goal.id]}];
    if (shown) return [];
    shown = true;
    return [{...goal, label:'Art & Coloring Studio', icon:'palette', subjectIds:studio.map(item => item.id)}];
  }),games];
}
// Saved grades are free text. Sort recognized school levels numerically;
// missing/custom levels follow them without changing the saved profiles.
function gradeOrder(grade) {
  const value = String(grade ?? '').trim().toLowerCase().replace(/[\s-]+/g, '');
  if (/^(k|k5|kindergarten)$/.test(value)) return 0;
  if (/^(pk|prek|prekindergarten|preschool|k4)$/.test(value)) return -1;
  if (value === 'k3') return -2;
  const number = /^(?:grade)?(\d{1,2})(?:st|nd|rd|th)?(?:grade)?$/.exec(value);
  return number && Number(number[1]) <= 12 ? Number(number[1]) : -3;
}
export function monitoringChildren(snapshot, now=Date.parse(snapshot.serverTime)) {
  const subjects=snapshot.rules?.subjects||[];
  return snapshot.students.filter(s=>!s.archived_at).map((student,index)=>{
    const devices=snapshot.devices.filter(d=>d.student_id===student.id).sort((a,b)=>(Date.parse(b.last_seen_at)||0)-(Date.parse(a.last_seen_at)||0));
    // Windows actions must never silently retarget a recently active iPad.
    const pcs=devices.filter(d=>!['ipados','chromeos'].includes(d.platform));
    const targets=pcs.length?pcs:devices;
    const device=targets.find(d=>connectionState(d,now)==='Connected')||targets[0];
    const connection=device?connectionState(device,now):'No computer connected';
    const online=connection==='Connected';
    const current=online&&now-Date.parse(device.last_seen_at)<90000?subjects.find(s=>s.id===device.current_subject):null;
    const goals=subjects.filter(s=>s.active!==false&&assignmentFor(s,student.id)?.active!==false&&assignmentFor(s,student.id)).map(subject=>{
      const progress=subjectProgress(snapshot,student.id,subject.id);
      const claim=snapshot.monitoring?.completions?.find(c=>c.student_id===student.id&&c.subject_id===subject.id);
      const portal=subject.isSchoolPortal===true;
      const module=subject.kind==='activity'&&({'app://spelling':'spelling','app://vocabulary':'vocabulary','app://poems':'poems'})[subject.url];
      const curriculum=snapshot.monitoring?.date&&snapshot.monitoring.date===snapshot.activityDate
        ? snapshot.monitoring.requirements?.find(row=>row.student_id===student.id&&row.module===module) : null;
      const plan=assignmentFor(subject,student.id)?.dailyPlan||subject.dailyPlan;
      const today=snapshot.activityDate?new Date(snapshot.activityDate+'T00:00:00Z').getUTCDay():null;
      const plannedToday=!plan||plan.placement==='school'&&(today===null||plan.days.includes(today));
      const elapsed=progress?.seconds??0,goal=progress?.goalMinutes??30;
      const complete=module ? curriculum?.assigned===true&&curriculum.completed===true : portal ? !!claim?.completed&&['provider','parent','legacy-saved'].includes(claim.source)
        : goal>0&&elapsed>=goal*60||!!claim?.completed&&(goal<=0||elapsed>=Math.ceil(goal*48));
      return {id:subject.id,label:subject.title,icon:subject.icon||'book-open',url:subject.url,color:cardColor(subject),accent:activityAccent(subject),seconds:elapsed,complete,
        required:!subject.isReward&&plannedToday&&(plan?plan.placement==='school':(subject.accessTier||'school')==='school')&&(!module||curriculum?.assigned===true&&curriculum.required===true)};
    });
    const media=Object.fromEntries(mediaTypes.map(([kind])=>[kind,snapshot.monitoring?.media?.find(row=>row.studentId===student.id&&row.kind===kind)||{seconds:0,unlocked:false}]));
    // Game receipts are authoritative; foreground catalog time is not play.
    const activity=goals.filter(g=>g.url!=='app://games'&&(g.seconds>0||g.complete)).map(g=>({...g}));
    const games=snapshot.monitoring?.date===snapshot.activityDate
      ? snapshot.monitoring?.games?.find(row=>row.studentId===student.id) : null;
    if(seconds(games?.seconds)>0)activity.push({label:'Family Games',url:'app://games',icon:'gamepad-2',seconds:seconds(games.seconds)});
    for(const [kind,label,icon]of mediaTypes){const used=seconds(media[kind].seconds);if(!used)continue;
      const existing=activity.find(row=>row.url===`app://${({video:'videos',audiobook:'audiobooks'})[kind]||kind}`);
      if(existing)existing.seconds=Math.max(existing.seconds,used);else activity.push({label,icon,seconds:used});
    }
    activity.sort((a,b)=>b.seconds-a.seconds);
    const required=goals.filter(g=>g.required);
    const gameId=subjects.find(s=>s.kind==='activity'&&s.url==='app://games')?.id || 'fcb07b39-9a02-4ef6-90a2-d09303b8e0a1';
    const quick=student.quick_unlock;
    const gamesUnlocked=!!snapshot.activityDate&&quick?.date===snapshot.activityDate
      && (goals.some(g=>g.url==='app://games'&&quick.subjectIds?.includes(g.id))
        || quick.gamesPlanRevision===(snapshot.rules?.revision||0)&&quick.subjectIds?.includes(gameId));
    return {student,devices,device,online,connection,current,media,activity,goals,gamesUnlocked,color:colors[index%colors.length],
      total:todaySeconds(snapshot,student.id),currentSeconds:current?goals.find(g=>g.id===current.id)?.seconds:null,
      done:required.filter(g=>g.complete).length,required:required.length,requiredGoals:required,
      portalChecks:(snapshot.portalProgress||[]).filter(p=>p.student_id===student.id).map(p=>p.checked_at).filter(Boolean),
      checkIn:snapshot.schoolCheckIn?.concerns?.find(c=>c.studentId===student.id),
      courses:(snapshot.portalProgress||[]).filter(p=>p.student_id===student.id).flatMap(p=>p.courses)};
  }).sort((a,b)=>gradeOrder(b.student.grade)-gradeOrder(a.student.grade)
    || a.student.name.localeCompare(b.student.name, 'en', { sensitivity: 'base', numeric: true })
    || a.student.id.localeCompare(b.student.id));
}
function node(tag,className='',text=''){const el=document.createElement(tag);el.className=className;el.textContent=text;return el;}
function icon(name){const el=node('i');el.dataset.lucide=/^[a-z][a-z0-9-]*$/.test(name)?name:'book-open';el.setAttribute('aria-hidden','true');return el;}
function button(label,glyph,callback,className='monitor-control'){
  const el=node('button',className);el.type='button';el.append(icon(glyph),node('span','',label));el.onclick=()=>{if(!el.disabled)callback(el);};return el;
}
function ring(model, openProgress){
  const box = node('button', 'monitor-completion-ring');
  box.type = 'button';
  box.title = 'View today’s progress';
  box.setAttribute('aria-haspopup', 'dialog');
  box.setAttribute('aria-label', `View progress for ${model.student.name}. ${model.done} of ${model.required} required activities complete.`);
  box.onclick = () => openProgress(model);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 36 36');
  svg.setAttribute('aria-hidden','true');
  const percent=model.required?Math.max(0,Math.min(100,100*model.done/model.required)):0;
  for(const [cls,dash]of [['ring-bg',null],['ring-fill',`${percent} ${100-percent}`]]){
    const circle=document.createElementNS(svg.namespaceURI,'circle');
    for(const [k,v]of Object.entries({cx:18,cy:18,r:15.9,pathLength:100,class:cls,...(dash?{'stroke-dasharray':dash,stroke:model.color,'stroke-opacity':percent?1:0}:{})}))circle.setAttribute(k,v);
    svg.append(circle);
  }
  box.append(svg,node('span','ring-label',`${model.done}/${model.required}`));return box;
}
export function setupMonitoring({getSnapshot,mutate,inspectIPad,navigate,openMessages,editProfilePhoto,mobile,setControls=()=>{}}){
  const notices = parentActionFeedback();
  const gameTimeRequests = new Map(), gameTimePending = new Set();
  let screenshotExpiry = null, connectionExpiry = null;
  let observedSnapshot = null, observedAt = 0;
  // Age the server's connection snapshot locally, even when a refresh fails.
  // This uses elapsed time so an incorrect parent computer clock cannot keep a card online.
  function connectionNow(){
    const snapshot=getSnapshot();
    if(snapshot!==observedSnapshot){observedSnapshot=snapshot;observedAt=Date.now();}
    return Date.parse(snapshot?.connectionCheckedAt||snapshot?.serverTime)+Math.max(0,Date.now()-observedAt);
  }
  const connectedDevices=()=>{const now=connectionNow();return (getSnapshot()?.devices||[]).filter(device=>connectionState(device,now)==='Connected');};
  const studentOnline=studentId=>connectedDevices().some(device=>device.student_id===studentId);
  let quickStudentId = null;
  const canScreenshot = studentId => { const state=getSnapshot()?.screenshotAvailability;return studentOnline(studentId)&&state?.known===true&&state.availableStudentIds?.includes(studentId)&&Date.now()-Date.parse(state.checkedAt)<75000; };
  const grid=document.getElementById('overview-grid');
  let progressStudentId = null;
  const progressDialog = node('dialog', 'cloud-progress-dialog');
  progressDialog.setAttribute('aria-labelledby', 'cloud-progress-title');
  const progressHeader = node('header', 'cloud-progress-header');
  const progressHeading = node('div');
  const progressTitle = node('h2');
  progressTitle.id = 'cloud-progress-title';
  const progressSummary = node('p', 'cloud-progress-summary');
  progressHeading.append(progressTitle, progressSummary);
  const progressClose = button('Close progress', 'x', () => progressDialog.close(), 'cloud-quick-close');
  progressClose.setAttribute('aria-label', 'Close progress');
  progressHeader.append(progressHeading, progressClose);
  const progressBody = node('div', 'cloud-progress-body');
  const progressGoals = node('div', 'cloud-progress-goals');
  const progressLessons = node('details', 'cloud-progress-lessons');
  const progressLessonList = node('ul', 'cloud-progress-list');
  progressLessons.append(node('summary', '', 'Reported Abeka lessons'), progressLessonList);
  progressBody.append(progressGoals, progressLessons);
  progressDialog.append(progressHeader, progressBody);
  document.getElementById('admin-dashboard').append(progressDialog);
  progressDialog.addEventListener('close', () => {
    const card = [...grid.children].find(child => child.dataset.studentId === progressStudentId);
    card?.querySelector('.monitor-completion-ring')?.focus({ preventScroll: true });
    progressStudentId = null;
  });
  progressDialog.addEventListener('click', event => {
    if (event.target === progressDialog) progressDialog.close();
  });

  function progressGroup(label, goals, glyph, empty) {
    const section = node('section');
    section.append(node('h3', '', label + ' · ' + goals.length));
    if (!goals.length) {
      section.append(node('p', 'cloud-progress-empty', empty));
      return section;
    }
    const list = node('ul', 'cloud-progress-list');
    for (const goal of goals) {
      const item = node('li');
      item.append(icon(glyph), node('span', '', goal.label));
      list.append(item);
    }
    section.append(list);
    return section;
  }

  function renderProgress(model) {
    progressTitle.textContent = model.student.name + '’s progress today';
    progressSummary.textContent = model.done + ' of ' + model.required + ' required activities complete';
    if (model.requiredGoals.length) {
      progressGoals.replaceChildren(
        progressGroup('Left to do', model.requiredGoals.filter(goal => !goal.complete), 'circle', 'All required activities are complete.'),
        progressGroup('Completed', model.requiredGoals.filter(goal => goal.complete), 'circle-check', 'No completed activities reported yet.')
      );
    } else {
      progressGoals.replaceChildren(node('p', 'cloud-progress-empty', 'No required activities are listed for today.'));
    }
    const lessons = model.courses.map(course => ({ course, status: abekaCourseStatus(course) }))
      .filter(lesson => lesson.status !== 'upcoming');
    progressLessons.hidden = !lessons.length;
    progressLessonList.replaceChildren(...lessons.map(({ course, status }) => {
      const item = node('li');
      const completed = status === 'complete';
      item.append(icon(completed ? 'circle-check' : status === 'refresh-needed' ? 'circle-help' : 'circle'),
        node('span', '', abekaCourseLabel(course)),
        node('small', '', completed ? 'Complete' : status === 'refresh-needed' ? 'Needs refresh' : 'Left to do'));
      return item;
    }));
  }

  function openProgress(model) {
    progressStudentId = model.student.id;
    progressLessons.open = false;
    renderProgress(model);
    progressDialog.showModal();
    progressBody.scrollTop = 0;
    progressClose.focus();
    window.lucide?.createIcons();
  }

  const quickDialog=node('dialog','cloud-quick-dialog');quickDialog.id='cloud-quick-unlock-dialog';quickDialog.setAttribute('aria-labelledby','cloud-quick-unlock-title');
  document.getElementById('admin-dashboard').append(quickDialog);
  quickDialog.addEventListener('close',()=>{quickStudentId=null;});
  quickDialog.addEventListener('click',event=>{if(event.target===quickDialog)quickDialog.close();});
  const header=grid.closest('section').querySelector('.tab-header');
  const refresh=document.getElementById('cloud-refresh');
  const updated=node('time','cloud-overview-updated');updated.id='cloud-overview-updated';updated.setAttribute('aria-live','polite');
  const refreshGroup=node('div','cloud-overview-refresh');refresh.before(refreshGroup);refreshGroup.append(updated,refresh);
  const lockAll=button('Lock All Computers','lock-keyhole',el=>run(el,async()=>{
    const devices=getSnapshot()?.devices||[];
    if(!devices.length)throw Error('Connect a child computer first.');
    await mutate('computer-command',{kind:'lock-all',locked:!devices.every(d=>d.locked)});
  },{pending:'Saving computer controls…',title:'Computer controls saved',detail:'Child computers will apply this when they next connect.'}),'btn monitor-student-action--lock');notices.bind(lockAll,'all-computers');notices.mount(header,'all-computers');lockAll.id='cloud-lock-all';lockAll.dataset.cloudMutation='true';header.querySelector('.cloud-actions').prepend(lockAll);
  const stats=node('div','command-center cloud-monitor-stats');stats.id='cloud-monitor-stats';grid.before(stats);
  const assistant=node('form','cloud-overview-assistant');
  const input=node('input');input.placeholder='Ask about settings, activities or your dashboard…';input.setAttribute('aria-label','Ask BodeeGuard');input.maxLength=1500;
  const title=node('div','cloud-overview-assistant-title');title.append(icon('sparkles'),node('strong','','Ask BodeeGuard'));
  const ask=node('button','btn btn-primary','Ask');ask.type='submit';assistant.append(title,input,ask);stats.before(assistant);
  const abekaParent=setupAbekaParent({getSnapshot});
  assistant.onsubmit=event=>{event.preventDefault();document.getElementById('parent-assistant-launcher').click();const target=document.getElementById('parent-assistant-input');target.value=input.value;target.dispatchEvent(new Event('input',{bubbles:true}));target.focus();if(input.value.trim())document.getElementById('parent-assistant-form').requestSubmit();};
  async function run(control,callback,notice) {
    const key=control.dataset.actionFeedbackControl, hadFocus=document.activeElement===control;
    const ticket=notices.begin(key,notice.pending,control.dataset.actionFeedbackGroup);control.disabled=true;
    try{await callback();notices.finish(ticket,notice.title,notice.detail,false,notice.prominent===true);}
    catch(error){notices.finish(ticket,notice.errorTitle||'This change needs attention',error.message,true);}
    finally{
      if(control.isConnected)control.disabled=control.dataset.requiresDevice==='false';setControls();
      if(hadFocus&&!control.isConnected&&document.activeElement===document.body){
        [...document.querySelectorAll('[data-action-feedback-control]')].find(item=>item.dataset.actionFeedbackControl===key&&!item.disabled)?.focus({preventScroll:true});
      }
    }
  }
  function mediaControl(model,kind,label,glyph){
    const row=node('div','monitor-media-action');row.dataset.media=kind;
    const unlocked=model.media[kind].unlocked, key=model.student.id+':'+kind, child=model.student.name;
    const change=extra=>mutate('media',{path:`/api/${kind==='audiobook'?'audiobooks':kind}/quick-control`,method:'POST',requestId:crypto.randomUUID(),body:{student_id:model.student.id,...extra}});
    const main=button(unlocked?`${label} unlocked`:kind==='audiobook'?'Bypass Audiobooks':`Unlock ${label}`,unlocked?'lock-open':glyph,
      el=>run(el,()=>change({operation:'override',unlocked:!unlocked}),{pending:(unlocked?'Restoring '+label.toLowerCase()+' rules':'Unlocking '+label.toLowerCase())+' for '+child+'…',title:unlocked?label+' rules restored for '+child:label+' unlocked for '+child,detail:unlocked?'Saved. School and schedule requirements apply again on the child app’s next sync.':'Saved for today. Daily time limits still apply. The child app receives the change on its next sync.',errorTitle:'Could not confirm '+label.toLowerCase()+' access for '+child}),'monitor-media-main');
    notices.bind(main,key);main.dataset.cloudMutation='true';main.dataset.cloudIndependent='true';main.title=unlocked?'Restore the usual school and schedule requirements':'Bypass school and schedule requirements for today. The daily time limit still applies.';
    const menu=node('details','monitor-media-time-menu'),summary=node('summary');summary.append(icon('plus'));summary.setAttribute('aria-label',`Add ${label.toLowerCase()} time for ${model.student.name}`);
    const options=node('div','monitor-media-time-popover');options.append(node('strong','',`Extra ${label.toLowerCase()} time today`));
    for(const minutes of [15,30,60]){const add=button(`+${minutes} minutes`,'clock-plus',el=>run(el,async()=>{await change({operation:'extra-time',minutes});menu.open=false;},{pending:'Adding '+minutes+' '+label.toLowerCase()+' minutes for '+child+'…',title:minutes+' '+label.toLowerCase()+' minutes added for '+child,detail:'Saved to today’s allowance. School and schedule requirements still apply.'}),'btn btn-secondary');notices.bind(add,key+':'+minutes,key);add.dataset.cloudMutation='true';add.dataset.cloudIndependent='true';options.append(add);}
    menu.append(summary);row.append(main,menu,options);notices.mount(row,key);for(const minutes of [15,30,60])notices.mount(row,key+':'+minutes);return row;
  }
  function gameControl(model){
    const {student}=model,key=student.id+':game-time';
    const row=node('div','monitor-media-action');row.dataset.media='games';
    const main=button(model.gamesUnlocked?'Restore game rules':'Unlock Family Game Room','gamepad-2',el=>saveGameUnlock(el,model),'monitor-media-main');
    notices.bind(main,student.id+':quick:games');main.dataset.cloudMutation='true';main.dataset.cloudIndependent='true';
    main.title=model.gamesUnlocked?'Restore this child’s usual game rules':'Allow Family Game Room today; time limits, chores and computer locks still apply';
    main.classList.toggle('is-unlocked',!!model.gamesUnlocked);
    const menu=node('details','monitor-media-time-menu'),summary=node('summary');summary.append(icon('plus'));
    summary.setAttribute('aria-label','Add game time for '+student.name);
    const options=node('div','monitor-media-time-popover');options.append(node('strong','','Extra game time today'));
    for(const minutes of [15,30,60]){
      const add=button('+'+minutes+' minutes','clock-plus',el=>{
        if(gameTimePending.has(student.id))return;
        const snapshot=getSnapshot(),date=snapshot.activityDate||snapshot.serverTime?.slice(0,10);
        const retryKey=student.id+':'+date+':'+minutes;
        const request=gameTimeRequests.get(retryKey)||{studentId:student.id,minutes,requestId:crypto.randomUUID()};
        gameTimeRequests.set(retryKey,request);gameTimePending.add(student.id);
        return run(el,async()=>{
          try{await mutate('game-add-time',request);}
          catch(error){throw new Error(error.message+' Retry the same amount to safely confirm this request.');}
          gameTimeRequests.delete(retryKey);
          // Saving refreshes the cards, so close the replacement menu too.
          menu.open=false;
          [...grid.children].find(card=>card.dataset.studentId===student.id)?.querySelector('[data-media=games] details')?.removeAttribute('open');
        },{pending:'Adding '+minutes+' game minutes for '+student.name+'…',title:minutes+' game minutes added for '+student.name,
          detail:'Saved for today. Schoolwork, chores and allowed game hours still apply.',errorTitle:'Could not confirm game time for '+student.name})
          .finally(()=>gameTimePending.delete(student.id));
      },'btn btn-secondary');
      notices.bind(add,key);add.dataset.cloudMutation='true';add.dataset.cloudIndependent='true';options.append(add);
    }
    options.append(button('Game settings','sliders-horizontal',()=>navigate('family-games'),'btn btn-secondary'),node('span','','Extra time keeps schoolwork and game hours in place.'));
    menu.append(summary);row.append(main,menu,options);notices.mount(row,key);notices.mount(row,student.id+':quick:games');return row;
  }
  function saveGameUnlock(el,model){
    return run(el,()=>mutate('computer-command',{kind:'game-unlock',studentId:model.student.id,unlocked:!model.gamesUnlocked}),
      {pending:'Saving Family Game Room for '+model.student.name+'…',title:model.gamesUnlocked?'Usual game rules restored':'Family Game Room unlocked today',
      detail:'Saved for '+model.student.name+'. '+(model.gamesUnlocked?'Usual game settings apply.':'Ends tonight. Daily time limits, chores and computer locks still apply.')+' Applies when the child app connects.',errorTitle:'Could not confirm Family Game Room'});
  }
  const lastQuick=new Map();
  function quickTarget(device,subject,student){
    const ipad=device.platform==='ipados', chrome=device.platform==='chromeos';
    const platform=ipad?'iPad':chrome?'Chromebook':'Windows';
    const label=(device.computer_name||device.id)+' · '+platform;
    const status={label,supported:true,note:device.locked?'Paused. Resume first.':''};
    if(!ipad&&!chrome)return status;
    const unavailable=note=>({...status,supported:false,note});
    if(subject.familyGames){
      if(!chrome)return unavailable('Windows and Chromebook');
      return device.ipad_access?.games?status:{...status,note:'Enable Family Games on this Chromebook first'};
    }
    const source=getSnapshot().rules?.subjects?.find(s=>s.id===subject.id);
    if(!source)return unavailable('No assignment');
    const plan=assignmentFor(source,student.id)?.dailyPlan||source.dailyPlan;
    if(plan?.limitMinutes!=null)return unavailable('Daily cap requires Windows');
    if(source.url?.startsWith('https://')&&source.siteType!=='local'&&!source.isReward){
      if(chrome)return {...status,note:status.note||'Isolated kiosk app required'};
      if(ipad&&/^https:\/\/academy\.abeka\.com\/(?:Login\.aspx|Student\/?)$/i.test(source.url))
        return {...status,note:status.note||'Updated iPad pilot required'};
      return unavailable('Site unavailable on iPad');
    }
    const slug=source.url?.replace(/^app:\/\//,'');
    const id=['writing','journal','word-processor'].includes(slug)?'notebook':slug;
    if(!['notebook','spelling','typing','logic','spanish','geography','quizzes','poems','vocabulary'].includes(id))
      return unavailable('Unavailable');
    if(!device.ipad_access?.[id])status.note='Enable '+subject.label+' first';
    return status;
  }
  function renderQuickDialog(model){
    const pilot=model.devices.some(d=>['ipados','chromeos'].includes(d.platform));
    const windows=model.devices.some(d=>!['ipados','chromeos'].includes(d.platform));
    const scroll=quickDialog.open?quickDialog.querySelector('.cloud-quick-dialog-choices')?.scrollTop||0:0;
    const priorStatus=quickDialog.querySelector('.cloud-quick-status')?.textContent||'';
    quickDialog.replaceChildren();
    const shell=node('div','cloud-quick-dialog-shell'),head=node('header','cloud-quick-dialog-header');
    const heading=node('div');heading.append(node('h2','','Quick Unlock · '+model.student.name),
      node('p','',pilot?'Until midnight in your family’s time zone, across supported devices. Pauses, switches, chores and time limits still apply.':'Tap as many activities as you need. Each saves separately for today; daily limits still apply.'));
    heading.querySelector('h2').id='cloud-quick-unlock-title';
    const close=button('Close','x',()=>quickDialog.close(),'cloud-quick-close');close.setAttribute('aria-label','Close Quick Unlock');
    head.append(heading,close);
    const choices=node('div','cloud-quick-dialog-choices');
    const omitted=[];
    if(pilot){
      const delivery=node('div','cloud-quick-empty');
      delivery.style.overflowWrap='anywhere';
      delivery.append(node('strong','','Device settings'));
      for(const d of model.devices){
        const label=quickTarget(d,{familyGames:true},model.student).label;
        const receipt=d.revision>0&&Number(d.revision)===Number(d.acknowledged_revision)?'Settings received':'Waiting for confirmation';
        const row=node('div');
        row.style.cssText='margin:8px 0;padding:8px 10px;border:1px solid currentColor;border-radius:12px';
        row.append(node('strong','',label+(d.locked?' · Paused':'')),
          node('div','',connectionState(d,connectionNow())+' · '+receipt));
        if(['ipados','chromeos'].includes(d.platform)){
          const manage=button('Device controls','sliders-horizontal',()=>{
            const panel=Array.from(grid.querySelectorAll('[data-ipad-id]')).find(n=>n.dataset.ipadId===d.id);
            if(!panel)return;
            quickDialog.close();
            panel.querySelector('details').open=true;
            panel.scrollIntoView({block:'start'});
            panel.querySelector('summary').focus({preventScroll:true});
          },'btn btn-secondary');
          manage.setAttribute('aria-label','Device controls for '+label);
          row.append(manage);
        }
        delivery.append(row);
      }
      delivery.append(node('small','','Receipt confirms settings. It does not confirm a lesson opened.'));
      choices.append(delivery);
    }
    for(const subject of quickUnlockChoices(model.goals)){
      const unlocked=subject.familyGames?model.gamesUnlocked:!!getSnapshot().activityDate&&model.student.quick_unlock?.date===getSnapshot().activityDate
        &&Array.isArray(model.student.quick_unlock.subjectIds)&&subject.subjectIds.every(id=>model.student.quick_unlock.subjectIds.includes(id));
      const targets=pilot?model.devices.map(d=>({...quickTarget(d,subject,model.student),d})):[];
      if(pilot&&!targets.some(t=>t.supported)&&(!unlocked||subject.familyGames)){
        omitted.push(subject.label+' ('+[...new Set(targets.map(t=>t.note))].join(', ')+')');
        continue;
      }
      const key=model.student.id+':quick:'+(subject.familyGames?'games':subject.subjectIds.slice().sort().join(',')),item=node('div','cloud-quick-item');
      const choice=button(subject.label,unlocked?'circle-check':subject.icon,el=>subject.familyGames?saveGameUnlock(el,model):run(el,async()=>{
        const result=await mutate('computer-command',{kind:'quick-unlock',studentId:model.student.id,subjectId:subject.id,unlocked:!unlocked});
        if(pilot&&result?.deviceRevisions){
          lastQuick.set(key,result.deviceRevisions);
          if(quickDialog.open&&quickStudentId===model.student.id)openQuickDialog(quickStudentId);
        }
      },{pending:'Saving '+subject.label+' for '+model.student.name+'…',title:subject.label+(unlocked?' rules restored':pilot?' unlock saved':' unlocked for today'),detail:pilot?'Check device settings above.':'Saved for '+model.student.name+'. Applies on the child app’s next sync.',errorTitle:'Could not confirm '+subject.label}),
      `cloud-quick-choice${unlocked?' is-unlocked':''}`);
      notices.bind(choice,key);choice.dataset.cloudIndependent='true';choice.dataset.actionKeepLabel='true';
      choice.style.setProperty('--quick-color',subject.color);
      choice.style.setProperty('--quick-accent',subject.accent);
      choice.setAttribute('aria-pressed',String(unlocked));choice.dataset.cloudMutation='true';
      choice.append(node('small','',subject.familyGames?(unlocked?'Restore usual rules':'Unlock today'):(unlocked?(pilot?'Restore usual rules':'Unlocked today'):'Tap to unlock')));item.append(choice);
      for(const {d,label,note,supported} of targets){
        const saved=unlocked&&lastQuick.get(key)?.find(x=>x.deviceId===d.id&&x.revision===Number(d.revision));
        const reason=!supported||note.startsWith('Enable ')?note:
          saved?.reason&&!d.locked?'At save · '+saved.reason:note;
        if(reason){
          const limit=node('small','',(d.computer_name||label)+' · '+reason);
          limit.style.cssText='display:block;overflow-wrap:anywhere;margin:5px 0';
          item.append(limit);
        }
      }
      notices.mount(item,key);choices.append(item);
    }
    if(pilot&&choices.childElementCount===1)choices.append(node('p','cloud-quick-empty','No assigned subject can be unlocked here. Assign a supported subject in Daily Plan, or enable practice on the device card.'));
    if(omitted.length){
      const other=node('details','cloud-quick-empty');
      other.append(node('summary','','Unavailable on these devices'),node('p','',omitted.join(' · ')));
      choices.append(other);
    }
    if(!pilot||windows||model.devices.some(d=>d.platform==='chromeos'))choices.append(node('p','cloud-quick-empty','Family Game Room: skip schoolwork requirements and game hours until tonight. Daily time limits, chores and computer locks still apply.'));
    const foot=node('footer','cloud-quick-dialog-footer'),status=node('p','cloud-quick-status',priorStatus),done=button('Done','check',()=>quickDialog.close(),'btn btn-secondary');
    status.setAttribute('role','status');foot.append(status,done);shell.append(head,choices,foot);quickDialog.append(shell);choices.scrollTop=scroll;notices.render();window.lucide?.createIcons();
  }
  function openQuickDialog(studentId){
    const model=monitoringChildren(getSnapshot(),connectionNow()).find(item=>item.student.id===studentId);if(!model)return;
    quickStudentId=studentId;renderQuickDialog(model);if(!quickDialog.open)quickDialog.showModal();
  }
  const openTablets=new Set();
  function tabletPanel(device,student,now,lockHelpOpen){
    const panel=node('section','cloud-ipad-controls');
    panel.style.cssText='display:grid;gap:10px;padding:14px;border:1px solid #64748b;border-radius:14px;min-width:0;overflow-wrap:anywhere';
    panel.dataset.ipadId=device.id;
    const kind=device.platform==='chromeos'?'Chromebook':'iPad';
    const name=device.computer_name+' · '+kind;
    panel.append(node('strong','',name));
    if(device.platform==='chromeos')panel.append(node('small','','Single-app launch is managed by Google Admin. BodeeGuard cannot verify kiosk mode.'));
    const pending=!(device.revision>0 && Number(device.acknowledged_revision)===Number(device.revision));
    panel.append(node('small','',connectionState(device,now)+' · '+(pending?'Waiting for '+kind:'Settings received')));
    const feedback=node('div');
    const control=(label,action,payload,glyph='sliders-horizontal')=>{
      const b=button(label,glyph,el=>run(el,()=>mutate(action,payload),{
        pending:'Saving…',title:'Saved for '+name,detail:'Applies when the '+kind+' syncs.'}),'btn');
      b.style.cssText='min-height:46px;white-space:normal;width:100%;padding:8px 6px;background:#223451;color:#fff;border:1px solid #7385a1;font-size:14px;line-height:1.3';
      b.dataset.cloudMutation='true';
      b.dataset.actionKeepLabel='true';
      const group=device.id+':ipad:'+student.id, key=group+':'+(payload.subjectId||'pause');
      notices.bind(b,key,group);
      notices.mount(feedback,key);
      return b;
    };
    panel.append(control(device.locked?'Resume BodeeGuard':'Pause BodeeGuard','set-school-pause',
      {deviceId:device.id,locked:!device.locked},'lock-keyhole'));
    const details=node('details'), summary=node('summary','','Choose '+kind+' activities');
    summary.style.cssText='cursor:pointer;min-height:44px;font-weight:600';
    details.open=openTablets.has(device.id);
    details.ontoggle=()=>{if(details.isConnected){if(details.open)openTablets.add(device.id);else openTablets.delete(device.id);}};
    details.append(summary,node('p','','On allows practice on this '+kind+'. Daily Plan can still block shared subjects. Bible and Math Practice use these switches alone.'));
    const buttons=node('div');
    buttons.style.cssText='display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr));margin:10px 0';
    const labels={spelling:'Spelling',vocabulary:'Vocabulary',typing:'Typing School',spanish:'Spanish',geography:'US Geography',science:'Science Spelling',logic:'Logic',quizzes:'Family Quizzes',poems:'Poems',math:'Math Practice',bible:'Bible',notebook:'Writing','coloring-studio':'Coloring Studio',music:'Music',videos:'Videos',audiobooks:'Audiobooks'};
    if(device.platform==='chromeos')labels.games='Family Games';
    const change=(label,id,allow)=>control(label,'computer-command',{kind:device.platform==='chromeos'?'chromeos-activity':'ipad-activity',deviceId:device.id,
      studentId:student.id,revision:Number(device.revision),subjectId:id,unlocked:allow});
    const on=Object.keys(labels).every(id=>device.ipad_access?.[id]===true);
    buttons.append(change(on?'Turn off listed activities':'Allow all listed activities','all',!on));
    buttons.firstChild.style.gridColumn='1 / -1';
    for(const [id,label] of Object.entries(labels)){
      const enabled=device.ipad_access?.[id]===true;
      const toggle=change(label+' · '+(enabled?'On':'Off'),id,!enabled);
      toggle.firstChild.remove();
      if(enabled)toggle.style.background='#176252';
      toggle.setAttribute('aria-pressed',String(enabled));
      buttons.append(toggle);
    }
    details.append(buttons,node('p','',(kind==='Chromebook'?'Assign Abeka and other websites in Daily Plan. The isolated Chromebook app allows all pages on each approved host, even with practice off. Family Games and the three media libraries use your child’s shared allowances. ':'Assign Abeka Academy in Daily Plan for the updated iPad pilot. Music, Videos and Audiobooks use the shared family libraries. ')+'Open an activity below to assign work and review your child’s results. '+'Children using the updated pilot can send Writing to your Papers.'));
    if(device.platform==='ipados' && navigate){
      details.append(button('Manage schoolwork in Daily Plan','calendar-days',()=>navigate('daily-plan'),'btn btn-secondary'));
    }
    if(inspectIPad){
      const result=node('div');
      result.setAttribute('role','status');
      const check=button(kind==='Chromebook'?'Check activity access & recent practice':'Check activity access','search',async el=>{
        el.disabled=true;
        result.textContent='Checking saved settings…';
        try{
          const report=await inspectIPad(device.id,device.platform);
          if(report.deviceId!==device.id||report.studentId!==student.id||report.revision!==Number(device.revision))
            throw Error('Settings changed. Refresh the dashboard and check again.');
          const selected=report.activities.filter(a=>a.enabled&&Object.hasOwn(labels,a.id));
          result.replaceChildren(node('strong','','Saved settings · '+new Date(report.checkedAt).toLocaleTimeString()));
          if(!report.received)result.append(node('p','','The '+kind+' has not confirmed this change yet.'));
          if(report.locked)result.append(node('p','','BodeeGuard is paused on this '+kind+'.'));
          else if(!selected.length)result.append(node('p','','All practice activities are off on this '+kind+'.'));
          else {
            const allowed=selected.filter(a=>a.reason===null);
            if(allowed.length)result.append(node('p','','Allowed now · '+allowed.map(a=>labels[a.id]).join(', ')));
            for(const item of selected.filter(a=>a.reason!==null))
              result.append(node('p','',labels[item.id]+' · '+item.reason));
          }
          result.append(node('small','','An offline '+kind+' may still be using earlier settings.'));
          const reports=node('div');
          reports.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0';
          for(const subject of ['spelling','vocabulary','typing','quizzes','poems']){
            reports.append(button('Open '+labels[subject],'book-open',()=>navigate(subject),'btn btn-secondary'));
          }
          result.append(reports);
          if(kind==='Chromebook'){
            const heading=node('h4','','Recent practice');
            heading.style.cssText='margin:16px 0 6px;padding-top:12px;border-top:1px solid #718096';
            result.append(heading);
            if(!Array.isArray(report.practice))result.append(node('p','','Practice summaries are unavailable.'));
            else if(!report.practice.length)result.append(node('p','','No results received yet. Offline results wait for the Chromebook to sync.'));
            else{
              result.append(node('small','','Latest result per lesson. Practice does not count toward grades or unlocks.'));
              const list=node('ul');
              list.style.cssText='list-style:none;padding:0;margin:8px 0;display:grid;gap:8px';
              for(const score of report.practice){
                const detail=score.subject==='typing'?'Completed':score.correct+' / '+score.total+' correct';
                const row=node('li');
                row.style.cssText='padding:10px 12px;border-radius:10px;background:rgba(120,160,180,.14);line-height:1.5';
                row.append(node('strong','',labels[score.subject]),node('div','',score.title),
                  node('small','',detail+' · '+new Date(score.finished).toLocaleDateString()));
                list.append(row);
              }
              result.append(list);
            }
          }
        }catch(error){result.textContent=error.message||'Could not check activity access.';}
        finally{el.disabled=false;}
      },'btn btn-secondary');
      check.style.cssText='min-height:44px;white-space:normal;width:100%;margin:10px 0';
      details.append(check,result);
    }
    panel.append(details,feedback);
    if(device.platform==='ipados'){
      const help=node('details');
      help.dataset.ipadLockHelp='';
      help.open=lockHelpOpen;
      const heading=node('summary','','Single App Mode · Unverified');
      heading.style.cssText='cursor:pointer;min-height:44px;font-weight:600';
      const guide=node('a','','Apple’s Single App Mode instructions');
      guide.href='https://support.apple.com/en-us/guide/apple-configurator-mac/cadbf9c172/mac';
      guide.target='_top';
      guide.rel='noopener noreferrer';
      help.append(heading,
        node('p','','Pause and Resume control schoolwork inside BodeeGuard. This dashboard cannot verify whether your child can leave the app.'),
        node('p','','On a supervised iPad, install and open BodeeGuard Family Test first. On the supervising Mac, select the iPad in Apple Configurator and choose Actions → Advanced → Start Single App Mode. Select BodeeGuard Family Test.'),
        node('p','','To leave, choose Stop Single App Mode on that Mac. Enabling supervision on an existing unsupervised iPad requires erasing it first. For school sessions on a shared iPad, use Guided Access.'),
        guide);
      panel.append(help);
    }
    return panel;
  }
  function render(){
    clearTimeout(screenshotExpiry);clearTimeout(connectionExpiry);
    const snapshot=getSnapshot();if(!snapshot)return;
    abekaParent.render();
    const openMenus=[...grid.querySelectorAll('details[open]')].map(detail=>({
      studentId:detail.closest('[data-student-id]')?.dataset.studentId,
      kind:detail.closest('[data-media]')?.dataset.media
    })).filter(item=>item.kind);
    const openLockHelp=new Set([...grid.querySelectorAll('[data-ipad-lock-help][open]')].map(el=>el.closest('[data-ipad-id]').dataset.ipadId));
    const now=connectionNow(),models=monitoringChildren(snapshot,now);grid.replaceChildren();stats.replaceChildren();
    const connected=connectedDevices(),online=connected.length;
    for(const [glyph,value,total,label]of [['activity',models.filter(m=>m.online&&m.current&&!m.device.locked).length,models.length,'Studying'],['laptop',online,snapshot.devices.length,snapshot.devices.some(d=>['ipados','chromeos'].includes(d.platform))?'Devices connected':'Computers connected'],['circle-check',models.reduce((n,m)=>n+m.done,0),models.reduce((n,m)=>n+m.required,0),'Subject goals done']]){
      const stat=node('div','cc-stat'),copy=node('div','cc-stat-body'),count=node('span','cc-stat-value',String(value));count.append(node('span','cc-of',` / ${total}`));copy.append(count,node('span','cc-stat-label',label));stat.append(icon(glyph),copy);stats.append(stat);
    }
    updated.dateTime=snapshot.serverTime;updated.textContent='Updated '+new Date(snapshot.serverTime).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    const devices=snapshot.devices||[],allLocked=devices.length>0&&devices.every(d=>d.locked);
    lockAll.replaceChildren(icon(allLocked?'lock-open':'lock-keyhole'),node('span','',allLocked?'Unlock All Computers':'Lock All Computers'));
    if(devices.some(d=>['ipados','chromeos'].includes(d.platform)))lockAll.lastChild.textContent=allLocked?'Resume all devices':'Pause all devices';
    delete lockAll.dataset.actionLabel;lockAll.disabled=!devices.length;lockAll.dataset.requiresDevice=String(devices.length>0);
    lockAll.title=devices.length?'Save a lock or unlock for every family computer, including those offline.':'Connect a child computer first.';
    for(const model of models){
      const {student,device}=model;
      const card=node('article',`monitor-card cloud-monitor-card ${model.online?'monitor-card--active':'monitor-card--idle'}`);card.dataset.studentId=student.id;
      const top=node('div','monitor-card-top'),identity=node('div','monitor-card-identity'),avatar=editProfilePhoto?studentPhotoShortcut(student,()=>editProfilePhoto(student)):studentAvatar(student,'monitor-avatar');avatar.style.setProperty('--child-color',model.color);
      const names=node('div','monitor-name-status');names.append(node('h2','monitor-name',student.name),node('p',`monitor-status-badge ${model.online?'active':'idle'}`,!model.online?model.connection:device.locked?'Computer locked':model.current?.title||'BodeeGuard connected'));
      identity.append(avatar,names);top.append(identity,ring(model,openProgress));card.append(top);
      const tablets=model.devices.filter(d=>['ipados','chromeos'].includes(d.platform));
      for(const tablet of tablets)card.append(tabletPanel(tablet,student,now,openLockHelp.has(tablet.id)));
      if(['ipados','chromeos'].includes(device?.platform)){
        top.replaceChildren(identity);
        const quick=button('Quick Unlock…','key-round',()=>openQuickDialog(student.id),'btn monitor-quick-unlock');
        card.insertBefore(quick,card.querySelector('.cloud-ipad-controls'));
        names.querySelector('p').textContent=(tablets.length>1?'Devices':device.platform==='chromeos'?'Chromebook':'iPad')+' · BodeeGuard only';
        mobile()?.decorateCard(card,student.id,model);
        grid.append(card);continue;
      }
      if(snapshot.devices.some(d=>['ipados','chromeos'].includes(d.platform)) && device)
        card.append(node('strong','',device.computer_name+' · Windows'));
      const clocks=node('div','monitor-timer-row');
      for(const [label,time,cls]of [['Recorded today',model.total,''],['Current subject',model.currentSeconds,' monitor-timer-current']]){const box=node('div','monitor-timer-box');box.append(node('span','monitor-timer-label',label),node('span','monitor-timer-value'+cls,clockTime(time)));clocks.append(box);}
      clocks.title='Time reported by the child app, separate from verified lesson completion. Abeka playback-only timing requires the updated child app; older totals cannot distinguish idle time.';card.append(clocks);
      const activity=node('div','monitor-activity-section'),head=node('div','monitor-activity-heading');head.append(node('span','','Used today'),node('span','','Module time'));activity.append(head);
      const list=node('div','monitor-activity-list');
      for(const item of model.activity){const row=node('div','monitor-activity-row');row.append(icon(item.icon),node('span','monitor-activity-name',item.label));if(item.complete)row.append(node('span','monitor-activity-done','✓'));row.append(node('span','monitor-activity-time',duration(item.seconds)));list.append(row);}
      if(!model.activity.length)list.append(node('p','monitor-activity-empty','No activity received today.'));activity.append(list);card.append(activity);
      if(model.courses.length){
        const lessons=node('div','cloud-abeka-courses');lessons.setAttribute('aria-label',"Today's Abeka lessons");
        for(const course of model.courses){
          const state=abekaCourseStatus(course),label=abekaCourseLabel(course)+(state==='upcoming'?' · Upcoming':'');
          const chip=node('span',`cloud-abeka-course ${state}`,`${state==='complete'?'✓':state==='refresh-needed'?'?':state==='upcoming'?'›':'○'} ${label}`);
          chip.setAttribute('aria-label',`${label}: ${state==='complete'?'complete':state==='refresh-needed'?'waiting for lesson refresh':state==='upcoming'?'upcoming, not required today':'incomplete'}`);
          if(state==='upcoming')chip.title=`${course.courseName} comes after Lesson ${course.schoolLesson}, which most completed classes report today. It does not block today's school completion.`;
          lessons.append(chip);
        }
        card.append(lessons);
        if(model.courses.some(course=>abekaCourseStatus(course)==='refresh-needed'))card.append(node('p','cloud-abeka-refresh-note',abekaRefreshMessage));
      }
      if(model.courses.length){
        const last=model.portalChecks.length?Math.min(...model.portalChecks.map(Date.parse)):NaN;
        const checked=Number.isFinite(last)&&last<=now+60000;
        const note=node('p','cloud-abeka-refresh-note',checked
          ? 'Abeka lessons checked '+new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:snapshot.activityTimeZone||'America/Chicago'}).format(last)+(now-last>20*60000?' · Results may have changed.':'')
          : 'Waiting for a current Abeka lesson check. Time alone does not confirm completed lessons.');
        card.append(note);
      }
      if(model.checkIn){
        const copy={'offline':'Noon check-in: computer offline. Schoolwork may not have synced.','tracking':'Noon check-in: lesson tracking needs checking. This does not prove your child was inactive.','little-activity':'Noon check-in: less than 15 minutes of required school activity reported.','paused':'Noon check-in: no required school activity reported in the past hour.'};
        card.append(node('p','cloud-abeka-refresh-note',copy[model.checkIn.reason]||'Noon check-in: review today’s progress.'));
      }
      const actions=node('div','cloud-monitor-actions'),primary=node('div','cloud-monitor-actions monitor-primary-actions');
      top.after(primary);
      const shot=button('Snap Screen','camera',el=>run(el,async()=>{if(!canScreenshot(student.id)){el.dataset.requiresDevice='false';throw Error('The child app must be online. Refresh to check its connection.');}await mutate('request-screenshot',{studentId:student.id});navigate('screenshots');},{pending:'Requesting a screenshot from '+student.name+'…',title:'Screenshot requested for '+student.name,detail:'Opening Screenshots. The image appears when the child app sends it.'}),'monitor-control monitor-control--screenshot');notices.bind(shot,student.id+':screenshot');shot.disabled=!canScreenshot(student.id);shot.dataset.requiresDevice=String(!shot.disabled);shot.dataset.cloudMutation='true';shot.title=shot.disabled?'Open the child app, then refresh to check its connection.':'Capture the child’s BodeeGuard screen';actions.append(shot);notices.mount(actions,student.id+':screenshot');
      for(const args of mediaTypes)actions.append(mediaControl(model,...args));
      actions.append(gameControl(model));
      if(mediaTypes.some(([kind])=>model.media[kind].unlocked)){
        const lockMedia=button('Lock Media','lock-keyhole',el=>run(el,async()=>{
          await Promise.all(mediaTypes.filter(([kind])=>model.media[kind].unlocked).map(([kind])=>mutate('media',{path:`/api/${kind==='audiobook'?'audiobooks':kind}/quick-control`,method:'POST',requestId:crypto.randomUUID(),body:{student_id:student.id,operation:'override',unlocked:false}})));
        },{pending:'Restoring media rules for '+student.name+'…',title:'Media rules restored for '+student.name,detail:'Today’s bypasses were removed. The usual rules apply on the child app’s next sync.'}),'monitor-control monitor-control--lock-media');
        notices.bind(lockMedia,student.id+':media-rules');lockMedia.title='Remove today’s media bypasses and restore your usual rules.';lockMedia.dataset.cloudMutation='true';lockMedia.dataset.cloudIndependent='true';actions.append(lockMedia);notices.mount(actions,student.id+':media-rules');
      }
      const pair=node('div','monitor-student-actions');
      const pause=button(device?.locked?'Unlock computer':'Lock computer',device?.locked?'lock-open':'lock-keyhole',el=>run(el,()=>mutate('set-school-pause',{deviceId:device.id,locked:!device.locked}),{pending:(device?.locked?'Unlocking ':'Locking ')+student.name+'’s computer…',title:(device?.locked?'Unlock':'Lock')+' requested for '+student.name,detail:'Saved to your family account. The child app will apply it on its next sync.'}),'monitor-student-action monitor-student-action--lock');notices.bind(pause,student.id+':computer-lock');pause.disabled=!device;pause.dataset.requiresDevice=String(!!device);pause.dataset.cloudMutation='true';pause.dataset.cloudIndependent='true';
      pair.append(pause,button('Message','send',()=>openMessages(student.id),'monitor-student-action monitor-student-action--message'));actions.append(pair);notices.mount(actions,student.id+':computer-lock');card.append(actions);
      const close=button('Close BodeeGuard','power',el=>run(el,()=>mutate('computer-command',{kind:'close',deviceId:device.id,revision:device.revision,requestId:crypto.randomUUID()}),{pending:'Sending a close request to '+student.name+'…',title:'Close request saved for '+student.name,detail:'The child app has not confirmed it closed. If BodeeGuard remains open after two minutes, refresh the dashboard and try again.',prominent:true}),'monitor-control monitor-control--close');
      notices.bind(close,student.id+':close');
      const parts=String(device?.app_version||'').split('.').map(Number),supportsClose=parts.length===3&&parts.every(Number.isInteger)&&(parts[0]>1||parts[0]===1&&(parts[1]>2||parts[1]===2&&parts[2]>=201));
      close.disabled=!supportsClose||!model.online;close.dataset.requiresDevice=String(supportsClose&&model.online);close.dataset.cloudMutation='true';
      close.title=!device?'Connect a computer first.':!supportsClose?'Available after this computer updates to 1.2.201.':'Exit to Windows. BodeeGuard stays closed until opened again.';
      const sleep=button('Sleep computer','moon',el=>run(el,()=>mutate('computer-command',{kind:'sleep',deviceId:device.id,revision:device.revision,requestId:crypto.randomUUID()}),{pending:'Sending a sleep request to '+student.name+'…',title:'Sleep requested for '+student.name,detail:'The request expires in two minutes. BodeeGuard stays open for when the computer wakes.'}),'monitor-control monitor-control--sleep');
      const supportsSleep=parts.length===3&&parts.every(Number.isSafeInteger)&&(parts[0]>1||parts[0]===1&&(parts[1]>2||parts[1]===2&&parts[2]>=265));
      notices.bind(sleep,student.id+':sleep');sleep.disabled=!supportsSleep||!model.online;sleep.dataset.requiresDevice=String(supportsSleep&&model.online);sleep.dataset.cloudMutation='true';
      sleep.title=!device?'Connect a computer first.':!supportsSleep?'Available after this computer updates to 1.2.265.':'Put Windows to sleep. BodeeGuard and open work remain ready when it wakes.';
      const power=node('div','monitor-power-actions');power.append(close,sleep);primary.append(button('Quick Unlock…','key-round',()=>openQuickDialog(student.id),'monitor-quick-unlock'),power);notices.mount(primary,student.id+':close');notices.mount(primary,student.id+':sleep');
      if(device&&model.online&&!supportsSleep)primary.append(node('small','monitor-control-note','Remote sleep needs child app 1.2.265 or newer.'));
      if(device&&!supportsClose)primary.append(node('small','monitor-control-note','Remote close needs the latest child app.'));
      if(!device){const connect=button('Connect a computer','laptop',()=>navigate('settings'),'monitor-connect-link');card.append(connect);}
      if(!model.online)card.append(node('p','monitor-offline-note',model.connection==='Connection not checked'?'Connection status is unavailable. Saved unlocks will apply when this computer reconnects.':'Unlocks and time changes can be saved now. This computer will receive them when it reconnects.'));
      mobile()?.decorateCard(card,student.id,model);
      for(const control of card.querySelectorAll('.cloud-monitor-actions button, .cloud-mobile-only button')){
        control.dataset.requiresDevice=String(control.dataset.requiresDevice!=='false');
        control.disabled=control.dataset.requiresDevice==='false';control.dataset.cloudMutation='true';
      }
      grid.append(card);
    }
    if(!models.length)grid.append(node('p','cloud-panel','Add your children in Students to see them here.'));
    for(const {studentId,kind} of openMenus){
      const card=[...grid.children].find(item=>item.dataset.studentId===studentId);
      const detail=[...(card?.querySelectorAll('.monitor-media-action')||[])].find(item=>item.dataset.media===kind)?.querySelector('details');
      if(detail)detail.open=true;
    }
    if(quickDialog.open){const model=models.find(item=>item.student.id===quickStudentId);if(model)renderQuickDialog(model);else quickDialog.close();}
    if (progressDialog.open) {
      const model = models.find(item => item.student.id === progressStudentId);
      if (model) renderProgress(model);
      else progressDialog.close();
    }
    notices.render();window.lucide?.createIcons();
    if(connected.length){
      const nextExpiry=Math.min(...connected.map(connectionExpiresAt))-now;
      connectionExpiry=setTimeout(()=>{render();setControls();},Math.max(0,nextExpiry)+20);
    }
    const expires=Date.parse(snapshot.screenshotAvailability?.checkedAt)+75000-Date.now();
    if(expires>0)screenshotExpiry=setTimeout(()=>{grid.querySelectorAll('.monitor-control--screenshot').forEach(control=>{control.disabled=true;control.dataset.requiresDevice='false';control.title='Refresh to check the child app’s connection.';});},expires+20);
  }
  return {render,connectionNow};
}
