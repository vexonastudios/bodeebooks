export const PLAN_GROUPS = [
  ['school', 'School', 'Required on selected days. Other days are optional.', 'graduation-cap'],
  ['after_school', 'Open after school', 'Opens when today’s required work is done, or on days off.', 'party-popper'],
  ['scheduled', 'Certain days & times', 'Available during the hours you choose.', 'calendar-clock'],
  ['anytime', 'No school requirement', 'Activities without a school-completion requirement.', 'sun'],
  ['blocked', 'Not allowed', 'Hidden from this child. Drag an activity out to allow it again.', 'lock-keyhole']
];
// A catalog entry, not an assignment. Quizlet stays off until a parent allows it.
const isQuizlet = subject => { try { const url = new URL(subject.url); return subject.portalProvider === 'quizlet' || url.protocol === 'https:' && ['quizlet.com','www.quizlet.com'].includes(url.hostname) && !url.username && !url.password; } catch { return subject.portalProvider === 'quizlet'; } };
const quizlet = () => ({ key:'preset:quizlet', preset:'quizlet', title:'Quizlet Study', icon:'layers', color:'#4255ff',
  url:'https://quizlet.com/', goal:0, placement:'blocked', previousPlacement:'anytime', days:[0,1,2,3,4,5,6], start:null, end:null, limitMinutes:null });
const isHandwriting = value => { try { const url = new URL(value); return url.origin === 'https://letters.bodeebooks.com' && !url.username && !url.password; } catch { return false; } };
const handwriting = () => ({ key:'preset:handwriting', preset:'handwriting', title:'Letters · Handwriting', icon:'pencil', color:'#34d399',
  url:'https://letters.bodeebooks.com/', goal:0, placement:'blocked', previousPlacement:'anytime', days:[0,1,2,3,4,5,6], start:null, end:null, limitMinutes:null });
const isNumerals = value => { try { const url = new URL(value); return url.origin === 'https://numerals.bodeebooks.com' && !url.username && !url.password; } catch { return false; } };
const numerals = () => ({ key:'preset:numerals', preset:'numerals', title:'Numerals · Roman Numerals', icon:'hash', color:'#f59e0b',
  url:'https://numerals.bodeebooks.com/', goal:0, placement:'blocked', previousPlacement:'anytime', days:[0,1,2,3,4,5,6], start:null, end:null, limitMinutes:null });
const isGrammar = value => { try { const url = new URL(value); return url.origin === 'https://grammar.bodeebooks.com' && !url.username && !url.password; } catch { return false; } };
const grammar = () => ({ key:'preset:grammar', preset:'grammar', title:'Grammar', icon:'book-open', color:'#a78bfa',
  url:'https://grammar.bodeebooks.com/', goal:0, placement:'blocked', previousPlacement:'anytime', days:[0,1,2,3,4,5,6], start:null, end:null, limitMinutes:null });
const names = { 'drivers-education':'Driver’s Education', games:'Games', 'art-studio': 'Art Studio', 'coloring-studio': 'Coloring Studio', notebook: 'Writing', typing: 'Typing School', words: 'Confused Words', 'math-coach': 'Math Coach', 'long-division': 'Long Division', 'learning-videos': 'Learning Videos', poems: 'Poems' };
const icons = { 'drivers-education':'car-front', music: 'music', videos: 'video', audiobooks: 'headphones', typing: 'keyboard', spelling: 'spell-check', vocabulary: 'book-a', poems: 'mic', notebook: 'notebook-pen', 'art-studio': 'palette', 'coloring-studio': 'paintbrush', 'math-coach': 'calculator', 'long-division': 'divide', geography: 'globe', piano: 'piano', logic: 'brain', reading: 'book-open' };
icons.games = 'gamepad-2';
const searchAliases = {
  'drivers-education': ['Texas Road School', 'Driver Education', 'Driving'],
  games: ['Family Games', 'Family Game Room'],
  notebook: ['Notebook'],
};

// Compare the words parents type, independently of punctuation in display names.
function searchKey(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s'’‘.·‐‑–—-]+/gu, '');
}

