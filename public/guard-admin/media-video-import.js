import { reviewVideos, saveVideos } from './media-video-review.js';
export { reviewVideos, saveVideos };

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function check(parent, text, checked = false) {
  const box = node('input');
  box.type = 'checkbox';
  box.checked = checked;
  const label = node('label');
  label.append(box, node('span', text));
  parent.append(label);
  return box;
}

export function setupVideoImport({ parse, lookup, request, refresh, students, recipients }) {
  const old = document.getElementById('video-yt-url');
  const button = document.getElementById('video-lookup-btn');
  if (!old || !button || old.dataset.multiple) return;
  const input = node('textarea', '', old.className);
  input.id = old.id;
  input.dataset.multiple = 'true';
  input.rows = 1;
  input.spellcheck = false;
  input.value = old.value;
  input.placeholder = 'Paste a YouTube link or video ID';
  input.setAttribute('aria-label', 'YouTube video links or IDs');
  old.replaceWith(input);
  const row = input.parentElement;
  row.classList.add('video-link-row');
  const section = row.closest('.settings-section');
  const hint = section?.querySelector('.settings-hint');
  if (hint) hint.textContent = 'Paste up to 50 links, one per line.';
  const heading = section?.querySelector('h3');
  if (heading?.lastChild?.textContent.includes('Add a Video')) heading.lastChild.textContent = ' Add a video';
  section?.classList.add('video-add-form');
  const hours = document.getElementById('video-enabled')?.closest('.settings-section');
  if (hours && section && hours.parentElement === section.parentElement) {
    const details = node('details', '', 'video-hours');
    const summary = node('summary', 'Video hours');
    const label = node('span');
    label.id = 'video-hours-summary';
    summary.append(label);
    section.after(details);
    details.append(summary, hours);
    hours.querySelector('h3')?.remove();
  }
  const intro = document.querySelector('#tab-videos .tab-header p');
  if (intro) intro.textContent = 'Choose which videos each child can watch.';
  const warning = document.querySelector('#video-count-label + .settings-hint');
  if (warning) {
    warning.textContent = 'Only approved videos can be shared. Use Choose children to give access.';
    warning.style.color = 'var(--text-secondary,#c1bfd9)';
  }
  const panel = node('section');
  panel.id = 'video-batch';
  panel.setAttribute('aria-label', 'Review video import');
  panel.hidden = true;
  row.after(panel);
  const style = node('style');
  style.textContent = `
    #video-yt-url {flex:1 1 320px; min-width:0; width:100%; min-height:48px; resize:vertical; box-sizing:border-box; font:inherit; padding:12px}
    #vlib .video-add-form {max-width:980px;border-bottom:0;padding-bottom:0}
    #vlib .video-add-form .settings-hint {color:var(--text-secondary,#c1bfd9)}
    #vlib .video-add-form [hidden] {display:none!important}
    #vlib .video-add-form .btn {min-height:44px}
    #vlib .video-hours {margin:0 0 22px;border-block:1px solid var(--border,#42435d)}
    #vlib .video-hours summary {cursor:pointer;line-height:48px;font-weight:600}
    #video-hours-summary {margin-left:12px;font-size:14px;color:#b9c4e4;font-weight:500}
    #vlib .video-add-form .media-recipients {margin:0}
    #video-recipients .media-children-list {grid-template-columns:repeat(auto-fit,minmax(min(100%,136px),1fr));max-height:none}
    #video-recipients .media-children-list label {min-height:44px;box-sizing:border-box}
    #video-recipients legend {font-size:15px}
    #video-track-list .media-title-row .media-choose {color:#a7f3d0;border-color:#46c89d70;background:#43c99d18;min-height:44px}
    #video-track-list .media-title-row .media-choose:hover {background:#43c99d33}
    #video-track-list .media-title-row label {min-height:32px}
    #video-track-list .media-title-row label input {width:17px!important;height:17px!important;accent-color:#5ed6b7}
    #video-preview .video-details {display:flex;gap:14px;align-items:center}
    #video-preview .video-details a {display:grid;gap:4px;justify-items:center;color:#c4b5fd;font-weight:600;font-size:13px}
    #video-preview .video-details img {width:100px;aspect-ratio:16/9;height:auto;object-fit:cover;border-radius:8px;background:#ffffff0f}
    #video-preview .video-details .video-placeholder {display:grid;place-items:center;width:100px;aspect-ratio:16/9;border-radius:8px;background:#a78bfa20;font-size:22px}
    #video-preview .video-details div {flex:1;min-width:0;display:grid;gap:8px}
    #video-preview .video-details input {min-width:0;width:100%;box-sizing:border-box;font-size:16px}
    #video-preview .video-details p {font-size:14px;color:#c1bfd9;margin:0}
    .video-confirm {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .video-confirm label {display:flex;align-items:center;gap:9px;margin:0 auto 0 0;min-height:44px;cursor:pointer;font-size:14px}
    .video-confirm input {width:20px;height:20px;accent-color:#5ed6b7;margin:0;flex:none}
    .video-result {font-size:14px;line-height:1.5;border:1px solid #58d6af66;color:#a1f5da;background:#42d3ac12;border-radius:10px;padding:12px;overflow-wrap:anywhere}
    .video-result:empty {display:none}
    .video-result[role=alert] {color:#f8d091;border-color:#f2ba6266;background:#f2ba6212}
    #video-batch {min-width:0; padding:16px; border:1px solid var(--border,#514568); border-radius:14px; background:#a78bfa08; overflow-wrap:anywhere}
    #video-batch [hidden], #video-batch[hidden] {display:none!important}
    #video-batch h4,#video-batch p {margin:0 0 10px; line-height:1.5}
    #video-batch p {font-size:14px; color:var(--text-secondary,#c8c6df)}
    #video-batch label {display:flex;align-items:center;gap:9px;min-height:42px;cursor:pointer;margin:0}
    #video-batch input[type=checkbox] {width:19px;height:19px;min-height:0;margin:0;flex:none;accent-color:#57d6b0}
    #video-batch .video-list {display:grid;gap:10px;max-height:48vh;overflow:auto;margin:12px 0}
    #video-batch article {display:grid;grid-template-columns:auto 84px minmax(0,1fr);gap:10px;align-items:center;background:#ffffff06;border:1px solid var(--border,#514568);padding:10px;border-radius:10px}
    #video-batch article a {display:grid;text-align:center;gap:4px;color:#c4b5fd;font-size:13px}
    #video-batch article img {width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px}
    #video-batch article div {display:grid;gap:6px;min-width:0}
    #video-batch article input:not([type=checkbox]) {width:100%;min-width:0;box-sizing:border-box;padding:8px;font-size:14px}
    #video-batch article small {grid-column:1/-1}
    #video-batch .video-error {color:#fbc46a}
    #video-batch .video-success {color:#70e2b7}
    #video-batch .video-actions {display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
    #video-batch .media-recipients {margin:8px 0 12px}
    .video-section-picker {display:none}
    .cloud-mobile #tab-videos {padding:0 2px;--text-muted:#a9b2cb}
    .cloud-mobile #tab-videos input::placeholder,
    .cloud-mobile #video-yt-url::placeholder {color:var(--text-muted);opacity:1}
    .cloud-mobile #vhist-table {overflow-x:auto}
    .cloud-mobile #tab-videos .tab-header {margin-bottom:14px}
    .cloud-mobile #tab-videos .tab-header p,
    .cloud-mobile #tab-videos .video-section-nav .video-stab {display:none}
    .cloud-mobile #tab-videos .video-section-nav {margin-bottom:20px!important}
    .cloud-mobile .video-section-picker {display:flex;position:relative;align-items:center;width:100%}
    .cloud-mobile .video-section-picker span {
      position:absolute;left:14px;padding-right:12px;border-right:1px solid #ffffff30;
      pointer-events:none;color:#b6bbd2;font-size:14px
    }
    .cloud-mobile .video-section-picker::after {
      content:'';position:absolute;right:18px;top:38%;width:8px;height:8px;
      border:solid #c4b5fd;border-width:0 2px 2px 0;transform:rotate(45deg);pointer-events:none
    }
    .cloud-mobile .video-section-picker select {
      appearance:none;width:100%;min-width:0;min-height:46px;padding:10px 40px 10px 72px;
      border:1px solid #ffffff26;border-radius:12px;background:#151931;color:#f0f2ff;
      font:inherit;font-weight:600;font-size:16px;cursor:pointer;color-scheme:dark
    }
    .cloud-mobile .video-section-picker select:focus-visible {outline:2px solid #c4b5fd;outline-offset:2px}
    .cloud-mobile #tab-videos .mobile-media-toolbar {margin-bottom:12px;gap:6px}
    .cloud-mobile #tab-videos .mobile-media-toolbar h1 {font-size:19px}
    .cloud-mobile #vlib .video-add-form {padding:0;border:0;background:none}
    .cloud-mobile #vlib .video-add-form h3 {margin-bottom:6px}
    .cloud-mobile #tab-videos .settings-hint {font-size:14px;line-height:1.45}
    .cloud-mobile #vlib .video-link-row {display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}
    .cloud-mobile #video-yt-url {grid-column:1/-1;font-size:16px;resize:none}
    .cloud-mobile #vlib .video-link-row button {
      display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;
      min-height:46px;padding:8px 4px;font-size:14px;white-space:normal
    }
    .cloud-mobile #vlib .video-link-row button svg {margin:0!important}
    .cloud-mobile #vlib #video-recipients {padding:0;border:0;background:none;margin-top:8px}
    .cloud-mobile #video-recipients legend {padding:0;font-size:16px}
    .cloud-mobile #video-recipients .media-children-all {min-height:44px}
    .cloud-mobile #video-recipients .media-children-list label:has(:checked) {border-color:#58d6af88;background:#42d3ac1a}
    @media(max-width:359px){
      .cloud-mobile #vlib .video-link-row button svg {display:none}
      .cloud-mobile #tab-videos .mobile-media-manage svg {display:none}
    }
    @media(max-width:600px){
      #video-yt-url {font-size:16px}
      #video-recipients .media-children-list {grid-template-columns:repeat(2,minmax(0,1fr))}
      #video-recipients .media-children-list label {padding:6px;gap:6px;font-size:13px;min-width:0}
      .video-confirm label {width:100%}
      .video-confirm .btn-primary {flex:1}
      #video-preview .video-details {flex-wrap:wrap;gap:10px}
      #video-preview .video-details a {display:flex;gap:12px;align-items:center}
      #video-preview .video-details div {flex-basis:100%}
      #video-preview .video-details img,#video-preview .video-details .video-placeholder {width:76px}
      #video-batch {padding:10px}
      #video-batch article {grid-template-columns:auto minmax(0,1fr)}
      #video-batch article a {display:flex;align-items:center;gap:10px}
      #video-batch article img {width:84px}
      #video-batch article div {grid-column:1/-1}
      #video-batch article input:not([type=checkbox]) {font-size:16px}
      #video-batch .video-actions button {width:100%}
    }
  `;
  document.head.append(style);
  let busy = false;
  const single = setupSingleVideo({ panel, input, recipients, request, refresh, lock, students });
  const search = row.querySelector('[data-youtube-search-target]');
  const multiple = () => input.value.trim().includes('\n');
  function lock(value, retry = false) {
    busy = value || retry;
    input.disabled = button.disabled = busy;
    if (search) search.disabled = busy;
    button.textContent = value ? 'Working…' : multiple() ? 'Review links' : 'Review video';
  }
  function reset() {
    panel.replaceChildren();
    panel.hidden = true;
    input.rows = multiple() ? 3 : 1;
    single.reset(multiple());
    lock(false);
  }
  reset();
  input.addEventListener('input', reset);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      button.click();
    }
  });
  button.addEventListener('click', async () => {
    if (busy) return;
    reset();
    lock(true);
    try {
      const parsed = parse(input.value);
      if (!parsed.ids.length) throw Error('Paste a YouTube video link or video ID, one per line.');
      if (parsed.ids.length === 1 && !parsed.invalid.length && !parsed.duplicates) {
        const id = parsed.ids[0];
        const video = await lookup(id);
        await single.review(id, video);
        return;
      }
      single.reset(true);
      const library = await request('videos');
      let checked = 0;
      const result = await reviewVideos(parsed, library, async id => {
        button.textContent = 'Reviewing ' + (++checked) + '…';
        const response = await fetch('https://www.youtube.com/oembed?url=' +
          encodeURIComponent('https://www.youtube.com/watch?v=' + id) + '&format=json', { signal: AbortSignal.timeout(6000) });
        return response.ok ? response.json() : null;
      });
      panel.hidden = false;
      showReview(result, parsed, result.entries.length ? await students() : []);
    } catch (error) {
      panel.hidden = false;
      const alert = node('div', error.message || 'Could not review these videos.', 'video-error');
      alert.setAttribute('role', 'alert');
      panel.append(alert);
    } finally { lock(false); }
  });

  function showReview({ entries, existing }, { invalid, duplicates }, family) {
    const reusable = entries.filter(item => item.inLibrary).length;
    const summary = [entries.length - reusable + ' new', existing && existing + ' already in library',
      duplicates && duplicates + ' repeated', invalid.length && invalid.length + ' invalid'].filter(Boolean);
    panel.append(node('h4', summary.join(' · ')));
    if (existing > reusable) panel.append(node('p', 'Skipped videos already shared with everyone or unavailable for sharing. Check your library for details.'));
    if (invalid.length) {
      const detail = node('details');
      detail.append(node('summary', 'Skipped links'), node('p', invalid.join(' · ')));
      panel.append(detail);
    }
    if (!entries.length) return;
    const list = node('div', '', 'video-list');
    const status = node('p');
    status.setAttribute('role', 'status');
    const rows = new Map();
    const actions = node('div', '', 'video-actions');
    const submit = node('button', '', 'btn btn-primary');
    const cancel = node('button', 'Cancel', 'btn btn-secondary');
    submit.type = cancel.type = 'button';
    actions.append(submit, cancel);
    const options = node('div');
    const approved = check(options, 'I’ve previewed and approve the selected videos.');
    const field = node('fieldset', '', 'media-recipients');
    field.append(node('legend', 'Who gets these videos?'));
    const all = check(field, 'Select all children');
    const children = node('div', '', 'media-children-list');
    const recipients = family.map(student => {
      const box = check(children, student.name);
      box.value = student.id;
      return box;
    });
    field.append(children);
    options.append(field);
    panel.append(list, options, status, actions);
    const selected = () => entries.filter(item => item.selected && !item.done);
    const targets = () => recipients.filter(box => box.checked).map(box => box.value);
    let audience;
    function update() {
      const items = selected();
      const count = targets().length;
      field.hidden = !recipients.length;
      all.checked = !!count && count === recipients.length;
      all.indeterminate = count > 0 && !all.checked;
      const missing = items.some(item => !item.title.trim());
      submit.disabled = !items.length || missing || (count > 0 && !approved.checked);
      status.textContent = missing ? 'Enter a missing title or uncheck that video.' :
        count && !approved.checked ? 'Approve the selected videos to share them.' :
        count ? 'Share with ' + count + (count === 1 ? ' child.' : ' children.') : 'Library only. No child access will be added.';
      submit.textContent = (count ? 'Add & share ' : 'Add ') + items.length + (items.length === 1 ? ' video' : ' videos');
    }
    all.addEventListener('change', () => { for (const box of recipients) box.checked = all.checked; });
    options.addEventListener('change', update);
    for (const item of entries) {
      const card = node('article');
      const include = check(card, '', true);
      include.setAttribute('aria-label', 'Include ' + (item.title || item.youtube_id));
      const link = node('a', 'Preview');
      link.href = 'https://www.youtube.com/watch?v=' + item.youtube_id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const image = node('img');
      image.alt = '';
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = 'https://img.youtube.com/vi/' + item.youtube_id + '/mqdefault.jpg';
      link.prepend(image);
      const fields = node('div');
      for (const key of ['title', 'channel']) {
        const edit = node('input', '', 'admin-input');
        edit.placeholder = key === 'title' ? 'Title for ' + item.youtube_id : 'Channel (optional)';
        edit.setAttribute('aria-label', edit.placeholder + ' · ' + item.youtube_id);
        edit.value = item[key];
        edit.readOnly = !!item.inLibrary;
        edit.addEventListener('input', () => { item[key] = edit.value; update(); });
        fields.append(edit);
      }
      if (item.inLibrary) fields.append(node('small', 'Already approved · Share without adding a copy'));
      include.addEventListener('change', () => {
        item.selected = include.checked;
        approved.checked = false;
        update();
      });
      const note = node('small');
      note.hidden = true;
      rows.set(item, note);
      card.append(link, fields, note);
      list.append(card);
    }
    cancel.addEventListener('click', () => { if (!busy) { reset(); input.focus(); } });
    update();
    submit.addEventListener('click', async () => {
      if (busy || submit.disabled) return;
      const pending = selected();
      audience ??= { screened: approved.checked, ids: targets() };
      lock(true);
      panel.querySelectorAll('input,button').forEach(el => { el.disabled = true; });
      let completed = 0;
      status.textContent = 'Saving ' + pending.length + '…';
      try {
        await saveVideos(pending, audience, request, item => {
          const note = rows.get(item);
          note.hidden = false;
          note.className = item.done ? 'video-success' : 'video-error';
          note.textContent = item.done ? (audience.ids.length ? '✓ Added and shared' : '✓ Added to library') : item.error;
          status.textContent = 'Processed ' + (++completed) + ' of ' + pending.length;
        });
        const failed = selected().length;
        const saved = entries.filter(item => item.done).length;
        const remainder = entries.filter(item => !item.done).map(item => item.youtube_id);
        input.value = [...remainder, ...invalid].join('\n');
        status.textContent = saved + (audience.ids.length ? ' added and shared.' : ' added to your library.') +
          (failed ? ' ' + failed + ' need attention.' : '');
        status.className = failed ? 'video-error' : 'video-success';
        submit.hidden = !failed;
        submit.textContent = 'Retry ' + failed;
        cancel.textContent = 'Done';
        if (pending.some(item => item.savedId)) await refresh();
      } finally {
        lock(false);
        submit.disabled = cancel.disabled = false;
      }
    });
  }
}

