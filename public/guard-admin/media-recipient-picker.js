// Shared by the three parent media libraries. Each caller owns its assignment map.
export function mediaSearchText(text) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const styles = document.createElement('style');
styles.textContent = `
    .media-recipients { margin:14px 0 0; padding:12px; min-width:0; border:1px solid var(--border,#42435d); border-radius:12px; background:#a78bfa08; color:var(--text-primary,#f1f5f9); }
    .media-recipients legend { font-size:14px; font-weight:650; padding:0 5px; }
    .media-recipients label { display:flex; align-items:center; gap:9px; min-height:42px; margin:0; font-size:14px; font-weight:550; cursor:pointer; }
    .media-recipients input[type=checkbox] { flex:none; width:18px; height:18px; min-height:0; accent-color:#5ed6b7; margin:0; padding:0; }
    .media-recipients .media-children-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,118px),1fr)); gap:6px; max-height:220px; overflow:auto; }
    .media-recipients .media-children-list label { padding:6px 10px; border-radius:8px; border:1px solid var(--border,#42435d); background:#ffffff06; }
    .media-recipients .media-children-list label:has(:checked) { background:#42d3ac16; border-color:#369779; color:#adf7dd; }
    .media-recipients label span { overflow-wrap:anywhere; }
    .media-recipients [hidden] { display:none !important; }
    .media-recipients[hidden] {display:none!important}
    .media-add-feedback:not(:empty) {margin:12px 0;padding:12px 14px;border:1px solid #58d6af66;border-radius:10px;background:#42d3ac12;color:#a1f5da;overflow-wrap:anywhere}
    .media-add-feedback[role=alert] {color:#f8d091;border-color:#f2ba6266;background:#f2ba6212}
    .media-add-consent {display:flex!important;align-items:center;gap:8px;min-height:44px;margin:6px 0;color:var(--text-primary,#eee)!important}
    .media-add-consent label {margin:0!important;color:inherit!important}
    .media-add-consent input {width:19px!important;height:19px!important;flex:none;accent-color:#5ed6b7}
    .media-add-actions {flex-wrap:wrap}
    .media-add-actions button {min-height:44px;white-space:normal;overflow-wrap:anywhere}
    #ab-preview-recipients .media-children-list,#music-preview-recipients .media-children-list {max-height:none}
    @media(max-width:600px){
      #ab-preview-recipients .media-children-list,#music-preview-recipients .media-children-list {grid-template-columns:repeat(2,minmax(0,1fr))}
      .media-add-actions .btn-primary {flex:1}
    }
    .media-recipients [role=status] { color:#c1bfd9; font-size:13px; line-height:1.5; margin:8px 0 0; }
    #media-children { width:min(440px,94vw); max-height:94vh; max-height:94dvh; margin:auto; border:1px solid #504970; border-radius:18px; background:#14142a; color:#f1f5f9; box-shadow:0 20px 80px #0009; overflow:auto; }
    #media-children[open] { display:flex; flex-direction:column; }
    #media-children::backdrop { background:#050510bb; }
    #media-children header, #media-children footer { padding:14px 18px; flex:none; }
    #media-children header { padding-bottom:10px; border-bottom:1px solid var(--border); }
    #media-children h3 { font-size:21px; margin:0; }
    #media-children p { color:#c1bfd9; font-size:14px; line-height:1.45; overflow-wrap:anywhere; }
    #media-children-track { margin:6px 0 14px; max-height:12vh; overflow:auto; }
    #media-children label { display:flex; align-items:center; gap:12px; padding:8px 12px; margin:0; min-height:44px; font-size:15px; font-weight:600; cursor:pointer; border-radius:10px; }
    #media-children .media-children-all { background:#a78bfa1c; color:#ddd4ff; }
    #media-children input { width:20px; height:20px; min-height:0; margin:0; padding:0; flex:none; accent-color:#5ed6b7; }
    #media-children .media-children-list label:has(:checked:not(:disabled)) { background:#42d3ac12; color:#a7f3d0; }
    #media-children .media-children-list label:has(:disabled) { cursor:default; }
    #media-children .media-children-list { overflow:auto; min-height:56px; padding:8px 20px; }
    #media-children label:hover { background:#ffffff0a; }
    #media-children label span { overflow-wrap:anywhere; }
    #media-children small { color:#9ae3ce; margin-left:auto; font-size:12px; flex:none; }
    #media-children footer { border-top:1px solid var(--border); }
    #media-children footer div { display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; }
    #media-children .btn { min-height:44px; padding:10px 12px; font-size:14px; }
    #media-children-save { flex:1; }
    @media (max-width:480px) {
      #media-children header, #media-children footer { padding:12px 14px; }
      #media-children .media-children-list { padding:6px 14px; }
      #media-children small { font-size:11px; }
    }
    #video-count-label + .settings-hint { display:block !important; line-height:1.5; }
    #video-count-label + .settings-hint strong { margin:0 !important; }
    .media-title-row label:has(input[data-ab-toggle="global"]),
    #video-track-list .media-title-row label:has(input:not(:checked)) { color:#c1bfd9 !important; }
    .media-title-search { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:12px 0; }
    .media-title-search input { flex:1 1 200px; width:100%; min-width:0; min-height:44px; border:1px solid var(--border-hover); color:inherit; background:var(--bg-input); padding:8px 12px; border-radius:10px; font-size:16px; }
    .media-title-search span { color:#c1bfd9; font-size:13px; }
    .media-title-row[hidden], .media-title-search[hidden] { display:none !important; }
    .media-title-row { container-type:inline-size; flex-wrap:wrap; }
    .media-title-actions { display:flex; align-items:stretch; flex-wrap:wrap; gap:6px; }
    .media-title-actions button, .media-title-row .media-choose { min-height:38px; min-width:38px; }
    .media-title-row .media-choose { display:inline-flex; gap:6px; align-items:center; justify-content:center; background:#a78bfa17; color:#d6c5ff; border:1px solid #a78bfa55; border-radius:8px; font-size:13px; font-weight:600; padding:7px 10px; cursor:pointer; }
    .media-title-row .media-choose:hover { background:#a78bfa33; }
    .media-title-row .media-choose svg { width:16px; height:16px; }
    .media-source-row, .media-source-row > div { min-width:0; overflow-wrap:anywhere; }
    .media-source-row > div:first-child { flex-wrap:wrap; }
    .media-source-row label:has(input) { display:inline-flex; align-items:center; gap:7px; cursor:pointer; min-height:30px; margin-bottom:0; white-space:normal !important; color:#ccc6e7 !important; }
    .media-source-row label input[type=checkbox] { flex:none; width:17px !important; height:17px !important; min-height:0; margin:0; padding:0; accent-color:#5ed6b7; }
    .media-source-access { display:flex; flex:1 0 100%; width:100%; align-items:center; gap:10px; border-top:1px solid var(--border,#42435d); padding-top:10px; }
    .media-source-access > span { flex:1; display:flex; gap:8px; align-items:baseline; color:#c1bfd9; line-height:1.5; font-size:14px; min-width:0; }
    .media-source-access svg { width:16px; height:16px; flex:none; align-self:flex-start; margin-top:2px; }
    .media-source-access strong { color:#9ae3ce; font-weight:600; overflow-wrap:anywhere; }
    .media-source-access .media-choose { flex:none; }
    .media-source-access .media-choose svg { margin:0; align-self:center; }
    #ab-channel-list .media-source-access, #ab-ypl-list .media-source-access { margin-top:12px; }
    @container (max-width:520px) {
      .media-source-access { flex-direction:column; align-items:stretch; }
      .media-source-access .media-choose { width:100%; }
    }
    .media-source-row .media-title-actions { min-width:0; }
    @container (max-width:520px) {
      #music-ypl-list .media-source-row > div:first-of-type,
      #video-channel-list .media-source-row > div:nth-child(2),
      #youtube-playlist-list .media-source-row > div:nth-child(2),
      #ab-channel-list .media-source-row > div:first-child > div:nth-child(2),
      #ab-ypl-list .media-source-row > div:first-child > div:nth-child(2) { flex:1 1 55% !important; }
      #video-channel-list .media-source-row > div:nth-child(3),
      #youtube-playlist-list .media-source-row > div:nth-child(3) { flex-flow:row wrap !important; align-items:center; max-width:100%; }
      .media-source-row .media-title-actions .media-choose { flex:1; }
    }
    .media-title-columns { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    .media-title-columns > div { min-width:0; }
    @container (max-width:520px) {
      .media-title-actions { width:100%; }
      .media-title-actions button, .media-title-row .media-choose { min-height:44px; }
      .media-title-row > .media-choose { width:100%; }
    }
    @media (max-width:1000px) { .media-title-columns { grid-template-columns:minmax(0,1fr) !important; } }
`;
styles.id = 'media-children-styles';
if (!document.getElementById(styles.id)) document.head.append(styles);

