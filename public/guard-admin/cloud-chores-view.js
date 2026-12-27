import { choreIcon } from './cloud-chore-library.js';
import { choreRows, coinLabel, dayLabel, prettyNote, targets } from './cloud-chores-model.js';

export const node = (tag, text = '', cls = '') => {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  return el;
};
export const icon = (name) => {
  const el = node('i', '', 'chore-icon');
  el.dataset.lucide = name;
  el.setAttribute('aria-hidden', 'true');
  return el;
};
export const paintIcons = (root) => window.lucide?.createIcons({ root });
const buttonIcons = {
  'Add chore': 'plus',
  'Temporary chore exception': 'key-round',
  Refresh: 'refresh-cw',
  'Retry saved change': 'rotate-cw',
  'Refresh without retrying': 'refresh-cw',
  'Open chores': 'arrow-right',
  'Open Settings': 'settings',
  Approve: 'check',
  'Mark done': 'check',
  'Mark completed early': 'check-check',
  'Send back': 'undo-2',
  Excuse: 'calendar-check',
  'Excuse & refund': 'calendar-check',
  Edit: 'pencil',
  'Stop assigning': 'archive',
  'Refund only': 'undo-2',
  Cancel: 'x',
};
export const button = (label, action, cls = 'btn btn-secondary', glyph = buttonIcons[label]) => {
  const el = node('button', '', cls);
  if (glyph) el.append(icon(glyph));
  el.append(node('span', label));
  el.type = 'button';
  el.onclick = () => void action();
  return el;
};
const names = {
  submitted: 'Waiting for approval',
  upcoming: 'Upcoming',
  overdue: 'Overdue',
  returned: 'Please try again',
  open: 'To do',
  approved: 'Done',
  excused: 'Excused',
  finished: 'Schedule finished',
};

