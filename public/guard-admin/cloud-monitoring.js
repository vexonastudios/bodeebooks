import { setupAbekaParent } from './cloud-abeka-parent.js?v=20261125-report-locks';
import { parentActionFeedback } from './cloud-action-feedback.js';
import { connectionState, abekaCourseLabel, abekaCourseStatus, abekaRefreshMessage } from './cloud-workspace-model.js?v=20261227-overview';
import { studentAvatar, studentPhotoShortcut } from './cloud-student-profile.js?v=20261007-avatar1';
import { mediaTypes, monitoringChildren, monitoringOverview, quickUnlockChoices } from './cloud-monitoring-model.js';
export { monitoringChildren };

const seconds = value => Math.max(0, Math.floor(Number(value) || 0));
export function clockTime(value) {
  if (value == null) return '—';
  const n=seconds(value);return `${Math.floor(n/3600)}:${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
}
const duration = value => value < 60 ? '<1m' : value < 3600 ? `${Math.floor(value/60)}m` : `${Math.floor(value/3600)}h ${Math.floor(value/60)%60}m`;

function node(tag,className='',text=''){const el=document.createElement(tag);el.className=className;el.textContent=text;return el;}
function icon(name){const el=node('i');el.dataset.lucide=/^[a-z][a-z0-9-]*$/.test(name)?name:'book-open';el.setAttribute('aria-hidden','true');return el;}
function button(label,glyph,callback,className='monitor-control'){
  const el=node('button',className);el.type='button';el.append(icon(glyph),node('span','',label));el.onclick=()=>{if(!el.disabled)callback(el);};return el;
}
function goalSummary(model) {
  return model.required ? `${model.done} of ${model.required} required activities complete` : 'No goals listed today';
}
function ring(model, openProgress){
  const box = node('button', 'monitor-completion-ring');
  box.type = 'button';
  box.title = 'View today’s progress';
  box.setAttribute('aria-haspopup', 'dialog');
  box.setAttribute('aria-label', `View progress for ${model.student.name}. ${goalSummary(model)}.`);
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
  box.append(svg,node('span','ring-label',model.required ? `${model.done}/${model.required}` : 'None'));return box;
}
// Status follows the computer that received the request. A policy receipt
// or a disconnected computer does not establish that the app exited.
export function closeFeedback(device, now) {
  const status = device?.connection?.closeStatus;
  const expiry = Date.parse(status?.expiresAt);
  if (!Number.isFinite(expiry) || !Number.isFinite(now) || now - expiry > 1800000) return null;
  const active = now < expiry;
  const retry = 'Check that the computer is online, then try Close again.';
  const local = 'Save work, then press Ctrl+Alt+Q on the PC and enter your parent password.';
  const messages = {
    expired: 'The computer treated this request as expired. Check for a BodeeGuard update. ' + local,
    recheck: 'The computer could not confirm the request time. ' + retry,
    repair: 'Windows protection needs repair. ' + local,
    policy: 'The computer could not verify this request. ' + retry,
    device: 'This request did not match the paired computer. Check the selected computer before retrying.',
    stale: 'The computer has newer rules. Refresh and send a new Close request.',
    rejected: 'Windows protection rejected the request. ' + retry,
    service: 'Windows protection did not respond. ' + local,
    busy: 'Windows protection was busy. ' + retry,
    interrupted: 'The app stopped while closing. Check the computer and any unsaved work.',
    'save-dialog': 'Answer the save question on the computer before closing.',
    waiting: 'The app was still finishing its shutdown. Check the computer for unsaved work.',
    unknown: 'The app reported a problem closing. ' + local
  };
  const { reason } = status;
  const time = new Date(expiry - 120000).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  if (!reason) {
    if (active || status.received) return null;
    return { title:'Close unconfirmed · '+time, detail:'No receipt arrived within two minutes. If the app is still open, '+retry.toLowerCase(), waiting:false };
  }
  const waiting = reason==='save-dialog' || reason==='waiting' || (active && ['service','busy'].includes(reason));
  const title = waiting ? 'Close delayed' : reason==='interrupted' ? 'Close interrupted' : 'Close failed';
  return { title:title+' · '+time, detail:Object.hasOwn(messages,reason)?messages[reason]:messages.unknown, waiting };
}

// Only applyConnectionStatus and the local expiry timers can request a
// connection-only render. The checkedAt heartbeat itself is not displayed.
// Compare the values the card uses, including time-dependent labels.
function cardStatus(model, now, screenshots) {
  const last = model.portalChecks.length ? Math.min(...model.portalChecks.map(Date.parse)) : NaN;
  return {
    deviceId: model.device?.id,
    connection: model.connection,
    subjectId: model.current?.id,
    screenshot: model.online && screenshots.has(model.student.id),
    close: closeFeedback(model.device, now),
    checked: Number.isFinite(last) && last <= now + 60000 ? last : null,
    stale: now - last > 20 * 60000,
  };
}

function showCloseFeedback(parent, feedback) {
  if (!feedback) return;
  const box=node('div','cloud-action-inline cloud-close-result');
  box.dataset.state=feedback.waiting?'pending':'error';
  box.setAttribute('role','status');
  const copy=node('div');
  copy.append(node('strong','',feedback.title),node('p','',feedback.detail));
  box.append(icon(feedback.waiting?'clock':'circle-alert'),copy);
  parent.append(box);
}

export function setupMonitoring({getSnapshot,mutate,checkClose=()=>{},navigate,openMessages,editProfilePhoto,mobile,decorateChoreCard,setControls=()=>{}}){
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
  let quickStudentId = null;
  function screenshotStudents(snapshot) {
    const state = snapshot?.screenshotAvailability;
    const age = Date.now() - Date.parse(state?.checkedAt);
    if (state?.known !== true || !Array.isArray(state.availableStudentIds) || !Number.isFinite(age) || age >= 75000) return new Set();
    return new Set(state.availableStudentIds);
  }
  // Always recheck the live snapshot when the parent acts, even just before an expiry timer runs.
  function canScreenshot(studentId) {
    const snapshot = getSnapshot();
    const now = connectionNow();
    return screenshotStudents(snapshot).has(studentId) && snapshot.devices.some(device =>
      device.student_id === studentId && connectionState(device, now) === 'Connected');
  }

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
    progressSummary.textContent = goalSummary(model);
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
    window.lucide?.createIcons({ root: progressDialog });
  }

  function openProgress(model) {
    progressStudentId = model.student.id;
    progressLessons.open = false;
    renderProgress(model);
    progressDialog.showModal();
    progressBody.scrollTop = 0;
    progressClose.focus();
  }

  const quickDialog=node('dialog','cloud-quick-dialog');quickDialog.id='cloud-quick-unlock-dialog';quickDialog.setAttribute('aria-labelledby','cloud-quick-unlock-title');
  document.getElementById('admin-dashboard').append(quickDialog);
  quickDialog.addEventListener('close',()=>{if(!quickDialog.open)quickStudentId=null;});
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
    const main=button(unlocked?`${label} unlocked`:`Unlock ${label}`,unlocked?'lock-open':glyph,
      el=>run(el,()=>change({operation:'override',unlocked:!unlocked}),{pending:(unlocked?'Restoring '+label.toLowerCase()+' rules':'Unlocking '+label.toLowerCase())+' for '+child+'…',title:unlocked?label+' rules restored for '+child:label+' unlocked for '+child,detail:unlocked?'Saved. School and schedule requirements apply again on the child app’s next sync.':'Saved for today. Daily time limits still apply. The child app receives the change on its next sync.',errorTitle:'Could not confirm '+label.toLowerCase()+' access for '+child}),'monitor-media-main');
    notices.bind(main,key);main.dataset.cloudMutation='true';main.dataset.cloudIndependent='true';main.title=unlocked?'Restore the usual school and schedule requirements':'Bypass school and schedule requirements for today. The daily time limit still applies.';
    const menu=node('details','monitor-media-time-menu'),summary=node('summary');summary.append(icon('plus'), 'Time');summary.setAttribute('aria-label',`Add ${label.toLowerCase()} time for ${model.student.name}`);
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
    const menu=node('details','monitor-media-time-menu'),summary=node('summary');summary.append(icon('plus'), 'Time');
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
  function renderQuickDialog(model){
    const priorStatus=quickDialog.querySelector('.cloud-quick-status')?.textContent||'';
    quickDialog.replaceChildren();
    const shell=node('div','cloud-quick-dialog-shell'),head=node('header','cloud-quick-dialog-header');
    const heading=node('div');heading.append(node('h2','','Quick Unlock · '+model.student.name),
      node('p','','Tap as many activities as you need. Each saves separately for today; daily limits still apply.'));
    heading.querySelector('h2').id='cloud-quick-unlock-title';
    const close=button('Close','x',()=>quickDialog.close(),'cloud-quick-close');close.setAttribute('aria-label','Close Quick Unlock');
    head.append(heading,close);
    const choices=node('div','cloud-quick-dialog-choices');
    const quick = model.student.quick_unlock;
    const today = getSnapshot().activityDate;
    const unlockedIds = new Set(today && quick?.date === today && Array.isArray(quick.subjectIds) ? quick.subjectIds : []);
    for(const subject of quickUnlockChoices(model.goals)){
      const unlocked = subject.hostedGames ? model.hostedUnlocked : subject.familyGames ? model.gamesUnlocked
        : subject.subjectIds.every(id => unlockedIds.has(id));
      const key=model.student.id+':quick:'+(subject.hostedGames?'hosted-games':subject.familyGames?'games':subject.subjectIds.slice().sort().join(',')),item=node('div','cloud-quick-item');
      const choice=button(subject.label,unlocked?'circle-check':subject.icon,el=>subject.familyGames?saveGameUnlock(el,model):run(el,async()=>{
        await mutate('computer-command',{...(subject.hostedGames?{kind:'hosted-game-unlock'}:{kind:'quick-unlock',subjectId:subject.id}),studentId:model.student.id,unlocked:!unlocked});
      },{pending:'Saving '+subject.label+' for '+model.student.name+'…',title:subject.label+(unlocked?' rules restored':' unlocked for today'),detail:'Saved for '+model.student.name+'. Applies on the child app’s next sync.',errorTitle:'Could not confirm '+subject.label}),
      `cloud-quick-choice${unlocked?' is-unlocked':''}`);
      notices.bind(choice,key);choice.dataset.cloudIndependent='true';choice.dataset.actionKeepLabel='true';
      choice.style.setProperty('--quick-color',subject.color);
      choice.style.setProperty('--quick-accent',subject.accent);
      choice.setAttribute('aria-pressed',String(unlocked));choice.dataset.cloudMutation='true';
      choice.append(node('small','',subject.familyGames||subject.hostedGames?(unlocked?'Restore usual rules':'Unlock today'):(unlocked?'Unlocked today':'Tap to unlock')));item.append(choice);notices.mount(item,key);choices.append(item);
    }
    choices.append(node('p','cloud-quick-empty','Unlock each game area separately until midnight in your school time zone. Your Daily Plan stays the same. Chores and computer locks still apply.'));
    const foot=node('footer','cloud-quick-dialog-footer'),status=node('p','cloud-quick-status',priorStatus),done=button('Done','check',()=>quickDialog.close(),'btn btn-secondary');
    status.setAttribute('role','status');foot.append(status,done);shell.append(head,choices,foot);quickDialog.append(shell);
    window.lucide?.createIcons({ root: quickDialog });
    notices.render();
  }
  function openQuickDialog(model) {
    quickStudentId = model.student.id;
    renderQuickDialog(model);
    if (!quickDialog.open) quickDialog.showModal();
  }
  function appendProfile(card, model) {
    const { student, device } = model;
    const top = node('div', 'monitor-card-top'),
      identity = node('div', 'monitor-card-identity'),
      avatar = editProfilePhoto
        ? studentPhotoShortcut(student, () => editProfilePhoto(student))
        : studentAvatar(student, 'monitor-avatar');
    avatar.style.setProperty('--child-color', model.color);
    const names = node('div', 'monitor-name-status');
    names.append(
      node('h2', 'monitor-name', student.name),
      node(
        'p',
        `monitor-status-badge ${model.online ? 'active' : 'idle'}`,
        !model.online
          ? model.connection
          : device.locked
            ? 'Computer locked'
            : model.current?.title || 'BodeeGuard connected',
      ),
    );
    identity.append(avatar, names);
    const goals = node('div', 'monitor-goal-summary');
    goals.append(node('span', '', 'Goals'), ring(model, openProgress));
    top.append(identity, goals);
    card.append(top);
    return top;
  }

  function appendActivity(card, model) {
    const clocks = node('div', 'monitor-timer-row');
    for (const [label, time, cls] of [
      ['Subject time today', model.total, ''],
      ['Current subject', model.currentSeconds, ' monitor-timer-current'],
    ]) {
      const box = node('div', 'monitor-timer-box');
      box.append(
        node('span', 'monitor-timer-label', label),
        node('span', 'monitor-timer-value' + cls, clockTime(time)),
      );
      clocks.append(box);
    }
    clocks.title =
      'Time reported by the child app, separate from verified lesson completion. Abeka playback-only timing requires the updated child app; older totals cannot distinguish idle time.';
    card.append(clocks);
    const activity = node('div', 'monitor-activity-section'),
      head = node('div', 'monitor-activity-heading');
    head.append(node('span', '', 'Activity today'), node('span', '', 'Time spent'));
    activity.append(head);
    const list = node('div', 'monitor-activity-list');
    for (const item of model.activity) {
      const row = node('div', 'monitor-activity-row');
      row.append(icon(item.icon), node('span', 'monitor-activity-name', item.label));
      if (item.complete) row.append(node('span', 'monitor-activity-done', '✓'));
      row.append(node('span', 'monitor-activity-time', duration(item.seconds)));
      list.append(row);
    }
    if (!model.activity.length) list.append(node('p', 'monitor-activity-empty', 'No activity received today.'));
    activity.append(list);
    card.append(activity);
  }

  function appendLessons(card, model, status, timeZone) {
    if (model.courses.length) {
      const lessons = node('div', 'cloud-abeka-courses');
      lessons.setAttribute('aria-label', "Today's Abeka lessons");
      for (const course of model.courses) {
        const state = abekaCourseStatus(course),
          label = abekaCourseLabel(course) + (state === 'upcoming' ? ' · Upcoming' : '');
        const chip = node(
          'span',
          `cloud-abeka-course ${state}`,
          `${state === 'complete' ? '✓' : state === 'refresh-needed' ? '?' : state === 'upcoming' ? '›' : '○'} ${label}`,
        );
        chip.setAttribute(
          'aria-label',
          `${label}: ${state === 'complete' ? 'complete' : state === 'refresh-needed' ? 'waiting for lesson refresh' : state === 'upcoming' ? 'upcoming, not required today' : 'incomplete'}`,
        );
        if (state === 'upcoming')
          chip.title = `${course.courseName} comes after Lesson ${course.schoolLesson}, which most completed classes report today. It does not block today's school completion.`;
        lessons.append(chip);
      }
      card.append(lessons);
      if (model.courses.some((course) => abekaCourseStatus(course) === 'refresh-needed'))
        card.append(node('p', 'cloud-abeka-refresh-note', abekaRefreshMessage));
      const last = status.checked;
      const checked = last !== null;
      const note = node(
        'p',
        'cloud-abeka-refresh-note',
        checked
          ? 'Abeka lessons checked ' +
              new Intl.DateTimeFormat('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                timeZone: timeZone || 'America/Chicago',
              }).format(last) +
              (status.stale ? ' · Results may have changed.' : '')
          : 'Waiting for a current Abeka lesson check. Time alone does not confirm completed lessons.',
      );
      card.append(note);
    }
    if (model.checkIn) {
      const copy = {
        offline: 'Noon check-in: computer offline. Schoolwork may not have synced.',
        tracking: 'Noon check-in: lesson tracking needs checking. This does not prove your child was inactive.',
        'little-activity': 'Noon check-in: less than 15 minutes of required school activity reported.',
        paused: 'Noon check-in: no required school activity reported in the past hour.',
      };
      card.append(
        node(
          'p',
          'cloud-abeka-refresh-note',
          copy[model.checkIn.reason] || 'Noon check-in: review today’s progress.',
        ),
      );
    }
  }

  function appendFamilyControls(card, model, status) {
    const { student, device } = model;
    const actions = node('div', 'cloud-monitor-actions');
    const shot = button(
      'Take screenshot',
      'camera',
      (el) =>
        run(
          el,
          async () => {
            if (!canScreenshot(student.id)) {
              el.dataset.requiresDevice = 'false';
              throw Error('The child app must be online. Refresh to check its connection.');
            }
            await mutate('request-screenshot', { studentId: student.id });
            navigate('screenshots');
          },
          {
            pending: 'Requesting a screenshot from ' + student.name + '…',
            title: 'Screenshot requested for ' + student.name,
            detail: 'Opening Screenshots. The image appears when the child app sends it.',
          },
        ),
      'monitor-control monitor-control--screenshot',
    );
    notices.bind(shot, student.id + ':screenshot');
    shot.disabled = !status.screenshot;
    shot.dataset.requiresDevice = String(!shot.disabled);
    shot.dataset.cloudMutation = 'true';
    shot.title = shot.disabled
      ? 'Open the child app, then refresh to check its connection.'
      : 'Capture the child’s BodeeGuard screen';
    actions.append(shot);
    notices.mount(actions, student.id + ':screenshot');
    for (const args of mediaTypes) actions.append(mediaControl(model, ...args));
    actions.append(gameControl(model));
    if (mediaTypes.some(([kind]) => model.media[kind].unlocked)) {
      const lockMedia = button(
        'Lock Media',
        'lock-keyhole',
        (el) =>
          run(
            el,
            async () => {
              await Promise.all(
                mediaTypes
                  .filter(([kind]) => model.media[kind].unlocked)
                  .map(([kind]) =>
                    mutate('media', {
                      path: `/api/${kind === 'audiobook' ? 'audiobooks' : kind}/quick-control`,
                      method: 'POST',
                      requestId: crypto.randomUUID(),
                      body: { student_id: student.id, operation: 'override', unlocked: false },
                    }),
                  ),
              );
            },
            {
              pending: 'Restoring media rules for ' + student.name + '…',
              title: 'Media rules restored for ' + student.name,
              detail: 'Today’s bypasses were removed. The usual rules apply on the child app’s next sync.',
            },
          ),
        'monitor-control monitor-control--lock-media',
      );
      notices.bind(lockMedia, student.id + ':media-rules');
      lockMedia.title = 'Remove today’s media bypasses and restore your usual rules.';
      lockMedia.dataset.cloudMutation = 'true';
      lockMedia.dataset.cloudIndependent = 'true';
      actions.append(lockMedia);
      notices.mount(actions, student.id + ':media-rules');
    }
    const pair = node('div', 'monitor-student-actions');
    const pause = button(
      device?.locked ? 'Unlock computer' : 'Lock computer',
      device?.locked ? 'lock-open' : 'lock-keyhole',
      (el) =>
        run(el, () => mutate('set-school-pause', { deviceId: device.id, locked: !device.locked }), {
          pending: (device?.locked ? 'Unlocking ' : 'Locking ') + student.name + '’s computer…',
          title: (device?.locked ? 'Unlock' : 'Lock') + ' requested for ' + student.name,
          detail: 'Saved to your family account. The child app will apply it on its next sync.',
        }),
      'monitor-student-action monitor-student-action--lock',
    );
    notices.bind(pause, student.id + ':computer-lock');
    pause.disabled = !device;
    pause.dataset.requiresDevice = String(!!device);
    pause.dataset.cloudMutation = 'true';
    pause.dataset.cloudIndependent = 'true';
    pair.append(
      pause,
      button(
        'Message',
        'send',
        () => openMessages(student.id),
        'monitor-student-action monitor-student-action--message',
      ),
    );
    actions.append(pair);
    notices.mount(actions, student.id + ':computer-lock');
    card.append(actions);
  }

  function powerControls(model, status) {
    const { student, device } = model;
    const primary = node('div', 'cloud-monitor-actions monitor-primary-actions');
    const close = button(
      'Close BodeeGuard',
      'power',
      (el) =>
        run(
          el,
          async () => {
            await mutate('computer-command', {
              kind: 'close',
              deviceId: device.id,
              revision: device.revision,
              requestId: crypto.randomUUID(),
            });
            checkClose();
          },
          {
            pending: 'Sending a close request to ' + student.name + '…',
            title: 'Close request saved for ' + student.name,
            detail: 'Waiting for the computer. Any reported problem will appear below Close BodeeGuard.',
            prominent: true,
          },
        ),
      'monitor-control monitor-control--close',
    );
    notices.bind(close, student.id + ':close');
    const parts = String(device?.app_version || '')
        .split('.')
        .map(Number),
      supportsClose =
        parts.length === 3 &&
        parts.every(Number.isInteger) &&
        (parts[0] > 1 || (parts[0] === 1 && (parts[1] > 2 || (parts[1] === 2 && parts[2] >= 201))));
    close.disabled = !supportsClose || !model.online;
    close.dataset.requiresDevice = String(supportsClose && model.online);
    close.dataset.cloudMutation = 'true';
    close.title = !device
      ? 'Connect a computer first.'
      : !supportsClose
        ? 'Available after this computer updates to 1.2.201.'
        : 'Exit to Windows. BodeeGuard stays closed until opened again.';
    const sleep = button(
      'Sleep computer',
      'moon',
      (el) =>
        run(
          el,
          () =>
            mutate('computer-command', {
              kind: 'sleep',
              deviceId: device.id,
              revision: device.revision,
              requestId: crypto.randomUUID(),
            }),
          {
            pending: 'Sending a sleep request to ' + student.name + '…',
            title: 'Sleep requested for ' + student.name,
            detail: 'The request expires in two minutes. BodeeGuard stays open for when the computer wakes.',
          },
        ),
      'monitor-control monitor-control--sleep',
    );
    const supportsSleep =
      parts.length === 3 &&
      parts.every(Number.isSafeInteger) &&
      (parts[0] > 1 || (parts[0] === 1 && (parts[1] > 2 || (parts[1] === 2 && parts[2] >= 265))));
    notices.bind(sleep, student.id + ':sleep');
    sleep.disabled = !supportsSleep || !model.online;
    sleep.dataset.requiresDevice = String(supportsSleep && model.online);
    sleep.dataset.cloudMutation = 'true';
    sleep.title = !device
      ? 'Connect a computer first.'
      : !supportsSleep
        ? 'Available after this computer updates to 1.2.265.'
        : 'Put Windows to sleep. BodeeGuard and open work remain ready when it wakes.';
    const power = node('div', 'monitor-power-actions');
    power.append(close, sleep);
    primary.append(
      button('Quick Unlock', 'key-round', () => openQuickDialog(model), 'monitor-quick-unlock'),
      power,
    );
    notices.mount(primary, student.id + ':close');
    notices.mount(primary, student.id + ':sleep');
    showCloseFeedback(primary, status.close);
    if (device && model.online && !supportsSleep)
      primary.append(node('small', 'monitor-control-note', 'Remote sleep needs child app 1.2.265 or newer.'));
    if (device && !supportsClose)
      primary.append(node('small', 'monitor-control-note', 'Remote close needs the latest child app.'));
    return primary;
  }

  function buildCard(model, snapshot, status) {
    const { student, device } = model;
    const card = node(
      'article',
      `monitor-card cloud-monitor-card ${model.online ? 'monitor-card--active' : 'monitor-card--idle'}`,
    );
    card.dataset.studentId = student.id;
    const top = appendProfile(card, model);
    appendActivity(card, model);
    appendLessons(card, model, status, snapshot.activityTimeZone);
    appendFamilyControls(card, model, status);
    top.after(powerControls(model, status));
    if (!device) {
      const connect = button(
        'Connect a computer',
        'laptop',
        () => navigate('settings'),
        'monitor-connect-link',
      );
      card.append(connect);
    }
    if (!model.online)
      card.append(
        node(
          'p',
          'monitor-offline-note',
          model.connection === 'Connection not checked'
            ? 'Connection status is unavailable. Saved unlocks will apply when this computer reconnects.'
            : 'Unlocks and time changes can be saved now. This computer will receive them when it reconnects.',
        ),
      );
    mobile()?.decorateCard(card, student.id, model);
    for (const control of card.querySelectorAll('.cloud-monitor-actions button, .cloud-mobile-only button')) {
      control.dataset.requiresDevice = String(control.dataset.requiresDevice !== 'false');
      control.disabled = control.dataset.requiresDevice === 'false';
      control.dataset.cloudMutation = 'true';
    }
    decorateChoreCard?.(card);
    return card;
  }

  // Keep only the current overview. A full snapshot, edit or assignment
  // change always rebuilds every card and replaces the action callbacks.
  let renderedSnapshot = null;
  let cards = new Map();
  let previousCounts = null;

  function renderStats(models, online, deviceCount) {
    const studying = models.filter((m) => m.online && m.current && !m.device.locked).length;
    const done = models.reduce((n, m) => n + m.done, 0);
    const required = models.reduce((n, m) => n + m.required, 0);
    const counts = [
      ['activity', studying, models.length, 'Studying'],
      ['laptop', online, deviceCount, 'Computers connected'],
      ['circle-check', done, required, 'Subject goals done'],
    ];
    const key = JSON.stringify(counts);
    if (key === previousCounts) return;
    stats.replaceChildren();
    for (const [glyph, value, total, label] of counts) {
      const stat = node('div', 'cc-stat');
      const copy = node('div', 'cc-stat-body');
      const count = node('span', 'cc-stat-value', String(value));
      count.append(node('span', 'cc-of', ' / ' + total));
      copy.append(count, node('span', 'cc-stat-label', label));
      stat.append(icon(glyph), copy);
      stats.append(stat);
    }
    window.lucide?.createIcons({ root: stats });
    previousCounts = key;
  }

  function renderHeader(snapshot) {
    abekaParent.render();
    updated.dateTime = snapshot.serverTime;
    updated.textContent =
      'Updated ' + new Date(snapshot.serverTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const devices = snapshot.devices || [];
    const allLocked = devices.length > 0 && devices.every((d) => d.locked);
    lockAll.replaceChildren(
      icon(allLocked ? 'lock-open' : 'lock-keyhole'),
      node('span', '', allLocked ? 'Unlock All Computers' : 'Lock All Computers'),
    );
    delete lockAll.dataset.actionLabel;
    lockAll.disabled = !devices.length;
    lockAll.dataset.requiresDevice = String(devices.length > 0);
    lockAll.title = devices.length
      ? 'Save a lock or unlock for every family computer, including those offline.'
      : 'Connect a child computer first.';
    window.lucide?.createIcons({ root: lockAll });
  }

  function restoreDialogs() {
    if (quickDialog.open) {
      const model = cards.get(quickStudentId)?.model;
      if (model) renderQuickDialog(model);
      else quickDialog.close();
    }
    if (progressDialog.open) {
      const model = cards.get(progressStudentId)?.model;
      if (model) renderProgress(model);
      else progressDialog.close();
    }
  }

  function scheduleExpiry(snapshot, nextExpiry, now) {
    function expire() {
      render({ connectionFrom: snapshot });
      setControls();
    }
    if (Number.isFinite(nextExpiry)) {
      connectionExpiry = setTimeout(expire, Math.max(0, nextExpiry - now) + 20);
    }
    const expires = Date.parse(snapshot.screenshotAvailability?.checkedAt) + 75000 - Date.now();
    if (expires > 0) screenshotExpiry = setTimeout(expire, expires + 20);
  }

  function render({ connectionFrom } = {}) {
    clearTimeout(screenshotExpiry);
    clearTimeout(connectionExpiry);
    const snapshot = getSnapshot();
    if (!snapshot) return;
    const now = connectionNow();
    const { models, online, nextExpiry } = monitoringOverview(snapshot, now);
    const screenshots = screenshotStudents(snapshot);
    const incremental =
      connectionFrom &&
      connectionFrom === renderedSnapshot &&
      models.length === cards.size &&
      models.length === grid.children.length &&
      models.every((model, i) => cards.get(model.student.id)?.card === grid.children[i]);
    renderedSnapshot = null;
    renderStats(models, online, snapshot.devices.length);
    if (!incremental) renderHeader(snapshot);

    const nextCards = new Map();
    const changed = [];
    for (const model of models) {
      const id = model.student.id;
      const status = cardStatus(model, now, screenshots);
      const key = JSON.stringify(status);
      const previous = cards.get(id);
      if (incremental && previous.key === key) {
        nextCards.set(id, previous);
        continue;
      }
      const card = buildCard(model, snapshot, status);
      // Match open menus by child and media type even after a full reorder.
      for (const menu of previous?.card.querySelectorAll('details[open]') || []) {
        const kind = menu.closest('[data-media]')?.dataset.media;
        if (!kind) continue;
        const match = [...card.querySelectorAll('.monitor-media-action')]
          .find((action) => action.dataset.media === kind)
          ?.querySelector('details');
        if (match) match.open = true;
      }
      nextCards.set(id, { card, model, key });
      if (incremental) previous.card.replaceWith(card);
      changed.push(card);
    }
    cards = nextCards;
    if (!incremental) {
      grid.replaceChildren(...changed);
      if (!models.length)
        grid.append(node('p', 'cloud-panel', 'Add your children in Students to see them here.'));
      restoreDialogs();
    }
    for (const root of incremental ? changed : [grid]) window.lucide?.createIcons({ root });
    if (!incremental || changed.length) notices.render();
    renderedSnapshot = snapshot;
    scheduleExpiry(snapshot, nextExpiry, now);
  }
  return {render,connectionNow};
}
