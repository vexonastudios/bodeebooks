import { setupParentExitControls } from './cloud-parent-exit-controls.js?v=20261103-overview1';
import {setupAbekaAssessments} from './cloud-abeka-assessments.js?v=20261125-report-locks';
import { setupQuizletReview } from './cloud-quizlet-review.js?v=20261103-overview1';
import { setupCloudBible } from './cloud-bible-family.js';
import { setupWhiteNoise } from './cloud-white-noise.js?v=20261109-white-noise1';
import { setupStudentPreview } from './cloud-student-preview.js?v=20261007-preview1';
import './cloud-push-client.js';
import { createParentSessionRecovery, createParentSessionNotice } from './cloud-parent-session.js';
import { createStudentAssignment, createAssignmentConfirmation } from './cloud-student-assignment.js';
import { setupRecoveryBackups } from './cloud-retention.js?v=20261210-planner-recovery';
import { parentActionFeedback } from './cloud-action-feedback.js';
import { createControlQueue, isIndependentControl, applyControlResult } from './cloud-control-queue.js?v=20261206-daily-spelling';
import { setupWeeklyActivity } from './cloud-weekly-activity.js';
import { createConnectionRefresh } from './cloud-connection-refresh.js?v=20261119-visible1';
import { setupDailyPlan } from './cloud-daily-plan.js';
import { setupParentStart } from './cloud-parent-start.js?v=20261209-ipad-setup';
import { setupMainSchool } from './cloud-school-setup.js';
import { setupApprovedApps } from './cloud-approved-apps.js';
import { setupCloudChores } from './cloud-chores.js?v=20261104-more-icons1';
import { studentAvatar, editStudentProfile, profileIcon, confirmStudentDeletion } from './cloud-student-profile.js?v=20261007-avatar1';
import { editCloudSubject } from './cloud-school-editor.js?v=20261030-sites1';
import { setupActivityLibrary } from './cloud-activity-library.js?v=20261030-sites1';
import { setupCloudSchoolReview } from './cloud-school-review.js?v=20261007-abeka-day1';
import { setupSidebarGroups, activateSidebarGroupForItem } from './navigation-groups.js';
import { connectionState, applyConnectionStatus, deliveryState, editSchedule } from './cloud-workspace-model.js?v=20261206-daily-spelling';
import { setupCloudMessages } from './cloud-messages.js?v=20261028-document-alert1';
import { setupSongRequests } from './cloud-song-requests.js?v=20261101-collections1';
import { setupCloudMobile } from './cloud-mobile.js?v=20261206-daily-spelling';
import { setupCloudCalendar } from './cloud-calendar.js?v=20261125-first-day';
import { setupCloudRecords } from './cloud-records.js';
import { setupCloudFiles } from './cloud-files.js?v=20261028-document-alert1';
import { setupCloudDocuments } from './cloud-documents.js?v=20261030-document-complete1';
import { setupCloudGames } from './cloud-games-ui.js?v=20261030-game-unlock1';
import { setupCloudLearningVideos } from './cloud-learning-videos-ui.js';
import { setupCloudAssistant } from './cloud-assistant.js?v=20261125-parent-questions';
import { setupCloudDailyQuestions } from './cloud-daily-questions.js';
import { setupCloudPractice } from './cloud-practice.js';
import { setupCloudGeography } from './cloud-geography.js';
import { setupCloudSpanish } from './cloud-spanish.js';
import { setupCloudColoringStudio } from './cloud-coloring-studio.js';
import { setupCloudScreenshots } from './cloud-screenshots.js?v=20261206-daily-spelling';
import { setupMonitoring } from './cloud-monitoring.js?v=20261210-ipad-papers';
import { setupCloudMathCoach } from './cloud-math-coach.js?v=20261007-family1';
import { setupCloudSpelling } from './cloud-spelling.js?v=20261005-multi1';
import { setupCloudVocabulary } from './cloud-vocabulary.js?v=20261005-multi1';
import { setupCloudPoems } from './cloud-poems.js?v=20261110-written1';
import { setupCloudQuizzes } from './cloud-quizzes.js';
import { setupCloudWorksheets } from './cloud-worksheets.js';
import { setupCloudReading } from './cloud-reading.js';
import { setupCloudTyping } from './cloud-typing.js?v=20260911-controls1';
import { setupCloudEconomy } from './cloud-economy.js?v=20261007-opening1';
import { setupCloudLegacyArchive } from './cloud-legacy-archive.js';