function timeLabel(value) {
  const [hour, minutes] = value.split(':');
  return `${Number(hour) % 12 || 12}:${minutes} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
}

export function renderChoreCards(list, state, handlers) {
  const { data, view, selected } = state;
  const { library, openSettings } = handlers;
  list.replaceChildren();
  function emptyState(title, copy, glyph, action) {
    const empty = node('section', '', 'chore-empty'),
      art = node('div', '', 'chore-empty-icon');
    art.append(icon(glyph));
    empty.append(art, node('h2', title), node('p', copy));
    if (action) empty.append(action);
    list.append(empty);
  }
  if (!data.enabled) {
    emptyState(
      'Start a routine that works for your family',
      'Enable Chores & Routines in Settings to get started.',
      'list-checks',
      button('Open Settings', openSettings),
    );
    paintIcons(list);
    return;
  }
  const old = (data.computers || []).filter((c) => c.studentId && c.protocol !== 1);
  if (old.length) {
    const warning = node('aside', '', 'chore-warning'),
      copy = node('div');
    copy.append(
      node('strong', 'Some computers need an update'),
      node(
        'p',
        `${old.map((c) => c.name).join(', ')}. These computers have not confirmed support for pausing entertainment.`,
      ),
    );
    warning.append(icon('triangle-alert'), copy);
    list.append(warning);
  }

  const rows = choreRows(data, view, selected);
  if (!rows.length) {
    const content = {
      today: [
        'No chores to do today',
        'See future chores in Schedule or past dates in History.',
        'list-checks',
      ],
      pending: [
        'All caught up',
        'Nothing is waiting for approval. Chores your children check off will appear here.',
        'clipboard-check',
      ],
      schedule: [
        'Make room for a new routine',
        'No chores scheduled. Add a one-time task or a chore that repeats each week.',
        'calendar-days',
      ],
      history: ['Every little job adds up', 'Completed and excused chores will appear here.', 'history'],
    }[view];
    emptyState(
      ...content,
      ...(['today', 'schedule'].includes(view)
        ? [button('Add chore', () => library(), 'btn btn-primary')]
        : []),
    );
  }

  for (const row of rows) list.append(choreCard(row, state, handlers));
  paintIcons(list);
}

function cardHeading(child, row) {
  const top = node('div', '', 'chore-card-top'),
    person = node('div', '', 'chore-person'),
    avatar = node('span', child.slice(0, 1).toUpperCase(), 'chore-avatar'),
    state = node('span', names[row.status] || row.status, 'chore-state');
  avatar.setAttribute('aria-hidden', 'true');
  person.append(avatar, node('span', child));
  state.prepend(
    icon(
      {
        submitted: 'clock-3',
        upcoming: 'calendar-clock',
        overdue: 'circle-alert',
        returned: 'undo-2',
        approved: 'circle-check',
        excused: 'calendar-check',
        finished: 'calendar-check',
      }[row.status] || 'circle',
    ),
  );
  top.append(person, state);
  return top;
}

function cardSchedule(row, def, view, today) {
  const schedule = node(
    'p',
    row.date
      ? `${view === 'today' ? (row.date === today ? 'Today · ' : 'Earlier · ') : ''}${dayLabel(row.date, true)} · ${timeLabel(def.startTime)}${def.dueTime ? ' – ' + timeLabel(def.dueTime) : ''}`
      : 'Finished',
    'chore-schedule',
  );
  schedule.prepend(icon('clock-3'));
  return schedule;
}

function cardReward(row, def, view, refundable) {
  const reward = node('div', '', 'chore-reward');
  if (def.coins && row.status !== 'excused' && row.status !== 'finished') {
    const earned = node(
      'span',
      `+${coinLabel(def.coins)} ${row.status === 'approved' ? 'earned' : 'when done'}`,
    );
    earned.prepend(icon('coins'));
    reward.append(earned);
  }
  if (row.penaltyAssessed) {
    const text =
      row.penaltyRefunded && row.penaltyAmount > 0
        ? `${coinLabel(row.penaltyAmount)} refunded`
        : refundable
          ? `−${coinLabel(row.penaltyAmount)} deducted`
          : 'No coins deducted';
    reward.append(node('small', text, row.penaltyRefunded ? 'refunded' : refundable ? 'deducted' : ''));
  } else if (
    def.missedCoins &&
    view !== 'history' &&
    row.date &&
    !row.repeat &&
    !row.overdue &&
    !row.delayedReview &&
    !['submitted', 'returned'].includes(row.status)
  ) {
    reward.append(node('small', `Up to −${def.missedCoins} if missed`));
  }
  return reward;
}

function choreCard(row, { data, view, overview }, handlers) {
  const card = node('article', '', 'cloud-panel chore-card'),
    def = row.definition,
    child = overview.byChild.get(row.studentId)?.name || 'Child';
  card.dataset.status = row.status;
  const top = cardHeading(child, row);
  const refundable = row.penaltyAmount > 0 && !row.penaltyRefunded;
  const choreTitle = node('h2', def.title, 'chore-card-title');
  choreTitle.prepend(icon(choreIcon(def.title)));
  card.append(
    top,
    choreTitle,
    cardSchedule(row, def, view, data.date),
    cardReward(row, def, view, refundable),
  );
  if (row.delayedReview && view !== 'history')
    card.append(
      node(
        'p',
        'The computer recorded an on-time check-off that arrived late. Approve to confirm and return any missed-chore deduction.',
        'chore-note',
      ),
    );
  if (def.instructions) card.append(node('p', def.instructions, 'chore-instructions'));
  if (row.note) card.append(node('p', prettyNote(row.note), 'chore-note'));
  if (view !== 'history' && row.date && def.targets.length) {
    const restriction = node(
      'p',
      `${def.targets.map((t) => targets.find((v) => v[0] === t)?.[1]).join(', ')} pause at ${timeLabel(def.blockFrom === 'due' ? def.dueTime : def.startTime)} until ${def.approvalRequired ? 'approved' : 'done'}.`,
      'chore-restriction',
    );
    restriction.prepend(icon('lock-keyhole'));
    card.append(restriction);
  }
  if (row.nextDefinition)
    card.append(node('p', 'Future changes are saved. The current chore keeps its original requirements.'));
  appendActions(card, top, { row, view, child, today: data.date, refundable }, handlers);
  return card;
}

function appendActions(
  card,
  top,
  { row, view, child, today, refundable },
  { change, editor, excuseDialog, noteDialog, refundDialog },
) {
  const def = row.definition;
  const actions = node('div', '', 'chore-actions'),
    more = node('div', '', 'chore-actions chore-more');
  const decide = (operation, note, reviewedDate) =>
    change({
      operation,
      reviewedDate,
      id: row.id,
      date: row.date,
      revision: row.revision,
      ...(note ? { note } : {}),
    });
  if (view !== 'history') {
    if (row.available || row.date === today) {
      const early = !row.available;
      actions.append(
        button(
          row.status === 'submitted' ? 'Approve' : early ? 'Mark completed early' : 'Mark done',
          () =>
            early
              ? noteDialog(
                  'Mark chore completed early',
                  `Confirm ${child} finished “${def.title}” before its scheduled start. This awards ${def.coins} coins now and clears this occurrence.`,
                  () => decide('approve'),
                )
              : decide('approve'),
          'btn btn-primary',
        ),
      );
      if (row.status === 'submitted')
        actions.append(
          button('Send back', () =>
            noteDialog('Send chore back', 'Explain what still needs doing.', (note) =>
              decide('return', note),
            ),
          ),
        );
      if (row.available) {
        const excuse = button(refundable ? 'Excuse & refund' : 'Excuse', () =>
          excuseDialog(row, child, decide),
        );
        (row.status === 'submitted' ? more : actions).append(excuse);
      }
    }
    if (row.date && !row.repeat) more.append(button('Edit', () => editor(row)));
    if (!row.repeat)
      more.append(
        button('Stop assigning', () =>
          noteDialog(
            'Stop this chore',
            'This removes unfinished restrictions and stops future repeats. Earned coins stay unchanged.',
            () => decide('archive'),
          ),
        ),
      );
  }
  if (refundable) {
    const refund = button('Refund only', () => refundDialog(row, child));
    if (view === 'history') actions.append(refund);
    else more.prepend(refund);
  }
  if (more.childElementCount) {
    const menu = button(
      'More',
      () => {
        more.hidden = !more.hidden;
        menu.setAttribute('aria-expanded', String(!more.hidden));
      },
      'btn btn-secondary chore-menu',
      'ellipsis',
    );
    more.hidden = true;
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', `More options for ${child} · ${def.title}`);
    top.append(menu);
  }
  card.append(actions, more);
}
