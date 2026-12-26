import { editSchedule } from './cloud-workspace-model.js?v=20261007-abeka-day1';

export function createSchoolSchedulePanel({
  byId, node, button, getSnapshot, field, selectField, editor, mutate, renderCalendar, showTerm,
}) {
  function renderSchedule() {
    const output = byId('cloud-school-schedule-summary');
    if (!output) return;
    const schedule = getSnapshot().rules.schedule;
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
    const term = showTerm && byId('cloud-school-term-summary');
    const items = byId('cloud-school-calendar-items');
    if ((showTerm && !term) || !items) return;
    const schedule = scheduleValue(getSnapshot().rules.schedule);
    if (term) term.textContent = schedule.termStart ? `Starts ${schedule.termStart} · ${schedule.termEnd ? (schedule.schoolDayCount ? 'Projected last day ' : 'Last day ') + schedule.termEnd : 'End date open'}` : 'Year-round';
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
      const captured = structuredClone(getSnapshot()); const current = scheduleValue(captured.rules.schedule);
      await mutate('save-subjects', editSchedule(captured, { ...current, breaks: current.breaks.filter(item => item.id !== schoolBreak.id) })).catch(() => {});
    });
    for (const exception of schedule.exceptions) addRow(exception.school ? 'School open' : 'No school', exception.date, () => addDayException(exception.date, exception), async () => {
      if (!confirm(`Remove the one-day exception for ${exception.date}?`)) return;
      const captured = structuredClone(getSnapshot()); const current = scheduleValue(captured.rules.schedule);
      await mutate('save-subjects', editSchedule(captured, { ...current, exceptions: current.exceptions.filter(item => item.date !== exception.date) })).catch(() => {});
    });
    if (!schedule.breaks.length && !schedule.exceptions.length) items.append(node('p', 'cloud-note', 'No vacations, holidays, or one-day exceptions added.'));
    renderCalendar();
  }
  function addSchoolBreak(existing = null) {
    const captured = structuredClone(getSnapshot()); const current = scheduleValue(captured.rules.schedule);
    editor(existing ? 'Edit Vacation or Holiday' : 'Add Vacation or Holiday', [field('Name', 'label', existing?.label || ''),
      field('First day', 'start', existing?.start || '', { type: 'date' }), field('Last day', 'end', existing?.end || '', { type: 'date' })],
      form => mutate('save-subjects', editSchedule(captured, { ...current, breaks: [...current.breaks.filter(item => item.id !== existing?.id), {
        id: existing?.id || crypto.randomUUID(), label: form.get('label'), start: form.get('start'), end: form.get('end')
      }] })));
  }
  function addDayException(date = '', existing = null) {
    const captured = structuredClone(getSnapshot()); const current = scheduleValue(captured.rules.schedule);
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

  return { renderSchedule, renderSchoolCalendar, addSchoolBreak, addDayException };
}