// Keep the picker in sight before review. A single link and a search result
// both reach this form. Nothing is written until the parent confirms.
function setupSingleVideo({ panel, input, recipients, request, refresh, lock, students }) {
  const byId = id => document.getElementById('video-' + id);
  const preview = byId('preview');
  const title = byId('title-input');
  const channel = byId('channel-input');
  const global = byId('global-input');
  const approved = byId('screened-input');
  const cancel = byId('cancel-btn');
  const add = byId('add-btn');
  const field = recipients.field;
  field.id = 'video-recipients';

  const details = node('div', '', 'video-details');
  const link = node('a', 'Preview');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const thumb = byId('preview-thumb');
  for (const el of [thumb, title, channel, approved]) el.removeAttribute('style');
  const placeholder = node('span', '▶', 'video-placeholder');
  placeholder.setAttribute('aria-hidden', 'true');
  thumb.addEventListener('error', () => { thumb.hidden = true; placeholder.hidden = false; });
  thumb.addEventListener('load', () => { thumb.hidden = false; placeholder.hidden = true; });
  link.prepend(thumb, placeholder);
  const fields = node('div');
  title.setAttribute('aria-label', 'Video title');
  channel.setAttribute('aria-label', 'Channel or creator (optional)');
  const note = node('p');
  fields.append(note, title, channel, byId('video-id'));
  details.append(link, fields);
  preview.replaceChildren(details);
  const actions = node('div', '', 'video-confirm');
  const consent = node('label', 'I’ve previewed and approve this video.');
  consent.prepend(approved);
  actions.append(consent, cancel, add);
  const result = node('div', '', 'video-result');
  result.setAttribute('role', 'status');
  preview.after(field, actions, result);

  let entry, audience, saving = false;
  function update() {
    if (!entry || saving || audience) return;
    const ids = recipients.selected();
    const sharing = ids.length > 0;
    const target = ids.length === 1 ? entry.family.find(child => child.id === ids[0])?.name : '';
    if (!entry.existing) note.hidden = !!title.value.trim();
    add.textContent = global.checked ? 'Add for everyone' : sharing
      ? 'Add for ' + (target || ids.length + ' children') : entry.savedId ? 'Choose children above' : 'Save to library';
    add.disabled = !title.value.trim() || (sharing && !approved.checked) || (!!entry.savedId && !sharing);
  }
  function reset(batch = false) {
    if (entry || batch) recipients.clear();
    entry = audience = null;
    field.hidden = batch;
    field.disabled = false;
    approved.checked = false;
    approved.disabled = title.disabled = channel.disabled = false;
    cancel.disabled = false;
    cancel.textContent = 'Cancel';
    actions.hidden = true;
    preview.style.display = 'none';
    result.textContent = '';
    result.setAttribute('role', 'status');
  }
  async function review(id, data) {
    const family = await students();
    const existing = data.existing;
    const ready = existing?.screened && existing.active;
    entry = { youtube_id:id, family, existing, selected:true, savedId:ready ? existing.id : null };
    note.hidden = false;
    title.value = data.title || '';
    channel.value = data.channel || '';
    title.readOnly = channel.readOnly = !!existing;
    approved.checked = !!ready;
    consent.hidden = !!ready;
    note.textContent = ready ? 'Already approved. Choose children to add access.' :
      existing ? 'Already in your library. Review before sharing.' :
      'Enter a title to continue.';
    byId('video-id').value = id;
    link.href = 'https://www.youtube.com/watch?v=' + id;
    thumb.hidden = true;
    placeholder.hidden = false;
    thumb.src = 'https://img.youtube.com/vi/' + id + '/mqdefault.jpg';
    preview.style.display = 'block';
    field.hidden = actions.hidden = false;
    update();
  }
  field.addEventListener('change', update);
  approved.addEventListener('change', update);
  title.addEventListener('input', update);
  cancel.addEventListener('click', () => {
    if (saving) return;
    input.value = '';
    lock(false);
    reset();
    input.focus();
  });
  add.addEventListener('click', async () => {
    if (!entry || saving || add.disabled) return;
    if (!audience) {
      const ids = recipients.selected();
      if (!title.value.trim() || (ids.length && !approved.checked)) return;
      audience = { ids, screened:approved.checked, global:global.checked };
      // Making an existing title global is an explicit opt-in. The save
      // endpoint preserves its row ID and existing individual assignments.
      if (audience.global) entry.savedId = null;
      entry.title = title.value.trim();
      entry.channel = channel.value.trim();
    }
    saving = true;
    lock(true);
    field.disabled = title.disabled = channel.disabled = approved.disabled = cancel.disabled = add.disabled = true;
    add.textContent = 'Saving…';
    result.textContent = '';
    try {
      await saveVideos([entry], audience, request, () => {});
      const retry = entry.savedId && !entry.done;
      if (entry.done) {
        const names = entry.family.filter(child => audience.ids.includes(child.id)).map(child => child.name);
        const target = audience.global ? 'all current and future children' : names.join(', ');
        const message = target ? 'Added for ' + target + '.' : 'Saved to your library.';
        input.value = '';
        reset();
        result.textContent = '✓ ' + message;
        window.showToast?.(message);
      } else {
        result.setAttribute('role', 'alert');
        result.textContent = entry.error;
        if (retry) {
          add.textContent = 'Retry sharing';
          cancel.textContent = 'Done';
        } else {
          audience = null;
        }
      }
      if (retry || !entry) await refresh();
    } finally {
      saving = false;
      add.disabled = cancel.disabled = false;
      const retry = !!audience;
      // During a partial retry keep the saved ID, recipients and approval
      // together so another child or link can never inherit that grant.
      field.disabled = title.disabled = channel.disabled = approved.disabled = retry;
      lock(false, retry);
      update();
    }
  });
  return { reset, review };
}
