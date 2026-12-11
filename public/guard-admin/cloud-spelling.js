import { createSpellingPhotoTray } from './cloud-spelling-photos.js?v=20260910-prompt1';
import { createLearningRecipientPicker, createLearningAssignmentBatch } from './cloud-learning-assignment.js?v=20261005-multi1';
import { spellingReviewMarkup, bindSpellingReviews } from './cloud-spelling-review.js?v=20261023-daily1';
// Adapted from the original weekly-list editor and progress cards.
export function newAssignmentDates(value) {
  const fallback=new Date(),local=`${fallback.getFullYear()}-${String(fallback.getMonth()+1).padStart(2,'0')}-${String(fallback.getDate()).padStart(2,'0')}`;
  const start=/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value):local;
  const date=new Date(start+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+7);
  return{startDate:start,dueDate:`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`};
}
export function setupCloudSpelling({endpoint,getStudents=()=>[],getActivityDate=()=>''}){
const API = '/spelling-adapter';

let data = { students: [], lists: [], defaults: {} };
let editingId = null, editingWords = [];
let currentView = 'active';

const byId = id => document.getElementById(id);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
})[character]);

let loadingRequest=null;
let active=false,loading=false,offset=0,pending=null,scanGeneration=0,pendingScan=null,scanBusy=false,saving=false;
const recipients=createLearningRecipientPicker(byId('spelling-list-student'),{prefix:'spelling',onChange:count=>{if(!saving&&!pending){byId('spelling-list-save').textContent=editingId?'Save changes':count>1?'Assign to '+count+' children':'Save & assign';if(count&&byId('spelling-scan-status').textContent==='Choose at least one child.')notice('');}}});
function notice(message){byId('spelling-admin-status').textContent=message;byId('spelling-scan-status').textContent=message;}
async function send(action,input={}){const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...input})});const value=await response.json();if(!response.ok){const error=new Error(value.error||'Spelling could not connect.');error.status=response.status;throw error;}return value;}
async function request(route,options={}){
  if(!options.method)return send('list-spelling',{offset});
  const fingerprint=JSON.stringify([route,options.method,options.body||'']);
  if(saving)throw Error('This Spelling change is already saving.');
  if(pending&&pending.fingerprint!==fingerprint)throw new Error('A previous Spelling change is awaiting confirmation. Use Retry saved change.');
  if(!pending){const value=options.body?JSON.parse(options.body):{},coach=route.includes('/admin/coach/');let command;
    if(route.includes('/school-result/')){const listId=decodeURIComponent(route.split('/').at(-1)),list=data.lists.find(item=>item.id===listId);if(!list)throw Error('Refresh this spelling list.');command={...value,kind:'school-result',studentId:list.student_id,listId};}
    else if(coach){const student=data.students.find(child=>child.id===decodeURIComponent(route.split('/').at(-1)));if(!student)throw new Error('Refresh the selected child.');command={kind:'settings',studentId:student.id,revision:student.coach_revision,enabled:value.enabled};}
    else {const listId=options.method==='POST'?crypto.randomUUID():decodeURIComponent(route.split('/').at(-1)),old=data.lists.find(list=>list.id===listId),archive=options.method==='DELETE';if(!old&&options.method!=='POST')throw new Error('Refresh the selected list.');const words=archive?old.words:value.words.map(word=>editingWords.find(item=>item.word.toLocaleLowerCase()===word.toLocaleLowerCase())||{word});command={kind:'list',studentId:archive?old.student_id:value.student_id,listId,revision:old?.revision||0,title:archive?old.title:value.title,weekStart:archive?old.week_start:value.week_start,testDate:archive?old.test_date:value.test_date,practiceOnly:archive?old.practice_only:value.practice_only,status:archive?'archived':value.status,words};}
    const ids=options.method==='POST'&&command.kind==='list'?recipients.ids():[command.studentId];
    if(!ids.length)throw Error('Choose at least one child.');
    pending={fingerprint,batch:createLearningAssignmentBatch(ids.map(studentId=>({name:data.students.find(child=>child.id===studentId)?.name||'child',command:{...command,studentId,id:crypto.randomUUID(),...(options.method==='POST'?{listId:crypto.randomUUID(),revision:0}:{})}})))};
  }
  return runPending();
}
async function runPending(){
  if(!pending||saving)return;saving=true;scanControls(scanBusy);retry.disabled=retryModal.disabled=true;
  try{const result=await pending.batch.run(command=>send('spelling-command',command),notice);pending=null;retry.hidden=retryModal.hidden=true;return result;}
  catch(error){const batch=pending.batch;error.message=batch.summary()+' '+error.message+(error.status>=400&&error.status<500&&error.status!==429?'':' Keep this editor open and retry the remaining assignments.');
    if(error.status>=400&&error.status<500&&error.status!==429){if(!editingId)recipients.retain(batch.remainingIds());pending=null;}retry.hidden=retryModal.hidden=!pending;throw error;}
  finally{saving=false;retry.disabled=retryModal.disabled=false;scanControls(scanBusy);}
}

function dateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return 'Not set';
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(year, month - 1, day, 12));
}

function modeLabel(mode) {
  if (mode === 'learn') return 'Learn';
  if (mode === 'test') return 'Practice pre-test';
  return 'Practice';
}

function sessionDateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
  const today=data.date;
  return value === today ? 'today' : `on ${dateLabel(value)}`;
}

function renderCompletedSession(session) {
  if (!session) return '';
  const total = Number(session.total_words) || 0;
  const firstTry = Number(session.first_try_correct) || 0;
  const missedFirstTry = Math.max(0, total - firstTry);
  const eventual = Number(session.eventual_correct) || 0;
  return `<div class="spelling-session-status is-complete">
    <strong>✓ ${escapeHtml(modeLabel(session.mode))} completed ${escapeHtml(sessionDateLabel(session.completed_date || session.session_date))}</strong>
    <span>${session.daily_review ? `${session.independent}/${total} remembered without help · ${session.relearned} recalled after teaching · ${session.deferred} unheard words saved for later` : session.guided_practice ? `${Number(session.unaided_first_try)||0}/${total} spelled from memory on the first try · Guided practice includes copying and letter hints` : `${firstTry}/${total} right first try · ${missedFirstTry} missed first try · ${eventual}/${total} eventually correct`}</span>
  </div>`;
}

function renderActiveSession(session) {
  const total = Number(session.total_words) || 0;
  const attempted = Number(session.words_attempted) || 0;
  const corrected = Number(session.eventual_correct_so_far) || 0;
  const firstTry = Number(session.first_try_correct_so_far) || 0;
  const missedFirstTry = Number(session.missed_first_try_so_far) || 0;
  return `<div class="spelling-session-status is-progress">
    <strong>⏳ ${escapeHtml(modeLabel(session.mode))} not finished</strong>
    <span>${session.list?.adaptive_version===3 ? `${attempted}/${total} word checks done · ${firstTry} remembered without hints · extra retries are optional` : `${corrected}/${total} words completed · ${attempted}/${total} attempted · ${firstTry} right first try · ${missedFirstTry} missed first try`}</span>
  </div>`;
}

function countWords() {
  const count = byId('spelling-list-words').value.split(/[\r\n,;]+/).map(word => word.trim()).filter(Boolean).length;
  byId('spelling-word-count').textContent = `${count} word${count === 1 ? '' : 's'}`;
  renderTeachingHints();
}
function listWords(){return byId('spelling-list-words').value.split(/[\r\n,;]+/).map(word=>word.trim()).filter(Boolean);}
const hintKey=word=>String(word).normalize('NFKC').toLocaleLowerCase('en-US');
function renderTeachingHints(){
  const words=listWords(),prior=new Map(editingWords.map(item=>[hintKey(item.word),item]));
  editingWords=words.map(word=>({...prior.get(hintKey(word)),word}));
  const hasHints=editingWords.some(item=>item.teaching_hint||item.pattern);
  teachingEditor.hidden=!hasHints;
  if(!hasHints){teachingRows.replaceChildren();return;}
  teachingRows.replaceChildren(...editingWords.map(item=>{
    const row=document.createElement('div');row.className='spelling-teaching-row';
    const title=document.createElement('strong');title.textContent=item.word;
    const hint=document.createElement('textarea');hint.rows=2;hint.maxLength=240;hint.value=item.teaching_hint||'';hint.setAttribute('aria-label',`Teaching hint for ${item.word}`);hint.placeholder='Short clue about the tricky spelling';hint.addEventListener('input',()=>{item.teaching_hint=hint.value;});
    const pattern=document.createElement('input');pattern.type='text';pattern.maxLength=40;pattern.value=item.pattern||'';pattern.setAttribute('aria-label',`Letter pattern for ${item.word}`);pattern.placeholder='Letter pattern, e.g. igh';pattern.addEventListener('input',()=>{item.pattern=pattern.value;});
    row.style.cssText='display:grid;gap:6px;padding:12px;border:1px solid var(--border-color);border-radius:10px;background:rgba(255,255,255,.025)';
    hint.style.cssText='width:100%;min-height:54px;resize:vertical';pattern.style.cssText='width:100%';
    row.append(title,hint,pattern);return row;
  }));
}