import { setupNotificationNavigation } from './cloud-notification-navigation.js?v=20261005-reply-focus1';
const endpoint = '/guard/dashboard/bridge/';
let currentTab = 'overview', messageReturnTab = 'overview';
const messaging = setupCloudMessages({ endpoint, onBack: () => selectTab(messageReturnTab), getSnapshot: () => snapshot, saveControl: (action,data) => mutate(action,data,{notify:false}) });
const byId = id => document.getElementById(id);
let snapshot = null;
let inFlight = null;
let timer = null;
let failures = 0;
let usable = false;
let mutating = false;
let editorSave = null;
let recoveryGeneration = 0;
let mobile = null;
const computerRows = new Map();
const sessionNotice = createParentSessionNotice(refresh);
const parentSession = createParentSessionRecovery({ onState: sessionNotice, onPause: () => {
  usable = false; feedback(''); setControls();
  byId('live-text').textContent = 'Reconnecting…'; byId('live-indicator').dataset.connected = 'false';
} });


function node(tag, className = '', text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
function button(text, callback, className = 'btn btn-secondary') {
  const element = node('button', className, text);
  element.type = 'button';
  element.addEventListener('click', callback);
  return element;
}
function feedback(text, error = false) {
  parentActionFeedback().page(text,error);
}
// Keep the same navigation and Windows assignments in mixed families.
function showDeviceScope(id) {
  const tab=byId('tab-'+id);
  let note=byId('ipad-device-scope');
  const paired=snapshot?.devices?.some(d=>['ipados','chromeos'].includes(d.platform));
  let copy='';
  if(paired){
    if(id==='daily-plan')copy='Shared subjects follow Daily Plan on iPad. Choose iPad activities on your child’s dashboard card. Time-limited activities stay closed.';
    else if(['reports','gradebook','spelling','vocabulary','typing','poems','bible'].includes(id))
      copy='iPad practice stays on that device. It does not update assignments, grades or time in this dashboard.';
    else if(['messages','apps','family-games','music','videos','audiobooks','learning-videos','math-coach','white-noise','coloring-studio','files'].includes(id))
      copy='This feature is available on Windows. The iPad pilot does not receive it.';
  }
  if(paired && snapshot.devices.some(d=>d.platform==='chromeos')){
    copy=copy.replaceAll('iPad',snapshot.devices.some(d=>d.platform==='ipados')?'iPad and Chromebook':'Chromebook');
  }
  if(!copy || !tab){note?.remove();return;}
  if(!note){note=document.createElement('p');note.id='ipad-device-scope';note.className='cloud-panel cloud-note';}
  if(note.textContent!==copy)note.textContent=copy;
  if(note.nextElementSibling!==tab)tab.before(note);
}
function selectTab(id) {
  quizletReview.update(id);
  abekaAssessments.update(id);
  chores.setActive(id === 'chores');
  weeklyActivity.setActive(id === 'overview');
  approvedApps.setActive(id === 'apps');
  dailyPlan.setActive(id === 'daily-plan');
  if(id==='science-spelling')id='spelling';
  const item = document.querySelector(`.nav-item[data-tab="${id}"]`);
  if (!item || !byId(`tab-${id}`)) return;
  if (id === 'messages' && currentTab !== 'messages') messageReturnTab = currentTab;
  currentTab = id;
  showDeviceScope(id);
  connectionRefresh.setView(id);
  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav === item);
    if (nav === item) nav.setAttribute('aria-current', 'page'); else nav.removeAttribute('aria-current');
  });
  document.querySelectorAll('.tab-content').forEach(tab => tab.classList.toggle('active', tab.id === `tab-${id}`));
  activateSidebarGroupForItem(item);
  messaging.setActive(id === 'messages');
  records.setActive(id);
  reading.setActive(id === 'reports'); dailyQuestions.setActive(id === 'reports'); practice.setActive(id === 'reports'); geography.setActive(id === 'reports'); spanish.setActive(id === 'reports'); spelling.setActive(id === 'spelling');
  coloringStudio.setActive(id === 'coloring-studio');
  whiteNoise.setActive(id === 'white-noise');
  screenshots.setActive(id === 'screenshots');
  mathCoach.setActive(id === 'math-coach');
  vocabulary.setActive(id === 'vocabulary');
  poems.setActive(id === 'poems'); bibleFamily.setActive(id === 'bible');
  quizzes.setActive(id === 'quizzes');
  worksheets.setActive(id === 'worksheets');
  economy.setActive(id === 'economy'); typing.setActive(id === 'typing');
  legacy.setActive(id === 'settings');
  recoveryBackups.setActive(id === 'settings');
  files.setActive(id === 'grades');
  documents.setActive(id === 'documents');
  games.setActive(id === 'family-games');
  learningVideos.setActive(id === 'learning-videos');
  byId(`tab-${id}`).querySelector('h1')?.setAttribute('tabindex', '-1');
  byId(`tab-${id}`).querySelector('h1')?.focus();
  mobile?.setActive(id);
  if (id === 'calendar') calendar.render(true);
}
function setControls() {
  document.querySelectorAll('[data-cloud-mutation], #add-student-btn, #add-subject-btn, #edit-school-schedule').forEach(control => {
    control.disabled = !usable || mutating || (control.dataset.cloudIndependent !== 'true' && controlQueue.busy) || control.dataset.requiresDevice === 'false' || control.dataset.actionPending === 'true';
  });
}
const pairingLinks=new Map();
function updatePairingLinks(){
  const invited=snapshot?.capabilities?.some(c=>['ipad-pilot','chromeos-pilot'].includes(c))===true;
  for(const link of document.querySelectorAll('#overview-actions a[href="/guard/activate/"], [data-more-item="approve-computer"], [data-more-item="computer-setup"]')){
    if(invited&&!pairingLinks.has(link)){
      const label=link.querySelector('.mobile-more-label')||link;
      const detail=link.querySelector('.mobile-more-description');
      const old=Array.from(label.childNodes),oldDetail=detail?.textContent;
      const open=async event=>{
        event.preventDefault();
        await parentStart.open(3);
        const guide=document.querySelector('.parent-start-dialog[open] .setup-connection-guide');
        if(guide){
          if(guide.tagName==='DETAILS')guide.open=true;
          guide.scrollIntoView({block:'start'});
          guide.querySelector('button')?.focus({preventScroll:true});
        }
      };
      label.textContent=link.dataset.moreItem==='computer-setup'?'Set up a child device':'Pair a device';
      if(detail)detail.textContent='Connect a child’s device here.';
      link.addEventListener('click',open);
      pairingLinks.set(link,()=>{link.removeEventListener('click',open);label.replaceChildren(...old);if(detail)detail.textContent=oldDetail;});
    }
  }
  if(!invited){for(const restore of pairingLinks.values())restore();pairingLinks.clear();}
}
function showSnapshot() {
  updatePairingLinks();
  showDeviceScope(currentTab);
  if (!snapshot) return;
  queueMicrotask(()=>void chores.refresh());
  // Refresh action labels immediately; monitoring restores any open action menu.
  monitoring.render();
  weeklyActivity.update();
  renderComputers();
  parentExitControls.render();
  quizletReview.update(currentTab);
  abekaAssessments.update(currentTab);
  renderStudents();
  renderSubjects();
  dailyPlan.update();
  mainSchool.render();
  parentStart.update();
  records.update();
  schoolReview.update();
  reading.update(); dailyQuestions.update(); practice.update(); geography.update(); spanish.update();
  economy.update(); typing.update(snapshot.students);
  files.update(snapshot.students);
  documents.update();
  renderSchedule();
  renderSchoolCalendar();
  screenshots.update(snapshot);
  messaging.update(snapshot.students);
  notificationNavigation.update();
  setControls();
}
const parentExitControls=setupParentExitControls({getSnapshot:()=>snapshot,mutate,node,button});
const abekaAssessments=setupAbekaAssessments({getSnapshot:()=>snapshot,endpoint,node,button,navigate:selectTab,refreshOverview:refresh});
const quizletReview=setupQuizletReview({getSnapshot:()=>snapshot,endpoint,node,button});
async function refresh() {
  if (inFlight || document.hidden) return inFlight;
  clearTimeout(timer);
  const controlVersion = controlQueue.version;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  inFlight = (async () => {
    try {
      const response = await parentSession.read(endpoint, { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The cloud service could not be reached.');
      snapshot = controlQueue.mergeSnapshot(data,controlVersion);
      usable = true;
      failures = 0;
      byId('live-text').textContent = 'Connections checked automatically';
      byId('live-indicator').dataset.connected = 'true';
      feedback('');
      showSnapshot();
      void songRequests.refreshPending();
      if (!document.hidden) { connectionRefresh.start(); livePush.start(); }
    } catch (error) {
      usable = false;
      failures++;
      byId('live-text').textContent = 'Cloud not refreshed';
      byId('live-indicator').dataset.connected = 'false';
      if (!error.sessionRecovery) feedback(`${error.message} ${snapshot ? 'Showing the last received information; changes are paused until reconnection.' : 'Your family records have not been cleared.'}`, true);
      setControls();
    } finally {
      clearTimeout(timeout);
      inFlight = null;
      const loader = byId('cloud-dashboard-loading');
      if (loader) {
        loader.parentElement.classList.remove('cloud-startup-loading');
        loader.parentElement.setAttribute('aria-busy', 'false');
        loader.remove();
      }
      if (!document.hidden && !connectionRefresh.isIdle()) timer = setTimeout(() => { if (!connectionRefresh.isIdle()) void refresh(); }, failures ? Math.min(300000,30000 * (2 ** Math.min(failures,4))) : 1800000);
    }
  })();
  return inFlight;
}
const controlQueue = createControlQueue({
  canSave: () => usable && !mutating,
  send: async (action,data) => {
    let response;
    try { response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})}); }
    catch { throw Error('The connection was interrupted. This change could not be confirmed; refresh before retrying.'); }
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'The change could not be saved.');
    return result;
  },
  onSaved: (action,data,result) => {snapshot=applyControlResult(snapshot,action,data,result);monitoring.render();},
  onState: setControls,
  refresh
});
async function mutate(action, data, { notify = true } = {}) {
  if(isIndependentControl(action,data))return controlQueue.run(action,data);
  if (!usable || mutating || controlQueue.busy) throw new Error('Wait for a successful dashboard connection before making changes.');
  mutating = true;
  setControls();
  try {
    const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', cache: 'no-store',
      signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'That change could not be saved.');
    await refresh();
    feedback('');
    return result;
  } catch (error) {
    const message = error.name === 'TimeoutError' || error.name === 'TypeError'
      ? 'The result is uncertain. Refresh before trying again; your request may have reached the server.' : error.message;
    if (notify) feedback(message, true);
    throw new Error(message);
  } finally { mutating = false; setControls(); }
}
function renderComputers() {
  const setup = byId('cloud-computer-settings');
  const clients = byId('clients-panel');
  clients.replaceChildren();
  let created = false;
  for (const [id, item] of computerRows) if (!snapshot.devices.some(device => device.id === id)) { item.row.remove(); computerRows.delete(id); }
  setup.querySelector('.cloud-computers-empty')?.remove();
  if (!snapshot.devices.length) {
    setup.append(node('p', 'cloud-note cloud-computers-empty', 'No child computers paired yet. Approve a computer to assign it to a child.'));
    clients.append(node('p', 'clients-empty', 'No cloud computers yet'));
  }
  for (const device of snapshot.devices) {
    const student = snapshot.students.find(item => item.id === device.student_id);
    const connected = connectionState(device, monitoring.connectionNow());
    let item = computerRows.get(device.id);
    if (!item) {
      created = true;
      const row = node('div', 'cloud-computer-setting'), info = node('div'), title = node('strong'), status = node('p'), recoveryStatus = node('p');
      info.append(title, status, recoveryStatus);
      const assignment = createStudentAssignment({ device, students: snapshot.students, mutate: (action, data) => mutate(action, data, { notify: false }),
        canEdit: () => usable && !mutating, setControls, onSaved: () => assignmentConfirmation.start() });
      const actions = node('div', 'cloud-actions');
      const recovery = button('Offline recovery', () => showRecovery(computerRows.get(device.id).device)); recovery.dataset.cloudMutation = 'true';
      const pause = button('', () => { const current = computerRows.get(device.id).device; void mutate('set-school-pause', { deviceId: current.id, locked: !current.locked }).catch(() => {}); });
      pause.dataset.cloudMutation = 'true'; actions.append(pause); if(!['ipados','chromeos'].includes(device.platform)) actions.append(recovery);
      const controls = node('div', 'cloud-computer-controls'); controls.append(assignment.element, actions);
      row.append(info, controls); setup.append(row);
      item = { row, title, status, recoveryStatus, assignment, pause, device }; computerRows.set(device.id, item);
    }
    item.device = device; item.title.textContent = device.computer_name + (['ipados','chromeos'].includes(device.platform) ? (device.platform==='chromeos'?' · Chromebook':' · iPad') : '');
    item.status.textContent = `${connected} · ${device.app_version || 'Version unavailable'} · ${deliveryState(device)}`;
    item.recoveryStatus.textContent = ['ipados','chromeos'].includes(device.platform) ? 'Assign a child, then choose device activities on their dashboard card.' : device.recovery_configured ? 'Recovery code configured' : 'Recovery code required before study';
    item.pause.textContent = ['ipados','chromeos'].includes(device.platform) ? (device.locked?'Resume BodeeGuard':'Pause BodeeGuard') : (device.locked ? 'Resume cloud school' : 'Pause cloud school');
    item.assignment.update(device, snapshot.students);
    clients.append(button(`${student?.name || device.computer_name} · ${connected}`, () => {
      selectTab('overview');
      const card = student && [...byId('overview-grid').children].find(element => element.dataset.studentId === student.id);
      if (!card) setup.closest('details').open = true;
      (card || item.row).scrollIntoView({ block: 'nearest' });
    }, 'nav-item'));
  }
  window.lucide?.createIcons();
  if (created) queueMicrotask(() => assignmentConfirmation.start());
}

