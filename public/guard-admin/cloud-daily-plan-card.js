import { PLAN_GROUPS, canMovePlanCard, isSchoolWeekdays } from './cloud-daily-plan-model.js?v=20261227-plan';
import { activityAccent } from './cloud-activity-colors.js';
import { make, icon, action, field, daysOfWeek, dayNames } from './cloud-daily-plan-elements.js';

const presets = {
  handwriting: [
    'Letters handwriting practice. Move to allow.',
    'handwriting practice',
    'Learn to form letters with guided handwriting practice. Optional unless you move it to School.',
  ],
  numerals: [
    'Roman numeral practice. Move to allow.',
    'Roman numeral practice',
    'Learn Roman numerals with guided practice. Optional unless you move it to School.',
  ],
  grammar: [
    'Grammar video lessons for grades 5–8. Move to allow.',
    'Grammar study',
    '42 grammar video lessons with captions and thinking pauses.',
  ],
};
function summaryText(card) {
  const preset = presets[card.preset];
  if (card.placement === 'blocked') {
    if (preset) return preset[0];
    return card.preset === 'quizlet'
      ? 'Optional flashcards and study sets. Move to allow.'
      : 'Hidden from the child. Saved work is kept.';
  }
  if (preset) return card.placement === 'school' ? card.goal + ' minutes of ' + preset[1] : preset[2];
  if (card.module === 'drivers-education')
    return (card.limitMinutes ?? 240) + ' minute daily limit · ' + card.goal + ' minute practice goal';
  if (card.key === 'school')
    return 'All school websites assigned to each child, such as Abeka, BJU and a separate math site.';
  if (card.portal) return 'This website has its own required days and completion.';
  if (card.assignedWork) return 'Finish assigned work · only when required';
  if (card.placement === 'school') return card.goal + ' minutes of schoolwork';
  return card.limitMinutes ? card.limitMinutes + ' minutes per day' : '';
}
function requiredDaysText(days) {
  if (isSchoolWeekdays(days)) return 'Required Mon–Fri · weekends optional';
  return 'Required ' + (days.length === 7 ? 'every day' : dayNames(days) || 'Choose at least one day');
}
function hoursText(card, alwaysOpen) {
  if (alwaysOpen)
    return card.module === 'drivers-education'
      ? 'No opening-hours restriction · daily limit still applies'
      : 'Always open · no time cutoff';
  if (!card.start && !card.end) return '';
  if (!card.start || !card.end) return 'Choose both a start and an end time.';
  const days = card.days.length === 7 ? 'Every day' : dayNames(card.days) || 'Choose at least one day';
  return days + ' · ' + card.start + '–' + card.end;
}
function moveMenu(card, move) {
  const select = make('select', 'admin-select');
  select.setAttribute('aria-label', 'Move ' + card.title + ' to');
  const prompt = make('option', '', 'Move to…');
  prompt.value = '';
  prompt.disabled = true;
  select.append(prompt);
  for (const [id, name] of PLAN_GROUPS) {
    const option = make('option', '', name);
    option.value = id;
    option.disabled = !canMovePlanCard(card, id);
    select.append(option);
  }
  select.value = '';
  select.onchange = () => move(card, select.value, true);
  const label = field('', select);
  label.classList.add('daily-plan-move');
  return label;
}
function minutesInput(value, save) {
  const input = make('input', 'admin-input');
  input.type = 'number';
  input.min = '1';
  input.max = '480';
  input.inputMode = 'numeric';
  input.value = value;
  input.onchange = () => save(Number(input.value));
  return input;
}
function driverLimit(card, update) {
  const box = make('div', 'daily-plan-driver-limit');
  const choose = (value) => {
    card.limitMinutes = value;
    limit.value = value;
    update();
  };
  const limit = minutesInput(card.limitMinutes ?? 240, choose);
  limit.setAttribute('aria-label', 'Driver’s Education daily time limit in minutes');
  box.append(field('Daily time limit (minutes)', limit));
  const presets = make('div', 'daily-plan-limit-presets');
  for (const minutes of [15, 30, 60])
    presets.append(action(minutes + ' min', 'clock', () => choose(minutes)));
  box.append(
    presets,
    make(
      'p',
      'cloud-note',
      'Maximum total time each day, across visits. Driving, questions and menus count. Downloads do not count. Resets at midnight in your family time zone.',
    ),
  );
  return box;
}
function schedule(settings, card, alwaysOpen, update) {
  const days = make('fieldset', 'daily-plan-days');
  days.append(make('legend', '', card.placement === 'school' ? 'Required work days' : 'Days'));
  for (const [d, name] of daysOfWeek.entries()) {
    const input = make('input');
    input.type = 'checkbox';
    input.checked = card.days.includes(d);
    input.onchange = () => {
      card.days = input.checked ? [...card.days, d].sort() : card.days.filter((n) => n !== d);
      update();
    };
    days.append(field(name, input));
  }
  settings.append(days);
  if (alwaysOpen) {
    settings.append(
      make(
        'p',
        'cloud-note',
        'School remains available on days off. These days only decide when work is required. After-school activities do not wait for optional work.',
      ),
    );
    return;
  }
  const hours = make('div', 'daily-plan-hours-inputs');
  for (const [key, text] of [
    ['start', 'From'],
    ['end', 'Until'],
  ]) {
    const input = make('input', 'admin-input');
    input.type = 'time';
    input.value = card[key] === '24:00' ? '00:00' : card[key] || '';
    input.onchange = () => {
      card[key] = key === 'end' && input.value === '00:00' ? '24:00' : input.value || null;
      update();
    };
    hours.append(field(text, input));
  }
  settings.append(hours);
  if (card.placement !== 'scheduled')
    settings.append(
      action('No time window', 'clock', () => {
        card.start = card.end = null;
        for (const input of hours.querySelectorAll('input')) input.value = '';
        update();
      }),
    );
  const note =
    card.placement === 'school'
      ? 'School calendar hours also apply.'
      : card.placement === 'after_school'
        ? 'Waits for required work on school days. On days off, only your activity hours and daily limits apply.'
        : 'These hours work independently of the school calendar.';
  settings.append(make('p', 'cloud-note', note));
}
function options(card, ctx, alwaysOpen, update) {
  const settings = make('details', 'daily-plan-card-settings'),
    toggle = make('summary');
  toggle.append(icon('sliders-horizontal'), document.createTextNode('Times & options'));
  settings.append(toggle);
  settings.open = ctx.openOptions.has(card.key);
  settings.ontoggle = () => {
    if (!settings.isConnected) return;
    if (settings.open) ctx.openOptions.add(card.key);
    else ctx.openOptions.delete(card.key);
  };
  if (!ctx.family && typeof card.allowLessonSpeed === 'boolean') {
    const label = make('label', 'daily-plan-abeka-speed'),
      speed = make('input');
    speed.type = 'checkbox';
    speed.checked = card.allowLessonSpeed;
    speed.onchange = () => {
      card.allowLessonSpeed = speed.checked;
      ctx.changed(card, true);
    };
    label.append(speed, make('span', '', 'Allow lesson speed changes'));
    settings.append(
      label,
      make(
        'p',
        'cloud-note',
        'Turn off to hide the speed button and keep Abeka at 1× in the updated Windows app.',
      ),
    );
  }
  const driver = card.module === 'drivers-education';
  if (card.placement === 'school' && !card.portal && !card.assignedWork) {
    const goal = minutesInput(card.goal, (value) => {
      card.goal = value;
      update();
    });
    settings.append(field(driver ? 'Practice goal (minutes)' : 'Required minutes', goal));
    if (driver)
      settings.append(
        make(
          'p',
          'cloud-note',
          'The practice goal is separate from the maximum daily time. Passing a course day still requires its driving and questions.',
        ),
      );
  }
  if (card.limitMinutes !== null && !driver) {
    const limit = minutesInput(card.limitMinutes ?? 60, (value) => {
      card.limitMinutes = value;
      update();
    });
    settings.append(field('Daily media minutes', limit));
  }
  schedule(settings, card, alwaysOpen, update);
  if (card.module && !driver)
    settings.append(action('Activity settings', 'settings', () => ctx.openActivity(card.module)));
  return settings;
}