export function activitySearch(text) {
  const query = searchKey(text);
  return (card) => {
    const labels = [card.title, names[card.module], ...(searchAliases[card.module] || [])];
    return labels.some(label => label && (query ? searchKey(label).includes(query) : label.includes(text.trim())));
  };
}
const mediaKinds = { music: 'music', videos: 'video', audiobooks: 'audiobook', games:'family_game' };
const defaultDays = placement => placement === 'school' ? [1,2,3,4,5] : [0,1,2,3,4,5,6];
// The menu and drag-and-drop must use the same placement rules.
export function canMovePlanCard(card, placement) {
  // Older Windows clients cannot accept this assignment. Keep both controls in sync.
  if (card.module === 'drivers-education' && placement === 'after_school') return false;
  return card.placement !== placement && PLAN_GROUPS.some(([id]) => id === placement);
}
export function movePlanCard(card, placement) {
  if (!canMovePlanCard(card, placement)) return;
  const previous = card.placement === 'blocked' ? card.previousPlacement || 'anytime' : card.placement;
  // Required work days and allowed activity days have different meanings.
  // Keep draft choices when moving back, but never carry an all-day catalog
  // default into School (or weekday requirements into after-school access).
  card.daysByPlacement = { ...card.daysByPlacement, [previous]: [...card.days] };
  if (placement !== 'blocked') card.days = [...(card.daysByPlacement[placement] || defaultDays(placement))];
  card.previousPlacement = previous;
  card.placement = placement;
  card.accessChanged = true;
  card.disabled = false;
  if (placement === 'scheduled' && !card.start) { card.start = '15:00'; card.end = '18:00'; }
  if (placement === 'school' && !card.portal && !card.assignedWork && !card.goal) card.goal = 15;
}
export function useSchoolWeekdays(cards) {
  const changed = cards.filter(card => card.placement === 'school' && !isSchoolWeekdays(card.days));
  for (const card of changed) card.days = defaultDays('school');
  return changed;
}
export function isSchoolWeekdays(days) {
  return days.length === 5 && defaultDays('school').every(day => days.includes(day));
}
// Match the Abeka lesson toolbar, including schools set up before provider tags.
export function hasAbekaLessons(subject) {
  if (subject?.siteType || (subject?.kind && subject.kind !== 'website')) return false;
  try {
    const url = new URL(subject.url);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && /(^|\.)(abeka\.com|abekaacademy\.(com|org))$/i.test(url.hostname);
  } catch { return false; }
}