function childChoices(list, students, { assignments = {}, itemId, currentId } = {}) {
  const choices = [];
  for (const child of students) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = child.id;
    const assigned = (assignments[child.id] || []).includes(itemId);
    input.disabled = assigned;
    input.checked = assigned || child.id === currentId;
    const name = document.createElement('span');
    name.textContent = child.name;
    label.append(input, name);
    if (assigned) {
      const badge = document.createElement('small');
      badge.textContent = 'Already added';
      label.append(badge);
    } else {
      choices.push(input);
    }
    list.append(label);
  }
  return choices;
}

export function chooseMediaChildren({ kind, heading, title, limits, note, itemId, students, assignments, currentId, opener, search, submit, onSaved }) {
  if (!students.length || document.getElementById('media-children')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'media-children';
  dialog.setAttribute('aria-labelledby', 'media-children-heading');
  dialog.setAttribute('aria-describedby', 'media-children-track');
  dialog.innerHTML = `
    <header>
      <h3 id="media-children-heading"></h3>
      <p id="media-children-track"></p>
      <label class="media-children-all"><input type="checkbox" id="media-select-all"> Select all children</label>
    </header>
    <div class="media-children-list"></div>
    <footer>
      <p role="status"></p>
      <div><button type="button" class="btn btn-secondary" id="media-children-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="media-children-save"></button></div>
    </footer>`;
  dialog.querySelector('h3').textContent = heading;
  dialog.querySelector('#media-children-track').textContent = title;
  const all = dialog.querySelector('#media-select-all');
  const list = dialog.querySelector('.media-children-list');
  const save = dialog.querySelector('#media-children-save');
  const cancel = dialog.querySelector('#media-children-cancel');
  const status = dialog.querySelector('[role=status]');
  const choices = childChoices(list, students, { assignments, itemId, currentId });
  let saving = false;
  function updateSelection() {
    const count = choices.filter(box => box.checked).length;
    all.indeterminate = count > 0 && count < choices.length;
    all.checked = count === choices.length;
    all.disabled = saving || !choices.length;
    for (const box of choices) box.disabled = saving;
    cancel.disabled = saving;
    save.disabled = saving || !count;
    save.textContent = saving ? 'Adding…' : count ? `Add for ${count} ${count === 1 ? 'child' : 'children'}` : `Add ${kind}`;
    status.textContent = choices.length ? (note || `${limits} stay the same.`) : `All children already have this ${kind}.`;
  }
  all.addEventListener('change', () => {
    for (const box of choices) box.checked = all.checked;
    updateSelection();
  });
  list.addEventListener('change', updateSelection);
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!opener.isConnected) search?.focus({preventScroll:true});
  }, {once:true});
  save.addEventListener('click', async () => {
    const ids = choices.filter(box => box.checked).map(box => box.value);
    if (saving || !ids.length) return;
    saving = true;
    updateSelection();
    try {
      const result = await submit(ids);
      if (!result.success || result.studentCount !== ids.length) throw Error('Could not confirm the change. Please try again.');
    } catch (error) {
      saving = false;
      updateSelection();
      status.textContent = error.message || `Could not add this ${kind}. Please try again.`;
      return;
    }
    dialog.close();
    onSaved(ids);
    window.showToast?.(`${kind[0].toUpperCase() + kind.slice(1)} saved for ${ids.length} ${ids.length === 1 ? 'child' : 'children'}.`);
  });
  updateSelection();
  document.body.append(dialog);
  dialog.showModal();
}

