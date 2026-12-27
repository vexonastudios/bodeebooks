import { PLAN_GROUPS, dailyPlanCards, saveDailyPlan, familyPlanCards, templateFromCards, applyFamilyPlan, differsFromFamily, movePlanCard, useSchoolWeekdays, isSchoolWeekdays } from './cloud-daily-plan-model.js';
import { activityAccent } from './cloud-activity-colors.js';
const make = (tag, cls = '', text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };
const requiredDaysText = card => isSchoolWeekdays(card.days) ? 'Required Mon–Fri · weekends optional' : `Required ${card.days.length === 7 ? 'every day' : card.days.map(d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ')}`;
const icon = name => {
  const el = make('i');
  el.dataset.lucide = name;
  el.setAttribute('aria-hidden', 'true');
  return el;
};
const action = (label, symbol, fn, cls = 'btn btn-secondary') => {
  const el = make('button', cls);
  const glyph = icon(symbol);
  glyph.classList.add('nav-icon');
  el.type = 'button';
  el.append(glyph, document.createTextNode(label));
  el.onclick = fn;
  return el;
};
export function setupDailyPlan({ getSnapshot, mutate, navigate, editSubject, chooseSchool, endpoint = '/guard/dashboard/bridge/' }) {
  const stylesheet = make('link'); stylesheet.rel = 'stylesheet'; stylesheet.href = '/guard-admin/cloud-daily-plan.css?v=20261223-course-restart'; document.head.append(stylesheet);
  const nav = action('Daily plan', 'list-checks', () => navigate('daily-plan'), 'nav-item'); nav.dataset.tab = 'daily-plan';
  document.querySelector('.sidebar-nav .nav-item[data-tab="overview"]')?.after(nav);
  const section = make('section', 'tab-content'); section.id = 'tab-daily-plan'; section.setAttribute('aria-label', 'Daily plan');
  const head = make('div', 'tab-header'), title = make('h1', '', 'Daily plan'); title.prepend(icon('list-checks')); head.append(title, action('School calendar', 'calendar-days', () => navigate('calendar')));
  const controls = make('div', 'daily-plan-controls'), label = make('label', '', 'Plan for'), child = make('select', 'admin-select'); child.setAttribute('aria-label', 'Plan for child'); label.append(child);
  const save = action('Save plan', 'save', () => void commit(), 'btn btn-primary'), discard = action('Discard changes', 'undo-2', () => { changes.clear(); void load(); });
  const status = make('p', 'daily-plan-status'); status.setAttribute('role', 'status');
  const retry = action('Reload plan', 'refresh-cw', () => void load());
  const saveApply = action('Save & apply…', 'users-round', async () => { if (await commit()) reviewApply(); }, 'btn btn-primary');
  controls.append(label, status, retry, discard, save, saveApply);
  const help = make('p', 'cloud-note', 'Choose what your children can use here. Drag activities, or use “Move to.” Put anything you do not want them using in Not allowed.');
  const family = make('div', 'daily-plan-family'), familyCopy = make('div'), familyTitle = make('strong'), familyText = make('p');
  familyTitle.append(icon('users-round'), document.createTextNode('Family default')); familyCopy.append(familyTitle, familyText);
  const editDefault = action('Edit family default', 'layout-template', () => selectPlan('family'));
  const copyDefault = action('Use this plan as default', 'copy', () => {
    if (busy || !captured) return;
    const draft = templateFromCards(cards); child.value = loadedChild = 'family';
    cards = familyPlanCards(captured, draft); changes.clear(); changes.set('family', true); render();
    notify('Copied into a family draft. Save default, then apply it to your children.');
  });
  const applyDefault = action('Apply default…', 'users-round', () => reviewApply(), 'btn btn-primary');
  const familyActions = make('div', 'daily-plan-family-actions'); familyActions.append(editDefault, copyDefault, applyDefault); family.append(familyCopy, familyActions);
  const layout = make('div', 'daily-plan-layout'), board = make('div', 'daily-plan-board'), available = make('div', 'daily-plan-available'), blocked = make('div', 'daily-plan-blocked');
  layout.append(available, board);
  const catalog = make('div', 'daily-plan-catalog-tools');
  const differences = make('input'); differences.type = 'checkbox'; differences.onchange = () => render();
  const differencesLabel = make('label', 'daily-plan-differences', 'Show only differences from family plan'); differencesLabel.prepend(differences);
  const preview = action('Preview child activities', 'eye', () => showPlanPreview(cards, getSnapshot().students.find(s => s.id === loadedChild)?.name || 'Family'));
  catalog.append(differencesLabel, preview);
  const school = action('Choose school', 'school', openSchoolSetup);
  catalog.append(school);
  if (editSubject) catalog.append(action('Add school website or subject', 'plus', () => {
    if (changes.size) { notify('Save or discard your plan before adding a subject.', true); return; }
    editSubject();
  }));
  section.append(head, help, family, controls, catalog, layout); document.querySelector('.main-content').append(section);
  const shortcut = action('Daily plan', 'list-checks', () => navigate('daily-plan'));
  shortcut.classList.add('cloud-daily-plan-shortcut');
  const overviewActions = document.querySelector('#overview-actions');
  (overviewActions || document.querySelector('#tab-overview .tab-header'))?.append(shortcut);
  let active = false, loadedChild = null, captured = null, details = {}, cards = [], generation = 0, busy = false;
  const changes = new Map(), groups = new Map(), openOptions = new Set();
  const search = make('input', 'admin-input'); search.type = 'search'; search.placeholder = 'Find any activity, including Quizlet…'; search.setAttribute('aria-label', 'Find an activity in any column'); search.oninput = () => render();
  const find = make('label', 'daily-plan-search'); find.append(icon('search'), search); catalog.prepend(find);
  for (const [id, title, description, symbol] of PLAN_GROUPS) {
    const column = make('div', 'daily-plan-column'); column.dataset.planGroup = id;
    const heading = make('h2'), count = make('span', 'daily-plan-count'); heading.id = `daily-plan-heading-${id}`;
    heading.append(icon(symbol), document.createTextNode(title), count); column.append(heading, make('p', 'cloud-note', description));
    const weekdays = id === 'school' ? action('Use Mon–Fri for school', 'calendar-days', () => {
      if (busy) return;
      const updated = useSchoolWeekdays(cards);
      for (const card of updated) changed(card);
      render();
      notify('School is required Monday–Friday in this draft. Save to keep this change.');
    }, 'btn btn-secondary daily-plan-weekdays') : null;
    if (weekdays) column.append(weekdays);
    const list = make('div', 'daily-plan-list'); list.setAttribute('role', 'region'); list.setAttribute('aria-labelledby', heading.id); list.tabIndex = 0;
    column.append(list); groups.set(id, { column, list, count, weekdays });
    column.ondragover = e => { if (!busy && e.dataTransfer.types.includes('text/plain')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; column.classList.add('drag-over'); } };
    column.ondragleave = e => { if (!column.contains(e.relatedTarget)) column.classList.remove('drag-over'); };
    column.ondrop = e => { e.preventDefault(); clearDrag(); const card = cards.find(c => c.key === e.dataTransfer.getData('text/plain')); if (card && !busy) move(card, id); };
    (id === 'anytime' ? available : id === 'blocked' ? blocked : board).append(column);
  }
  available.append(blocked);
  function clearDrag() { layout.querySelectorAll('.drag-over,.dragging').forEach(n => n.classList.remove('drag-over', 'dragging')); }
  function notify(text, error = false) { status.textContent = text; status.dataset.error = String(error); }
  function updateControls() {
    const isFamily = child.value === 'family', hasDefault = !!captured?.rules.dailyPlanTemplate;
    const missingDefaults = isFamily ? cards.filter(card => ['handwriting','numerals'].includes(card.preset) && !card.subjectId && !captured?.rules.dailyPlanTemplate?.activities?.some(entry => entry.key === `preset:${card.preset}`)) : [];
    const newDefault = missingDefaults.length > 0;
    save.replaceChildren(icon('save'), document.createTextNode(isFamily ? 'Save default' : 'Save plan'));
    saveApply.hidden = !isFamily;
    save.classList.toggle('btn-primary', !isFamily); save.classList.toggle('btn-secondary', isFamily);
    save.disabled = busy || !captured || (!changes.size && (!isFamily || hasDefault && !newDefault)); discard.hidden = !changes.size; child.disabled = busy; retry.disabled = busy || changes.size > 0;
    saveApply.disabled = save.disabled || !getSnapshot()?.students.some(s => !s.archived_at);
    editDefault.hidden = isFamily; editDefault.disabled = busy; copyDefault.hidden = isFamily; copyDefault.disabled = busy || !captured;
    applyDefault.disabled = busy || !hasDefault || newDefault || changes.size > 0 || !getSnapshot()?.students.some(s => !s.archived_at);
    familyText.textContent = isFamily
      ? newDefault && hasDefault ? `New activities are available in your default plan: ${missingDefaults.map(card => card.title).join(', ')}. Save default, then apply it to the children who should receive them.` : 'Built-in activities are allowed for every child by default. Apply this plan to assign its allowed activities to all or selected children. Move any activity to Not allowed to exclude it.'
      : 'Apply the family plan to assign its allowed activities to this child. Excluded activities stay visible below in Not allowed. Later family edits take effect when you apply them again.';
    differencesLabel.hidden = isFamily || !hasDefault;
    preview.disabled = busy || !captured;
    preview.hidden = isFamily;
    const weekdays = groups.get('school')?.weekdays;
    if (weekdays) weekdays.disabled = busy || !cards.some(card => card.placement === 'school' && !isSchoolWeekdays(card.days));
    if (!isFamily && hasDefault) {
      const count = cards.filter(card => differsFromFamily(card, captured.rules.dailyPlanTemplate)).length;
      familyTitle.replaceChildren(icon('users-round'), document.createTextNode(count ? `${count} ${count === 1 ? 'activity differs' : 'activities differ'} from family plan` : 'Matches family plan'));
    } else familyTitle.replaceChildren(icon('users-round'), document.createTextNode('Family default'));
    window.lucide?.createIcons();
  }
  function changed(card, speedOnly = false) {
    const draft = structuredClone(card);
    if (speedOnly && (!changes.has(card.key) || changes.get(card.key).speedOnly)) draft.speedOnly = true;
    changes.set(card.key, draft);
    notify('Unsaved changes');
    updateControls();
  }
  function openSchoolSetup() {
    if (busy) return;
    if (changes.size) { notify('Save or discard your Daily Plan changes before changing school websites.', true); return; }
    if (chooseSchool) { chooseSchool(loadedChild === 'family' ? null : loadedChild); return; }
    navigate('students');
    const panel = document.getElementById('family-school-setup');
    if (panel) { panel.open = true; panel.scrollIntoView({ block: 'start' }); panel.querySelector('summary')?.focus(); }
  }
  function move(card, placement, focus = false) {
    if (busy || card.placement === placement) return;
    movePlanCard(card, placement);
    changed(card); render();
    notify(`${card.title} moved to ${PLAN_GROUPS.find(group => group[0] === placement)[1]}. Unsaved changes.`);
    if (focus) {
      const select = section.querySelector(`[data-plan-key="${CSS.escape(card.key)}"] select`);
      (select || search).focus({ preventScroll: true });
      if (select) { const list = groups.get(placement).list, bounds = list.getBoundingClientRect(), target = select.getBoundingClientRect(); if (target.bottom > bounds.bottom) list.scrollTop += target.bottom - bounds.bottom + 12; else if (target.top < bounds.top) list.scrollTop -= bounds.top - target.top + 12; }
    }
  }
  function field(text, input) { const label = make('label', 'daily-plan-field', text); label.append(input); return label; }
  function cardView(card) {
    const isBlocked = card.placement === 'blocked';
    const alwaysOpen = !isBlocked && card.placement !== 'scheduled' && (card.alwaysOpen ?? card.placement === 'school');
    const el = make('article', 'daily-plan-card'); el.dataset.planKey = card.key; el.draggable = !busy;
    el.style.setProperty('--plan-accent', activityAccent(card));
    el.addEventListener('dragstart', e => { if (e.target.closest('input,select,button,summary')) { e.preventDefault(); return; } e.dataTransfer.setData('text/plain', card.key); e.dataTransfer.effectAllowed = 'move'; el.classList.add('dragging'); });
    el.addEventListener('dragend', clearDrag);
    const heading = make('div', 'daily-plan-card-title'); heading.append(icon(card.icon), make('strong', '', card.title), icon('grip-vertical')); el.append(heading);
    const summary = card.module === 'drivers-education' && !isBlocked ? (card.limitMinutes??240)+' minute daily limit · '+card.goal+' minute practice goal' : isBlocked ? card.preset === 'quizlet' ? 'Optional flashcards and study sets. Move to allow.' : 'Hidden from the child; saved work is kept.' : card.key === 'school' ? 'All school websites assigned to each child, such as Abeka, BJU and a separate math site.' : card.portal ? 'This website has its own required days and completion.' : card.assignedWork ? 'Finish assigned work · only when required' : card.placement === 'school' ? `${card.goal} minutes of schoolwork` : card.limitMinutes ? `${card.limitMinutes} minutes per day` : 'Uses your activity settings';
    if (card.preset === 'handwriting') el.append(make('p', 'daily-plan-card-summary', isBlocked ? 'Letters handwriting practice. Move to allow.' : card.placement === 'school' ? `${card.goal} minutes of handwriting practice` : 'Learn to form letters with guided handwriting practice. Optional unless you move it to School.'));
    if (card.preset === 'numerals') el.append(make('p', 'daily-plan-card-summary', isBlocked ? 'Roman numeral practice. Move to allow.' : card.placement === 'school' ? `${card.goal} minutes of Roman numeral practice` : 'Learn Roman numerals with guided practice. Optional unless you move it to School.'));
    if (card.preset === 'grammar') el.append(make('p', 'daily-plan-card-summary', isBlocked ? 'Grammar video lessons for grades 5–8. Move to allow.' : card.placement === 'school' ? `${card.goal} minutes of Grammar study` : '42 grammar video lessons with captions and thinking pauses.'));
    if (summary !== 'Uses your activity settings' && !['handwriting','numerals','grammar'].includes(card.preset)) el.append(make('p', 'daily-plan-card-summary', summary));
    if (card.preset === 'grammar' && !isBlocked) el.append(make('p', 'cloud-note', 'Study time is tracked here. The course does not report lesson completion or scores.'));
    if (card.placement === 'school') el.append(make('p', 'daily-plan-required-days', requiredDaysText(card)));
    if (!isBlocked && card.module === 'math-coach') el.append(make('p', 'cloud-note', 'AI permission and question allowance still apply in Math Coach settings.'));
    if (card.module === 'drivers-education') {el.append(make('p','cloud-note','Texas Road School · Windows. Twenty self-paced course days. Driving and questions must pass; practice minutes alone do not complete a day.'));el.append(action('View course progress','route',()=>void showDriverProgress()));}
    if (!isBlocked && card.module === 'long-division') el.append(make('p', 'cloud-note', 'Assign this to School and set Required minutes for daily practice. Long Division works without AI question allowance.'));
    if (alwaysOpen) el.append(make('p', 'daily-plan-hours', card.module==='drivers-education'?'No opening-hours restriction · daily limit still applies':'Always open · no time cutoff'));
    else if (!isBlocked && card.start) el.append(make('p', 'daily-plan-hours', `${card.days.length === 7 ? 'Every day' : card.days.map(d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ')} · ${card.start}–${card.end}`));
    if (isBlocked && card.notAssigned) el.append(make('p', 'daily-plan-off', 'Not assigned to this child. Move to an allowed group, or apply the family default.'));
    if (isBlocked && (card.disabled || card.globallyDisabled)) el.append(make('p', 'daily-plan-off', 'Move to an allowed group to enable it for this child.'));
    const select = make('select', 'admin-select'); select.setAttribute('aria-label', `Move ${card.title} to`);
    const prompt = make('option', '', 'Move to…'); prompt.value = ''; prompt.disabled = true; select.append(prompt);
    for (const [id, name] of PLAN_GROUPS) { const option = make('option', '', name); option.value = id; option.disabled = id === card.placement || card.module === 'drivers-education' && id === 'after_school'; select.append(option); } select.value = ''; select.onchange = () => move(card, select.value, true); select.disabled = busy;
    const moveField = field('', select); moveField.classList.add('daily-plan-move'); el.append(moveField);
    if (card.portal) {
      if (card.key === 'school') el.append(make('p', 'daily-plan-school-help', 'This plan sets school requirements and timing. Choose each child’s website in Students → Your children’s schools.'));
      el.append(action(card.key === 'school' ? 'Set websites for each child' : 'Manage school websites', 'school', openSchoolSetup, 'btn btn-secondary daily-plan-school-link'));
    }
    if (isBlocked) return el;
    if(card.module==='drivers-education'){
      const box=make('div','daily-plan-driver-limit'),limit=make('input','admin-input');
      limit.type='number';limit.min='1';limit.max='480';limit.inputMode='numeric';limit.value=card.limitMinutes??240;
      limit.setAttribute('aria-label','Driver’s Education daily time limit in minutes');
      const choose=value=>{card.limitMinutes=Number(value);limit.value=value;changed(card);el.querySelector('.daily-plan-card-summary').textContent=card.limitMinutes+' minute daily limit · '+card.goal+' minute practice goal';};
      limit.onchange=()=>choose(limit.value);box.append(field('Daily time limit (minutes)',limit));
      const presets=make('div','daily-plan-limit-presets');
      for(const minutes of [15,30,60])presets.append(action(minutes+' min','clock',()=>choose(minutes)));
      box.append(presets,make('p','cloud-note','Maximum total time each day, across visits. Driving, questions and menus count; downloads do not. Resets at midnight in your family time zone.'));
      el.append(box);
    }
    const settings = make('details', 'daily-plan-card-settings'), toggle = make('summary'); toggle.append(icon('sliders-horizontal'), document.createTextNode('Times & options')); settings.append(toggle);
    settings.open = openOptions.has(card.key);
    settings.ontoggle = () => { if (settings.isConnected) { if (settings.open) openOptions.add(card.key); else openOptions.delete(card.key); } };
    if (loadedChild !== 'family' && typeof card.allowLessonSpeed === 'boolean') {
      const label = make('label', 'daily-plan-abeka-speed'), speed = make('input');
      speed.type = 'checkbox';
      speed.checked = card.allowLessonSpeed;
      speed.onchange = () => { card.allowLessonSpeed = speed.checked; changed(card, true); };
      label.append(speed, make('span', '', 'Allow lesson speed changes'));
      settings.append(label, make('p', 'cloud-note', 'Turn off to hide the speed button and keep Abeka at 1× in the updated Windows app.'));
    }
    if (card.placement === 'school' && !card.portal && !card.assignedWork) {
      const goal = make('input', 'admin-input'); goal.type = 'number'; goal.min = '1'; goal.max = '480'; goal.value = card.goal; goal.onchange = () => { card.goal = Number(goal.value); changed(card); }; settings.append(field(card.module === 'drivers-education'?'Practice goal (minutes)':'Required minutes', goal));if(card.module==='drivers-education')settings.append(make('p','cloud-note','The practice goal is separate from the maximum daily time. Passing a course day still requires its driving and questions.'));
    }
    if (card.limitMinutes !== null && card.module !== 'drivers-education') {
      const limit = make('input', 'admin-input'); limit.type = 'number'; limit.min = '1'; limit.max = '480'; limit.value = card.limitMinutes ?? 60; limit.onchange = () => { card.limitMinutes = Number(limit.value); changed(card); }; settings.append(field(card.module === 'drivers-education'?'Daily session limit (minutes)':'Daily media minutes', limit));
    }
    const days = make('fieldset', 'daily-plan-days'); days.append(make('legend', '', card.placement === 'school' ? 'Required work days' : 'Days'));
    for (const [d, name] of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].entries()) { const input = make('input'); input.type = 'checkbox'; input.checked = card.days.includes(d); input.onchange = () => { card.days = input.checked ? [...card.days, d].sort() : card.days.filter(n => n !== d); const summary = el.querySelector('.daily-plan-required-days'); if (summary) summary.textContent = requiredDaysText(card); changed(card); }; days.append(field(name, input)); }
    settings.append(days);
    const hours = make('div', 'daily-plan-hours-inputs');
    for (const [key, text] of [['start','From'],['end','Until']]) { const input = make('input', 'admin-input'); input.type = 'time'; input.value = card[key] === '24:00' ? '00:00' : card[key] || ''; input.onchange = () => { card[key] = key === 'end' && input.value === '00:00' ? '24:00' : input.value || null; changed(card); }; hours.append(field(text, input)); }
    if (!alwaysOpen) settings.append(hours);
    if (!alwaysOpen && card.placement !== 'scheduled') settings.append(action('No time window', 'clock', () => { card.start = card.end = null; changed(card); render(); }));
    settings.append(make('p', 'cloud-note', alwaysOpen ? 'School remains available on days off. These days only decide when work is required; after-school activities do not wait for optional work.' : card.placement === 'school' ? 'School calendar hours also apply.' : card.placement === 'after_school' ? 'Waits for required work on school days. On days off, only your activity hours and daily limits apply.' : 'These hours work independently of the school calendar.'));
    if (card.module && card.module !== 'drivers-education') settings.append(action('Activity settings', 'settings', () => { if (!changes.size || confirm('Keep this draft and open activity settings? Return to Daily plan to save it.')) navigate(card.module === 'games' ? 'family-games' : card.module === 'art-studio' || card.module === 'typing' ? 'students' : card.module); }));
    el.append(settings); el.querySelectorAll('input,button').forEach(n => { n.disabled = busy; }); return el;
  }
  function render() {
    for (const el of section.querySelectorAll('.daily-plan-card-settings')) { const key = el.closest('[data-plan-key]').dataset.planKey; if (el.open) openOptions.add(key); else openOptions.delete(key); }
    for (const [id, { list, count, weekdays }] of groups) {
      const scrollTop = list.scrollTop, entries = cards.filter(c => c.placement === id), query = search.value.trim().toLocaleLowerCase();
      const visible = entries.filter(card => card.title.toLocaleLowerCase().includes(query) && (child.value === 'family' || !differences.checked || !captured?.rules.dailyPlanTemplate || differsFromFamily(card, captured.rules.dailyPlanTemplate)));
      count.textContent = query ? `${visible.length}/${entries.length}` : String(entries.length);
      if (weekdays) weekdays.disabled = busy || !entries.some(card => !isSchoolWeekdays(card.days));
      list.replaceChildren(...visible.map(cardView));
      if (!visible.length) list.append(make('p', 'daily-plan-empty', differences.checked && child.value !== 'family' ? 'No differences in this group.' : query ? 'No matching activities. Try another name.' : 'Drop an activity here'));
      list.scrollTop = scrollTop;
    }
    updateControls(); window.lucide?.createIcons();
  }
  async function showDriverProgress() {
    const dialog=make('dialog','cloud-modal daily-plan-course-progress');
    const body=make('div','daily-plan-course-students'), notice=make('p','cloud-note');
    notice.setAttribute('role','status');
    const students=getSnapshot().students.filter(s=>loadedChild==='family'||s.id===loadedChild);
    dialog.append(make('h2','','Driver’s Education'),notice,body,action('Close','x',()=>dialog.close()));
    document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.showModal();
    const request=async (payload,message)=>{
      const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||message);
      return result;
    };
    function showScores(container,progress){
      container.append(make('p','',progress.completedDays+' of '+progress.totalDays+' course days passed · Day '+progress.currentDay));
      container.append(make('p','','Chapters passed: '+progress.chapter+' of '+progress.chapters));
      for(const drive of progress.drivingResults||[])container.append(make('p','','Day '+progress.resultDay+' · '+drive.chapter+': '+drive.score+'% · '+(drive.passed?'Passed':'Retry needed')));
      if(progress.questionnaireScore!=null)container.append(make('p','','Last questionnaire: '+progress.questionnaireScore+'%'));
    }
    function renderProgress(data){
      body.replaceChildren();
      for(const student of students){
        const progress=(data.children||[]).find(p=>p.studentId===student.id),item=make('article','daily-plan-card');
        item.append(make('h3','',student.name));
        if(progress){
          showScores(item,progress);
          item.append(make('p','',progress.nextAction));
          if(progress.retryDriving||progress.retryQuestions)item.append(make('p','','Review and retry needed.'));
        }else item.append(make('p','','Not started'));
        const history=progress?.previousAttempts??[];
        if(history.length){
          const list=make('details','daily-plan-course-history');
          list.append(make('summary','','Previous attempts ('+history.length+')'));
          for(const attempt of history){
            const entry=make('section');
            entry.append(make('h4','','Archived '+new Date(attempt.archivedAt).toLocaleDateString()+' · '+(attempt.restartedBy==='child'?'Child restarted':'Parent restarted')));
            showScores(entry,attempt.summary);
            list.append(entry);
          }
          item.append(list);
        }
        if(data.courseRestartAvailable&&progress?.canRestart){
          const confirmBox=make('section','daily-plan-course-confirmation');
          const open=action('Start over from Day 1','rotate-ccw',()=>{
            confirmBox.hidden=false;
            cancel.focus();
          });
          const cancel=action('Keep progress','x',()=>{confirmBox.hidden=true;open.focus();});
          const restartId=crypto.randomUUID();
          const confirm=action('Yes, start over','rotate-ccw',async()=>{
            confirm.disabled=cancel.disabled=open.disabled=true;
            notice.textContent='Starting a fresh attempt for '+student.name+'…';
            try{
              const result=await request({action:'drivers-education-restart',studentId:student.id,
                restartId,expectedAttemptId:progress.attemptId??null},'Could not restart the course.');
              if(!result.restarted)throw Error('Could not confirm the restart. Refresh and try again.');
              if(dialog.open){
                notice.textContent=student.name+' can start at Day 1. Their previous attempt is saved.';
                item.querySelectorAll('button').forEach(button=>{button.disabled=true;});
                try{await loadProgress();}catch{notice.textContent+=' Close and reopen this view to refresh.';}
              }
            }catch(error){
              notice.textContent=error.message;
              confirm.disabled=cancel.disabled=open.disabled=false;
            }
          });
          confirmBox.hidden=true;
          const actions=make('div','daily-plan-course-actions');
          actions.append(cancel,confirm);
          confirmBox.append(make('h4','','Start '+student.name+' over from Day 1?'),
            make('p','','Their current lessons and scores will clear. You can still see their synced results in Previous attempts. Their time left today stays the same.'),actions);
          item.append(open,confirmBox);
        }
        body.append(item);
      }
      window.lucide?.createIcons();
    }
    async function loadProgress(){
      const data=await request({action:'drivers-education-progress'},'Could not load course progress.');
      if(dialog.open)renderProgress(data);
    }
    notice.textContent='Loading course progress…';
    try{await loadProgress();notice.textContent='';}catch(error){notice.textContent=error.message;}
  }
  async function load() {
    const snap = getSnapshot(); if (!snap || !child.value || changes.size) return;
    const request = ++generation; busy = true; updateControls(); notify('Loading plan…');
    try {
      if (child.value === 'family') {
        captured = structuredClone(snap); details = {}; loadedChild = 'family'; cards = familyPlanCards(captured);
        notify(snap.rules.dailyPlanTemplate ? 'Edit the default, then choose who receives it.' : 'No default saved yet. Arrange this plan, or choose a child and copy their plan.');
        return;
      }
      const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'daily-plan', studentId: child.value }), signal: AbortSignal.timeout(15000) });
      const data = await response.json(); if (!response.ok) throw Error(data.error || 'Could not load this plan.'); if (request !== generation) return;
      if (data.rulesRevision !== snap.rules.revision) throw Error('Settings changed. Refresh the dashboard, then reopen Daily plan.');
      captured = structuredClone(snap); details = data; loadedChild = child.value; cards = dailyPlanCards(captured, details, loadedChild); notify('Choose activities, then save your plan.');
    } catch (error) { if (request !== generation) return; cards = []; captured = null; loadedChild = null; notify(error.message, true); }
    finally { if (request === generation) { busy = false; render(); } }
  }
  async function commit() {
    if (save.disabled || busy) return;
    try {
      const isFamily = loadedChild === 'family';
      const payload = isFamily ? { revision: captured.rules.revision, subjects: captured.rules.subjects, dailyPlanTemplate: templateFromCards(cards) }
        : saveDailyPlan(captured, loadedChild, [...changes.values()]);
      busy = true; render(); notify(isFamily ? 'Saving family default…' : 'Saving plan…');
      await mutate('save-subjects', payload); changes.clear(); busy = false; await load();
      notify(isFamily ? 'Family default saved. Children’s plans have not changed. Choose Apply default to send it to them.' : 'Plan saved. Connected computers receive the change automatically.');
      return !!captured;
    } catch (error) { busy = false; notify(error.message, true); render(); }
  }
  function selectPlan(value) {
    if (changes.size && !confirm('Discard this plan’s unsaved changes?')) { child.value = loadedChild; return; }
    child.value = value; changes.clear(); cards = []; openOptions.clear(); differences.checked = false; void load();
  }
  child.onchange = () => selectPlan(child.value);
  function reviewApply() {
    if (applyDefault.disabled) return;
    const review = structuredClone(captured), students = review.students.filter(s => !s.archived_at);
    const selected = new Set(loadedChild === 'family' ? students.map(s => s.id) : [loadedChild]);
    const dialog = make('dialog', 'daily-plan-apply'); dialog.setAttribute('aria-labelledby', 'daily-plan-apply-title');
    const title = make('h2', '', 'Apply family default'); title.id = 'daily-plan-apply-title'; title.prepend(icon('users-round'));
    const description = make('p', '', 'Every built-in activity allowed in this family plan will be enabled and assigned to the selected children, even if it was previously unchecked in activity details. Not allowed activities will be hidden. Their own school websites, saved work and earned time are kept.');
    const choices = make('div', 'daily-plan-children'), info = make('p', 'daily-plan-status'); info.setAttribute('role', 'status');
    const buttons = make('div', 'daily-plan-apply-actions'), cancel = action('Cancel', 'x', () => dialog.close()), accept = action('Apply', 'check', () => void apply(), 'btn btn-primary');
    const all = action('Select all', 'check-check', () => { students.forEach(s => selected.add(s.id)); redraw(); });
    const none = action('Clear selection', 'minus', () => { selected.clear(); redraw(); });
    const selectionActions = make('div', 'daily-plan-apply-actions'); selectionActions.append(all, none);
    function redraw() {
      choices.replaceChildren(...students.map(student => {
        const label = make('label', 'daily-plan-child-choice'), input = make('input'); input.type = 'checkbox'; input.checked = selected.has(student.id);
        input.onchange = () => { if (input.checked) selected.add(student.id); else selected.delete(student.id); updateCount(); };
        label.append(input, icon('user-round'), document.createTextNode(student.name)); return label;
      }));
      updateCount(); window.lucide?.createIcons();
    }
    function updateCount() { accept.replaceChildren(icon('check'), document.createTextNode(`Apply to ${selected.size} ${selected.size === 1 ? 'child' : 'children'}`)); accept.disabled = !selected.size; window.lucide?.createIcons(); }
    async function apply() {
      if (busy || !selected.size) return;
      try {
        const payload = applyFamilyPlan(review, review.rules.dailyPlanTemplate, [...selected]);
        busy = true; dialog.querySelectorAll('input,button').forEach(el => { el.disabled = true; }); render(); info.textContent = 'Applying plan…';
        await mutate('save-subjects', payload); const count = selected.size; busy = false; dialog.close(); await load();
        notify(`Default applied to ${count} ${count === 1 ? 'child' : 'children'}. Allowed built-in activities are assigned; Not allowed choices are kept. Choose a child to customize.`);
      } catch (error) {
        busy = false; info.textContent = error.message; info.dataset.error = 'true';
        dialog.querySelectorAll('input,button').forEach(el => { el.disabled = false; }); updateCount(); render();
      }
    }
    buttons.append(cancel, accept); dialog.append(title, description, selectionActions, choices, info, buttons);
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.onclose = () => { dialog.remove(); applyDefault.focus(); };
    section.append(dialog); redraw(); dialog.showModal();
  }
  return {
    update() {
      const snapshot = getSnapshot();
      if (!snapshot) return;
      const selected = child.value;
      child.replaceChildren();
      const defaultOption = make('option', '', 'Family default · template');
      defaultOption.value = 'family';
      child.append(defaultOption);
      for (const student of snapshot.students.filter(s => !s.archived_at)) {
        const option = make('option', '', student.name);
        option.value = student.id;
        child.append(option);
      }
      child.value = [...child.options].some(option => option.value === selected) ? selected : 'family';
      if (active && !busy && !changes.size && (!captured || captured.rules.revision !== snapshot.rules.revision)) void load();
    },
    setActive(value) { active = value; if (active && !changes.size && !busy) void load(); }
  };
}