export function dailyPlanCards(snapshot, details, studentId) {
  const activities = snapshot.schoolActivities || [], cards = [], seen = new Set();
  for (const subject of snapshot.rules.subjects) {
    if (subject.url === 'app://science-spelling') continue;
    const assignment = Array.isArray(subject.assignments) ? subject.assignments.find(a => a.studentId === studentId) : { dailyGoalMinutes: 30 };
    // Main schools belong to their assigned children; optional websites belong
    // in the catalog even before they have an assignment.
    if (!assignment && subject.isSchoolPortal && !isQuizlet(subject)) continue;
    const module = activities.find(a => a.url === subject.url)?.module;
    // Keep unassigned built-ins in Not allowed so parents can see and fix
    // exclusions. Hiding them here also prevented a family apply from finding them.
    if (module) seen.add(module);
    const stats = details.media?.[mediaKinds[module]], plan = assignment?.dailyPlan;
    const placement = plan?.placement || (subject.accessTier === 'after_school' || subject.isReward ? 'after_school' : subject.accessTier === 'school_optional' ? subject.scheduleStart ? 'scheduled' : 'anytime' : 'school');
    cards.push({ key: subject.id, subjectId: subject.id, module, ...(isQuizlet(subject) ? {preset:'quizlet', assignmentScoped:!subject.planOnly} : subject.planOnly && isHandwriting(subject.url) ? {preset:'handwriting'} : subject.planOnly && isNumerals(subject.url) ? {preset:'numerals'} : subject.planOnly && isGrammar(subject.url) ? {preset:'grammar'} : {}), title: subject.title, icon: subject.icon || icons[module] || 'book-open', url: subject.url, color: subject.color, alwaysOpen: subject.alwaysOpen,
      ...(hasAbekaLessons(subject) ? { allowLessonSpeed: assignment?.allowLessonSpeed !== false } : {}),
      goal: subject.isSchoolPortal || ['spelling','vocabulary','poems'].includes(module) ? 0 : assignment?.dailyGoalMinutes ?? 0, portal: subject.isSchoolPortal,
      placement: subject.active === false || !assignment || assignment.active === false ? 'blocked' : placement, previousPlacement:placement, globallyDisabled:subject.active === false, notAssigned:!assignment,
      days: plan?.days || subject.scheduleDays || stats?.days || defaultDays(placement),
      start: plan ? plan.start : subject.scheduleStart || stats?.startTime || null, end: plan ? plan.end : subject.scheduleEnd || stats?.endTime || null,
      limitMinutes: plan?.limitMinutes ?? stats?.limitMinutes ?? (module==='drivers-education'?(assignment?240:15):null), disabled: plan?.enabled !== true && (details.features?.[module] === false || stats?.enabled === false),
      assignedWork: ['spelling','vocabulary','poems'].includes(module), requiredNow: details.requirements?.find(r => r.module === module)?.required === true });
  }
  for (const activity of activities) {
    const module = activity.module;
    if (!activity.ready || seen.has(module)) continue;
    seen.add(module);
    const stats = details.media?.[mediaKinds[module]], requiredNow = details.requirements?.find(r => r.module === module)?.required === true;
    const placement = stats?.requireCompletion ? 'after_school' : requiredNow ? 'school' : 'anytime';
    cards.push({ key: `module:${module}`, module, title: names[module] || module.charAt(0).toUpperCase() + module.slice(1), icon: icons[module] || 'sparkles', url: activity.url,
      goal: module === 'typing' || module === 'drivers-education' ? 15 : 0, placement:module === 'drivers-education'?'blocked':placement, ...(module==='drivers-education'?{previousPlacement:'school',alwaysOpen:false}:{}), days: stats?.days || defaultDays(placement),
      start: stats?.startTime || null, end: stats?.endTime || null, limitMinutes: stats?.limitMinutes ?? (module==='drivers-education'?15:null),
      disabled: details.features?.[module] === false || stats?.enabled === false, assignedWork: ['spelling','vocabulary','poems'].includes(module), requiredNow });
  }
  if (!snapshot.rules.subjects.some(isQuizlet)) cards.push(quizlet());
  if (!snapshot.rules.subjects.some(s => isHandwriting(s.url))) cards.push(handwriting());
  if (!snapshot.rules.subjects.some(s => isNumerals(s.url))) cards.push(numerals());
  if (!snapshot.rules.subjects.some(s => isGrammar(s.url))) cards.push(grammar());
  for (const card of cards) if (card.disabled && card.placement !== 'blocked') { card.previousPlacement = card.placement; card.placement = 'blocked'; }
  return cards;
}
export function planCardKey(card) {
  // Provider/runtime aliases are not family-plan identities. Quizlet is an
  // optional study tool even when an imported row calls it a school portal.
  // Science terms open Spelling, but must not acquire its weekly requirement.
  return card.preset ? `preset:${card.preset}` : card.url === 'app://science-spelling' && card.subjectId ? `subject:${card.subjectId}`
    : card.portal ? 'school' : card.module ? `module:${card.module}` : `subject:${card.subjectId}`;
}
function familyEntry(card, template) {
  const entries = template?.activities || [];
  return entries.find(entry => entry.key === planCardKey(card))
    || (card.subjectId && entries.find(entry => entry.key === `subject:${card.subjectId}`))
    || (card.url === 'app://science-spelling' ? { key:planCardKey(card), enabled:true, goal:0, placement:'anytime', days:defaultDays('anytime'), start:null, end:null, limitMinutes:null }
      : card.preset === 'quizlet' && (template || !card.subjectId) ? { key:'preset:quizlet', enabled:false, goal:0, placement:'anytime', days:defaultDays('anytime'), start:null, end:null, limitMinutes:null } : null);
}
export function differsFromFamily(card, template) {
  const entry = familyEntry(card, template);
  if (!entry) return true;
  if ((card.placement !== 'blocked') !== (entry.enabled !== false)) return true;
  if (card.placement === 'blocked') return false;
  return card.placement !== entry.placement || (!card.portal && !card.assignedWork && card.goal !== entry.goal)
    || JSON.stringify([...card.days].sort()) !== JSON.stringify([...entry.days].sort())
    || (card.start || null) !== (entry.start || null) || (card.end || null) !== (entry.end || null)
    || (card.limitMinutes ?? null) !== (entry.limitMinutes ?? null);
}
export function saveDailyPlan(snapshot, studentId, changes, newId = () => crypto.randomUUID()) {
  const subjects = structuredClone(snapshot.rules.subjects);
  if (!snapshot.students.some(s => s.id === studentId && !s.archived_at)) throw Error('Choose a child.');
  for (const card of changes) {
    if (card.preset && card.placement === 'blocked' && !card.subjectId) continue;
    // Reuse the family activity row; only its child assignment changes. Ten
    // children with the same twenty activities must not need 200 subjects.
    let subject = subjects.find(s => s.id === card.subjectId) || subjects.find(s => s.planOnly && s.url === card.url && s.active !== false);
    if (!subject) {
      subject = { id: newId(), title: card.title, kind: card.preset ? 'website' : 'activity', url: card.url, icon: card.icon, active: true, accessTier: 'school_optional', planOnly: true, assignments: [],
        ...(card.preset === 'handwriting' ? {isSchoolPortal:false,alwaysOpen:true,color:'#34d399',allowedDomains:['letters.bodeebooks.com']} : {}),
        ...(card.preset === 'numerals' ? {isSchoolPortal:false,alwaysOpen:true,color:'#f59e0b',allowedDomains:['numerals.bodeebooks.com']} : {}),
        ...(card.preset === 'grammar' ? {portalProvider:'none',isSchoolPortal:false,alwaysOpen:true,color:'#a78bfa',description:'Grammar Mission Control · 42 short video lessons for grades 5–8.',allowedDomains:['grammar.bodeebooks.com']} : {}),
        ...(card.preset === 'quizlet' ? { portalProvider:'quizlet', isSchoolPortal:false, alwaysOpen:true, color:'#4255ff', allowedDomains:['quizlet.com','accounts.google.com'] } : {}) };
      subjects.push(subject);
    }
    if (subject.active === false && card.placement !== 'blocked') {
      // Enable only the chosen child. Previously global-off siblings must stay off.
      if (!card.accessChanged) throw Error(`${card.title} is turned off. Move it to an allowed group to enable it for this child.`);
      subject.assignments = snapshot.students.map(student => ({ ...(subject.assignments?.find(a => a.studentId === student.id) || { studentId:student.id, dailyGoalMinutes:0 }), active:false }));
      subject.active = true;
    }
    if (!subject.assignments) subject.assignments = snapshot.students.map(s => ({ studentId: s.id, dailyGoalMinutes: 30 }));
    let assignment = subject.assignments.find(a => a.studentId === studentId);
    if (!assignment) { assignment = { studentId, dailyGoalMinutes: 0 }; subject.assignments.push(assignment); }
    if (hasAbekaLessons(subject) && typeof card.allowLessonSpeed === 'boolean') {
      if (card.allowLessonSpeed) delete assignment.allowLessonSpeed;
      else assignment.allowLessonSpeed = false;
      // Preserve existing goals and hours when the only edit was the speed switch.
      if (card.speedOnly) continue;
    }
    if (!Number.isInteger(card.goal) || card.goal < 0 || card.goal > 480) throw Error('Choose a school goal from 0 to 480 minutes.');
    if (card.limitMinutes !== null && (!Number.isInteger(card.limitMinutes) || card.limitMinutes < 1 || card.limitMinutes > 480)) throw Error('Choose a daily time limit from 1 to 480 minutes.');
    if (card.placement === 'school' && card.limitMinutes !== null && card.goal > card.limitMinutes) throw Error(`The ${card.title} practice goal cannot exceed its daily time limit.`);
    if (card.placement === 'school' && !card.portal && !card.assignedWork && (card.module || ['handwriting','numerals','grammar'].includes(card.preset)) && card.goal === 0) throw Error(`Set a time goal for ${card.title}.`);
    if (!card.days.length) throw Error(`Choose at least one day for ${card.title}.`);
    if ((!!card.start !== !!card.end) || card.start && card.start >= card.end || card.placement === 'scheduled' && !card.start) throw Error(`Choose valid hours for ${card.title}.`);
    const blocked = card.placement === 'blocked';
    assignment.dailyGoalMinutes = card.portal || card.assignedWork ? 0 : card.goal; assignment.active = !blocked;
    assignment.dailyPlan = { placement: blocked ? card.previousPlacement || 'anytime' : card.placement, days: card.days, start: card.start || null, end: card.end || null, limitMinutes: card.limitMinutes,
      ...(card.accessChanged ? {enabled:!blocked} : typeof assignment.dailyPlan?.enabled === 'boolean' ? {enabled:assignment.dailyPlan.enabled} : {}) };
  }
  return { revision: snapshot.rules.revision, subjects, schedule: structuredClone(snapshot.rules.schedule) };
}

