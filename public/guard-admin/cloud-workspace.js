import { createFamilyRoster } from './cloud-workspace-family.js?v=20261227-overview';
import { createSchoolSchedulePanel } from './cloud-workspace-schedule.js';
import { createWorkspaceEditor } from './cloud-workspace-editor.js';
import { setupParentExitControls } from './cloud-parent-exit-controls.js?v=20261103-overview1';
import {setupAbekaAssessments} from './cloud-abeka-assessments.js?v=20261125-report-locks';
import { setupQuizletReview } from './cloud-quizlet-review.js?v=clarity3';
import { setupCloudBible } from './cloud-bible-family.js';
import { setupWhiteNoise } from './cloud-white-noise.js?v=20261109-white-noise1';
import { setupStudentPreview } from './cloud-student-preview.js?v=20261007-preview1';
import './cloud-push-client.js?v=games1';
import { createParentSessionRecovery, createParentSessionNotice } from './cloud-parent-session.js';
import { setupRecoveryBackups } from './cloud-retention.js';
import { parentActionFeedback } from './cloud-action-feedback.js';
import { createControlQueue, isIndependentControl, applyControlResult } from './cloud-control-queue.js?v=20261223-hosted-games';
import { setupWeeklyActivity } from './cloud-weekly-activity.js';
import { createConnectionRefresh } from './cloud-connection-refresh.js?v=20261226-close1';
import { setupDailyPlan } from './cloud-daily-plan.js?v=20261228-search';
import { setupParentStart } from './cloud-parent-start.js?v=20261125-pairing-dialog';
import { setupMainSchool } from './cloud-school-setup.js';
import { setupApprovedApps } from './cloud-approved-apps.js?v=20261215-access1';
import { setupCloudChores } from './cloud-chores.js?v=20261227-overview';
import { editStudentProfile } from './cloud-student-profile.js?v=20261007-avatar1';
import { editCloudSubject } from './cloud-school-editor.js?v=20261030-sites1';
import { setupActivityLibrary } from './cloud-activity-library.js?v=20261227-overview';
import { setupCloudSchoolReview } from './cloud-school-review.js?v=20261007-abeka-day1';
import { setupSidebarGroups, activateSidebarGroupForItem } from './navigation-groups.js';
import { connectionState, applyConnectionStatus, editSchedule } from './cloud-workspace-model.js?v=20261227-overview';
import { setupCloudMessages } from './cloud-messages.js?v=20261221-mobile-back';
import { setupSongRequests } from './cloud-song-requests.js?v=20261223-song-review';
import { setupMobileBack } from './cloud-mobile-back.js?v=20261221-mobile-back';
import { setupCloudMobile } from './cloud-mobile.js?v=clarity3';
import { setupCloudCalendar } from './cloud-calendar.js?v=20261125-first-day';
import { setupCloudReports } from './cloud-reports.js?v=20261221-guardian-recovery';
import { setupUpdateProgress } from './cloud-update-progress.js?v=20261228-inline';
import { setupCloudRecords } from './cloud-records.js?v=20261214-reports1';
import { setupCloudFiles } from './cloud-files.js?v=20261214-send';
import { setupCloudDocuments } from './cloud-documents.js?v=20261214-sent1';
import { setupCloudGames } from './cloud-games-ui.js?v=20261227-family-clock';
import { setupCloudLearningVideos } from './cloud-learning-videos-ui.js';
import { setupCloudAssistant } from './cloud-assistant.js?v=clarity3';
import { setupCloudDailyQuestions } from './cloud-daily-questions.js?v=20261214-reports1';
import { setupCloudPractice } from './cloud-practice.js?v=20261214-reports1';
import { setupCloudGeography } from './cloud-geography.js?v=20261214-reports1';
import { setupCloudSpanish } from './cloud-spanish.js?v=20261214-reports1';
import { setupCloudColoringStudio } from './cloud-coloring-studio.js?v=20261213-review';
import { setupCloudScreenshots } from './cloud-screenshots.js';
import { setupMonitoring } from './cloud-monitoring.js?v=20261227-connections';
import { setupCloudMathCoach } from './cloud-math-coach.js?v=20261007-family1';
import { setupCloudSpelling } from './cloud-spelling.js?v=20261005-multi1';
import { setupCloudVocabulary } from './cloud-vocabulary.js?v=20261005-multi1';
import { setupCloudPoems } from './cloud-poems.js?v=20261110-written1';
import { setupCloudQuizzes } from './cloud-quizzes.js';
import { setupCloudWorksheets } from './cloud-worksheets.js';
import { setupCloudReading } from './cloud-reading.js?v=20261214-reports1';
import { setupCloudTyping } from './cloud-typing.js?v=20260911-controls1';
import { setupCloudEconomy } from './cloud-economy.js?v=20261223-inline-gift';
import { setupCloudLegacyArchive } from './cloud-legacy-archive.js';

