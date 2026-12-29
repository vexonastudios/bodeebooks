import { PLAN_GROUPS, applyFamilyPlan } from './cloud-daily-plan-model.js?v=20261228-search';
import { activityAccent } from './cloud-activity-colors.js';
import { make, icon, action, paint, dayNames } from './cloud-daily-plan-elements.js';
export function reviewFamilyPlan({ review, loadedChild, applyDefault, section, onApply }) {
  const students = review.students.filter((s) => !s.archived_at);
  const selected = new Set(loadedChild === 'family' ? students.map((s) => s.id) : [loadedChild]);
  const dialog = make('dialog', 'daily-plan-apply');
  dialog.setAttribute('aria-labelledby', 'daily-plan-apply-title');
  const title = make('h2', '', 'Apply family default');
  title.id = 'daily-plan-apply-title';
  title.prepend(icon('users-round'));
  const description = make(
    'p',
    '',
    'Every built-in activity allowed in this family plan will be enabled and assigned to the selected children, even if it was previously unchecked in activity details. Not allowed activities will be hidden. Their own school websites, saved work and earned time are kept.',
  );
  const choices = make('div', 'daily-plan-children'),
    info = make('p', 'daily-plan-status');
  info.setAttribute('role', 'status');
  const buttons = make('div', 'daily-plan-apply-actions'),
    cancel = action('Cancel', 'x', () => dialog.close()),
    accept = action('Apply', 'check', () => void apply(), 'btn btn-primary');
  const all = action('Select all', 'check-check', () => {
    students.forEach((s) => selected.add(s.id));
    redraw();
  });
  const none = action('Clear selection', 'minus', () => {
    selected.clear();
    redraw();
  });
  const selectionActions = make('div', 'daily-plan-apply-actions');
  selectionActions.append(all, none);
  function redraw() {
    choices.replaceChildren(
      ...students.map((student) => {
        const label = make('label', 'daily-plan-child-choice'),
          input = make('input');
        input.type = 'checkbox';
        input.checked = selected.has(student.id);
        input.onchange = () => {
          if (input.checked) selected.add(student.id);
          else selected.delete(student.id);
          updateCount();
        };
        label.append(input, icon('user-round'), document.createTextNode(student.name));
        return label;
      }),
    );
    updateCount();
    paint(choices);
  }
  function updateCount() {
    accept.replaceChildren(
      icon('check'),
      document.createTextNode(`Apply to ${selected.size} ${selected.size === 1 ? 'child' : 'children'}`),
    );
    accept.disabled = !selected.size;
    paint(accept);
  }
  let saving = false;
  async function apply() {
    if (saving || !selected.size) return;
    try {
      const payload = applyFamilyPlan(review, review.rules.dailyPlanTemplate, [...selected]);
      saving = true;
      dialog.querySelectorAll('input,button').forEach((el) => {
        el.disabled = true;
      });
      info.textContent = 'Applying plan…';
      await onApply(payload, selected.size);
      dialog.close();
    } catch (error) {
      saving = false;
      info.textContent = error.message;
      info.dataset.error = 'true';
      dialog.querySelectorAll('input,button').forEach((el) => {
        el.disabled = false;
      });
      updateCount();
    }
  }
  buttons.append(cancel, accept);
  dialog.append(title, description, selectionActions, choices, info, buttons);
  dialog.oncancel = (event) => {
    if (saving) event.preventDefault();
  };
  dialog.onclose = () => {
    dialog.remove();
    applyDefault.focus();
  };
  section.append(dialog);
  paint(dialog);
  redraw();
  dialog.showModal();
}

// A read-only plan preview: never launches school, consumes time or changes a child.
export function showPlanPreview(cards, name, host = document.body) {
  const previous = document.activeElement,
    dialog = make('dialog', 'daily-plan-preview');
  dialog.setAttribute('aria-label', `${name}’s activity preview`);
  const heading = make('h2', '', `${name}’s activities`);
  const close = action('Close preview', 'x', () => dialog.close());
  const header = make('header');
  header.append(heading, close);
  const content = make('div', 'daily-plan-preview-body');
  content.append(
    make(
      'p',
      'cloud-note',
      'Plan preview. School progress, hours, daily limits and assigned content determine what opens right now. This does not sign into school or start an activity.',
    ),
  );
  for (const [id, label, description] of PLAN_GROUPS) {
    const entries = cards.filter((card) => card.placement === id);
    if (!entries.length) continue;
    const group = make(id === 'blocked' ? 'details' : 'section');
    group.append(
      make(id === 'blocked' ? 'summary' : 'h3', '', `${label} · ${entries.length}`),
      make('p', 'cloud-note', description),
    );
    const grid = make('div', 'daily-plan-preview-grid');
    for (const card of entries) {
      const tile = make('article', 'daily-plan-preview-card');
      tile.style.setProperty('--plan-accent', activityAccent(card));
      const title = make('strong', '', card.title);
      title.prepend(icon(card.icon));
      tile.append(title);
      if (id === 'school')
        tile.append(
          make(
            'p',
            '',
            card.portal
              ? 'School lessons'
              : card.assignedWork
                ? 'Assigned work'
                : `${card.goal} minutes of practice`,
          ),
        );
      if (id === 'blocked') tile.append(make('p', '', 'Hidden from the child'));
      else {
        if (card.start) tile.append(make('p', '', `${card.start}–${card.end}`));
        if (card.limitMinutes) tile.append(make('p', '', `${card.limitMinutes} minutes per day`));
        if (card.days?.length < 7) tile.append(make('p', '', dayNames(card.days)));
      }
      grid.append(tile);
    }
    group.append(grid);
    content.append(group);
  }
  dialog.append(header, content);
  host.append(dialog);
  dialog.onclose = () => {
    dialog.remove();
    if (previous?.isConnected) previous.focus();
  };
  dialog.showModal();
  paint(dialog);
}
