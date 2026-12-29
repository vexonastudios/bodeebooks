import {
  PLAN_GROUPS,
  activitySearch,
  dailyPlanCards,
  saveDailyPlan,
  familyPlanCards,
  templateFromCards,
  differsFromFamily,
  canMovePlanCard,
  movePlanCard,
  useSchoolWeekdays,
  isSchoolWeekdays,
} from './cloud-daily-plan-model.js?v=20261228-search';
import { make, icon, action, paint } from './cloud-daily-plan-elements.js';
import { planCard } from './cloud-daily-plan-card.js?v=20261228-search';
import { showDriverProgress } from './cloud-daily-plan-course.js';
import { reviewFamilyPlan, showPlanPreview } from './cloud-daily-plan-dialogs.js';
export { showPlanPreview };
export function setupDailyPlan({
  getSnapshot,
  mutate,
  navigate,
  editSubject,
  chooseSchool,
  endpoint = '/guard/dashboard/bridge/',
}) {
  const stylesheet = make('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '/guard-admin/cloud-daily-plan.css?v=20261228-search';
  document.head.append(stylesheet);
  const nav = action('Daily plan', 'list-checks', () => navigate('daily-plan'), 'nav-item');
  nav.dataset.tab = 'daily-plan';
  document.querySelector('.sidebar-nav .nav-item[data-tab="overview"]')?.after(nav);
  const section = make('section', 'tab-content');
  section.id = 'tab-daily-plan';
  section.setAttribute('aria-label', 'Daily plan');
  const head = make('div', 'tab-header'),
    title = make('h1', '', 'Daily plan');
  title.prepend(icon('list-checks'));
  head.append(
    title,
    action('School calendar', 'calendar-days', () => navigate('calendar')),
  );
  const controls = make('div', 'daily-plan-controls'),
    label = make('label', '', 'Plan for'),
    child = make('select', 'admin-select');
  child.setAttribute('aria-label', 'Plan for child');
  label.append(child);
  const save = action('Save plan', 'save', () => void commit(), 'btn btn-primary'),
    discard = action('Discard changes', 'undo-2', () => {
      changes.clear();
      void load();
    });
  const status = make('p', 'daily-plan-status');
  status.setAttribute('role', 'status');
  const retry = action('Reload plan', 'refresh-cw', () => void load());
  const saveApply = action(
    'Save & apply…',
    'users-round',
    async () => {
      if (await commit()) reviewApply();
    },
    'btn btn-primary',
  );
  controls.append(label, status, retry, discard, save, saveApply);
  const help = make(
    'p',
    'cloud-note',
    'Choose what your children can use here. Drag activities, or use “Move to.” Put anything you do not want them using in Not allowed.',
  );
  const family = make('div', 'daily-plan-family'),
    familyCopy = make('div'),
    familyTitle = make('strong'),
    familyText = make('p');
  familyTitle.append(icon('users-round'), document.createTextNode('Family default'));
  familyCopy.append(familyTitle, familyText);
  const editDefault = action('Edit family default', 'layout-template', () => selectPlan('family'));
  const copyDefault = action('Use this plan as default', 'copy', () => {
    if (busy || !captured) return;
    const draft = templateFromCards(cards);
    child.value = loadedChild = 'family';
    cards = familyPlanCards(captured, draft);
    changes.clear();
    changes.set('family', true);
    resetBoard();
    render();
    notify('Copied into a family draft. Save default, then apply it to your children.');
  });
  const applyDefault = action('Apply default…', 'users-round', () => reviewApply(), 'btn btn-primary');
  const familyActions = make('div', 'daily-plan-family-actions');
  familyActions.append(editDefault, copyDefault, applyDefault);
  family.append(familyCopy, familyActions);
  const layout = make('div', 'daily-plan-layout'),
    board = make('div', 'daily-plan-board'),
    available = make('div', 'daily-plan-available'),
    blocked = make('div', 'daily-plan-blocked');
  layout.append(available, board);
  const catalog = make('div', 'daily-plan-catalog-tools');
  const differences = make('input');
  differences.type = 'checkbox';
  differences.onchange = () => render();
  const differencesLabel = make('label', 'daily-plan-differences', 'Show only differences from family plan');
  differencesLabel.prepend(differences);
  const preview = action('Preview child activities', 'eye', () =>
    showPlanPreview(cards, getSnapshot().students.find((s) => s.id === loadedChild)?.name || 'Family'),
  );
  const tools = make('div', 'daily-plan-catalog-actions');
  catalog.append(differencesLabel, tools);
  const school = action('Choose school', 'school', openSchoolSetup);
  tools.append(preview, school);
  if (editSubject)
    tools.append(
      action('Add school website or subject', 'plus', () => {
        if (busy) return;
        if (changes.size) {
          notify('Save or discard your plan before adding a subject.', true);
          return;
        }
        editSubject();
      }),
    );
  section.append(head, help, family, controls, catalog, layout);
  document.querySelector('.main-content').append(section);
  const shortcut = action('Daily plan', 'list-checks', () => navigate('daily-plan'));
  shortcut.classList.add('cloud-daily-plan-shortcut');
  const overviewActions = document.querySelector('#overview-actions');
  (overviewActions || document.querySelector('#tab-overview .tab-header'))?.append(shortcut);
  let active = false,
    loadedChild = null,
    captured = null,
    cards = [],
    generation = 0,
    busy = false;
  const changes = new Map(),
    groups = new Map(),
    openOptions = new Set();
  const search = make('input', 'admin-input');
  search.type = 'search';
  search.placeholder = 'Find an activity or course…';
  search.setAttribute('aria-label', 'Find an activity in any column');
  search.oninput = () => render(true);
  const find = make('label', 'daily-plan-search');
  find.append(icon('search'), search);
  catalog.prepend(find);
  const resultBar = make('div', 'daily-plan-results');
  let singleMatchKey;
  const resultCount = make('span');
  resultCount.setAttribute('role', 'status');
  const saveResult = action('', 'save', async () => {
    const target = loadedChild;
    const saved = await commit();
    if (loadedChild === target && !resultBar.hidden) {
      resultBar.classList.toggle('save-error', !saved);
      resultCount.textContent = saved ? 'Plan saved' : status.textContent;
    }
  }, 'btn btn-primary daily-plan-save-result');
  const clearSearch = action('Clear search', 'x', () => {
    search.value = '';
    render(true);
    search.focus({ preventScroll: true });
    search.scrollIntoView({ block: 'nearest' });
  });
  resultBar.hidden = true;
  resultBar.append(resultCount, saveResult, clearSearch);
  layout.before(resultBar);
  for (const [id, title, description, symbol] of PLAN_GROUPS) {
    const column = make('div', 'daily-plan-column');
    column.dataset.planGroup = id;
    const heading = make('h2'),
      count = make('span', 'daily-plan-count');
    heading.id = `daily-plan-heading-${id}`;
    heading.append(icon(symbol), document.createTextNode(title), count);
    column.append(heading, make('p', 'cloud-note', description));
    const weekdays =
      id === 'school'
        ? action(
            'Use Mon–Fri for school',
            'calendar-days',
            () => {
              if (busy) return;
              const updated = useSchoolWeekdays(cards);
              for (const card of updated) recordChange(card);
              render();
              notify('School is required Monday–Friday in this draft. Save to keep this change.');
            },
            'btn btn-secondary daily-plan-weekdays',
          )
        : null;
    if (weekdays) column.append(weekdays);
    const list = make('div', 'daily-plan-list');
    list.setAttribute('role', 'region');
    list.setAttribute('aria-labelledby', heading.id);
    list.tabIndex = 0;
    column.append(list);
    groups.set(id, { column, list, count, weekdays });
    column.ondragover = (e) => {
      if (!busy && e.dataTransfer.types.includes('text/plain')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        column.classList.add('drag-over');
      }
    };
    column.ondragleave = (e) => {
      if (!column.contains(e.relatedTarget)) column.classList.remove('drag-over');
    };
    column.ondrop = (e) => {
      e.preventDefault();
      clearDrag();
      const card = cards.find((c) => c.key === e.dataTransfer.getData('text/plain'));
      if (card && !busy) move(card, id);
    };
    (id === 'anytime' ? available : id === 'blocked' ? blocked : board).append(column);
  }
  available.append(blocked);
  function clearDrag() {
    layout
      .querySelectorAll('.drag-over,.dragging')
      .forEach((n) => n.classList.remove('drag-over', 'dragging'));
  }
  function notify(text, error = false) {
    status.textContent = text;
    status.dataset.error = String(error);
  }
  function updateControls() {
    layout.inert = busy;
    discard.disabled = busy;
    school.disabled = busy;
    const isFamily = child.value === 'family',
      hasDefault = !!captured?.rules.dailyPlanTemplate;
    const missingDefaults = isFamily
      ? cards.filter(
          (card) =>
            ['handwriting', 'numerals'].includes(card.preset) &&
            !card.subjectId &&
            !captured?.rules.dailyPlanTemplate?.activities?.some(
              (entry) => entry.key === `preset:${card.preset}`,
            ),
        )
      : [];
    const newDefault = missingDefaults.length > 0;
    save.replaceChildren(icon('save'), document.createTextNode(isFamily ? 'Save default' : 'Save plan'));
    saveApply.hidden = !isFamily;
    save.classList.toggle('btn-primary', !isFamily);
    save.classList.toggle('btn-secondary', isFamily);
    save.disabled = busy || !captured || (!changes.size && (!isFamily || (hasDefault && !newDefault)));
    // Only offer a shortcut when it cannot silently commit another hidden edit.
    saveResult.hidden = isFamily || resultBar.hidden || changes.size !== 1 || !changes.has(singleMatchKey);
    saveResult.disabled = save.disabled;
    if (!saveResult.hidden) saveResult.textContent = busy ? 'Saving…' : 'Save for ' + child.selectedOptions[0].textContent;
    discard.hidden = !changes.size;
    child.disabled = busy;
    retry.disabled = busy || changes.size > 0;
    saveApply.disabled = save.disabled || !getSnapshot()?.students.some((s) => !s.archived_at);
    editDefault.hidden = isFamily;
    editDefault.disabled = busy;
    copyDefault.hidden = isFamily;
    copyDefault.disabled = busy || !captured;
    applyDefault.disabled =
      busy ||
      !hasDefault ||
      newDefault ||
      changes.size > 0 ||
      !getSnapshot()?.students.some((s) => !s.archived_at);
    familyText.textContent = isFamily
      ? newDefault && hasDefault
        ? `New activities are available in your default plan: ${missingDefaults.map((card) => card.title).join(', ')}. Save default, then apply it to the children who should receive them.`
        : 'Built-in activities are allowed for every child by default. Apply this plan to assign its allowed activities to all or selected children. Move any activity to Not allowed to exclude it.'
      : 'Apply the family plan to assign its allowed activities to this child. Excluded activities stay visible below in Not allowed. Later family edits take effect when you apply them again.';
    differencesLabel.hidden = isFamily || !hasDefault;
    preview.disabled = busy || !captured;
    preview.hidden = isFamily;
    const weekdays = groups.get('school')?.weekdays;
    if (weekdays)
      weekdays.disabled =
        busy || !cards.some((card) => card.placement === 'school' && !isSchoolWeekdays(card.days));
    if (!isFamily && hasDefault) {
      const count = cards.filter((card) => differsFromFamily(card, captured.rules.dailyPlanTemplate)).length;
      familyTitle.replaceChildren(
        icon('users-round'),
        document.createTextNode(
          count
            ? `${count} ${count === 1 ? 'activity differs' : 'activities differ'} from family plan`
            : 'Matches family plan',
        ),
      );
    } else familyTitle.replaceChildren(icon('users-round'), document.createTextNode('Family default'));
    paint(save);
    paint(familyTitle);
  }
  function recordChange(card, speedOnly = false) {
    const draft = structuredClone(card);
    if (speedOnly && (!changes.has(card.key) || changes.get(card.key).speedOnly)) draft.speedOnly = true;
    changes.set(card.key, draft);
  }
  function changed(card, speedOnly = false) {
    if (busy) return;
    recordChange(card, speedOnly);
    notify('Unsaved changes');
    updateControls();
  }
  function openSchoolSetup() {
    if (busy) return;
    if (changes.size) {
      notify('Save or discard your Daily Plan changes before changing school websites.', true);
      return;
    }
    if (chooseSchool) {
      chooseSchool(loadedChild === 'family' ? null : loadedChild);
      return;
    }
    navigate('students');
    const panel = document.getElementById('family-school-setup');
    if (panel) {
      panel.open = true;
      panel.scrollIntoView({ block: 'start' });
      panel.querySelector('summary')?.focus();
    }
  }
  function move(card, placement, focus = false) {
    if (busy || !canMovePlanCard(card, placement)) return;
    movePlanCard(card, placement);
    recordChange(card);
    render();
    notify(
      `${card.title} moved to ${PLAN_GROUPS.find((group) => group[0] === placement)[1]}. Unsaved changes.`,
    );
    if (focus) {
      const select = section.querySelector(`[data-plan-key="${CSS.escape(card.key)}"] select`);
      (select || search).focus({ preventScroll: true });
      if (select) {
        const list = groups.get(placement).list,
          bounds = list.getBoundingClientRect(),
          target = select.getBoundingClientRect();
        if (target.bottom > bounds.bottom) list.scrollTop += target.bottom - bounds.bottom + 12;
        else if (target.top < bounds.top) list.scrollTop -= bounds.top - target.top + 12;
      }
    }
  }

  function openActivity(module) {
    if (
      changes.size &&
      !confirm('Keep this draft and open activity settings? Return to Daily plan to save it.')
    )
      return;
    const target = { games: 'family-games', 'art-studio': 'students', typing: 'students' };
    navigate(target[module] || module);
  }

  function resetBoard() {
    openOptions.clear();
    differences.checked = false;
    resultCount.textContent = '';
    resultBar.hidden = true;
    for (const { list, count } of groups.values()) {
      list.replaceChildren();
      list.scrollTop = 0;
      count.textContent = '';
    }
  }

  function render(searchChanged = false) {
    // Retain the parent's position and expanded controls while filtering the draft.
    for (const el of layout.querySelectorAll('.daily-plan-card-settings')) {
      const key = el.closest('[data-plan-key]').dataset.planKey;
      if (el.open) openOptions.add(key);
      else openOptions.delete(key);
    }
    const family = loadedChild === 'family';
    const query = search.value.trim();
    const matches = query && activitySearch(query);
    const template = captured?.rules.dailyPlanTemplate;
    const differencesOnly = !family && differences.checked && template;
    const ctx = {
      busy,
      family,
      openOptions,
      move,
      changed,
      openActivity,
      openSchoolSetup,
      clearDrag,
      showDriverProgress: () =>
        showDriverProgress(
          endpoint,
          getSnapshot().students.filter(
            (student) => !student.archived_at && (family || loadedChild === student.id),
          ),
        ),
    };
    const columns = new Map(PLAN_GROUPS.map(([id]) => [id, { total: 0, visible: [] }]));
    const matchingKeys = [];
    for (const card of cards) {
      const group = columns.get(card.placement);
      if (!group) continue;
      group.total++;
      if (matches && !matches(card)) continue;
      if (differencesOnly && !differsFromFamily(card, template)) continue;
      matchingKeys.push(card.key);
      group.visible.push(planCard(card, ctx));
    }
    // Keep the search field in place while moving setup actions below results.
    const searching = Boolean(query);
    layout.classList.toggle('is-searching', searching);
    if (searching && tools.parentElement === catalog) layout.after(tools);
    if (!searching && tools.parentElement !== catalog) catalog.append(tools);
    const hits = matchingKeys.length;
    singleMatchKey = hits === 1 ? matchingKeys[0] : undefined;
    resultBar.classList.remove('save-error');
    resultBar.hidden = !searching || !captured;
    resultCount.textContent = resultBar.hidden ? '' : hits
      ? hits + (hits === 1 ? ' match' : ' matches') + ' · ' + (family ? 'Family default' : child.selectedOptions[0].textContent)
      : differencesOnly
        ? 'No matches. Try turning off the differences filter.'
        : 'No matching activities. Try another name.';
    for (const [id, { column, list, count }] of groups) {
      const { visible, total } = columns.get(id);
      const scrollTop = searchChanged ? 0 : list.scrollTop;
      column.classList.toggle('is-empty', !visible.length);
      count.textContent = query || differencesOnly ? visible.length + '/' + total : String(total);
      list.replaceChildren(...visible);
      if (!visible.length)
        list.append(
          make(
            'p',
            'daily-plan-empty',
            differencesOnly && !searching ? 'No differences in this group.' : 'Drop an activity here',
          ),
        );
      list.scrollTop = scrollTop;
    }
    updateControls();
    paint(layout);
  }

  async function load() {
    const snap = getSnapshot(),
      target = child.value;
    if (!snap || !target || changes.size || busy) return false;
    const request = ++generation;
    busy = true;
    updateControls();
    notify('Loading plan…');
    try {
      const family = target === 'family';
      let details;
      if (!family) {
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'daily-plan', studentId: target }),
          signal: AbortSignal.timeout(15000),
        });
        details = await response.json();
        if (request !== generation || child.value !== target) return false;
        if (!response.ok) throw Error(details.error || 'Could not load this plan.');
        if (details.studentId !== target) throw Error('This plan is for a different child. Choose Reload plan to try again.');
        if (
          details.rulesRevision !== snap.rules.revision ||
          details.rulesRevision !== getSnapshot()?.rules.revision
        )
          throw Error('Settings changed. Refresh the dashboard, then reopen Daily plan.');
      }
      captured = structuredClone(snap);
      loadedChild = target;
      cards = family ? familyPlanCards(captured) : dailyPlanCards(captured, details, target);
      notify(
        !family
          ? 'Choose activities, then save your plan.'
          : snap.rules.dailyPlanTemplate
            ? 'Edit the default, then choose who receives it.'
            : 'No default saved yet. Arrange this plan, or choose a child and copy their plan.',
      );
      return true;
    } catch (error) {
      if (request !== generation) return false;
      cards = [];
      captured = null;
      loadedChild = null;
      notify(error.message, true);
      return false;
    } finally {
      if (request === generation) {
        busy = false;
        render();
      }
    }
  }

  async function persist(payload, saving, saved) {
    // A roster refresh can remove this child while the write is in flight.
    // A late reply belongs to the old editor, including its pending changes.
    const request = generation;
    const target = child.value;
    busy = true;
    render();
    notify(saving);
    try {
      await mutate('save-subjects', payload);
    } catch (error) {
      if (request !== generation) return false;
      busy = false;
      render();
      throw error;
    }
    if (request !== generation) return false;
    changes.clear();
    busy = false;
    const ready = await load();
    if (child.value !== target) return false;
    if (ready) notify(saved);
    else if (!busy)
      notify('Changes saved. The latest plan could not be loaded. Choose Reload plan to try again.', true);
    return ready;
  }

  async function commit() {
    if (save.disabled || busy || !captured || loadedChild !== child.value) return;
    try {
      if (loadedChild === 'family')
        return await persist(
          {
            revision: captured.rules.revision,
            subjects: captured.rules.subjects,
            dailyPlanTemplate: templateFromCards(cards),
          },
          'Saving family default…',
          'Family default saved. Children’s plans have not changed. Choose Apply default to send it to them.',
        );
      return await persist(
        saveDailyPlan(captured, loadedChild, [...changes.values()]),
        'Saving plan…',
        'Plan saved. Connected computers receive the change automatically.',
      );
    } catch (error) {
      notify(error.message, true);
    }
  }

  function selectPlan(value) {
    if (busy) {
      child.value = loadedChild;
      return;
    }
    if (changes.size && !confirm('Discard this plan’s unsaved changes?')) {
      child.value = loadedChild;
      return;
    }
    child.value = value;
    changes.clear();
    cards = [];
    loadedChild = null;
    captured = null;
    resetBoard();
    void load();
  }
  child.onchange = () => selectPlan(child.value);

  function reviewApply() {
    if (applyDefault.disabled || !captured || busy) return;
    reviewFamilyPlan({
      review: structuredClone(captured),
      loadedChild,
      applyDefault,
      section,
      onApply: (payload, count) =>
        persist(
          payload,
          'Applying plan…',
          'Default applied to ' +
            count +
            (count === 1 ? ' child.' : ' children.') +
            ' Allowed built-in activities are assigned. Not allowed choices are kept. Choose a child to customize.',
        ),
    });
  }

  for (const root of [section, nav, shortcut]) paint(root);
  return {
    update() {
      const snapshot = getSnapshot();
      if (!snapshot) return;
      const selected = child.value;
      child.replaceChildren();
      const defaultOption = make('option', '', 'Family default · template');
      defaultOption.value = 'family';
      child.append(defaultOption);
      for (const student of snapshot.students.filter((s) => !s.archived_at)) {
        const option = make('option', '', student.name);
        option.value = student.id;
        child.append(option);
      }
      child.value = [...child.options].some((option) => option.value === selected) ? selected : 'family';
      if (selected && child.value !== selected) {
        // Never show another child's draft under the family selector.
        generation++;
        busy = false;
        captured = null;
        loadedChild = null;
        changes.clear();
        cards = [];
        resetBoard();
        updateControls();
      }
      if (
        active &&
        !busy &&
        !changes.size &&
        (!captured || captured.rules.revision !== snapshot.rules.revision)
      )
        void load();
    },
    setActive(value) {
      active = value;
      if (active && !changes.size && !busy) void load();
    },
  };
}