function renderStudents() {
  const list = byId('students-list');
  list.replaceChildren();
  for (const student of snapshot.students) {
    const row = button('', () => editStudent(student), 'student-row');
    row.dataset.cloudMutation = 'true';
    row.setAttribute('aria-label', `Edit ${student.name}`);
    const info = node('div', 'student-row-info');
    info.append(node('div', 'student-row-name', `${student.name}${student.archived_at ? ' · Archived' : ''}`), node('div', 'student-row-pin', student.grade ? `Grade ${student.grade}` : 'Grade not specified'));
    const editLabel = node('span', 'cloud-student-edit-label', 'Edit profile'); editLabel.prepend(profileIcon('pencil'));
    row.append(studentAvatar(student, 'student-row-avatar'), info, editLabel);
    const wrapper = node('article', 'cloud-student-management'); wrapper.dataset.archived = String(!!student.archived_at);
    const archive = button(student.archived_at ? 'Restore student' : 'Archive student', async () => {
      const archived = !student.archived_at;
      if (!confirm(archived ? `Archive ${student.name}? Their records and subject settings stay saved. Connected cloud computers will be unassigned when they reconnect. Offline computers may use their cached rules until reconnection or expiry.` : `Restore ${student.name}? Reassign their cloud computer in Overview when ready.`)) return;
      try { await mutate('archive-student', { studentId: student.id, archived }); } catch (_) { /* Existing feedback retains the error. */ }
    }); archive.dataset.cloudMutation = 'true'; archive.classList.add('cloud-student-archive'); archive.prepend(profileIcon(student.archived_at ? 'archive-restore' : 'archive')); archive.setAttribute('aria-label', `${student.archived_at ? 'Restore' : 'Archive'} ${student.name}`);
    const footer = node('div', 'cloud-student-card-footer'), state = node('span', 'cloud-student-state', student.archived_at ? 'Archived' : 'Active student'); state.prepend(profileIcon(student.archived_at ? 'archive' : 'user-round-check'));
    const remove = button('Delete student', () => confirmStudentDeletion({ student, remove: data => mutate('delete-student', data) }), 'btn cloud-student-delete');
    remove.dataset.cloudMutation = 'true'; remove.setAttribute('aria-label', `Delete ${student.name}`); remove.prepend(profileIcon('trash-2'));
    const actions = node('div', 'cloud-student-card-actions'); actions.append(archive, remove);
    footer.append(state, actions); wrapper.append(row, footer); list.append(wrapper);
  }
  if (!snapshot.students.length) list.append(node('p', 'cloud-panel', 'Add your first student to set up their profile and school.'));
}
function editStudent(student) {
  editStudentProfile({ student, editor, field, mutate });
}
function renderSubjects() { activityLibrary.render(); }