// Templates contain only plan choices. A child's school URL, assignments,
// feature switches, activity records and media banks are never copied.
export function familyPlanCards(snapshot, template = snapshot.rules.dailyPlanTemplate) {
  const baseline = dailyPlanCards({ ...snapshot, rules: { ...snapshot.rules, subjects: [] } }, {}, 'family');
  for (const card of baseline) {
    if (card.module) card.enabled = true;
    if (['handwriting','numerals'].includes(card.preset)) { card.placement = 'anytime'; card.enabled = true; }
    if (mediaKinds[card.module]) { card.limitMinutes = { music: 60, videos: 20, audiobooks: 120, games:60 }[card.module]; card.placement = 'after_school'; }
  }
  baseline.unshift({ key: 'school', title: 'Each child’s school websites', icon: 'graduation-cap', portal: true, goal: 0,
    placement: 'school', days: defaultDays('school'), start: null, end: null, limitMinutes: null });
  for (const subject of snapshot.rules.subjects) {
    if (subject.url === 'app://science-spelling') continue;
    if (subject.isSchoolPortal && !isQuizlet(subject) || snapshot.schoolActivities.some(a => a.url === subject.url)) continue;
    const owner = snapshot.students.find(s => !s.archived_at && (!subject.assignments || subject.assignments.some(a => a.studentId === s.id && a.active !== false)));
    const card = dailyPlanCards(snapshot, {}, owner?.id || 'family').find(c => c.subjectId === subject.id);
    if (card) baseline.push({ ...card, key: planCardKey(card) });
  }
  const quizletPreset = baseline.findIndex(c => c.preset === 'quizlet' && !c.subjectId);
  if (quizletPreset >= 0 && baseline.some(c => c.subjectId && c.preset === 'quizlet')) baseline.splice(quizletPreset, 1);
  const handwritingPreset = baseline.findIndex(c => c.preset === 'handwriting' && !c.subjectId);
  if (handwritingPreset >= 0 && baseline.some(c => c.subjectId && isHandwriting(c.url))) baseline.splice(handwritingPreset, 1);
  const numeralsPreset = baseline.findIndex(c => c.preset === 'numerals' && !c.subjectId);
  if (numeralsPreset >= 0 && baseline.some(c => c.subjectId && isNumerals(c.url))) baseline.splice(numeralsPreset, 1);
  const grammarPreset = baseline.findIndex(c => c.preset === 'grammar' && !c.subjectId);
  if (grammarPreset >= 0 && baseline.some(c => c.subjectId && isGrammar(c.url))) baseline.splice(grammarPreset, 1);
  for (const card of baseline) {
    // Color describes the activity, not its placement or family plan settings.
    const subject = snapshot.rules.subjects.find(s => s.active !== false && s.url === card.url);
    if (subject?.color) card.color = subject.color;
    const saved = familyEntry(card, template);
    if (saved) { Object.assign(card, structuredClone(saved)); if (saved.enabled === false) { card.previousPlacement = saved.placement; card.placement = 'blocked'; } }
  }
  return baseline;
}