function listBelongsToView(list, view) {
  const status = String(list?.status || 'draft');
  if (view === 'active') return status === 'active';
  if (view === 'archive') return status === 'completed' || status === 'archived';
  return status === 'draft';
}

function updateViewTabs(studentLists) {
  const counts = {
    active: studentLists.filter(list => listBelongsToView(list, 'active')).length,
    archive: studentLists.filter(list => listBelongsToView(list, 'archive')).length,
    draft: studentLists.filter(list => listBelongsToView(list, 'draft')).length
  };
  byId('spelling-active-count').textContent = counts.active;
  byId('spelling-archive-count').textContent = counts.archive;
  byId('spelling-draft-count').textContent = counts.draft;
  document.querySelectorAll('[data-spelling-view]').forEach(button => {
    const selected = button.dataset.spellingView === currentView;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
  return counts;
}

function render() {
  const filter = byId('spelling-student-filter').value;
  const studentLists = data.lists.filter(list => !filter || String(list.student_id) === filter);
  const counts = updateViewTabs(studentLists);
  const lists = studentLists.filter(list => listBelongsToView(list, currentView));
  const root = byId('spelling-list-grid');
  const viewCopy = currentView === 'active'
    ? `${counts.active} active list${counts.active === 1 ? '' : 's'}`
    : currentView === 'archive'
      ? `${counts.archive} completed or archived list${counts.archive === 1 ? '' : 's'}`
      : `${counts.draft} draft list${counts.draft === 1 ? '' : 's'}`;
  byId('spelling-admin-status').textContent = `${viewCopy} on this page · ${data.students.length} children`;
  if (!lists.length) {
    const emptyCopy = currentView === 'active'
      ? '<strong>No active spelling lists.</strong><br>Create this week’s list in the editor.'
      : currentView === 'archive'
        ? '<strong>The spelling archive is empty.</strong><br>Completed and archived weekly lists will remain available here.'
        : '<strong>No draft spelling lists.</strong><br>Save an unfinished list as a draft when you want to finish it later.';
    root.innerHTML = `<div class="spelling-empty">${emptyCopy}</div>`;
    return;
  }
  root.innerHTML = lists.map(list => {
    const latestTest = list.latest_test;
    const latestStudy = list.latest_study;
    const studyTotal = Number(latestStudy?.total_words) || 0;
    const studyFirstTry = Number(latestStudy?.first_try_correct) || 0;
    const studyMissed = latestStudy ? Math.max(0, studyTotal - studyFirstTry) : null;
    const activeSessions = Array.isArray(list.active_sessions) ? list.active_sessions : [];
    const completedCount = list.completed_count ?? (Array.isArray(list.sessions) ? list.sessions.length : 0);
    const status = String(list.status || 'draft');
    return `<article class="spelling-list-card ${status === 'active' ? 'is-active' : ''}" data-spelling-list="${escapeHtml(list.id)}">
      <div class="spelling-list-top"><div><div class="spelling-list-student">${escapeHtml(list.student_name)}</div><div class="spelling-list-title">${escapeHtml(list.title)}</div></div><span class="spelling-list-badge ${status}">${escapeHtml(status === 'active' ? 'Active list' : status)}</span></div>
      <div class="spelling-list-meta"><span>${list.word_count} words</span>${list.practice_only?'<span>Practice anytime</span>':`<span>Week ${dateLabel(list.week_start)}</span><span>Pre-test ${dateLabel(list.test_date)}</span>`}</div>
      <div class="spelling-list-progress"><div><strong>${list.study_days ?? list.days_practiced ?? 0}</strong><span>Study days</span></div><div><strong>${latestStudy ? `${studyFirstTry}/${studyTotal}` : '—'}</strong><span>${latestStudy?.daily_review?'From memory · no hints':latestStudy?.guided_practice?'First try · includes help':'Right first try'}</span></div><div><strong>${latestStudy ? studyMissed : '—'}</strong><span>Missed first try</span></div></div>
      ${list.progression ? `<div class="spelling-session-status"><strong>${Number(list.progression.ready)||0}/${list.word_count} ready without hints</strong><span>${Number(list.progression.copy)||0} learning · ${Number(list.progression.partial)||0} using letter hints · ${Number(list.progression.recall)||0} practicing from memory</span><span>Ready means correct from memory on two practice days. Copying and same-day retries do not count.</span></div>` : ''}
      <div class="spelling-pretest-row"><strong>Practice pre-test:</strong> ${list.practice_only ? 'No scheduled test' : latestTest ? `${Math.round(Number(latestTest.score_percent))}% · ${latestTest.first_try_correct}/${latestTest.total_words} right` : `Not taken yet · opens ${dateLabel(list.test_date)}`}</div>
      ${list.source_science_list_id?'<p class="spelling-history-row">Earlier practice results are saved in Previous results below.</p>':''}${renderCompletedSession(latestStudy)}
      ${activeSessions.map(renderActiveSession).join('')}
      ${list.trouble_words?.length ? `<div class="spelling-trouble-row"><strong>Needs work:</strong> ${list.trouble_words.map(item => `${escapeHtml(item.word)} (${item.misses})`).join(' · ')}</div>` : ''}
      ${spellingReviewMarkup(list,data.date)}
      <div class="spelling-history-row">${completedCount} completed · ${activeSessions.length} unfinished</div>
      <footer class="learning-list-actions"><button type="button" class="btn btn-secondary" data-spelling-edit="${escapeHtml(list.id)}">Edit list</button><button type="button" class="btn btn-secondary" data-spelling-assign="${escapeHtml(list.id)}"><i data-lucide="users" aria-hidden="true"></i>Assign to more children</button></footer>
    </article>`;
  }).join('');
  bindSpellingReviews(root,{notice,save:async(listId,value)=>{await request(`${API}/admin/school-result/${listId}`,{method:'PUT',body:JSON.stringify(value)});await loadSpellingTab();}});
  root.querySelectorAll('[data-spelling-list]').forEach(card => card.addEventListener('click', event => openModal(data.lists.find(list => list.id === card.dataset.spellingList),'',!!event.target.closest('[data-spelling-assign]'))));
  window.lucide?.createIcons?.();
}

function avatarMarkup(student) { return `<span class="spelling-coach-avatar">${escapeHtml(student.name.slice(0,1))}</span>`; }

function renderCoachSettings() {
  const root = byId('spelling-coach-grid');
  if (!root) return;
  root.innerHTML = data.students.map(student => {
    const enabled = Number(student.spelling_coach_enabled) === 1;
    const activeWords = Number(student.coach_active_words || 0);
    const seenWords = Number(student.coach_words_seen || 0);
    const detail = enabled
      ? (activeWords ? `Helping with ${activeWords} current word${activeWords === 1 ? '' : 's'}` : seenWords ? 'No current hints needed' : 'Ready to learn from practice')
      : 'Off — ordinary practice only';
    return `<div class="spelling-coach-child">
      ${avatarMarkup(student)}
      <div class="spelling-coach-copy"><strong>${escapeHtml(student.name)}</strong><span>${escapeHtml(detail)}</span></div>
      <label class="spelling-coach-toggle" title="Turn Personal Spelling Coach ${enabled ? 'off' : 'on'} for ${escapeHtml(student.name)}">
        <input type="checkbox" data-spelling-coach-student="${escapeHtml(student.id)}" ${enabled ? 'checked' : ''} aria-label="Personal Spelling Coach for ${escapeHtml(student.name)}">
        <span aria-hidden="true"></span>
      </label>
    </div>`;
  }).join('');
  root.querySelectorAll('[data-spelling-coach-student]').forEach(input => input.addEventListener('change', () => saveCoachSetting(input)));
}

async function saveCoachSetting(input) {
  const student = data.students.find(item => String(item.id) === String(input.dataset.spellingCoachStudent));
  if (!student) return;
  const enabled = input.checked;
  input.disabled = true;
  try {
    const saved = await request(`${API}/spelling/admin/coach/${encodeURIComponent(student.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled })
    });
    student.spelling_coach_enabled = enabled ? 1 : 0;
    student.coach_revision = saved.revision;
    notice(`Personal Spelling Coach ${enabled ? 'enabled' : 'disabled'} for ${student.name}.`);
    renderCoachSettings();
  } catch (error) {
    input.checked = !enabled;
    input.disabled = false;
    notice(error.message, true);
  }
}

function populateSelectors() {
  const options = data.students.map(student => `<option value="${escapeHtml(student.id)}">${escapeHtml(student.name)} · Grade ${escapeHtml(student.grade || '')}</option>`).join('');
  const editor=byId('spelling-list-student'),editorSelected=editor.value;editor.innerHTML=options;
  if ([...editor.options].some(option => option.value === editorSelected)) editor.value=editorSelected;
  const filter = byId('spelling-student-filter');
  const selected = filter.value;
  filter.innerHTML = `<option value="">All students</option>${options}`;
  if ([...filter.options].some(option => option.value === selected)) filter.value = selected;
}

async function loadSpellingTab() {
  const status = byId('spelling-admin-status');
  if (!status) return;
  status.textContent = 'Loading weekly lists…';
  try {
    data = await request(`${API}/spelling/admin/lists`);
    previous.disabled=offset===0;next.disabled=!data.hasMoreLists;
    populateSelectors();
    renderCoachSettings();
    render();
    if(byId('spelling-list-modal').classList.contains('active')&&!scanBusy){
      scanControls(false);
      if(byId('spelling-scan-status').textContent==='Getting the photo scanner ready…')byId('spelling-scan-status').textContent=data.photoScanningAvailable===true?'':'Photo scanning is currently unavailable. Enter or paste the words below.';
    }
  } catch (error) {
    status.textContent = error.message;
    const scanStatus=byId('spelling-scan-status');
    if(byId('spelling-list-modal').classList.contains('active')&&scanStatus.textContent==='Getting the photo scanner ready…'){scanStatus.textContent='The scanner could not connect. You can still enter or paste the words below.';scanStatus.className='spelling-scan-status error';scanControls(false);}
  }
}

function openModal(list = null, studentId = '', assigning = false) {
  if(saving||pending){notice('Retry the saved Spelling change first.');return;}
  if(!data.students.length){notice('Wait for your children to load, or add a child in Students.');return;}
  const dates=newAssignmentDates(getActivityDate()||data.date);
  resetScan();
  editingId = assigning?null:list?.id || null;
  editingWords = JSON.parse(JSON.stringify(list?.words || []));
  anytime.checked=!!list?.practice_only;
  updateDates();
  byId('spelling-list-modal-title').textContent = assigning?'Assign Spelling to more children':list ? 'Edit Spelling List' : 'New Spelling List';
  byId('spelling-list-student').disabled = !!list;
  const selected=list?.student_id || studentId || data.students[0]?.id || '';
  recipients.configure(data.students,assigning?[]:[selected],{editing:!!editingId,exclude:assigning?list.student_id:null});
  if(editingId)byId('spelling-list-student').value=selected;
  const modal=byId('spelling-list-modal');modal.classList.toggle('learning-reassign',assigning);modal.querySelector('.spelling-photo-tray')?.before(recipients.root);
  byId('spelling-list-title').value = list?.title || 'Weekly Spelling';
  byId('spelling-list-week').value = assigning?dates.startDate:list?.week_start || dates.startDate;
  byId('spelling-list-test').value = assigning?(list.test_date>=dates.startDate?list.test_date:dates.dueDate):list?.test_date || dates.dueDate;
  const listStatus = assigning?'active':['active', 'draft', 'completed', 'archived'].includes(list?.status) ? list.status : 'active';
  const historical = listStatus === 'completed' || listStatus === 'archived';
  byId('spelling-status-completed').hidden = !historical;
  byId('spelling-status-archived').hidden = !historical;
  byId('spelling-list-status').value = listStatus;
  byId('spelling-list-words').value = editingWords.map(item => item.word).join('\n');
  byId('spelling-list-archive').hidden = !editingId || list.status === 'archived';
  byId('spelling-scan-status').textContent = data.photoScanningAvailable===true?'':loadingRequest?'Getting the photo scanner ready…':'Photo scanning is currently unavailable. Enter or paste the words below.';
  byId('spelling-scan-status').className = 'spelling-scan-status';
  byId('spelling-list-photo').value = '';
  countWords();
  byId('spelling-list-modal').classList.add('active');
  scanControls(false);
}

function closeModal() {
  if(saving||pending){notice('Keep this editor open and retry the remaining Spelling assignments.');return;}
  resetScan();
  byId('spelling-list-modal').classList.remove('active');
  editingId = null;
}

async function saveList() {
  if(saving||pending||scanBusy)return;
  if(!editingId&&!recipients.ids().length){notice('Choose at least one child.');return;}
  const button = byId('spelling-list-save');
  button.disabled = true;
  button.textContent = 'Saving…';
  try {
    const payload = {
      student_id: byId('spelling-list-student').value,
      title: byId('spelling-list-title').value.trim(),
      week_start: byId('spelling-list-week').value,
      test_date: byId('spelling-list-test').value,
      status: byId('spelling-list-status').value,
      practice_only: anytime.checked,
      words: byId('spelling-list-words').value.split(/[\r\n,;]+/).map(word => word.trim()).filter(Boolean)
    };
    await request(editingId ? `${API}/spelling/admin/lists/${encodeURIComponent(editingId)}` : `${API}/spelling/admin/lists`, {
      method: editingId ? 'PATCH' : 'POST',
      body: JSON.stringify(payload)
    });
    closeModal();
    notice('Spelling list saved.');
    await loadSpellingTab();
  } catch (error) {
    notice(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = editingId?'Save changes':'Save & assign';
    scanControls(scanBusy);
  }
}

async function archiveList() {
  if (!editingId || !window.confirm('Archive this spelling list? Its practice and pre-test history will be preserved.')) return;
  try {
    await request(`${API}/spelling/admin/lists/${encodeURIComponent(editingId)}`, { method: 'DELETE' });
    closeModal();
    notice('Spelling list archived.');
    await loadSpellingTab();
  } catch (error) { notice(error.message, true); }
}

function scanControls(busy){
  scanBusy=busy;
  for(const input of teachingRows.querySelectorAll('input,textarea'))input.disabled=busy||saving||!!pending;
  for(const id of ['spelling-list-photo','spelling-list-save','spelling-list-archive','spelling-list-title','spelling-list-words','spelling-list-week','spelling-list-test','spelling-list-status'])byId(id).disabled=busy||saving||!!pending;
  byId('spelling-list-photo').disabled=busy||saving||!!pending||data.photoScanningAvailable!==true;
  byId('spelling-list-student').disabled=busy||saving||!!pending||!!editingId;scanRetry.disabled=busy||saving||!!pending;
  recipients.setDisabled(busy||saving||!!pending);recipients.setActive(byId('spelling-list-status').value==='active');
  anytime.disabled=busy||saving||!!pending;byId('spelling-list-cancel').disabled=saving||!!pending;
  photoTray.setState({busy:busy||saving,enabled:data.photoScanningAvailable===true,locked:!!pendingScan||!!pending});
  if(!busy&&!saving&&!pending)updateDates();
}
function resetScan(){scanGeneration++;pendingScan=null;scanRetry.hidden=true;photoTray.reset();scanControls(false);}
async function runScan(epoch){
  const status=byId('spelling-scan-status');status.className='spelling-scan-status';status.textContent='Scanning the printed words for your review…';scanControls(true);
  try{
    const response=await fetch('/guard/dashboard/spelling-scan/',{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(55000),headers:{'Content-Type':'application/json'},body:JSON.stringify(pendingScan)});
    const result=await response.json();if(!response.ok){const error=new Error(result.error||'The scan reply was lost. Retry this scan.');error.status=response.status;throw error;}
    if(epoch!==scanGeneration)return;
    pendingScan=null;scanRetry.hidden=true;
    if(result.is_spelling_list===false)throw new Error('This photo does not look like a spelling list. Choose a clearer photo of the printed spelling words.');
    if(!result.words?.length)throw new Error(result.notes||'No spelling words were found. Try a clearer photo.');
    editingWords=result.words.map(item=>({...item}));
    byId('spelling-list-words').value=result.words.map(item=>item.word).join('\n');
    if(result.title&&(!byId('spelling-list-title').value||byId('spelling-list-title').value==='Weekly Spelling'))byId('spelling-list-title').value=result.title;
    const uncertain=result.words.filter(item=>Number(item.confidence)<.8).length;
    status.textContent=`Found ${result.words.length} words and generated teaching suggestions in the same scan. ${uncertain?`Carefully check ${uncertain} uncertain word${uncertain===1?'':'s'}. `:''}Review every word and hint before saving.${result.notes?' '+result.notes:''}`;countWords();teachingEditor.open=true;
  }catch(error){if(epoch===scanGeneration){if(error.status>=400&&error.status<500&&error.status!==409)pendingScan=null;status.className='spelling-scan-status error';status.textContent=error.message;scanRetry.hidden=!pendingScan;}}
  finally{if(epoch===scanGeneration){scanControls(false);byId('spelling-list-photo').value='';}}
}
function setupSpelling() {
  const heading=document.querySelector('#tab-spelling h1');if(heading){heading.textContent='Spelling';const intro=heading.nextElementSibling;if(intro?.tagName==='P')intro.textContent='Scan a photo or type in your child’s spelling words.';}
  const add=byId('spelling-add-list');if(add){for(const child of add.childNodes)if(child.nodeType===Node.TEXT_NODE)child.textContent=' New List';}

  byId('spelling-add-list')?.addEventListener('click', openNewList);
  byId('spelling-list-cancel')?.addEventListener('click', closeModal);
  byId('spelling-list-save')?.addEventListener('click', saveList);
  byId('spelling-list-archive')?.addEventListener('click', archiveList);
  byId('spelling-list-words')?.addEventListener('input', countWords);
  byId('spelling-student-filter')?.addEventListener('change', render);
  document.querySelectorAll('[data-spelling-view]').forEach(button => button.addEventListener('click', () => {
    currentView = button.dataset.spellingView;
    render();
  }));
}

const button=(label,fn)=>{const value=document.createElement('button');value.className='btn btn-secondary';value.textContent=label;value.onclick=()=>void Promise.resolve().then(fn).catch(error=>notice(error.message));return value;};

const teachingEditor=document.createElement('details');teachingEditor.className='spelling-teaching-editor';teachingEditor.hidden=true;
teachingEditor.style.cssText='grid-column:1/-1;margin:8px 0 14px;padding:12px;border:1px solid var(--border-color);border-radius:12px';
const teachingTitle=document.createElement('summary');teachingTitle.textContent='Review teaching hints';
const teachingDescription=document.createElement('p');teachingDescription.textContent='These are AI suggestions, not text read from the photo. Correct or clear any hint before assigning the list.';
const teachingRows=document.createElement('div');teachingRows.className='spelling-teaching-rows';
teachingRows.style.cssText='display:grid;gap:8px;max-height:360px;overflow:auto';
teachingEditor.append(teachingTitle,teachingDescription,teachingRows);
byId('spelling-list-words').closest('.form-group')?.after(teachingEditor);

const anytimeLabel=document.createElement('label');anytimeLabel.className='form-group';anytimeLabel.style.cssText='grid-column:1/-1;display:flex;gap:8px;align-items:center;color:var(--text-primary)';
const anytime=document.createElement('input');anytime.type='checkbox';anytimeLabel.append(anytime,document.createTextNode(' Practice anytime — no test date'));
byId('spelling-list-week').closest('.form-group')?.before(anytimeLabel);
if(!anytimeLabel.isConnected)byId('spelling-list-week').before(anytimeLabel);
const startDateLabel=byId('spelling-list-week').closest('.form-group')?.querySelector('label');if(startDateLabel)startDateLabel.textContent='Start date';
function updateDates(){for(const id of ['spelling-list-week','spelling-list-test']){byId(id).closest('.form-group').hidden=anytime.checked;byId(id).disabled=anytime.checked;byId(id).required=!anytime.checked;}}
anytime.onchange=updateDates;
async function exportEarlierResults(){
  const rows=[];let offset=0;
  for(;;){const response=await fetch('/guard/dashboard/science-spelling/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'list',view:'history',offset,...(byId('spelling-student-filter').value?{studentId:byId('spelling-student-filter').value}:{})})});const result=await response.json();if(!response.ok)throw Error(result.error||'Previous results could not load.');rows.push(...result.rows);if(!result.hasMore)break;offset+=200;if(offset>=100000)throw Error('Choose one child to export fewer results.');}
  const columns=['student','list','word','mode','response','correct','first_attempt','mastery_credit','created_at'];
  const cell=value=>'"'+String(value??'').replace(/^[=+@-]/,"' const scanRetry=button(").replaceAll('"','""')+'"';
  const csv=[columns.join(','),...rows.map(row=>columns.map(key=>cell(row[key])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),link=document.createElement('a');link.href=url;link.download='previous-spelling-results.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  notice(rows.length+' previous results exported.');
}
byId('spelling-list-grid').after(button('Previous results (CSV)',exportEarlierResults));

const scanRetry=button('Retry this photo scan',async()=>{if(pendingScan&&!scanBusy)await runScan(scanGeneration);});scanRetry.hidden=true;byId('spelling-scan-status').after(scanRetry);
const photoTray=createSpellingPhotoTray({input:byId('spelling-list-photo'),status:byId('spelling-scan-status'),onBusy:scanControls,onScan:async(images,prompt)=>{pendingScan={id:crypto.randomUUID(),images,prompt};scanRetry.hidden=true;await runScan(++scanGeneration);}});
const retry=button('Retry saved change',async()=>{if(!pending||saving)return;await runPending();closeModal();await loadSpellingTab();});
const retryModal=button('Retry remaining assignments',()=>retry.onclick());retryModal.id='spelling-retry-modal';byId('spelling-scan-status').after(retryModal);retryModal.hidden=true;retry.hidden=true;
const previous=button('Newer weekly lists',async()=>{offset=Math.max(0,offset-100);await loadSpellingTab();}),next=button('Older weekly lists',async()=>{offset+=100;await loadSpellingTab();});previous.disabled=next.disabled=true;
byId('spelling-admin-status').after(retry);byId('spelling-list-grid').after(previous,next);setupSpelling();
byId('spelling-list-status').addEventListener('change',()=>recipients.setActive(byId('spelling-list-status').value==='active'));
window.addEventListener('beforeunload',event=>{if(pending||saving){event.preventDefault();event.returnValue='';}});
async function openNewList() {
  if (!data.students.length) {
    const students = getStudents().filter(student => !student.archived_at);
    if (students.length) {
      data = {...data, students, date: getActivityDate() || data.date};
      populateSelectors();
    } else {
      await (loadingRequest || loadSpellingTab());
    }
  }
  if (!active) return;
  if (!data.students.length) { notice('Check that your children have loaded in Students.'); return; }
  openModal();
  if (byId('spelling-list-modal').classList.contains('active')) {
    (recipients.root.querySelector('input:not(:disabled)') || byId('spelling-list-student')).focus();
  }
}
return{openScanner:openNewList,update(){},setActive(value){active=value;if(active&&!loading){loading=true;loadingRequest=loadSpellingTab().finally(()=>{loading=false;loadingRequest=null;});}if(!active)closeModal();}};
}