function renderSchedule() {
  const output = byId('cloud-school-schedule-summary');
  if (!output) return;
  const schedule = snapshot.rules.schedule;
  if (!schedule?.enabled) { output.textContent = 'No weekly school window is enforced yet. Approved school links remain available whenever the account and computer are active.'; return; }
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  output.textContent = `${schedule.days.map(day => dayNames[day]).join(', ')} · ${schedule.start}–${schedule.end} · ${schedule.timeZone}`;
}
function scheduleValue(value) {
  return { enabled: false, timeZone: 'America/Chicago', days: [1, 2, 3, 4, 5], start: '08:00', end: '15:00',
    termStart: null, termEnd: null, breaks: [], exceptions: [], ...(value || {}),
    breaks: [...(value?.breaks || [])], exceptions: [...(value?.exceptions || [])] };
}
function renderSchoolCalendar() {
  const items = byId('cloud-school-calendar-items');
  if (!items) return;
  const schedule = scheduleValue(snapshot.rules.schedule);
  items.replaceChildren();
  const addRow = (title, detail, edit, remove) => {
    const row = node('div', 'cloud-calendar-row');
    const copy = node('div'); copy.append(node('strong', '', title), node('span', '', detail));
    const actions = node('div', 'cloud-actions');
    for (const [label, callback] of [['Edit', edit], ['Remove', remove]]) {
      const action = button(label, callback); action.dataset.cloudMutation = 'true'; action.setAttribute('aria-label', `${label} ${title}, ${detail}`); actions.append(action);
    }
    row.append(copy, actions); items.append(row);
  };
  for (const schoolBreak of [...schedule.breaks].sort((a, b) => a.start.localeCompare(b.start))) addRow(schoolBreak.label, `${schoolBreak.start} through ${schoolBreak.end}`, () => addSchoolBreak(schoolBreak), async () => {
    if (!confirm(`Remove ${schoolBreak.label} from the school calendar?`)) return;
    const captured = structuredClone(snapshot); const current = scheduleValue(captured.rules.schedule);
    await mutate('save-subjects', editSchedule(captured, { ...current, breaks: current.breaks.filter(item => item.id !== schoolBreak.id) })).catch(() => {});
  });
  for (const exception of schedule.exceptions) addRow(exception.school ? 'School open' : 'No school', exception.date, () => addDayException(exception.date, exception), async () => {
    if (!confirm(`Remove the one-day exception for ${exception.date}?`)) return;
    const captured = structuredClone(snapshot); const current = scheduleValue(captured.rules.schedule);
    await mutate('save-subjects', editSchedule(captured, { ...current, exceptions: current.exceptions.filter(item => item.date !== exception.date) })).catch(() => {});
  });
  if (!schedule.breaks.length && !schedule.exceptions.length) items.append(node('p', 'cloud-note', 'No vacations, holidays, or one-day exceptions added.'));
  calendar.render();
}
function field(label, name, value = '', { type = 'text', required = true, maxLength = 80 } = {}) {
  const wrapper = node('label', '', label);
  const input = node('input', 'admin-input');
  input.name = name; input.value = value; input.type = type; input.required = required; input.maxLength = maxLength;
  wrapper.append(input);
  return wrapper;
}
function selectField(label, name, choices, value) {
  const wrapper = node('label', '', label); const select = node('select', 'admin-input'); select.name = name;
  for (const choice of choices) { const option = node('option', '', choice.label); option.value = choice.value; select.append(option); }
  select.value = value; wrapper.append(select); return wrapper;
}
function addSchoolBreak(existing = null) {
  const captured = structuredClone(snapshot); const current = scheduleValue(captured.rules.schedule);
  editor(existing ? 'Edit Vacation or Holiday' : 'Add Vacation or Holiday', [field('Name', 'label', existing?.label || ''),
    field('First day', 'start', existing?.start || '', { type: 'date' }), field('Last day', 'end', existing?.end || '', { type: 'date' })],
    form => mutate('save-subjects', editSchedule(captured, { ...current, breaks: [...current.breaks.filter(item => item.id !== existing?.id), {
      id: existing?.id || crypto.randomUUID(), label: form.get('label'), start: form.get('start'), end: form.get('end')
    }] })));
}
function addDayException(date = '', existing = null) {
  const captured = structuredClone(snapshot); const current = scheduleValue(captured.rules.schedule);
  editor(existing ? 'Edit One-Day Exception' : 'Add One-Day Exception', [field('Date', 'date', date, { type: 'date' }), selectField('That day should be', 'mode', [
    { value: 'closed', label: 'No school' }, { value: 'open', label: 'School open during normal hours' }
  ], existing?.school ? 'open' : 'closed')], form => {
    if (current.exceptions.some(item => item.date === form.get('date') && item.date !== existing?.date)) {
      throw new Error('That day already has an exception. Edit it from the calendar.');
    }
    return mutate('save-subjects', editSchedule(captured, { ...current,
      exceptions: [...current.exceptions.filter(item => item.date !== existing?.date), { date: form.get('date'), school: form.get('mode') === 'open' }]
    }));
  });
}
function editor(title, fields, save) {
  if (!usable || mutating) return;
  byId('cloud-editor').classList.remove('cloud-hours-editor', 'cloud-profile-photo-editor');
  byId('cloud-editor-title').textContent = title;
  byId('cloud-editor-fields').replaceChildren(...fields);
  byId('cloud-editor-error').textContent = '';
  editorSave = save;
  byId('cloud-editor').showModal();
  byId('cloud-editor').scrollTop = 0;
}
function editSubject(subject = null, options = {}) {
  editCloudSubject({ snapshot, editor, field, selectField, node, button, mutate,
    close: () => byId('cloud-editor').close(), showError: message => { byId('cloud-editor-error').textContent = message; } }, subject, options);
}