export function templateFromCards(cards) {
  const entries = new Map();
  for (const card of cards) {
    const key = planCardKey(card);
    if (!entries.has(key)) entries.set(key, { key, goal: card.portal ? 0 : card.goal, placement: card.placement === 'blocked' ? card.previousPlacement || 'anytime' : card.placement,
      ...(card.module || card.preset && !card.assignmentScoped || card.placement === 'blocked' || card.accessChanged || typeof card.enabled === 'boolean' ? { enabled:card.placement !== 'blocked' } : {}),
      days: [...card.days], start: card.start || null, end: card.end || null, limitMinutes: card.limitMinutes ?? null });
  }
  return { version: 1, activities: [...entries.values()] };
}

export function applyFamilyPlan(snapshot, template, studentIds, newId = () => crypto.randomUUID()) {
  if (!template?.activities?.length) throw Error('Save a family default first.');
  if (!studentIds.length || new Set(studentIds).size !== studentIds.length || studentIds.some(id => !snapshot.students.some(s => s.id === id && !s.archived_at)))
    throw Error('Choose children from this family.');
  let current = structuredClone(snapshot);
  for (const studentId of studentIds) {
    const changes = [];
    for (const card of dailyPlanCards(current, {}, studentId)) {
      const entry = familyEntry(card, template);
      if (!entry) continue;
      // Older family templates omitted enabled for an allowed built-in. Apply
      // what the family board shows, including assignments previously missing.
      const enabled = entry.enabled ?? (card.module ? true : undefined);
      if (card.placement === 'blocked' && enabled === undefined) continue;
      // A fallback module card must not reactivate an explicitly hidden subject.
      if (enabled !== true && !card.subjectId && current.rules.subjects.some(subject => current.schoolActivities.some(a => a.url === subject.url && a.module === card.module)
        && (subject.active === false || subject.assignments?.some(a => a.studentId === studentId && a.active === false)))) continue;
      changes.push({ ...card, ...structuredClone(entry), key: card.key, accessChanged:typeof enabled === 'boolean', placement:enabled === false ? 'blocked' : entry.placement, previousPlacement:entry.placement, goal: card.portal || card.assignedWork ? 0 : entry.goal });
    }
    current = { ...current, rules: { ...current.rules, ...saveDailyPlan(current, studentId, changes, newId) } };
  }
  return { revision: snapshot.rules.revision, subjects: current.rules.subjects };
}