// A read-only plan preview: never launches school, consumes time or changes a child.
export function showPlanPreview(cards, name, host = document.body) {
  const previous = document.activeElement, dialog = make('dialog', 'daily-plan-preview');
  dialog.setAttribute('aria-label', `${name}’s activity preview`);
  const heading = make('h2', '', `${name}’s activities`);
  const close = action('Close preview', 'x', () => dialog.close());
  const header = make('header'); header.append(heading, close);
  const content = make('div', 'daily-plan-preview-body');
  content.append(make('p', 'cloud-note', 'Plan preview. School progress, hours, daily limits and assigned content determine what opens right now. This does not sign into school or start an activity.'));
  for (const [id, label, description] of PLAN_GROUPS) {
    const entries = cards.filter(card => card.placement === id); if (!entries.length) continue;
    const group = make(id === 'blocked' ? 'details' : 'section');
    group.append(make(id === 'blocked' ? 'summary' : 'h3', '', `${label} · ${entries.length}`), make('p', 'cloud-note', description));
    const grid = make('div', 'daily-plan-preview-grid');
    for (const card of entries) {
      const tile = make('article', 'daily-plan-preview-card'); tile.style.setProperty('--plan-accent', activityAccent(card));
      const title = make('strong', '', card.title); title.prepend(icon(card.icon)); tile.append(title);
      if (id === 'school') tile.append(make('p', '', card.portal ? 'School lessons' : card.assignedWork ? 'Assigned work' : `${card.goal} minutes of practice`));
      if (id === 'blocked') tile.append(make('p', '', 'Hidden from the child'));
      else {
        if (card.start) tile.append(make('p', '', `${card.start}–${card.end}`));
        if (card.limitMinutes) tile.append(make('p', '', `${card.limitMinutes} minutes per day`));
        if (card.days?.length < 7) tile.append(make('p', '', card.days.map(day => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][day]).join(', ')));
      }
      grid.append(tile);
    }
    group.append(grid); content.append(group);
  }
  dialog.append(header, content); host.append(dialog); dialog.onclose = () => { dialog.remove(); if (previous?.isConnected) previous.focus(); };
  dialog.showModal(); window.lucide?.createIcons();
}
