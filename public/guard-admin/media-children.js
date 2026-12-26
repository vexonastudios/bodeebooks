import { mediaSearchText, chooseMediaChildren, createMediaRecipients } from './media-recipient-picker.js';
export { mediaSearchText, chooseMediaChildren, createMediaRecipients };

function setupTitleSearch(list, placeholder, rows) {
  const id = list.id + '-search';
  let input = document.getElementById(id);
  if (!input) {
    const bar = document.createElement('div');
    bar.className = 'media-title-search';
    input = document.createElement('input');
    input.id = id;
    input.type = 'search';
    input.placeholder = placeholder;
    input.setAttribute('aria-label', input.placeholder);
    input.setAttribute('aria-controls', list.id);
    const count = document.createElement('span');
    count.setAttribute('role', 'status');
    bar.append(input, count);
    list.before(bar);
  }
  input.parentElement.hidden = !rows.length;
  input.oninput = () => {
    const terms = mediaSearchText(input.value).split(' ').filter(Boolean);
    let shown = 0;
    for (const { row, text } of rows) {
      row.hidden = !terms.every(term => text.includes(term));
      if (!row.hidden) shown++;
    }
    input.nextElementSibling.textContent = !terms.length ? '' : shown ? `${shown} of ${rows.length}` : 'No matches';
  };
  input.oninput();
  return input;
}

// Only individual, screened titles get a picker. The library has no selected
// child, so there the parent starts with no new recipients checked.
export function bindMediaTitles(list, items, { kind, view, currentId, students, getAssignments, submit, onSaved }) {
  const video = kind === 'video';
  const library = view === 'library';
  const current = view === 'current';
  const rows = [...list.querySelectorAll(':scope > [data-title-index]')].map(row => {
    const item = items[Number(row.dataset.titleIndex)];
    const title = [item.title, video ? item.channel : item.author].filter(Boolean).join(' · ');
    row.classList.add('media-title-row');
    return { row, item, title, text: mediaSearchText(title) };
  });
  if (!library) list.parentElement.parentElement.classList.add('media-title-columns');
  const search = current ? null : setupTitleSearch(list, video ? 'Search by title or channel' : 'Search by title or author', rows);
  bindChoices(list, rows.filter(({item}) => item.screened && item.active), {
    library, current, search, currentId, students, getAssignments, submit, onSaved, kind,
    heading: video ? 'Who gets this video?' : 'Add audiobook to shelves',
    limits: video ? 'Video limits' : 'Audiobook limits'
  });
}