// The same checkboxes as the saved-source dialog, embedded in the Add form.
// Selecting today's roster never opts a parent into sharing with future children.
export function createMediaRecipients(input, kind = input.id.includes('channel') ? 'channel' : 'playlist') {
  const original = input.labels[0];
  const container = original.contains(input) ? original : input.parentElement;
  const field = document.createElement('fieldset');
  field.className = 'media-recipients';
  field.innerHTML = `
    <legend>Who gets this ${kind}?</legend>
    <label class="media-children-all"><input type="checkbox"> Select all children</label>
    <div class="media-children-list"></div>
    <label hidden>Include future children</label>
    <p role="status"></p>`;
  const all = field.querySelector('input');
  const list = field.querySelector('.media-children-list');
  const future = field.querySelector('label[hidden]');
  const status = field.querySelector('[role=status]');
  container.replaceWith(field);
  input.removeAttribute('style');
  input.defaultChecked = input.checked = false;
  future.prepend(input);
  let choices = [];
  const selected = () => choices.filter(box => box.checked).map(box => box.value);
  function update() {
    const count = selected().length;
    all.checked = count > 0 && count === choices.length;
    all.indeterminate = count > 0 && !all.checked;
    all.parentElement.hidden = !choices.length;
    future.hidden = kind === 'song' || !all.checked;
    if (future.hidden) input.checked = false;
    status.textContent = !choices.length && ['song','audiobook','video'].includes(kind) ? 'No children loaded. You can still save to your library.' :
      !count ? 'Library only. Choose children to give them access.' :
      input.checked ? 'All current and future children' : `${count} ${count === 1 ? 'child' : 'children'} selected`;
  }
  function clear() {
    for (const box of choices) box.checked = false;
    update();
  }
  all.addEventListener('change', () => {
    for (const box of choices) box.checked = all.checked;
  });
  field.addEventListener('change', update);
  return {
    field, clear, selected,
    refresh(students) {
      const previous = new Set(selected());
      list.replaceChildren();
      choices = childChoices(list, students);
      for (const box of choices) box.checked = previous.has(box.value);
      update();
    },
    async save(send) {
      const ids = selected();
      const access = { is_global:input.checked };
      if (!access.is_global && ids.length) access.student_ids = ids;
      field.disabled = true;
      try {
        const result = await send(access);
        if (!result.success || (access.student_ids && result.studentCount !== ids.length)) {
          throw Error('Could not confirm access. Check the library before trying again.');
        }
        clear();
        return result;
      } finally {
        field.disabled = false;
      }
    }
  };
}