function clearRecovery() {
  recoveryGeneration++;
  byId('cloud-recovery-content').replaceChildren();
}
function showRecovery(device) {
  clearRecovery();
  const generation = recoveryGeneration;
  const content = byId('cloud-recovery-content');
  content.append(node('p', '', `Save a private recovery code for ${device.computer_name}. This is not your website password. The child computer must receive and confirm the code before studying.`),
    node('p', '', 'Replacing a code invalidates it only after the computer receives the new policy. Keep the previous code until then.'));
  const label = node('label', '', ' I am ready to save the new code privately.');
  const check = node('input'); check.type = 'checkbox'; label.prepend(check);
  const generate = button(device.recovery_configured ? 'Replace recovery code' : 'Create recovery code', async () => {
    generate.disabled = true;
    try {
      const result = await mutate('create-recovery', { deviceId: device.id });
      if (generation !== recoveryGeneration || document.hidden || !byId('cloud-recovery').open) return;
      content.replaceChildren(node('p', '', 'Save this now. It is shown once and is hidden when you leave this tab.'), node('code', '', result.code), node('p', '', `Waiting for computer policy revision ${result.revision}. Confirm this code in the cloud test app before use.`));
    } catch (error) {
      if (generation === recoveryGeneration && byId('cloud-recovery').open) content.append(node('p', '', `${error.message} Do not generate another code blindly if the result is uncertain.`));
    }
  }, 'btn btn-primary');
  generate.disabled = true;
  check.addEventListener('change', () => { generate.disabled = !check.checked; });
  content.append(label, generate);
  byId('cloud-recovery').showModal();
}