// Single library titles share one recipient picker and a retryable two-step save.
// A song is always assigned to current children. Only books support global access.
export function wireTitleRecipients({ kind, ids, roster, create, assign, refresh }) {
  const controls = Object.fromEntries(Object.entries(ids).map(([key, id]) => [key, document.getElementById(id)]));
  const { input, lookup, preview, title, creator, code, approved, global, add, cancel } = controls;
  const recipients = createMediaRecipients(global, kind);
  const field = recipients.field;
  field.id = preview.id + '-recipients';
  const result = document.createElement('div');
  result.className = 'media-add-feedback';
  result.setAttribute('role', 'status');
  preview.after(result);
  const consent = approved.closest('label') || approved.parentElement;
  consent.classList.add('media-add-consent');
  const actions = add.parentElement;
  actions.classList.add('media-add-actions');
  actions.before(consent);
  const search = input.closest('.settings-section')?.querySelector('[data-youtube-search-target]');
  const locked = [input, lookup, title, creator, approved, field, search].filter(Boolean);
  let pending = null;
  let saving = false;

  function update() {
    if (pending || saving) return;
    const selected = recipients.selected();
    const name = selected.length === 1 && roster().find(child => child.id === selected[0])?.name;
    add.textContent = global.checked ? 'Add for everyone' : selected.length
      ? 'Add for ' + (name || selected.length + ' children') : 'Save to library';
    add.disabled = !title.value.trim() || (selected.length > 0 && !approved.checked);
  }
  function reset(clear = true) {
    pending = null;
    if (clear) recipients.clear();
    preview.style.display = 'none';
    preview.before(field);
    field.hidden = kind === 'song' && input.value.trim().includes('\n');
    approved.checked = false;
    code.value = '';
    cancel.textContent = 'Cancel';
    result.textContent = '';
    result.setAttribute('role', 'status');
  }
  reset();
  field.addEventListener('change', update);
  title.addEventListener('input', update);
  approved.addEventListener('change', update);
  input.addEventListener('input', () => reset(Boolean(code.value)));
  cancel.addEventListener('click', () => {
    input.value = '';
    for (const control of locked) control.disabled = false;
    reset();
    input.focus();
  });
  add.addEventListener('click', async () => {
    if (saving || add.disabled || !code.value || !title.value.trim()) return;
    const selected = recipients.selected();
    if (!pending && (selected.length || global.checked) && !approved.checked) return;
    const names = roster().filter(child => selected.includes(child.id)).map(child => child.name);
    const attempt = pending || { selected, names, global:global.checked };
    saving = true;
    for (const control of locked) control.disabled = true;
    cancel.disabled = add.disabled = true;
    add.textContent = 'Saving…';
    result.textContent = '';
    try {
      if (!attempt.id) {
        const saved = await create({
          title:title.value.trim(), youtube_id:code.value, screened:approved.checked,
          thumbnail_url:'https://img.youtube.com/vi/' + code.value + '/mqdefault.jpg'
        }, creator.value.trim(), attempt.global, attempt.selected);
        if (!saved?.id || !saved.success) throw Error('Could not confirm the save. Check the library.');
        attempt.id = saved.id;
      }
      if (!attempt.global && attempt.selected.length) {
        pending = attempt;
        const grant = await assign(attempt.id, attempt.selected);
        if (!grant?.success || grant.studentCount !== attempt.selected.length) throw Error('Could not confirm access.');
      }
      input.value = '';
      reset();
      const audience = attempt.global ? 'all current and future children' : attempt.names.join(', ');
      result.textContent = audience ? '✓ Added for ' + audience + '.' : '✓ Saved to your library.';
    } catch (error) {
      result.setAttribute('role', 'alert');
      result.textContent = (pending ? 'Saved to the library. Sharing failed. ' : '') + error.message;
      if (pending) {
        add.textContent = 'Retry sharing';
        cancel.textContent = 'Done';
      }
    } finally {
      saving = false;
      add.disabled = cancel.disabled = false;
      if (!pending) for (const control of locked) control.disabled = false;
      update();
    }
    if (attempt.id) await refresh();
  });
  return {
    refresh() {
      if (pending || saving) return;
      recipients.refresh(roster());
      update();
    },
    start(batch = false) {
      if (saving || pending || lookup.disabled) return false;
      reset(Boolean(code.value) || batch);
      field.hidden = batch;
      return true;
    },
    show() {
      consent.before(field);
      field.hidden = false;
      preview.style.display = 'block';
      update();
    }
  };
}

// The parent list includes direct grants. Global access always follows the roster.
function sourceAssignments(items) {
  const map = Object.create(null);
  for (const item of items) {
    if (item.is_global) continue;
    if (!Array.isArray(item.assigned_student_ids)) return null;
    for (const id of item.assigned_student_ids) (map[id] ??= []).push(item.id);
  }
  return map;
}

function addAccessLine(row) {
  const line = document.createElement('div');
  line.className = 'media-source-access';
  line.innerHTML = '<span><i data-lucide="user-check" aria-hidden="true"></i><span></span></span>';
  row.append(line);
  return line.querySelector('span > span');
}

