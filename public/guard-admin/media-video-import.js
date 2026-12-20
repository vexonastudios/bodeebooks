// The regular video library has its own approval and recipient rules.
// Reuse the Learning Videos link parser only. Never send this list to its API.
export async function reviewVideos(parsed, library, metadata) {
  if (!Array.isArray(library)) throw Error('Could not check your video library. Try again.');
  const existing = new Set(library.map(video => video.youtube_id));
  const ids = parsed.ids.filter(id => !existing.has(id));
  const entries = ids.map(youtube_id => ({ youtube_id, title: '', channel: '', selected: true }));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, entries.length) }, async () => {
    while (next < entries.length) {
      const item = entries[next++];
      try {
        const info = await metadata(item.youtube_id);
        item.title = info?.title || '';
        item.channel = info?.author_name || '';
      } catch { /* Parents can enter a title if public metadata is missing. */ }
    }
  }));
  return { entries, existing: parsed.ids.length - ids.length };
}

// Serialize writes to the family library. A failed assignment can be retried
// using the saved row ID, without creating or approving the video again.
export async function saveVideos(entries, audience, request, progress) {
  if (audience.ids.length && !audience.screened) throw Error('Preview and approve the selected videos before sharing.');
  for (const item of entries) {
    if (!item.selected || item.done) continue;
    item.error = '';
    try {
      if (!item.title.trim()) throw Error('Enter a title or uncheck this video.');
      if (!item.savedId) {
        const result = await request('videos', {
          youtube_id: item.youtube_id, title: item.title.trim(), channel: item.channel.trim(),
          screened: audience.screened, is_global: false
        });
        if (!result?.success || !result.id) throw Error('Could not confirm the save. Check the library.');
        item.savedId = result.id;
      }
      if (audience.ids.length) {
        const grant = await request('assign-many', { video_id: item.savedId, student_ids: audience.ids });
        if (!grant?.success || grant.studentCount !== audience.ids.length) throw Error('Could not confirm access.');
      }
      item.done = true;
    } catch (error) {
      item.error = (item.savedId ? 'Saved to library. Sharing failed. ' : '') + (error.message || 'Please retry.');
    }
    progress(item);
  }
}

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

export function setupVideoImport({ parse, lookup, request, refresh, students }) {
  const old = document.getElementById('video-yt-url');
  const button = document.getElementById('video-lookup-btn');
  if (!old || !button || old.dataset.multiple) return;
  const input = node('textarea', '', old.className);
  input.id = old.id;
  input.dataset.multiple = 'true';
  input.rows = 3;
  input.spellcheck = false;
  input.value = old.value;
  input.placeholder = 'Paste YouTube links or video IDs, one per line';
  input.setAttribute('aria-label', 'YouTube video links or IDs');
  old.replaceWith(input);
  const row = input.parentElement;
  const section = row.closest('.settings-section');
  const hint = section?.querySelector('.settings-hint');
  if (hint) hint.textContent = 'Paste up to 50 links, then review and choose which videos to add.';
  const heading = section?.querySelector('h3');
  if (heading?.lastChild?.textContent.includes('Add a Video')) heading.lastChild.textContent = ' Add videos';
  const panel = node('section');
  panel.id = 'video-batch';
  panel.setAttribute('aria-label', 'Review video import');
  panel.hidden = true;
  row.after(panel);
  const style = node('style');
  style.textContent = `
    #video-yt-url {flex:1 1 100%; min-width:0; width:100%; min-height:84px; resize:vertical; box-sizing:border-box; font:inherit; padding:12px}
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
    @media(max-width:600px){
      #video-yt-url {font-size:16px}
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
  const preview = document.getElementById('video-preview');
  const search = row.querySelector('[data-youtube-search-target]');
  function lock(value) {
    busy = value;
    input.disabled = button.disabled = value;
    if (search) search.disabled = value;
    button.textContent = value ? 'Working…' : 'Review links';
  }
  function reset() {
    panel.replaceChildren();
    panel.hidden = true;
    preview.style.display = 'none';
  }
  lock(false);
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
        await lookup(parsed.ids[0]);
        return;
      }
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
    const summary = [entries.length + ' new', existing && existing + ' already in library',
      duplicates && duplicates + ' repeated', invalid.length && invalid.length + ' invalid'].filter(Boolean);
    panel.append(node('h4', summary.join(' · ')));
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
    field.append(node('legend', 'Share with'));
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
    const targets = () => approved.checked ? recipients.filter(box => box.checked).map(box => box.value) : [];
    let audience;
    function update() {
      const items = selected();
      const count = targets().length;
      field.hidden = !approved.checked || !recipients.length;
      all.checked = !!count && count === recipients.length;
      all.indeterminate = count > 0 && !all.checked;
      const missing = items.some(item => !item.title.trim());
      submit.disabled = !items.length || missing;
      status.textContent = missing ? 'Enter a missing title or uncheck that video.' :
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
        edit.addEventListener('input', () => { item[key] = edit.value; update(); });
        fields.append(edit);
      }
      include.addEventListener('change', () => {
        item.selected = include.checked;
        approved.checked = false;
        for (const box of recipients) box.checked = false;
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
