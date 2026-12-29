// Bulk imports share the existing parent-only track and assignment routes.
// A review captures its audience once; retries never move songs to another child.
export function parseMusicLinks(value) {
  const text = String(value || '').replace(/\[[^\]\r\n]*\]\(([^\s)]+)\)/g, '$1');
  if (text.length > 20000) throw Error('Paste up to 50 music links at a time.');
  const tokens = text
    .split(/[\s,;]+/)
    .filter(token => token && !/^(?:[-*•]|\d+[.)])$/.test(token))
    .map(token => token.replace(/^[<"']+|[>"'.)]+$/g, ''));
  const ids = [],
    invalid = [],
    seen = new Set();
  let duplicates = 0;
  for (const token of tokens) {
    let id = /^[A-Za-z0-9_-]{11}$/.test(token) ? token : '';
    if (!id)
      try {
        const url = new URL(/^https?:\/\//i.test(token) ? token : 'https://' + token);
        if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && !url.port) {
          if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
          else if (
            ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)
          ) {
            id =
              url.pathname === '/watch'
                ? url.searchParams.get('v')
                : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
          }
        }
      } catch {
        /* The invalid entry stays visible for correction. */
      }
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) invalid.push(token);
    else if (seen.has(id)) duplicates++;
    else {
      seen.add(id);
      ids.push(id);
    }
  }
  if (ids.length > 50) throw Error('Paste up to 50 different songs at a time. Nothing has been added.');
  return { ids, invalid, duplicates };
}
export function createMusicImport({
  musicRecipients,
  musicLibrary,
  mget,
  mpost,
  musicEscape,
  musicPlaylistFetch,
  initMusicAdmin,
  loadMusicTracks,
  rememberMusicAssignment,
  loadPlaylistAssignView,
}) {
  let _musicBatch = null;
  let _musicBatchBusy = false;
  function wireMusicBulkImport() {
    const style = document.createElement('style');
    style.textContent = `
    #tab-music .music-library-explanation {margin:0 0 20px;padding:14px 16px;border:1px solid rgba(139,92,246,.3);border-radius:10px;background:rgba(139,92,246,.07)}
    #tab-music .music-library-explanation p {margin:0 0 12px;line-height:1.6;color:var(--text-secondary);font-size:13px}
    #tab-music #mplay .settings-hint {line-height:1.6}
    #tab-music #playlist-available-count {text-align:right}
    #tab-music textarea.music-links {min-height:86px;resize:vertical;width:100%;min-width:0;box-sizing:border-box;font:inherit;padding:12px}
    .music-batch {margin-top:18px;padding:18px;border:1px solid #615287;border-radius:12px;background:var(--bg-card,#171726);min-width:0}
    .music-batch[hidden] {display:none}
    .music-batch h4 {margin:0 0 8px}.music-batch p {line-height:1.5}
    .music-batch-list label {display:flex;gap:7px;flex-direction:column;min-width:0}
    .music-batch-list input {width:100%;min-width:0;box-sizing:border-box;padding:10px;color:var(--text,#fff);background:var(--bg-input,#111123);border:1px solid #615287;border-radius:8px;font:inherit}
    .music-batch-list {list-style:none;margin:14px 0;padding:0;display:grid;gap:10px;max-height:440px;overflow:auto}
    .music-batch-list li {padding:12px;border:1px solid #514568;border-radius:10px;display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:10px}
    .music-batch-list .music-batch-status {grid-column:1/-1;overflow-wrap:anywhere;font-size:13px}
    .music-batch-list a {color:#b5a3ff}.music-batch-actions {display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
    .music-batch-invalid {overflow-wrap:anywhere;color:#fbbf24}
    #tab-music .music-links-row {flex-wrap:wrap;align-items:flex-start!important}
    @media(max-width:600px){.music-batch{padding:12px}.music-batch-list li{grid-template-columns:minmax(0,1fr)}.music-batch-actions button{width:100%}}
  `;
    document.head.append(style);
    for (const [id, buttonId, mode] of [
      ['music-yt-url', 'music-lookup-btn', 'library'],
      ['quick-add-yt-url', 'quick-add-lookup', 'child'],
    ]) {
      const old = document.getElementById(id);
      const input = document.createElement('textarea');
      input.id = id;
      input.className = old.className + ' music-links';
      input.value = old.value;
      input.placeholder = 'Paste YouTube links or video IDs, one per line (up to 50)';
      input.setAttribute('aria-label', mode === 'child' ? 'Songs for this child' : 'Music links or video IDs');
      old.replaceWith(input);
      input.parentElement.classList.add('music-links-row');
      const help = document.createElement('p');
      help.className = 'settings-hint';
      help.textContent =
        'Paste a list, review the songs, then approve them together. Ctrl+Enter reviews your links.';
      input.parentElement.after(help);
      const panel = document.createElement('section');
      panel.className = 'music-batch';
      panel.id = 'music-batch-' + mode;
      panel.hidden = true;
      panel.setAttribute('aria-label', 'Review music import');
      help.after(panel);
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          document.getElementById(buttonId).click();
        }
      });
      document.getElementById(buttonId).textContent = 'Review links';
    }
  }

  function setMusicBatchBusy(value) {
    _musicBatchBusy = value;
    for (const id of [
      'music-yt-url',
      'music-lookup-btn',
      'quick-add-yt-url',
      'quick-add-lookup',
      'quick-add-close',
      'playlist-student-sel',
      'playlist-quick-add-btn',
      'playlist-add-all-btn',
    ]) {
      const node = document.getElementById(id);
      if (node) node.disabled = value;
    }
    if (!value) {
      const sid = document.getElementById('playlist-student-sel').value;
      const validChild = musicLibrary.students.some(student => student.id === sid);
      document.getElementById('playlist-student-sel').disabled = !musicLibrary.students.length;
      document.getElementById('playlist-quick-add-btn').disabled = !validChild;
      document.getElementById('playlist-add-all-btn').disabled =
        !validChild ||
        musicLibrary.playlistAccess?.studentId !== sid ||
        musicLibrary.playlistAccess.status !== 'ready' ||
        !musicLibrary.tracks.some(
          track =>
            track.screened &&
            track.active !== 0 &&
            !(musicLibrary.assignments[sid] || []).includes(track.id) &&
            !musicLibrary.playlistAccess.songs.has(track.youtube_id)
        );
    }
    // Prevent switching tabs/children midway through a saved audience.
    document.querySelectorAll('#tab-music [data-stab]').forEach(button => {
      button.disabled = value;
    });
  }

  async function prepareMusicBatch(mode, parsed) {
    if (_musicBatchBusy) return;
    if (!parsed.ids.length && !parsed.invalid.length)
      return window.showToast?.('Paste a YouTube link or video ID first.', true);
    _musicBatch = null;
    renderMusicBatch();
    setMusicBatchBusy(true);
    const button = document.getElementById(mode === 'child' ? 'quick-add-lookup' : 'music-lookup-btn');
    button.textContent = 'Reviewing…';
    try {
      await initMusicAdmin();
      const student =
        mode === 'child'
          ? musicLibrary.students.find(item => item.id === document.getElementById('playlist-student-sel').value)
          : null;
      if (mode === 'child' && !student) throw Error('Choose a child first.');
      const tracks = await mget('/api/music/tracks');
      if (!Array.isArray(tracks)) throw Error('Could not load the music library. Try again.');
      musicLibrary.tracks = tracks;
      const assignments = await mget('/api/music/assignments');
      if (!assignments || Array.isArray(assignments) || typeof assignments !== 'object' || assignments.error)
        throw Error('Could not load playlists. Try again.');
      musicLibrary.assignments = assignments;
      const entries = new Array(parsed.ids.length);
      let next = 0;
      await Promise.all(
        Array.from({ length: Math.min(3, entries.length) }, async () => {
          while (next < entries.length) {
            const index = next++,
              id = parsed.ids[index],
              existing = tracks.find(track => track.youtube_id === id);
            let info = null;
            if (!existing)
              try {
                info = await musicPlaylistFetch('/api/music/lookup?youtube_id=' + id, {
                  signal: AbortSignal.timeout(8000),
                });
              } catch {
                /* Manual title entry remains available. */
              }
            entries[index] = {
              youtube_id: id,
              title: existing?.title || info?.title || '',
              artist: existing?.artist || info?.author_name || '',
              trackId: existing?.id || '',
              approved: !!existing?.screened && existing?.active !== 0,
              state: 'ready',
              error: '',
              existing: !!existing,
              metadataHidden: !existing && !info,
            };
          }
        })
      );
      _musicBatch = {
        mode,
        entries,
        invalid: parsed.invalid,
        duplicates: parsed.duplicates,
        audience: student?.id || 'library',
        audienceName: student?.name || 'Library only',
        targets: null,
        saving: false,
        finished: false,
      };
      document.getElementById('music-preview').style.display = 'none';
      document.getElementById('quick-add-fields').style.display = 'none';
    } catch (error) {
      window.showToast?.(error.message || 'Could not review these links. Try again.', true);
    } finally {
      setMusicBatchBusy(false);
      button.textContent = 'Review links';
      renderMusicBatch();
    }
  }

  function renderMusicBatch() {
    for (const mode of ['library', 'child']) {
      const panel = document.getElementById('music-batch-' + mode);
      if (!panel) continue;
      panel.hidden = !_musicBatch || _musicBatch.mode !== mode;
      if (panel.hidden) {
        panel.replaceChildren();
        continue;
      }
      const batch = _musicBatch,
        done = batch.entries.filter(item => item.state === 'added').length;
      const pending = batch.entries.length - done;
      panel.innerHTML =
        '<h4>' +
        (batch.finished ? 'Music import results' : 'Review your songs') +
        '</h4>' +
        '<p role="status" aria-live="polite">' +
        (batch.finished
          ? done + ' songs ready · ' + pending + ' remaining'
          : batch.entries.length + ' songs to review') +
        ' · ' +
        batch.duplicates +
        ' duplicate links skipped</p>' +
        (mode === 'library'
          ? '<div id="music-batch-picker"></div>'
          : '<p><strong>For ' + musicEscape(batch.audienceName) + '’s playlist</strong></p>') +
        '<p>Preview the songs and check their titles. Approving marks them as screened. Existing songs are reused; only the selected playlists change.</p>' +
        '<ol class="music-batch-list">' +
        batch.entries
          .map(
            (item, index) =>
              '<li><label>Song title<input data-music-title="' +
              index +
              '" maxlength="180" value="' +
              musicEscape(item.title) +
              '"' +
              (batch.saving || item.state === 'added' ? ' disabled' : '') +
              '></label><label>Artist<input data-music-artist="' +
              index +
              '" maxlength="180" value="' +
              musicEscape(item.artist) +
              '"' +
              (batch.saving || item.state === 'added' ? ' disabled' : '') +
              '></label><div class="music-batch-status"><a href="https://www.youtube.com/watch?v=' +
              item.youtube_id +
              '" target="_blank" rel="noopener">Preview song</a> · ' +
              musicEscape(
                item.error ||
                  (item.state === 'added'
                    ? 'Ready in your selected destination'
                    : item.state === 'saving'
                      ? 'Saving…'
                      : item.metadataHidden
                        ? 'Title unavailable — enter a title before approval'
                        : item.existing
                          ? 'Already in the library'
                          : 'Ready for review')
              ) +
              '</div></li>'
          )
          .join('') +
        '</ol>' +
        (batch.invalid.length
          ? '<div class="music-batch-invalid">These entries need correction:<ul>' +
            batch.invalid.map(value => '<li>' + musicEscape(value) + '</li>').join('') +
            '</ul>They will stay in the paste box.</div>'
          : '') +
        '<div class="music-batch-actions"><button class="btn btn-secondary" id="music-batch-close" type="button">' +
        (batch.saving ? 'Stop after this song' : batch.finished ? 'Done' : 'Cancel') +
        '</button>' +
        (pending
          ? '<button class="btn btn-primary" id="music-batch-save" type="button"' +
            (batch.saving ? ' disabled' : '') +
            '>' +
            (batch.saving
              ? 'Saving…'
              : batch.finished
                ? 'Retry remaining songs'
                : 'Approve & add ' + pending + ' songs') +
            '</button>'
          : '') +
        '</div>';
      if (mode === 'library') {
        if (!batch.picker) {
          const placeholder = document.createElement('label');
          const toggle = document.createElement('input');
          toggle.type = 'checkbox';
          placeholder.append(toggle);
          panel.querySelector('#music-batch-picker').append(placeholder);
          batch.picker = musicRecipients.createMediaRecipients(toggle, 'song');
          batch.picker.field.id = 'music-batch-audience';
          batch.picker.field.querySelector('legend').textContent = 'Who gets these songs?';
          batch.picker.refresh(musicLibrary.students);
          batch.picker.field.addEventListener('change', updateButton);
        }
        batch.picker.field.disabled = !!batch.targets || batch.saving;
        panel.querySelector('#music-batch-picker').replaceWith(batch.picker.field);
        function updateButton() {
          if (batch.targets || batch.saving) return;
          const count = batch.picker.selected().length;
          panel.querySelector('#music-batch-save').textContent =
            'Approve ' +
            batch.entries.length +
            ' songs' +
            (count ? ' for ' + count + (count === 1 ? ' child' : ' children') : ' for library only');
        }
        updateButton();
      }
      for (const field of ['title', 'artist'])
        panel.querySelectorAll('[data-music-' + field + ']').forEach(input =>
          input.addEventListener('input', () => {
            batch.entries[Number(input.dataset[field === 'title' ? 'musicTitle' : 'musicArtist'])][field] =
              input.value;
          })
        );
      panel.querySelector('#music-batch-close').addEventListener('click', event => {
        if (batch.saving) {
          batch.stop = true;
          event.target.disabled = true;
          event.target.textContent = 'Finishing current song…';
        } else {
          _musicBatch = null;
          renderMusicBatch();
        }
      });
      panel.querySelector('#music-batch-save')?.addEventListener('click', saveMusicBatch);
    }
  }

  async function saveMusicBatch() {
    const batch = _musicBatch;
    if (!batch || _musicBatchBusy) return;
    if (batch.entries.some(item => item.state !== 'added' && !item.title.trim()))
      return window.showToast?.('Enter a title for each song before approving.', true);
    if (!batch.targets) {
      batch.targets = batch.picker ? batch.picker.selected() : [batch.audience];
    }
    if (batch.targets.some(id => !musicLibrary.students.some(student => student.id === id))) {
      return window.showToast?.('The child list changed. Review the links again.', true);
    }
    setMusicBatchBusy(true);
    batch.saving = true;
    batch.stop = false;
    try {
      for (const item of batch.entries) {
        if (batch.stop) break;
        if (item.state === 'added') continue;
        item.state = 'saving';
        item.error = '';
        renderMusicBatch();
        try {
          if (!item.approved) {
            const result = await mpost('/api/music/tracks', {
              youtube_id: item.youtube_id,
              title: item.title.trim(),
              artist: item.artist.trim(),
              screened: true,
            });
            if (!result.id || result.success === false) throw Error('No confirmation received. Retry this song.');
            item.trackId = result.id;
            item.approved = true;
          }
          // Parent edits to existing metadata use the same verified track identity.
          const old = musicLibrary.tracks.find(track => track.id === item.trackId);
          if (old && (old.title !== item.title.trim() || (old.artist || '') !== item.artist.trim())) {
            await mpost(
              '/api/music/tracks/' + encodeURIComponent(item.trackId),
              { title: item.title.trim(), artist: item.artist.trim() },
              'PATCH'
            );
            old.title = item.title.trim();
            old.artist = item.artist.trim();
          }
          const missing = batch.targets.filter(id => !(musicLibrary.assignments[id] || []).includes(item.trackId));
          if (missing.length) {
            const grant = await mpost('/api/music/assign-many', { track_id: item.trackId, student_ids: missing });
            if (!grant?.success || grant.studentCount !== missing.length)
              throw Error('Could not confirm access. Retry this song.');
            for (const id of missing) rememberMusicAssignment(id, item.trackId);
          }
          item.state = 'added';
        } catch (error) {
          item.state = 'failed';
          item.error =
            error.name === 'TimeoutError' || error.name === 'AbortError'
              ? 'No confirmation received. Retry safely to finish this song.'
              : error.message;
        }
      }
      batch.finished = true;
      document.getElementById(batch.mode === 'child' ? 'quick-add-yt-url' : 'music-yt-url').value = [
        ...batch.entries.filter(item => item.state !== 'added').map(item => item.youtube_id),
        ...batch.invalid,
      ].join('\n');
      await loadMusicTracks();
      if (document.getElementById('playlist-student-sel').value) loadPlaylistAssignView();
    } catch (error) {
      window.showToast?.(
        'Songs were saved, but the library could not refresh. Open the tab again to refresh.',
        true
      );
    } finally {
      batch.saving = false;
      setMusicBatchBusy(false);
      renderMusicBatch();
    }
  }
  return {
    wireMusicBulkImport,
    prepareMusicBatch,
    parseMusicLinks,
    get busy() {
      return _musicBatchBusy;
    },
    get mode() {
      return _musicBatch?.mode;
    },
    clear() {
      _musicBatch = null;
      renderMusicBatch();
    },
  };
}