export function createSourcePicker(students, request) {
  const maps = new Map();
  const forms = new Map();
  const libraries = new Map();
  const loading = new Map();
  function renderNames(kind) {
    const view = libraries.get(kind);
    if (!view) return;
    const roster = students();
    const map = maps.get(kind);
    for (const entry of view.rows) {
      const { item, label } = entry;
      const known = roster.length && (item.is_global || map);
      const names = known ? roster.filter(child => item.is_global || map[child.id]?.includes(item.id))
        .map(child => child.name) : [];
      label.textContent = !known ? 'Access list unavailable' : !names.length ? 'Library only · No children assigned' : 'Assigned to ';
      if (names.length) {
        const strong = document.createElement('strong');
        strong.textContent = names.join(', ');
        label.append(strong);
      }
      entry.text = mediaSearchText([item.name, kind, ...names].join(' '));
    }
    view.search.oninput();
  }
  function remember(kind, assignments) {
    maps.set(kind, assignments);
    renderNames(kind);
  }
  // Older library responses may omit the inline assignments.
  function loadMap(kind) {
    return request(kind === 'channel' ? 'channel-assignments' : 'youtube-playlist-assignments');
  }
  async function getAssignments(kind) {
    if (maps.has(kind)) return maps.get(kind);
    if (!loading.has(kind)) {
      const pending = loadMap(kind);
      loading.set(kind, pending);
      try {
        const result = await pending;
        if (loading.get(kind) === pending && !maps.has(kind)) remember(kind, result);
      } finally {
        if (loading.get(kind) === pending) loading.delete(kind);
      }
    }
    return maps.get(kind) ?? loading.get(kind);
  }
  return {
    reset() { maps.clear(); libraries.clear(); loading.clear(); },
    assignmentsFor(kind, items) { return sourceAssignments(items) ?? loadMap(kind); },
    setupForms(...ids) {
      for (const id of ids) {
        const input = document.getElementById(id);
        if (input && !forms.has(id)) forms.set(id, createMediaRecipients(input));
      }
      this.refreshForms();
    },
    refreshForms() {
      for (const form of forms.values()) form.refresh(students());
      for (const kind of libraries.keys()) renderNames(kind);
    },
    async create(id, send) {
      const result = await forms.get(id).save(send);
      maps.delete(id.includes('channel') ? 'channel' : 'playlist');
      return result;
    },
    remember,
    bind(list, items, type, { currentId, current = false, onSaved, assignments } = {}) {
      const library = currentId === undefined;
      const rows = items.map((item, index) => {
        const row = list.children[index];
        row.classList.add('media-title-row', 'media-source-row');
        const kind = type === 'mixed' ? item.source_type : type;
        const label = library ? addAccessLine(row) : null;
        return { row, item, kind, label, title: item.name, text: mediaSearchText(item.name + ' ' + kind) };
      });
      if (!library && list.id !== 'music-ypl-assignments') list.parentElement.parentElement.classList.add('media-title-columns');
      const placeholder = type === 'mixed' ? 'Search channels or playlists' : 'Search ' + type + 's' + (library ? ' or children' : '');
      const search = current ? null : setupTitleSearch(list, placeholder, rows);
      if (library) {
        libraries.set(type, { rows, search });
        const map = assignments ?? sourceAssignments(items);
        if (map) maps.set(type, map);
        renderNames(type);
      }
      bindChoices(list, rows, {
        library, current, currentId, search, students, getAssignments,
        onSaved,
        onRecipientsChanged(kind, id, ids, previous) {
          // A channel sync may replace the list while the picker is still open.
          const latest = maps.get(kind);
          if (latest && latest !== previous) addGrants(latest, id, ids);
          renderNames(kind);
        },
        submit: (id, ids, kind) => request(`assign-${kind}-many`, { [kind + '_id']: id, student_ids: ids })
      });
    }
  };
}

function addGrants(assignments, sourceId, ids) {
  for (const id of ids) {
    const assigned = assignments[id] ||= [];
    if (!assigned.includes(sourceId)) assigned.push(sourceId);
  }
}

function bindChoices(list, rows, { library, current, search, currentId, students, getAssignments, submit, onSaved, onRecipientsChanged, kind: fixedKind, heading, limits }) {
  for (const { row, item, title, kind = fixedKind } of rows) {
    if (item.is_global || item.active === 0 || item.active === false) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'media-choose';
    button.setAttribute('aria-haspopup', 'dialog');
    button.title = 'Choose children for ' + title;
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<i data-lucide="users" aria-hidden="true"></i>';
    if (!current) button.append('Choose children');
    if (library) {
      const actions = fixedKind ? row : row.querySelector('.media-source-access');
      actions.append(button);
    } else {
      const actions = document.createElement('div');
      actions.className = 'media-title-actions';
      actions.append(row.lastElementChild, button);
      row.append(actions);
    }
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      button.disabled = true;
      try {
        const assignments = await getAssignments(kind);
        if (!button.isConnected || !button.getClientRects().length) return;
        const children = students();
        if (!children.length) throw new Error('No children loaded. Refresh the library and try again.');
        button.disabled = false;
        chooseMediaChildren({
          kind, title, currentId, itemId: item.id, students: children, assignments, opener: button, search,
          heading: heading || (kind === 'channel' ? 'Assign YouTube channel' : 'Assign YouTube playlist'),
          limits,
          note: fixedKind ? undefined : 'Includes future additions. Blocked videos and time limits stay in place.',
          submit: ids => submit(item.id, ids, kind),
          onSaved(ids) {
            addGrants(assignments, item.id, ids);
            onRecipientsChanged?.(kind, item.id, ids, assignments);
            onSaved?.();
          }
        });
      } catch (error) {
        window.showToast?.(error.message || 'Could not load the children. Try again.', true);
      } finally {
        button.disabled = false;
      }
    });
  }
  window.lucide?.createIcons({ el: list });
}