import { setupNotificationNavigation } from './cloud-notification-navigation.js?v=20261217-safari1';
const endpoint = '/guard/dashboard/bridge/';
let currentTab = 'overview', messageReturnTab = 'overview';
const messaging = setupCloudMessages({ endpoint, onBack: () => selectTab(mobileBack?.previousTab() || messageReturnTab), getSnapshot: () => snapshot, saveControl: (action,data) => mutate(action,data,{notify:false}) });
const byId = id => document.getElementById(id);
let snapshot = null;
let inFlight = null;
let timer = null;
let failures = 0;
let usable = false;
let mutating = false;
let recoveryGeneration = 0;
let mobile = null, mobileBack = null;
const updateProgress = setupUpdateProgress({
  async sendCommand(data) {
    if (!usable) throw Error('Wait for the dashboard to reconnect.');
    // Explicit update requests use the existing authenticated dashboard bridge.
    let result, response;
    try {
      response = await fetch(endpoint, { method:'POST', credentials:'same-origin', cache:'no-store',
        signal:AbortSignal.timeout(15000), headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'computer-command', ...data}) });
      result = await response.json();
    } catch { throw Error('Request unconfirmed. Check the computer’s status before trying again.'); }
    const expected = data.kind === 'update-queue' ? 'queued' : data.kind === 'update-cancel' ? 'cancelled' : 'sent';
    if (!response.ok || result.delivery !== expected) throw Error(result.error || 'Request not sent. Check the connection and try again.');
    return result;
  },
  getSnapshot: () => snapshot, connectionState, now: () => monitoring.connectionNow(),
  refreshReports: () => reports.updateComputers()
});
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
function selectTab(id, report, gameTarget) {
  quizletReview.update(id);
  chores.setActive(id === 'chores');
  weeklyActivity.setActive(id === 'overview');
  approvedApps.setActive(id === 'apps');
  dailyPlan.setActive(id === 'daily-plan');
  if(id==='science-spelling')id='spelling';
  const item = document.querySelector(`.nav-item[data-tab="${id}"]`);
  if (!item || !byId(`tab-${id}`)) return;
  if (id === 'messages' && currentTab !== 'messages') messageReturnTab = currentTab;
  mobileBack?.leaving();
  currentTab = id;
  connectionRefresh.setView(id);
  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav === item);
    if (nav === item) nav.setAttribute('aria-current', 'page'); else nav.removeAttribute('aria-current');
  });
  document.querySelectorAll('.tab-content').forEach(tab => tab.classList.toggle('active', tab.id === `tab-${id}`));
  activateSidebarGroupForItem(item);
  messaging.setActive(id === 'messages');
  reports.setActive(id, report);
  spelling.setActive(id === 'spelling');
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
  games.setActive(id === 'family-games', gameTarget);
  learningVideos.setActive(id === 'learning-videos');
  byId(`tab-${id}`).querySelector('h1')?.setAttribute('tabindex', '-1');
  byId(`tab-${id}`).querySelector('h1')?.focus();
  mobile?.setActive(id);
  mobileBack?.visit(id);
  if (id === 'calendar') calendar.render(true);
}
function setControls() {
  document.querySelectorAll('[data-cloud-mutation], #add-student-btn, #add-subject-btn, #edit-school-schedule').forEach(control => {
    control.disabled = !usable || mutating || (control.dataset.cloudIndependent !== 'true' && controlQueue.busy) || control.dataset.requiresDevice === 'false' || control.dataset.actionPending === 'true';
  });
}
function showSnapshot() {
  if (!snapshot) return;
  updateProgress.sync();
  queueMicrotask(()=>void chores.refresh());
  // Refresh action labels immediately; monitoring restores any open action menu.
  monitoring.render();
  weeklyActivity.update();
  renderComputers();
  approvedApps.updateIdentity();
  parentExitControls.render();
  quizletReview.update(currentTab);
  renderStudents();
  renderSubjects();
  dailyPlan.update();
  mainSchool.render();
  parentStart.update();
  reports.update();
  schoolReview.update();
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
const abekaAssessments=setupAbekaAssessments({getSnapshot:()=>snapshot,endpoint,node,button,navigate:()=>selectTab('reports','assessment'),refreshOverview:refresh});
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
      // Bootstrap even if the live connection is unavailable. While connected,
      // media hints keep the count current without another periodic query.
      if (!livePush.isConnected()) void coloringStudio.refreshPending();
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
const { field, selectField, editor } = createWorkspaceEditor({
  byId, node, canEdit: () => usable && !mutating, isSaving: () => mutating,
});
const { renderComputers, renderStudents } = createFamilyRoster({
  byId, node, button, updateProgress, selectTab, setControls, mutate, showRecovery, refresh, field, editor,
  getSnapshot: () => snapshot, connectionNow: () => monitoring.connectionNow(),
  canEdit: () => usable && !mutating,
});

function renderSubjects() { activityLibrary.render(); }

const { renderSchedule, renderSchoolCalendar, addSchoolBreak, addDayException } = createSchoolSchedulePanel({
  byId, node, button, getSnapshot: () => snapshot, field, selectField, editor, mutate,
  renderCalendar: () => calendar.render(), showTerm: false,
});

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
const chores = setupCloudChores({endpoint,navigate:selectTab});
const monitoring = setupMonitoring({
  decorateChoreCard: chores.updateCard,
  checkClose: () => connectionRefresh.afterClose(),
  setControls,
  editProfilePhoto: student => editStudentProfile({ student, editor, field, mutate, photoOnly: true }),
  getSnapshot: () => snapshot,
  mutate: (action,data) => mutate(action,data,{notify:false}),
  navigate: selectTab,
  openMessages: studentId => { selectTab('messages'); messaging.openStudent(studentId); },
  showError: feedback,
  mobile: () => mobile
});
const approvedApps = setupApprovedApps({ endpoint, students: () => snapshot?.students || [],
  manageGame: (studentId, key) => selectTab('family-games', undefined, {studentId, key})
});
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
const coloringStudio = setupCloudColoringStudio({ endpoint, navigate: selectTab });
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
const reports = setupCloudReports({ records, getSnapshot: () => snapshot, connectionNow: () => monitoring.connectionNow(), node, button,
  updateProgress,
  learning: { reading, daily: dailyQuestions, practice, geography, spanish }, abekaAssessments });
const typing = setupCloudTyping({ endpoint, mutate, editor, node, button });
const economy = setupCloudEconomy({ endpoint, mutate, editor, field, node, button });
const legacy = setupCloudLegacyArchive({ root: byId('cloud-legacy-import'), onApplied: refresh });
const games = setupCloudGames({ root: byId('cloud-family-games'), parent: true, assetBase: new URL('/guard-admin/family-games/v1/', location.href), request: async (kind, input = {}) => {
  if(kind==='unlock') return mutate('computer-command',{kind:'game-unlock',studentId:input.studentId,unlocked:input.unlocked});
  const body = kind === 'action' ? { action: 'game-action', gameAction: input.action, id: input.id, matchId: input.matchId, revision: input.revision }
    : { ...input, action: kind === 'license' ? 'game-license' : kind === 'tabletop' ? 'game-tabletop' : kind === 'settings' ? 'game-settings' : kind === 'add-time' ? 'game-add-time' : 'game-room' };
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
function refreshDashboard() {
  if (usable && livePush.isConnected()) void coloringStudio.refreshPending();
  return refresh();
}
byId('cloud-refresh').addEventListener('click', refreshDashboard);
byId('add-student-btn').addEventListener('click', () => editor('Add Student', [field('Name', 'name'), field('Grade level (optional)', 'grade', '', { required: false, maxLength: 30 })], form => mutate('add-student', { name: form.get('name'), grade: form.get('grade') })));

byId('add-school-break').addEventListener('click', () => addSchoolBreak());
byId('add-day-exception').addEventListener('click', () => addDayException());
byId('cloud-recovery-close').addEventListener('click', () => byId('cloud-recovery').close());
byId('cloud-recovery').addEventListener('close', clearRecovery);
const connectionRefresh = createConnectionRefresh({
  onIdleChange: idle => { clearTimeout(timer); if (!idle) void refresh(); },
  refresh: async signal => {
    if (!usable) return;
    const response = await fetch(endpoint, {method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),body:JSON.stringify({action:'connection-status'})});
    if (!response.ok) throw new Error('Connection check unavailable');
    const status = await response.json(); signal.throwIfAborted();
    const connectionFrom = snapshot;
    snapshot = applyConnectionStatus(connectionFrom, status);
    updateProgress.render();
    reports.updateComputers();
    monitoring.render({ connectionFrom });
    renderComputers();
    screenshots.update(snapshot); setControls();
  },
  onError: () => { monitoring.render({ connectionFrom: snapshot }); setControls(); },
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
  onUpdate: updateProgress.receive,
  onConnection: connected => {
    if (!connected) updateProgress.disconnected();
    byId('live-indicator').dataset.messagesConnected=String(connected); messaging.setLive(connected);
  },
  onReady:()=>{approvedApps.scanSignal();void documents.refreshPending(true);window.dispatchEvent(new Event('cloud-student-report-refresh'));window.parent.postMessage({type:'bodeeguard-message-hint'},location.origin);void songRequests.refreshPending();void coloringStudio.refreshPending();},
  onSignal:hint=>{if(hint.kind==='refresh'){window.dispatchEvent(new Event('cloud-student-report-refresh'));void refresh();}
    if(hint.kind==='settings'){
      if(currentTab==='chores')void chores.refresh(true);
      approvedApps.scanSignal(hint.studentId);
    }
    if(hint.kind==='messages'){void documents.refreshPending(true);messaging.notify(hint.studentId);window.parent.postMessage({type:'bodeeguard-message-hint'},location.origin);}
    if(hint.kind==='screenshots')screenshots.refresh();
    if(hint.kind==='media')void songRequests.refreshPending(true);
    if(hint.kind==='coloring')coloringStudio.signal();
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
mobile = setupCloudMobile({ navigate: selectTab, refresh: refreshDashboard });
mobile.setActive('overview');
mobileBack = setupMobileBack({ navigate: selectTab, messaging });
const notificationNavigation = setupNotificationNavigation({ messaging, coloringStudio, navigate: selectTab, getStudents: () => snapshot?.students || [] });
window.lucide?.createIcons();
setControls();
connectionRefresh.start();
refresh();