setupSidebarGroups();
const weeklyActivity = setupWeeklyActivity({ endpoint, getSnapshot: () => snapshot });
const monitoring = setupMonitoring({
  async inspectIPad(deviceId,platform){
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',
      signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:platform==='chromeos'?'chromeos-access':'ipad-access',deviceId})});
    const value=await response.json();
    if(!response.ok)throw Error(value.error||'Could not check the saved settings.');
    return value;
  },
  setControls,
  editProfilePhoto: student => editStudentProfile({ student, editor, field, mutate, photoOnly: true }),
  getSnapshot: () => snapshot,
  mutate: (action,data) => mutate(action,data,{notify:false}),
  navigate: selectTab,
  openMessages: studentId => { selectTab('messages'); messaging.openStudent(studentId); },
  showError: feedback,
  mobile: () => mobile
});
const approvedApps = setupApprovedApps({ endpoint });
const chores = setupCloudChores({endpoint,navigate:selectTab});
const calendar = setupCloudCalendar({ getSnapshot: () => snapshot, editException: addDayException, editBreak: addSchoolBreak, setControls,
  saveSchedule: (captured, schedule) => mutate('save-subjects', editSchedule(captured, schedule)) });
const records = setupCloudRecords({ endpoint, getSnapshot: () => snapshot, mutate, editor, field, selectField, node, button, setControls, onStudentChange: id => files.setStudent(id), onGradeSaved: () => files.refresh() });
const activityLibrary = setupActivityLibrary({ getSnapshot: () => snapshot, editSubject, canEdit: () => usable && !mutating });
const schoolReview = setupCloudSchoolReview({ before: byId('activity-library-review-anchor'), endpoint, getSnapshot: () => snapshot, onApplied: refresh });
const recoveryBackups = setupRecoveryBackups({ endpoint, root: byId('cloud-settings-backups') || byId('tab-settings') });
const files = setupCloudFiles({ endpoint, gradePaper: records.gradePaper });
const documents = setupCloudDocuments({ request: files.request, gradePaper: records.gradePaper, getStudents: () => snapshot?.students || [], navigate: selectTab });
const songRequests = setupSongRequests({ endpoint, navigate: selectTab });
const dailyQuestions = setupCloudDailyQuestions({ endpoint, getSnapshot: () => snapshot });
const practice = setupCloudPractice({ endpoint, getSnapshot: () => snapshot });
const geography = setupCloudGeography({ endpoint, getSnapshot: () => snapshot });
const spanish = setupCloudSpanish({ endpoint, getSnapshot: () => snapshot });
const coloringStudio = setupCloudColoringStudio({ endpoint });
const screenshots = setupCloudScreenshots({ endpoint });
const mathCoach = setupCloudMathCoach({ endpoint, navigate: selectTab });
const spelling = setupCloudSpelling({ endpoint });
const vocabulary = setupCloudVocabulary();
const poems = setupCloudPoems();
const bibleFamily = setupCloudBible();
const whiteNoise = setupWhiteNoise({ endpoint });
const quizzes = setupCloudQuizzes();
const worksheets = setupCloudWorksheets();
const reading = setupCloudReading({ endpoint, getSnapshot: () => snapshot });
const typing = setupCloudTyping({ endpoint, mutate, editor, node, button });
const economy = setupCloudEconomy({ endpoint, mutate, editor, field, node, button });
const legacy = setupCloudLegacyArchive({ root: byId('cloud-legacy-import'), onApplied: refresh });
const games = setupCloudGames({ root: byId('cloud-family-games'), parent: true, assetBase: new URL('/guard-admin/family-games/v1/', location.href), request: async (kind, input = {}) => {
  if(kind==='unlock') return mutate('computer-command',{kind:'game-unlock',studentId:input.studentId,unlocked:input.unlocked});
  const body = kind === 'action' ? { action: 'game-action', gameAction: input.action, id: input.id, matchId: input.matchId, revision: input.revision }
    : { ...input, action: kind === 'tabletop' ? 'game-tabletop' : kind === 'settings' ? 'game-settings' : kind === 'add-time' ? 'game-add-time' : 'game-room' };
  const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const value = await response.json();
  if (!response.ok) { const error = new Error(value.error || 'Family games could not connect.'); error.status = response.status; throw error; }
  return value;
} });
const learningVideos = setupCloudLearningVideos({ root: byId('cloud-learning-videos'), parent: true, request: async (kind, input = {}) => {
  const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...input, action: kind === 'save' ? 'save-learning-video' : 'list-learning-videos' }) });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || 'Learning videos could not connect.');
  return value;
} });
const dailyPlan = setupDailyPlan({ getSnapshot: () => snapshot, mutate, navigate: selectTab, editSubject, chooseSchool: studentId => { selectTab('students'); mainSchool.open(studentId); }, endpoint });
const mainSchool = setupMainSchool({getSnapshot:()=>snapshot,editor,field,selectField,node,button,mutate});
const parentStart = setupParentStart({endpoint,getSnapshot:()=>snapshot,navigate:selectTab,mutate,refresh:async()=>{
  await refresh();
  if(!usable)throw Error('Could not check the latest setup. Reconnect and tap Check again before finishing.');
}});

