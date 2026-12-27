import { hasAbekaLessons } from './cloud-daily-plan-model.js';
import { editSubjects, assignmentFor } from './cloud-workspace-model.js';

export function quizletSubjectPreset() {
  return { kind: 'website', title: 'Quizlet Study', url: 'https://quizlet.com/', icon: 'layers', color: '#4255ff',
    description: 'Study flashcards, practice tests, and learning sets in Quizlet', accessTier: 'school_optional',
    portalProvider: 'quizlet', isSchoolPortal: false, alwaysOpen: true, active: true,
    allowedDomains: ['quizlet.com', 'accounts.google.com'], assignments: [] };
}

export function grammarSubjectPreset() {
  return { kind: 'website', title: 'Grammar', url: 'https://grammar.bodeebooks.com/', icon: 'book-open', color: '#a78bfa',
    description: 'Grammar Mission Control · 42 short video lessons for grades 5–8, with captions and thinking pauses.',
    accessTier: 'school_optional', portalProvider: 'none', isSchoolPortal: false, alwaysOpen: true, active: true, assignments: [] };
}

export function siteSubjectPreset(local = false) {
  return { kind: 'website', siteType: local ? 'local' : 'site', title: '', url: '', icon: local ? 'laptop' : 'globe', color: '#38bdf8',
    accessTier: 'school_optional', portalProvider: 'none', isSchoolPortal: false, alwaysOpen: true, active: true, assignments: [] };
}

export function cloudSubjectEdit(captured, subjectId, form) {
  const siteType = ['site','local'].includes(form.get('kind')) ? form.get('kind') : null;

  const subject = captured.rules.subjects.find(item => item.id === subjectId), kind = siteType ? 'website' : form.get('kind');
  const abeka = hasAbekaLessons({ kind: form.get('kind'), url: form.get('url') });
  const assignments = captured.students.flatMap(student => {
    const current = subject ? assignmentFor(subject, student.id) : null;
    if (student.archived_at) return current ? [structuredClone(current)] : [];
    const active = form.get(`assigned-${student.id}`) === 'on';
    if (!active && !current) return [];
    return [{ ...(current?.dailyPlan ? { dailyPlan: { ...current.dailyPlan, ...((current.active !== false) !== active || typeof current.dailyPlan.enabled === 'boolean' ? {enabled:active} : {}) } } : {}), studentId: student.id, active,
      ...(abeka && (active ? form.get(`lesson-speed-${student.id}`) === 'off' : current.allowLessonSpeed === false) ? { allowLessonSpeed: false } : {}),
      dailyGoalMinutes: active ? Number(form.get(`goal-${student.id}`)) : current.dailyGoalMinutes,
      displayOrder: active ? Number(form.get(`order-${student.id}`)) : current.displayOrder ?? subject?.displayOrder ?? 0 }];
  });
  const provider = !siteType && kind === 'website' ? form.get('portalProvider') : 'none';
  return editSubjects(captured, subjectId, form.get('title'), kind === 'website' ? form.get('url') : kind === 'activity' ? form.get('activityUrl') : '', false, assignments, {
    kind, siteType, accessTier: form.get('accessTier'), active: form.get('active') === 'on', icon: form.get('icon'), color: form.get('color'), description: form.get('description'),
    displayOrder: Number(form.get('displayOrder')), unlockAfterSubjectId: form.get('unlockAfterSubjectId') || null, isReward: form.get('isReward') === 'on',
    // Quizlet is optional flashcard study, not a provider lesson to verify.
    isSchoolPortal: provider !== 'none' && provider !== 'quizlet', portalProvider: provider, idleMonitoringEnabled: subject?.idleMonitoringEnabled === true,
    gradeCaptureEnabled: !siteType && kind === 'website' && subject?.gradeCaptureEnabled === true,
    alwaysOpen: form.get('alwaysOpen') === 'on',
    scheduleStart: form.get('alwaysOpen') === 'on' ? null : form.get('scheduleStart') || null,
    scheduleEnd: form.get('alwaysOpen') === 'on' ? null : form.get('scheduleEnd') || null,
    allowedDomains: !siteType && kind === 'website' ? String(form.get('allowedDomains') || '').split(/[,\n\r]+/).map(value => value.trim()).filter(Boolean) : []
  });
}