function addGuidance(el, card, ctx, blocked) {
  const note = (text) => el.append(make('p', 'cloud-note', text));
  if (card.module === 'drivers-education') {
    note(
      'Texas Road School · Windows. Twenty self-paced course days. Driving and questions must pass. Practice minutes alone do not complete a day.',
    );
    el.append(action('View course progress', 'route', ctx.showDriverProgress));
  }
  if (blocked) {
    if (card.notAssigned)
      el.append(
        make(
          'p',
          'daily-plan-off',
          'Not assigned to this child. Move to an allowed group, or apply the family default.',
        ),
      );
    if (card.disabled || card.globallyDisabled)
      el.append(make('p', 'daily-plan-off', 'Move to an allowed group to enable it for this child.'));
  } else {
    if (card.preset === 'grammar')
      note('Study time is tracked here. The course does not report lesson completion or scores.');
    if (card.module === 'math-coach')
      note('AI permission and question allowance still apply in Math Coach settings.');
    if (card.module === 'long-division')
      note(
        'Assign this to School and set Required minutes for daily practice. Long Division works without AI question allowance.',
      );
  }
}
export function planCard(card, ctx) {
  const blocked = card.placement === 'blocked';
  const alwaysOpen =
    !blocked && card.placement !== 'scheduled' && (card.alwaysOpen ?? card.placement === 'school');
  const el = make('article', 'daily-plan-card');
  el.dataset.planKey = card.key;
  el.draggable = !ctx.busy;
  el.style.setProperty('--plan-accent', activityAccent(card));
  el.addEventListener('dragstart', (e) => {
    if (e.target.closest('input,select,button,summary')) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', card.key);
    e.dataTransfer.effectAllowed = 'move';
    el.classList.add('dragging');
  });
  el.addEventListener('dragend', ctx.clearDrag);
  const heading = make('div', 'daily-plan-card-title');
  heading.append(icon(card.icon), make('strong', '', card.title), icon('grip-vertical'));
  el.append(heading);
  const summary = make('p', 'daily-plan-card-summary');
  const days = make('p', 'daily-plan-required-days');
  const hours = make('p', 'daily-plan-hours');
  function refreshSummary() {
    summary.textContent = summaryText(card);
    summary.hidden = !summary.textContent;
    if (card.placement === 'school') days.textContent = requiredDaysText(card.days);
    hours.textContent = hoursText(card, alwaysOpen);
    hours.hidden = !hours.textContent;
  }
  function update() {
    refreshSummary();
    ctx.changed(card);
  }
  refreshSummary();
  if (summary.textContent || (!blocked && card.limitMinutes != null)) el.append(summary);
  if (card.placement === 'school') el.append(days);
  addGuidance(el, card, ctx, blocked);
  if (!blocked) el.append(hours);
  el.append(moveMenu(card, ctx.move));
  if (card.portal) {
    if (card.key === 'school')
      el.append(
        make(
          'p',
          'daily-plan-school-help',
          'This plan sets school requirements and timing. Choose each child’s website in Students → Your children’s schools.',
        ),
      );
    el.append(
      action(
        card.key === 'school' ? 'Set websites for each child' : 'Manage school websites',
        'school',
        ctx.openSchoolSetup,
        'btn btn-secondary daily-plan-school-link',
      ),
    );
  }
  if (!blocked) {
    if (card.module === 'drivers-education') el.append(driverLimit(card, update));
    el.append(options(card, ctx, alwaysOpen, update));
  }
  if (ctx.busy)
    el.querySelectorAll('input,select,button').forEach((n) => {
      n.disabled = true;
    });
  return el;
}