document.querySelectorAll('.nav-item[data-tab]').forEach(item => {
  item.title ||= item.textContent.replace(/\s+/g, ' ').trim();
  item.addEventListener('click', () => selectTab(item.dataset.tab));
});
document.querySelectorAll('[data-open-tab]').forEach(item => item.addEventListener('click', () => selectTab(item.dataset.openTab)));
const assignmentConfirmation = createAssignmentConfirmation({ refresh, hasPending: () => [...computerRows.values()].some(item => item.assignment.hasPending()) });
byId('cloud-refresh').addEventListener('click', refresh);
byId('add-student-btn').addEventListener('click', () => editor('Add Student', [field('Name', 'name'), field('Grade level (optional)', 'grade', '', { required: false, maxLength: 30 })], form => mutate('add-student', { name: form.get('name'), grade: form.get('grade') })));

byId('add-school-break').addEventListener('click', () => addSchoolBreak());
byId('add-day-exception').addEventListener('click', () => addDayException());
byId('cloud-editor-cancel').addEventListener('click', () => byId('cloud-editor').close());
byId('cloud-editor-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!editorSave || mutating) return;
  const submit = event.currentTarget.querySelector('[type="submit"]');
  submit.disabled = true;
  try { await editorSave(new FormData(event.currentTarget)); byId('cloud-editor').close(); }
  catch (error) { byId('cloud-editor-error').textContent = error.message; }
  finally { submit.disabled = false; }
});
byId('cloud-recovery-close').addEventListener('click', () => byId('cloud-recovery').close());
byId('cloud-recovery').addEventListener('close', clearRecovery);
const connectionRefresh = createConnectionRefresh({
  onIdleChange: idle => { clearTimeout(timer); if (!idle) void refresh(); },
  refresh: async signal => {
    if (!usable) return;
    const response = await fetch(endpoint, {method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),body:JSON.stringify({action:'connection-status'})});
    if (!response.ok) throw new Error('Connection check unavailable');
    const status = await response.json(); signal.throwIfAborted();
    snapshot = applyConnectionStatus(snapshot, status);
    monitoring.render();
    renderComputers();
    screenshots.update(snapshot); setControls();
  },
  onError: () => { monitoring.render(); setControls(); },
});
let pushTicketController=null;
const livePush=window.CloudPush.createCloudPushClient({
  getIdentity:()=>usable&&!document.hidden?'parent':null,
  getTicket:async()=>{
    pushTicketController=new AbortController();
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',
      signal:AbortSignal.any([pushTicketController.signal,AbortSignal.timeout(15000)]),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'push-ticket'})});
    if(!response.ok)throw Error('Live delivery is reconnecting');
    return response.json();
  },
  onConnection:connected=>{byId('live-indicator').dataset.messagesConnected=String(connected);messaging.setLive(connected);},
  onReady:()=>{void documents.refreshPending(true);window.dispatchEvent(new Event('cloud-student-report-refresh'));window.parent.postMessage({type:'bodeeguard-message-hint'},location.origin);void songRequests.refreshPending();},
  onSignal:hint=>{if(hint.kind==='refresh'){window.dispatchEvent(new Event('cloud-student-report-refresh'));void refresh();}
    if(hint.kind==='settings')void chores.refresh(true);
    if(hint.kind==='messages'){void documents.refreshPending(true);messaging.notify(hint.studentId);window.parent.postMessage({type:'bodeeguard-message-hint'},location.origin);}
    if(hint.kind==='screenshots')screenshots.refresh();
    if(hint.kind==='media')void songRequests.refreshPending(true);
  }
});