export function editCloudSubject({ snapshot, editor, field, selectField, node, button, mutate, close, showError }, subject = null, { preset } = {}) {
  const isNew = !subject;
  if (isNew && ['site','local'].includes(preset)) subject = siteSubjectPreset(preset === 'local');
  if (isNew && preset === 'quizlet') subject = quizletSubjectPreset();
  if (isNew && preset === 'grammar') subject = grammarSubjectPreset();
  if (isNew && ['abeka', 'bju'].includes(preset)) subject = {
    kind: 'website', title: preset === 'abeka' ? 'Abeka Academy' : 'Bob Jones / BJU Press',
    url: preset === 'abeka' ? 'https://academy.abeka.com/' : 'https://homeschoolhub.com/auth',
    portalProvider: preset, isSchoolPortal: true, icon: 'school', color: '#38bdf8',
    accessTier: 'school', alwaysOpen: true, active: true, assignments: []
  };
  // A previous dialog's close event may still be queued when this one opens.
  document.querySelectorAll('#cloud-editor .cloud-subject-remove').forEach(control => control.remove());
  if (!document.getElementById('cloud-subject-editor-style')) { const style = document.createElement('link'); style.id = 'cloud-subject-editor-style'; style.rel = 'stylesheet'; style.href = '/guard-admin/cloud-school-editor.css?v=20260928-assignments'; document.head.append(style); }
  const glyph = name => { const el = node('i'); el.dataset.lucide = name; el.setAttribute('aria-hidden', 'true'); return el; };
  const panel = (title, symbol, ...fields) => { const el = node('section', 'cloud-subject-panel'), heading = node('h3', '', title); heading.prepend(glyph(symbol)); el.append(heading, ...fields); return el; };
  const pair = (...fields) => { const el = node('div', 'cloud-subject-pair'); el.append(...fields); return el; };
  const captured = structuredClone(snapshot), subjectId = subject?.id || crypto.randomUUID();
  const kind = subject?.siteType || subject?.kind || (['activity', 'offline'].includes(preset) ? preset : null) || (subject?.url?.startsWith('app://') ? 'activity' : subject && !subject.url ? 'offline' : 'website');
  const checkbox = (label, name, checked) => { const wrapper = node('label', 'cloud-schedule-toggle'), input = node('input'); input.type = 'checkbox'; input.name = name; input.checked = checked; wrapper.append(input, node('span', '', label)); return wrapper; };
  const numberField = (label, name, value, max = 100000) => { const wrapper = field(label, name, value, { type: 'number' }), input = wrapper.querySelector('input'); input.min = '0'; input.max = String(max); input.step = '1'; return wrapper; };
  const kindField = selectField('Type', 'kind', [{ value: 'site', label: 'Site' }, { value: 'local', label: 'Local web app' }, { value: 'website', label: 'School website' }, { value: 'activity', label: 'Learning activity' }, { value: 'offline', label: 'Offline schoolwork' }], kind);
  const website = field('Website address', 'url', ['website','site','local'].includes(kind) ? subject?.url || '' : '', { type: 'url', maxLength: 2048 });
  const choices = (captured.schoolActivities || []).filter(activity => activity.ready && activity.url === `app://${activity.module}` || activity.url === subject?.url)
    .map(activity => ({ value: activity.url, label: `${activity.module.replaceAll('-', ' ')}${activity.ready ? '' : ' (still connecting)'}` }));
  if (kind === 'activity' && subject?.url && !choices.some(choice => choice.value === subject.url)) choices.push({ value: subject.url, label: 'Retained original activity' });
  const activity = selectField('Learning activity', 'activityUrl', choices, kind === 'activity' && subject?.url ? subject.url : choices[0]?.value || '');
  const domainsLabel = node('label', '', 'Additional allowed domains (optional)'), domains = node('textarea', 'admin-input'); domains.name = 'allowedDomains'; domains.rows = 3; domains.maxLength = 5100;
  domains.value = (subject?.allowedDomains || []).join('\n'); domains.placeholder = 'quizzes.example.com\nlogin.example.com'; domainsLabel.append(domains);
  const provider = selectField('School provider', 'portalProvider', ['none', 'abeka', 'bju', 'quizlet', 'custom'].map(value => ({ value, label: ({ none: 'No provider completion', abeka: 'Abeka', bju: 'BJU', quizlet: 'Quizlet', custom: 'Other school portal' })[value] })),
    subject?.portalProvider || (kind === 'website' && subject?.isSchoolPortal === true ? 'custom' : 'none'));
  const capture = checkbox('Original provider grade capture setting (still connecting)', 'gradeCaptureEnabled', subject?.gradeCaptureEnabled === true);
  const idle = checkbox('Original idle monitoring setting (still connecting)', 'idleMonitoringEnabled', subject?.idleMonitoringEnabled === true);
  idle.querySelector('input').disabled = true;
  const domainsHelp = node('p', 'cloud-note', 'Each approved website domain includes its subdomains over HTTPS. The school website is already allowed.');
  let websiteExtras = null, assignmentGrid = null;
  const siteHelp = node('p', 'cloud-note');
  let previousKind = kind;
  function changeKind() {
    const selected = kindField.querySelector('select').value, isSite = ['site','local'].includes(selected), isWeb = selected === 'website' || isSite;
    website.querySelector('input').placeholder = selected === 'local' ? 'http://192.168.1.200:43169/' : 'https://example.com/';
    siteHelp.hidden = !isSite;
    siteHelp.textContent = selected === 'local' ? 'Paste the full app address, including its port. Keep the host computer on and the child on the same network. Only this address can load. Requires an updated Windows app. Localhost means the child’s own computer.' : 'Enter its HTTPS address here. Children can browse this exact website; outside links, pop-ups and embedded pages are blocked. Requires an updated Windows app. No daily goal is needed. Use Daily Plan to choose when it is available.';
    if (isNew && isSite && selected !== previousKind && assignmentGrid) {
      for (const input of assignmentGrid.querySelectorAll('input[name^="goal-"]')) if (!input.dataset.edited) input.value = '0';
      const tier = document.querySelector('#cloud-editor [name="accessTier"]'); if (tier) tier.value = 'school_optional';
    }
    previousKind = selected;

    website.hidden = !isWeb; website.querySelector('input').required = isWeb; website.querySelector('input').disabled = !isWeb;
    activity.hidden = selected !== 'activity'; activity.querySelector('select').required = selected === 'activity'; activity.querySelector('select').disabled = selected !== 'activity';
    for (const wrapper of [domainsLabel, provider, capture]) { wrapper.hidden = selected !== 'website'; wrapper.querySelector('input,textarea,select').disabled = selected !== 'website'; }
    capture.querySelector('input').disabled = true;
    domainsLabel.hidden = selected !== 'website'; domains.disabled = domainsLabel.hidden;
    domainsHelp.hidden = domainsLabel.hidden;
    if (websiteExtras) websiteExtras.hidden = selected !== 'website';
  }
  kindField.querySelector('select').addEventListener('change', changeKind); changeKind();
  const description = node('label', '', 'Description'), descriptionInput = node('textarea', 'admin-input'); descriptionInput.name = 'description'; descriptionInput.rows = 2; descriptionInput.maxLength = 1000; descriptionInput.value = subject?.description || ''; description.append(descriptionInput);
  const basics = panel('Details', 'notebook-pen', field('Name', 'title', subject?.title || ''), kindField, website, siteHelp, activity, provider, description, checkbox('Show this activity', 'active', subject?.active !== false));
  const alwaysOpen = checkbox('Always open — no school calendar or time cutoff', 'alwaysOpen', globalThis.BODEE_CLOUD_SCHEDULE.cloudSubjectAlwaysOpen(subject));
  alwaysOpen.querySelector('span').prepend(glyph('clock'));
  const hours = pair(field('From (optional)', 'scheduleStart', subject?.scheduleStart || '', { type: 'time', required: false }), field('Until (optional)', 'scheduleEnd', subject?.scheduleEnd || '', { type: 'time', required: false }));
  const hoursHelp = node('p', 'cloud-note');
  const updateHours = () => {
    const open = alwaysOpen.querySelector('input').checked;
    hours.hidden = open; for (const input of hours.querySelectorAll('input')) input.disabled = open;
    hoursHelp.textContent = open ? 'School stays available after 3 PM, on weekends and during school breaks. Required work and parent locks still apply. Activities placed in Certain days & times follow that Daily Plan.'
      : 'Uses the school calendar and these optional subject hours in your family time zone.';
  };
  alwaysOpen.querySelector('input').addEventListener('change', updateHours); updateHours();
  const availability = panel('Availability', 'calendar-clock',
    selectField('Available as', 'accessTier', [{ value: 'school', label: 'Required schoolwork' }, { value: 'school_optional', label: 'Optional access' }, { value: 'after_school', label: 'After required schoolwork is complete' }], subject?.accessTier || 'school'),
    selectField('Complete this subject first', 'unlockAfterSubjectId', [{ value: '', label: 'No prerequisite' }, ...captured.rules.subjects.filter(item => item.id !== subjectId).map(item => ({ value: item.id, label: item.title + (item.active === false ? ' (hidden)' : '') }))], subject?.unlockAfterSubjectId || ''),
    alwaysOpen, hours, hoursHelp,
    checkbox('Place with rewards', 'isReward', subject?.isReward === true),
    node('p', 'cloud-note', 'Uses your family time zone. After-school access also checks required subjects and assigned Spelling, Vocabulary and Poems.'));
  const iconOptions = [['book-open','Book'],['layers','Flashcards'],['graduation-cap','Graduation cap'],['school','School'],['laptop','Computer'],['notebook-pen','Writing'],['pencil','Pencil'],['calculator','Math'],['flask-conical','Science'],['globe','Geography'],['languages','Languages'],['spell-check','Spelling'],['keyboard','Typing'],['music','Music'],['headphones','Audiobooks'],['palette','Art'],['brain','Thinking'],['star','Star']].map(([value,label]) => ({value,label}));
  const currentIcon = subject?.icon || 'book-open';
  if (!iconOptions.some(item => item.value === currentIcon)) iconOptions.push({ value: currentIcon, label: 'Current icon' });
  const iconField = selectField('Subject icon', 'icon', iconOptions, currentIcon), preview = node('div', 'cloud-subject-icon-preview'); preview.setAttribute('aria-hidden','true');
  const iconPicker = node('div', 'cloud-subject-icon-picker'); iconPicker.append(preview, iconField);
  const color = field('Color', 'color', subject?.color || '#38bdf8', { type: 'color' });
  const previewIcon = () => { preview.replaceChildren(glyph(iconField.querySelector('select').value)); preview.style.color = color.querySelector('input').value; window.lucide?.createIcons(); };
  iconField.querySelector('select').addEventListener('change', previewIcon); color.querySelector('input').addEventListener('input', previewIcon);
  websiteExtras = node('div', 'cloud-subject-website'); const websiteHeading = node('h4', '', 'Website access'); websiteHeading.prepend(glyph('globe')); websiteExtras.append(websiteHeading, domainsLabel, domainsHelp);
  const retained = node('details', 'cloud-subject-retained'), retainedHeading = node('summary', '', 'Retained monitoring settings'); retainedHeading.prepend(glyph('history')); retained.append(retainedHeading, capture, idle, node('p', 'cloud-note', 'Original grade capture and idle settings are retained for transfer. Automatic provider capture and idle monitoring are still being connected. Use Daily school completion for parent review.'));
  const appearance = panel('Appearance & website', 'palette', iconPicker, pair(color, numberField('Default order', 'displayOrder', subject?.displayOrder || 0)), websiteExtras, retained);
  const assignmentFields = node('fieldset', 'cloud-assignment-fields cloud-subject-assignments'), legend = node('legend', '', 'Children & daily goals'); legend.prepend(glyph('users')); assignmentFields.append(legend, node('p', 'cloud-note', 'Choose who can use this activity. Unchecked children see it in Daily plan → Not allowed. Apply family default can enable it for them. 0 minutes means no time goal.'));
  const children = captured.students.filter(student => !student.archived_at);
  const selection = node('div', 'cloud-subject-child-actions'), selectionStatus = node('p', 'cloud-note'); selectionStatus.setAttribute('role','status');
  const childInputs = [];
  const speedHelp = node('p', 'cloud-note', 'Turn off lesson speed changes to hide the button and keep Abeka at 1× in the updated Windows app.');
  const speedRows = [];
  function updateSpeedRows() {
    const visible = hasAbekaLessons({ kind: kindField.querySelector('select').value, url: website.querySelector('input').value });
    speedHelp.hidden = !visible;
    for (const { row, enabled, speed } of speedRows) {
      // Unrelated or unassigned children must not submit extra form fields.
      if (!visible || !enabled.checked) speed.remove();
      else if (speed.parentNode !== row) row.append(speed);
    }
  }
  website.querySelector('input').addEventListener('input', updateSpeedRows);
  kindField.querySelector('select').addEventListener('change', updateSpeedRows);
  assignmentFields.append(speedHelp);
  const updateSelection = () => { selectionStatus.textContent = `${childInputs.filter(input => input.checked).length} of ${children.length} children assigned`; };
  const selectChildren = checked => { for (const input of childInputs) { input.checked = checked; input.dispatchEvent(new Event('change')); } };
  const all = button('All children', () => selectChildren(true)), none = button('Clear selection', () => selectChildren(false));
  all.type = none.type = 'button'; all.prepend(glyph('users-round')); none.prepend(glyph('minus'));
  selection.append(all, none, selectionStatus); assignmentFields.append(selection);
  assignmentGrid = node('div', 'cloud-subject-children'); assignmentFields.append(assignmentGrid);
  for (const student of children) {
    const current = subject ? assignmentFor(subject, student.id) : { dailyGoalMinutes: 30 }, row = node('div', 'cloud-assignment-row');
    const enabled = node('input'); enabled.type = 'checkbox'; enabled.name = `assigned-${student.id}`; enabled.checked = Boolean(current && current.active !== false); enabled.setAttribute('aria-label', `Assign to ${student.name}`);
    const goal = numberField('Goal (minutes)', `goal-${student.id}`, current?.dailyGoalMinutes ?? (subject?.siteType || subject?.portalProvider === 'quizlet' || preset === 'grammar' ? 0 : 30), 480), order = numberField('Child order', `order-${student.id}`, current?.displayOrder ?? subject?.displayOrder ?? 0);
    goal.querySelector('input').addEventListener('input', event => { event.target.dataset.edited = 'true'; });
    const update = () => { for (const wrapper of [goal, order]) { const input = wrapper.querySelector('input'); input.disabled = !enabled.checked; input.required = enabled.checked; } };
    const childLabel = node('label', 'cloud-subject-child'); childLabel.append(enabled, node('span', '', student.name + (student.archived_at ? ' (archived; settings retained)' : '')));
    const speed = checkbox('Allow lesson speed changes', `lesson-speed-${student.id}`, current?.allowLessonSpeed !== false);
    speed.classList.add('cloud-subject-child');
    speed.querySelector('input').setAttribute('aria-label', `Allow lesson speed changes for ${student.name}`);
    // An unchecked box is absent from FormData. The following fallback is
    // read only when unchecked, so older forms without this option stay on.
    const fallback = node('input');
    fallback.type = 'hidden'; fallback.name = `lesson-speed-${student.id}`; fallback.value = 'off';
    speed.append(fallback);
    speedRows.push({ row, enabled, speed });
    enabled.addEventListener('change', updateSpeedRows);
    childInputs.push(enabled); enabled.addEventListener('change', () => { update(); updateSelection(); }); update(); row.append(childLabel, goal, order); assignmentGrid.append(row);
  }
  updateSelection(); updateSpeedRows();
  if (subject?.assignments?.some(a => a.dailyPlan)) assignmentFields.append(node('p', 'cloud-note', 'This subject has individual Daily plan settings. Change its placement and days in Daily plan.'));
  if (!children.length) assignmentFields.append(node('p', 'cloud-note', 'Add a student before assigning this subject.'));
  if (subject?.portalProvider === 'quizlet') basics.append(node('p', 'cloud-note', 'Choose the children who may use Quizlet. You can use its home page or paste a specific Quizlet set link. Sign in to Quizlet on the child computer if needed; BodeeGuard does not create a Quizlet account or subscription.'));
  if (preset === 'grammar') basics.append(node('p', 'cloud-note', 'Choose children, then organize Grammar in Daily Plan. Use the course home or a lesson link such as https://grammar.bodeebooks.com/#mission-06. No separate login is needed. BodeeGuard tracks study time; the site does not send lesson completion or scores.'));
  const updateSiteLabels = () => {
    const isSite = ['site','local'].includes(kindField.querySelector('select').value);
    retained.hidden = isSite;
    basics.querySelector('[name="active"]').nextElementSibling.textContent = isSite ? 'Show this site' : 'Show this activity';
    if (isSite) hoursHelp.textContent = alwaysOpen.querySelector('input').checked ? 'Available on weekends and during school breaks. Parent locks still apply. Use Daily Plan for specific days, hours or a daily limit.' : 'Uses the school calendar and the hours you choose here. Use Daily Plan to set other days and times.';
  };
  kindField.querySelector('select').addEventListener('change', updateSiteLabels);
  alwaysOpen.querySelector('input').addEventListener('change', updateSiteLabels); updateSiteLabels();
  const grid = node('div', 'cloud-subject-grid'); grid.append(basics, availability, appearance, assignmentFields);
  let remove = null;
  if (!isNew) { remove = button('Remove subject', async () => {
    if (!confirm(`Remove ${subject.title} from cloud school? Its history is retained. Hide the subject instead to retain its assignments and prerequisites.`)) return;
    try { await mutate('save-subjects', editSubjects(captured, subject.id, '', '', true)); close(); } catch (error) { showError(error.message); }
  }, 'btn btn-danger cloud-subject-remove'); remove.prepend(glyph('trash-2')); remove.title = 'Remove subject'; }
  changeKind();
  editor(isNew ? preset === 'site' ? 'Add Site' : preset === 'local' ? 'Add Local web app' : preset === 'quizlet' ? 'Add Quizlet Study' : preset === 'grammar' ? 'Add Grammar' : 'Add activity' : 'Edit activity details', [grid], form => mutate('save-subjects', cloudSubjectEdit(captured, subjectId, form)));
  document.getElementById('cloud-editor-title')?.prepend(glyph(isNew ? 'plus' : 'notebook-pen'));
  const dialog = document.getElementById('cloud-editor');
  if (remove && dialog?.open) { dialog.querySelector('.modal-actions')?.prepend(remove); dialog.addEventListener('close', () => remove.remove(), { once: true }); }
  for (const [selector, name] of [['#cloud-editor-cancel','x'],['button[type="submit"]','save']]) { const control = dialog?.querySelector(selector); if (control && !control.querySelector('svg,i')) control.prepend(glyph(name), document.createTextNode(' ')); }
  previewIcon();
}