document.addEventListener('visibilitychange', () => {
  clearTimeout(timer);
  if (document.hidden) { connectionRefresh.stop(); pushTicketController?.abort(); livePush.stop(); clearRecovery(); byId('cloud-recovery').close(); }
  else { connectionRefresh.start(); refresh(); }
});
window.addEventListener('pagehide', () => { connectionRefresh.stop(); pushTicketController?.abort(); livePush.stop(); clearTimeout(timer); clearRecovery(); });
window.addEventListener('pageshow', event => { if (event.persisted) { usable = false; setControls(); connectionRefresh.start(); refresh(); } });
setupCloudAssistant({ endpoint, navigate: selectTab, onChange: feature => {
  void refresh();
  if (feature === 'math-coach') mathCoach.update();
  if (feature === 'games' || feature === 'family-games') void games.refresh();
  if (feature === 'coloring-studio' && currentTab === 'coloring-studio') coloringStudio.setActive(true);
  if (feature === 'chores') void chores.refresh(true);
  window.dispatchEvent(new CustomEvent('cloud-parent-settings-saved',{detail:{feature}}));
} });
setupStudentPreview({getSnapshot:()=>snapshot,endpoint});
mobile = setupCloudMobile({ navigate: selectTab, refresh });
mobile.setActive('overview');
const notificationNavigation = setupNotificationNavigation({ messaging, navigate: selectTab, getStudents: () => snapshot?.students || [] });
window.lucide?.createIcons();
setControls();
connectionRefresh.start();
refresh();
