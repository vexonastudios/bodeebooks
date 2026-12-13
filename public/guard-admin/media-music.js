import { mediaFetch as fetch } from './cloud-media-transport.js';
/* global AbortSignal, URL, Option */
let _musicInited = false;
let _musicReady = null;
let _playlistWired = false;
let _playlistLoading = false;
let _musicBatch = null;
let _musicBatchBusy = false;
let _allTracks   = [];
let _allStudents = [];
let _assignments = {}; // { student_id: [track_id,...] }
let _youtubePlaylists = [];
let _youtubePlaylistAssignments = {};
let _playlistAccess = null;
let _playlistAccessRequest = 0;
const _playlistVideosCache = new Map();
document.addEventListener('cloud-music-library-changed', () => { if (_musicInited) void loadMusicTracks().catch(error => window.showToast?.(error.message, true)); });
const MUSIC_DEFAULT_MINUTES = window.BODEE_MEDIA_DEFAULTS.music.dailyMinutes;

// ── Helpers ──────────────────────────────────────────
const mget = (url) => musicPlaylistFetch(url);
const mpost = async (url, body, method = 'POST') => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(45000),
    method, headers: { 'Content-Type': 'application/json', 'x-kiosk-key': window._adminApiKey || '' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
};
const mdel = (url) => musicPlaylistFetch(url, { method: 'DELETE' });

function musicEscape(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

async function musicPlaylistFetch(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(45000),
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-kiosk-key': window._adminApiKey || '',
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

// ── Sub-tab navigation ───────────────────────────────
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-stab]');
  if (!btn) return;
  document.querySelectorAll('.music-stab').forEach(b => b.classList.remove('active-stab'));
  [...document.querySelectorAll('.music-stab')].find(tab => tab.dataset.stab === btn.dataset.stab)?.classList.add('active-stab');
  document.querySelectorAll('.music-stab-body').forEach(b => b.style.display = 'none');
  const panel = document.getElementById(btn.dataset.stab);
  if (panel) panel.style.display = 'block';

  if (btn.dataset.stab === 'mplay') void refreshPlaylistsTab();
  if (btn.dataset.stab === 'mytplay') refreshMusicYoutubePlaylists();
  if (btn.dataset.stab === 'msett') void refreshSettingsTab().catch(error => window.showToast?.(error.message, true));
  if (btn.dataset.stab === 'mreq')   loadMusicRequests();
  if (btn.dataset.stab === 'mhist') void refreshMusicHistory().catch(error => window.showToast?.(error.message, true));
});

// ── Init ─────────────────────────────────────────────
async function initMusicAdmin() {
  if (_musicReady) return _musicReady;
  _musicReady = initializeMusicAdmin().catch(error => { _musicReady = null; throw error; });
  return _musicReady;
}
async function initializeMusicAdmin() {
  if (!_musicInited) {
    _musicInited = true;
    wireLibraryButtons();
    wireMusicYoutubePlaylistButtons();
    wireMusicBulkImport();
    clarifyMusicLibraryViews();
  }

  // Add active-stab style
  const style = document.createElement('style');
  style.textContent = '.active-stab { background: rgba(139,92,246,0.2) !important; border-color: rgba(139,92,246,0.5) !important; color: #a78bfa !important; }';
  document.head.appendChild(style);

  await Promise.all([
    loadMusicSettings(),
    loadMusicTracks(),
    loadStudents()
  ]);
  populateMusicStudents(document.getElementById('music-ypl-student'));
  loadMusicRequestsBadge();
}

async function loadStudents() {
  try {
    const students = await mget('/api/students');
    if (!Array.isArray(students)) throw Error('Could not load your children.');
    _allStudents = students;
    return students;
  } catch (error) { throw new Error('Could not load your children. Please try again.'); }
}

// ── Library Tab ──────────────────────────────────────
function wireLibraryButtons() {
  const screenedControl = document.getElementById('music-screened-input');
  if (screenedControl && !document.getElementById('music-all-students-input')) {
    const audience = document.createElement('label');
    audience.className = 'music-all-students-control';
    audience.htmlFor = 'music-all-students-input';
    audience.innerHTML = '<input type="checkbox" id="music-all-students-input"> Add to every child’s music playlist';
    screenedControl.parentElement.after(audience);
  }
  // Save global settings
  document.getElementById('save-music-settings-btn').addEventListener('click', async () => {
    await mpost('/api/music/settings', {
      music_enabled:    document.getElementById('music-enabled').checked,
      music_start_time: document.getElementById('music-start-time').value,
      music_end_time:   document.getElementById('music-end-time').value
    }, 'PATCH');
    const s = document.getElementById('music-settings-saved');
    s.style.display = 'inline';
    setTimeout(() => s.style.display = 'none', 2200);
  });

  // Look up YouTube video
  document.getElementById('music-lookup-btn').addEventListener('click', async () => {
    const raw = document.getElementById('music-yt-url').value;
    let parsed;
    try { parsed = parseMusicLinks(raw); } catch (error) { return window.showToast?.(error.message, true); }
    if (parsed.ids.length !== 1 || parsed.duplicates || parsed.invalid.length) return prepareMusicBatch('library', parsed);
    _musicBatch = null; renderMusicBatch();
    const vid = parsed.ids[0];
    const btn = document.getElementById('music-lookup-btn');
    if (!vid) { alert('Paste a YouTube URL or 11-character video ID.'); return; }
    btn.disabled = true; btn.textContent = 'Looking up…';
    try {
      const o = await mget(`/api/music/lookup?youtube_id=${vid}`);
      if (o.error) throw new Error(o.error);
      document.getElementById('music-video-id').value     = vid;
      document.getElementById('music-title-input').value  = o.title || '';
      document.getElementById('music-artist-input').value = o.author_name || '';
    } catch(e) {
      document.getElementById('music-video-id').value     = vid;
      document.getElementById('music-title-input').value  = '';
      document.getElementById('music-artist-input').value = '';
      alert('Could not auto-fetch title — please type it in.');
    }
    document.getElementById('music-preview-thumb').src  = `https://img.youtube.com/vi/${vid}/mqdefault.jpg`;
    document.getElementById('music-preview').style.display = 'block';
    document.getElementById('music-screened-input').checked = false;
    document.getElementById('music-all-students-input').checked = document.getElementById('tab-music').classList.contains('mobile-media-add');
    btn.disabled = false; btn.textContent = 'Review links';
  });

  document.getElementById('music-cancel-btn').addEventListener('click', () => {
    document.getElementById('music-preview').style.display = 'none';
    document.getElementById('music-yt-url').value = '';
  });

  document.getElementById('music-add-btn').addEventListener('click', async () => {
    const vid    = document.getElementById('music-video-id').value;
    const title  = document.getElementById('music-title-input').value.trim();
    const artist = document.getElementById('music-artist-input').value.trim();
    const screened = document.getElementById('music-screened-input').checked;
    const allStudents = document.getElementById('music-all-students-input').checked;
    if (!title) { alert('Please enter a song title.'); return; }
    if (allStudents && !screened) { alert('Preview and approve the song before adding it to every child.'); return; }
    const btn = document.getElementById('music-add-btn');
    btn.disabled = true; btn.textContent = 'Adding…';
    try {
      if (allStudents && !_allStudents.length) await loadStudents();
      if (allStudents && !_allStudents.length) throw new Error('Could not load your children. Please try again.');
      const r = await mpost('/api/music/tracks', {
        title, artist, youtube_id: vid,
        thumbnail_url: `https://img.youtube.com/vi/${vid}/mqdefault.jpg`
      });
      if (screened && r.id) {
        await mpost(`/api/music/tracks/${r.id}`, { screened: true }, 'PATCH');
      }
      let failed = 0;
      if (allStudents && r.id) {
        const assignments = await Promise.allSettled(_allStudents.map(student =>
          mpost('/api/music/assign', { student_id: student.id, track_id: r.id })));
        assignments.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            const studentId = _allStudents[index].id;
            if (!_assignments[studentId]) _assignments[studentId] = [];
            if (!_assignments[studentId].includes(r.id)) _assignments[studentId].push(r.id);
          } else failed++;
        });
      }
      document.getElementById('music-preview').style.display = 'none';
      document.getElementById('music-yt-url').value = '';
      await loadMusicTracks();
      if (failed) window.showToast?.(`Song saved, but ${failed} of ${_allStudents.length} child playlists did not update. Open Music → Playlists to finish.`, true);
      else window.showToast?.(allStudents ? `"${title}" added to every child’s playlist.` : `"${title}" added to the library.`);
    } catch(e) { alert(e.message || 'Failed to add song.'); }
    btn.disabled = false; btn.textContent = '➕ Add to Library';
  });
}

async function loadMusicSettings() {
  try {
    const s = await mget('/api/music/settings');
    document.getElementById('music-enabled').checked        = s.music_enabled;
    document.getElementById('music-start-time').value       = s.music_start_time || '08:00';
    document.getElementById('music-end-time').value         = s.music_end_time   || '21:00';
  } catch(e) {}
}

async function loadMusicTracks() {
  const list  = document.getElementById('music-track-list');
  const label = document.getElementById('music-count-label');
  list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">Loading…</p>';
  try {
    const tracks = await mget('/api/music/tracks');
    if (!Array.isArray(tracks)) throw Error('Could not load the music library.');
    _allTracks = tracks;
    label.textContent = `${_allTracks.length} song${_allTracks.length !== 1 ? 's' : ''} in library`;
    if (!_allTracks.length) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No songs yet — add the first one above.</p>';
      return;
    }
    list.innerHTML = _allTracks.map((t, i) => {
      const thumb = t.thumbnail_url || `https://img.youtube.com/vi/${t.youtube_id}/mqdefault.jpg`;
      return `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 14px;
        background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,${t.screened?'0.1':'0.04'});
        border-radius:10px;">
        <span style="width:22px;text-align:center;color:var(--text-muted);font-size:12px;">${i+1}</span>
        <img src="${musicEscape(thumb)}" style="width:56px;height:42px;object-fit:cover;border-radius:6px;flex-shrink:0;" alt="">
        <div style="flex:1;min-width:0;">
          <div style="font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${musicEscape(t.title)}</div>
          <div style="font-size:12px;color:var(--text-muted);">${musicEscape(t.artist||'—')}</div>
        </div>
        <label style="display:flex;align-items:center;gap:5px;font-size:12px;color:${t.screened?'#34d399':'#fbbf24'};flex-shrink:0;cursor:pointer;">
          <input type="checkbox" ${t.screened?'checked':''} onchange="toggleScreened('${t.id}',this)"
            style="width:13px;height:13px;cursor:pointer;">
          ${t.screened?'<i data-lucide="check-circle" style="width:14px;height:14px;margin-right:2px;"></i> Screened':'<i data-lucide="alert-triangle" style="width:14px;height:14px;margin-right:2px;"></i> Not screened'}
        </label>
        <a href="https://youtube.com/watch?v=${t.youtube_id}" target="_blank"
           style="display:flex;align-items:center;font-size:12px;color:var(--text-muted);text-decoration:none;flex-shrink:0;"><i data-lucide="play-circle" style="width:14px;height:14px;margin-right:4px;"></i> Preview</a>
        <button onclick="deleteMusicTrack('${t.id}',this)"
          style="display:flex;align-items:center;justify-content:center;padding:6px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.2);
            color:#f87171;border-radius:6px;cursor:pointer;flex-shrink:0;" title="Delete"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>
      </div>`;
    }).join('');

    if (window.lucide) { setTimeout(() => window.lucide.createIcons(), 0); }
  } catch(e) { list.innerHTML = '<p style="color:var(--text-muted);">Could not load songs. Open Playlists and choose Try again.</p>'; throw e; }
}

window.toggleScreened = async function(id, cb) {
  await mpost(`/api/music/tracks/${id}`, { screened: cb.checked }, 'PATCH');
  await loadMusicTracks();
};

window.deleteMusicTrack = async function(id, btn) {
  const title = _allTracks.find(track => track.id === id)?.title || 'this song';
  if (!confirm(`Remove "${title}" from the library? It will also be removed from all student playlists.`)) return;
  btn.disabled = true;
  await mdel(`/api/music/tracks/${id}`);
  await loadMusicTracks();
};

// ── Approved YouTube Playlists ───────────────────────
function wireMusicYoutubePlaylistButtons() {
  const studentSelect = document.getElementById('music-ypl-student');
  studentSelect.innerHTML = _allStudents.map(student =>
    `<option value="${musicEscape(student.id)}">${musicEscape(student.name)}</option>`
  ).join('');
  studentSelect.addEventListener('change', renderMusicYoutubePlaylistAssignments);

  document.getElementById('music-ypl-add').addEventListener('click', async () => {
    const name = document.getElementById('music-ypl-name').value.trim();
    const url = document.getElementById('music-ypl-url').value.trim();
    if (!name || !url) return alert('Enter a display name and YouTube playlist URL.');
    const button = document.getElementById('music-ypl-add');
    button.disabled = true;
    button.textContent = 'Loading playlist…';
    try {
      const result = await musicPlaylistFetch('/api/music/youtube-playlists', {
        method: 'POST',
        body: JSON.stringify({
          name,
          url,
          is_global: document.getElementById('music-ypl-global').checked
        })
      });
      document.getElementById('music-ypl-name').value = '';
      document.getElementById('music-ypl-url').value = '';
      await refreshMusicYoutubePlaylists();
      const skipped = Number(result.skipped_unavailable || 0);
      window.showToast?.(`Added ${result.item_count ?? result.video_count ?? 0} playable songs from "${name}".${skipped ? ` Skipped ${skipped} unavailable.` : ''}`);
    } catch (error) { alert(error.message || 'Could not add that playlist.'); }
    finally {
      button.disabled = false;
      button.innerHTML = '<i data-lucide="plus" style="width:16px;height:16px;margin-right:5px;vertical-align:-3px;"></i> Add Playlist';
      window.lucide?.createIcons({ el: button });
    }
  });

  document.getElementById('music-ypl-list').addEventListener('change', async event => {
    const input = event.target.closest('[data-music-ypl-global]');
    if (!input) return;
    try {
      await musicPlaylistFetch(`/api/music/youtube-playlists/${input.dataset.musicYplGlobal}`, {
        method: 'PATCH', body: JSON.stringify({ is_global: input.checked })
      });
      await refreshMusicYoutubePlaylists();
    } catch (error) {
      input.checked = !input.checked;
      alert(error.message || 'Could not update that playlist.');
    }
  });

  document.getElementById('music-ypl-list').addEventListener('click', async event => {
    const button = event.target.closest('[data-music-ypl-delete]');
    if (!button) return;
    const playlist = _youtubePlaylists.find(item => item.id === button.dataset.musicYplDelete);
    if (!playlist || !confirm(`Remove the approved playlist "${playlist.name}"?`)) return;
    try {
      await musicPlaylistFetch(`/api/music/youtube-playlists/${playlist.id}`, { method: 'DELETE' });
      await refreshMusicYoutubePlaylists();
    } catch (error) { alert(error.message || 'Could not remove that playlist.'); }
  });

  document.getElementById('music-ypl-assignments').addEventListener('click', async event => {
    const button = event.target.closest('[data-music-ypl-assign]');
    if (!button) return;
    const studentId = studentSelect.value;
    const playlistId = button.dataset.id;
    try {
      if (button.dataset.musicYplAssign === 'add') {
        await musicPlaylistFetch(`/api/music/youtube-playlists/${playlistId}/assign`, {
          method: 'POST', body: JSON.stringify({ student_id: studentId })
        });
      } else {
        await musicPlaylistFetch(`/api/music/youtube-playlists/${playlistId}/assign/${studentId}`, { method: 'DELETE' });
      }
      await refreshMusicYoutubePlaylists();
    } catch (error) { alert(error.message || 'Could not change playlist access.'); }
  });
}

async function refreshMusicYoutubePlaylists() {
  _playlistVideosCache.clear();
  try {
    [_youtubePlaylists, _youtubePlaylistAssignments] = await Promise.all([
      musicPlaylistFetch('/api/music/youtube-playlists'),
      musicPlaylistFetch('/api/music/youtube-playlist-assignments')
    ]);
  } catch (error) {
    _youtubePlaylists = [];
    _youtubePlaylistAssignments = {};
  }
  renderMusicYoutubePlaylists();
  renderMusicYoutubePlaylistAssignments();
}

function renderMusicYoutubePlaylists() {
  const list = document.getElementById('music-ypl-list');
  if (!_youtubePlaylists.length) {
    list.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No approved music playlists yet.</p>';
    return;
  }
  list.innerHTML = _youtubePlaylists.map(playlist => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,255,255,.03);border:1px solid ${playlist.is_global ? 'rgba(139,92,246,.35)' : 'rgba(255,255,255,.08)'};border-radius:10px;">
      <img src="${musicEscape(playlist.thumbnail_url || '')}" alt="" style="width:72px;height:48px;object-fit:cover;border-radius:7px;background:rgba(255,255,255,.05);">
      <div style="flex:1;min-width:0;"><div style="font-weight:700;">${musicEscape(playlist.name)}</div><div style="font-size:11px;color:var(--text-muted);font-family:monospace;margin-top:3px;">${musicEscape(playlist.playlist_id)}</div></div>
      <label style="font-size:12px;color:#a78bfa;white-space:nowrap;"><input type="checkbox" data-music-ypl-global="${playlist.id}" ${playlist.is_global ? 'checked' : ''}> All Students</label>
      <a href="https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.playlist_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#a78bfa;text-decoration:none;">Preview</a>
      <button class="btn btn-secondary" data-music-ypl-delete="${playlist.id}" style="font-size:11px;padding:4px 8px;color:#f87171;">Delete</button>
    </div>`).join('');
}

function renderMusicYoutubePlaylistAssignments() {
  const container = document.getElementById('music-ypl-assignments');
  const studentId = document.getElementById('music-ypl-student').value;
  const personal = _youtubePlaylists.filter(playlist => !playlist.is_global);
  const assigned = new Set(_youtubePlaylistAssignments[studentId] || []);
  if (!personal.length) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">All approved playlists are currently global.</p>';
    return;
  }
  container.innerHTML = personal.map(playlist => {
    const hasAccess = assigned.has(playlist.id);
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:9px;">
      <span style="font-size:20px;">🎵</span><div style="flex:1;font-size:13px;font-weight:600;">${musicEscape(playlist.name)}</div>
      <button class="btn btn-secondary" data-music-ypl-assign="${hasAccess ? 'remove' : 'add'}" data-id="${playlist.id}" style="font-size:11px;padding:4px 9px;">${hasAccess ? 'Remove' : 'Add'}</button>
    </div>`;
  }).join('');
}

function songSearchText(text) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function chooseChildrenButton(track, compact = false) {
  if (_allStudents.length < 2) return '';
  const label = 'Choose children for ' + musicEscape(track.title);
  return `<button type="button" class="music-choose-children" data-song-children="${musicEscape(track.id)}" aria-haspopup="dialog" aria-label="${label}" title="${label}">
    <i data-lucide="users" aria-hidden="true"></i>${compact ? '' : 'Choose children'}</button>`;
}

function chooseSongChildren(track, opener) {
  if (_musicBatchBusy || _playlistLoading || document.getElementById('music-song-children')) return;
  const currentId = document.getElementById('playlist-student-sel').value;
  const dialog = document.createElement('dialog');
  dialog.id = 'music-song-children';
  dialog.setAttribute('aria-labelledby', 'song-children-heading');
  dialog.setAttribute('aria-describedby', 'song-children-track');
  dialog.innerHTML = `
    <header>
      <h3 id="song-children-heading">Add song to playlists</h3>
      <p id="song-children-track"></p>
      <label class="song-children-all"><input type="checkbox" id="song-select-all"> Select all children</label>
    </header>
    <div class="song-children-list"></div>
    <footer>
      <p role="status"></p>
      <div><button type="button" class="btn btn-secondary" id="song-children-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="song-children-save"></button></div>
    </footer>`;
  dialog.querySelector('#song-children-track').textContent = [track.title, track.artist].filter(Boolean).join(' · ');
  const all = dialog.querySelector('#song-select-all');
  const list = dialog.querySelector('.song-children-list');
  const save = dialog.querySelector('#song-children-save');
  const cancel = dialog.querySelector('#song-children-cancel');
  const status = dialog.querySelector('[role=status]');
  const choices = [];
  for (const child of _allStudents) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = child.id;
    const assigned = (_assignments[child.id] || []).includes(track.id);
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
  let saving = false;
  function updateSelection() {
    const count = choices.filter(box => box.checked).length;
    all.indeterminate = count > 0 && count < choices.length;
    all.checked = count === choices.length;
    all.disabled = saving || !choices.length;
    for (const box of choices) box.disabled = saving;
    cancel.disabled = saving;
    save.disabled = saving || !count;
    save.textContent = saving ? 'Adding…' : count ? `Add for ${count} ${count === 1 ? 'child' : 'children'}` : 'Add song';
    status.textContent = choices.length ? 'Only this song will be added. Music limits stay the same.' : 'All children already have this song.';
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
    if (!opener.isConnected) document.getElementById('playlist-available-search')?.focus({preventScroll:true});
  }, {once:true});
  save.addEventListener('click', async () => {
    const ids = choices.filter(box => box.checked).map(box => box.value);
    if (saving || !ids.length) return;
    saving = true;
    updateSelection();
    try {
      const result = await mpost('/api/music/assign-many', { track_id: track.id, student_ids: ids });
      if (!result.success || result.studentCount !== ids.length) throw Error('Could not confirm the change. Please try again.');
    } catch (error) {
      saving = false;
      updateSelection();
      status.textContent = error.message || 'Could not add the song. Please try again.';
      return;
    }
    for (const id of ids) rememberMusicAssignment(id, track.id);
    dialog.close();
    loadPlaylistAssignView();
    window.showToast?.(`Song saved for ${ids.length} ${ids.length === 1 ? 'child' : 'children'}.`);
  });
  updateSelection();
  document.body.append(dialog);
  dialog.showModal();
}

// Keep existing song buttons and in-flight assignments intact while typing.
function filterApprovedSongs() {
  const search = document.getElementById('playlist-available-search');
  const list = document.getElementById('playlist-available-list');
  const rows = list.querySelectorAll('[data-song-search]');
  const terms = songSearchText(search.value).split(' ').filter(Boolean);
  const filtering = Boolean(search.value.trim());
  let shown = 0;
  for (const row of rows) {
    row.hidden = !terms.every(term => row.dataset.songSearch.includes(term));
    if (!row.hidden) shown++;
  }
  document.getElementById('playlist-available-count').textContent = filtering
    ? `${shown} of ${rows.length} songs` : `${rows.length} not individually assigned`;
  document.getElementById('playlist-search-clear').hidden = !search.value;
  document.getElementById('playlist-search-empty').hidden = !rows.length || shown > 0;
  // This action assigns the full library outside playlists, never a search result.
  document.getElementById('playlist-add-all-btn').hidden = filtering;
}

// Individual song assignments and whole-playlist access remain separate.
function clarifyMusicLibraryViews() {
  const panel = document.getElementById('mplay');
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-song-children]');
    if (!button) return;
    const track = _allTracks.find(t => t.id === button.dataset.songChildren && t.screened && t.active !== 0);
    if (track) chooseSongChildren(track, button);
  });
  const tab = document.querySelector('#tab-music [data-stab="mplay"]');
  tab.innerHTML = '<i data-lucide="list-music" style="width:16px;height:16px;"></i> Individual songs';
  panel.querySelector('h3').innerHTML = '<i data-lucide="list-music" class="h3-icon"></i> Individual songs for each child';
  panel.querySelector('.settings-hint').textContent = 'Choose songs for the selected child here. Whole YouTube playlists have their own access controls.';
  const note = document.createElement('div');
  note.className = 'music-library-explanation';
  note.innerHTML = '<p>This library can include songs children saved from an approved YouTube playlist into their own mixes. Those songs appear individually here; the original playlist stays in YouTube Playlists.</p>' +
    '<button type="button" class="btn btn-secondary" data-stab="mytplay">Manage YouTube playlists</button>';
  document.getElementById('quick-add-card').before(note);
  const available = document.getElementById('playlist-available-list');
  available.parentElement.querySelector('h4').textContent = 'Other approved songs';
  const help = document.createElement('p');
  help.className = 'settings-hint';
  help.textContent = 'Add a song individually to keep it available even if you remove its playlist.';
  available.before(help);
  const searchBar = document.createElement('div');
  searchBar.className = 'music-song-search';
  searchBar.innerHTML = '<i data-lucide="search" aria-hidden="true"></i>' +
    '<input type="search" id="playlist-available-search" placeholder="Search by title or artist" aria-label="Search other approved songs by title or artist" aria-controls="playlist-available-list" autocomplete="off" disabled>' +
    '<button id="playlist-search-clear" type="button" hidden>Clear</button>';
  const empty = document.createElement('p');
  empty.id = 'playlist-search-empty';
  empty.hidden = true;
  empty.textContent = 'No matching songs. Try another title or artist.';
  available.before(searchBar, empty);
  const search = searchBar.querySelector('input');
  search.addEventListener('input', () => { filterApprovedSongs(); available.scrollTop = 0; });
  searchBar.querySelector('button').addEventListener('click', () => {
    search.value = '';
    filterApprovedSongs();
    available.scrollTop = 0;
    search.focus();
  });
  document.getElementById('playlist-available-count').setAttribute('role', 'status');
  const assignedHelp = document.createElement('p');
  assignedHelp.className = 'settings-hint';
  assignedHelp.textContent = 'Removing a song here removes its individual assignment. Access through an approved YouTube playlist is managed separately.';
  document.getElementById('playlist-assigned-list').before(assignedHelp);
  document.getElementById('playlist-add-all-btn').textContent = 'Add songs not in playlists';
  document.getElementById('playlist-assigned-list').parentElement.parentElement.classList.add('music-playlist-columns');
  const layout = document.createElement('style');
  layout.textContent = '@media (max-width: 620px) { .music-playlist-columns { grid-template-columns: minmax(0, 1fr) !important; } .music-playlist-columns > div { min-width: 0; padding: 12px !important; } .music-playlist-columns > div > div:first-child { flex-wrap: wrap; } .music-playlist-song-row { flex-wrap: wrap; align-items: flex-start !important; } .music-playlist-song-row .music-playlist-song-info { flex: 1 1 calc(100% - 72px) !important; } .music-playlist-song-row .music-playlist-song-info > div:first-child { white-space: normal !important; overflow-wrap: anywhere; } .music-playlist-song-row .music-playlist-song-action { margin-left: 58px; max-width: calc(100% - 58px); white-space: normal; text-align: left; } }';
  layout.textContent += `
    #mplay .music-choose-children { display:inline-flex; flex:none; gap:6px; align-items:center; justify-content:center; min-width:36px; min-height:36px; padding:6px 9px; border-radius:8px; color:#d5c9ff; background:#a78bfa12; border:1px solid #a78bfa52; font-family:inherit; font-size:12px; font-weight:600; cursor:pointer; }
    #mplay .music-choose-children:hover { background:#a78bfa30; }
    #mplay .music-choose-children svg { width:16px; height:16px; flex:none; }
    #mplay .music-song-actions { display:flex; align-items:stretch; flex-wrap:wrap; gap:6px; }
    #mplay .music-song-actions .music-playlist-song-action { margin:0; max-width:none; }
    #mplay .music-playlist-song-row { container-type:inline-size; flex-wrap:wrap; }
    @container (max-width:540px) {
      #mplay .music-song-actions { width:100%; }
      #mplay .music-song-actions button { min-height:42px; }
    }
    #music-song-children { width:min(440px,94vw); max-height:90vh; max-height:90dvh; margin:auto; border:1px solid #504970; border-radius:18px; background:#14142a; color:#f1f5f9; box-shadow:0 20px 80px #0009; overflow:auto; }
    #music-song-children[open] { display:flex; flex-direction:column; }
    #music-song-children::backdrop { background:#050510bb; }
    #music-song-children header, #music-song-children footer { padding:18px 20px; flex:none; }
    #music-song-children header { padding-bottom:10px; border-bottom:1px solid var(--border); }
    #music-song-children h3 { font-size:21px; margin:0; }
    #music-song-children p { color:#c1bfd9; font-size:14px; line-height:1.45; overflow-wrap:anywhere; }
    #song-children-track { margin:6px 0 14px; max-height:12vh; overflow:auto; }
    #music-song-children label { display:flex; align-items:center; gap:12px; padding:8px 12px; margin:0; min-height:46px; font-size:15px; font-weight:600; cursor:pointer; border-radius:10px; }
    #music-song-children .song-children-all { background:#a78bfa1c; color:#ddd4ff; }
    #music-song-children input { width:20px; height:20px; min-height:0; margin:0; padding:0; flex:none; accent-color:#5ed6b7; }
    #music-song-children .song-children-list label:has(:checked:not(:disabled)) { background:#42d3ac12; color:#a7f3d0; }
    #music-song-children .song-children-list label:has(:disabled) { cursor:default; }
    #music-song-children .song-children-list { overflow:auto; min-height:56px; padding:8px 20px; }
    #music-song-children label:hover { background:#ffffff0a; }
    #music-song-children label span { overflow-wrap:anywhere; }
    #music-song-children small { color:#9ae3ce; margin-left:auto; font-size:12px; flex:none; }
    #music-song-children footer { border-top:1px solid var(--border); }
    #music-song-children footer div { display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; }
    #music-song-children .btn { min-height:44px; padding:10px 12px; font-size:14px; }
    #song-children-save { flex:1; }
    #playlist-available-list > [hidden], #playlist-add-all-btn[hidden], #playlist-search-clear[hidden], #playlist-search-empty[hidden] { display:none !important; }
    #mplay .music-playlist-columns { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    #mplay .music-playlist-columns > div { min-width:0; }
    #mplay .music-playlist-columns > div > div:first-child { flex-wrap:wrap; gap:8px; }
    #mplay .music-song-search { display:flex; align-items:center; gap:10px; margin:12px 0; padding:0 12px; border:1px solid var(--border-hover); border-radius:10px; background:var(--bg-input); color:#b6b6d2; }
    #mplay .music-song-search:focus-within { border-color:#a78bfa; box-shadow:0 0 0 2px #a78bfa38; }
    #mplay .music-song-search svg { width:18px; height:18px; flex:none; }
    #playlist-available-search { min-width:0; flex:1; padding:0; height:44px; background:transparent; border:0; outline:none; color:var(--text-primary); font:inherit; font-size:16px; }
    #playlist-available-search::placeholder { color:#b6b6d2; }
    #playlist-available-search::-webkit-search-cancel-button { display:none; }
    #playlist-search-clear { border:0; padding:0 4px; min-height:44px; background:transparent; color:#c4b5fd; font-weight:600; cursor:pointer; }
    #playlist-search-empty, #playlist-available-count { color:#b6b6d2 !important; font-size:13px; }
    @media(max-width:820px) {
      #mplay .music-playlist-columns { grid-template-columns:minmax(0,1fr) !important; }
      #mplay .music-playlist-columns > div:last-child { order:-1; }
      #playlist-available-list { max-height:min(48vh,420px); overflow-y:auto; }
      #playlist-available-list .music-playlist-song-row { flex-shrink:0; }
      #playlist-available-list .music-playlist-song-action { min-height:40px; }
    }
  `;
  panel.append(layout);
}

// Check only when a parent views Individual songs or changes children. Source
// videos are cached briefly across children; failed checks stay explicit.
async function musicPlaylistVideos(source) {
  const cached = _playlistVideosCache.get(source.id);
  if (cached && cached.until > Date.now()) return cached.promise;
  const promise = mget(`/api/music/youtube-playlists/${encodeURIComponent(source.id)}/videos`);
  _playlistVideosCache.set(source.id, { promise, until: Date.now() + 5 * 60000 });
  try {
    const videos = await promise;
    if (!Array.isArray(videos)) throw Error('Could not verify playlist songs.');
    return videos;
  } catch (error) {
    _playlistVideosCache.delete(source.id);
    throw error;
  }
}

async function refreshMusicPlaylistAccess(studentId) {
  const request = ++_playlistAccessRequest;
  _playlistAccess = { studentId, status: 'checking', songs: new Map() };
  loadPlaylistAssignView();
  const assigned = new Set(_assignments[studentId] || []);
  const candidates = new Set(_allTracks.filter(track => track.screened && track.active !== 0 && !assigned.has(track.id)).map(track => track.youtube_id).filter(Boolean));
  if (!candidates.size) {
    _playlistAccess = { studentId, status: 'ready', songs: new Map() };
    loadPlaylistAssignView();
    return;
  }
  try {
    const sources = await mget(`/api/music/youtube-playlists/for/${encodeURIComponent(studentId)}`);
    if (!Array.isArray(sources)) throw Error('Could not verify playlist access.');
    const songs = new Map();
    let failed = 0;
    let next = 0;
    // Limit concurrent playlist fetches to avoid a burst of YouTube requests.
    const worker = async () => {
      while (next < sources.length && songs.size < candidates.size) {
        const source = sources[next++];
        try {
          for (const video of await musicPlaylistVideos(source)) {
            if (candidates.has(video.youtube_id) && !songs.has(video.youtube_id)) songs.set(video.youtube_id, source.name || 'a playlist');
          }
        } catch (_) { failed++; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(2, sources.length) }, worker));
    if (request !== _playlistAccessRequest) return;
    _playlistAccess = { studentId, status: failed ? 'partial' : 'ready', songs };
  } catch (_) {
    if (request !== _playlistAccessRequest) return;
    _playlistAccess = { studentId, status: 'error', songs: new Map() };
  }
  loadPlaylistAssignView();
}

// ── Playlists Tab ─────────────────────────────────────
function populateMusicStudents(select) {
  const selected = select.value;
  select.replaceChildren(..._allStudents.map(student => new Option(student.name, student.id)));
  if (_allStudents.some(student => student.id === selected)) select.value = selected;
  if (!_allStudents.length) select.add(new Option('No children available', ''));
}

function playlistNotice(message, retry = false) {
  const search = document.getElementById('playlist-available-search');
  if (search) {
    search.disabled = true;
    document.getElementById('playlist-search-clear').hidden = true;
    document.getElementById('playlist-search-empty').hidden = true;
    document.getElementById('playlist-available-count').textContent = '';
  }
  for (const id of ['playlist-assigned-list', 'playlist-available-list']) {
    const list = document.getElementById(id);
    list.replaceChildren();
    const text = document.createElement('p'); text.textContent = message; text.setAttribute('role', 'status'); list.append(text);
    if (retry) {
      const button = document.createElement('button'); button.className = 'btn btn-secondary'; button.textContent = 'Try again';
      button.addEventListener('click', refreshPlaylistsTab); list.append(button);
    }
  }
}

async function refreshPlaylistsTab() {
  if (_playlistLoading || _musicBatchBusy) return;
  _playlistLoading = true;
  const sel = document.getElementById('playlist-student-sel');
  const addAllBtn = document.getElementById('playlist-add-all-btn');
  const quickAddTrigger = document.getElementById('playlist-quick-add-btn');
  sel.disabled = addAllBtn.disabled = quickAddTrigger.disabled = true;
  playlistNotice('Loading children and playlists…');
  try {
    await initMusicAdmin();
    if (!_allStudents.length) await loadStudents();
    populateMusicStudents(sel);
    const assignments = await mget('/api/music/assignments');
    if (!assignments || Array.isArray(assignments) || typeof assignments !== 'object' || assignments.error) throw Error('Could not load playlists.');
    _assignments = assignments;
    if (!_playlistWired) {
      _playlistWired = true;
      sel.addEventListener('change', () => {
        document.getElementById('quick-add-card').style.display = 'none';
        if (_musicBatch?.mode === 'child') { _musicBatch = null; renderMusicBatch(); }
        void refreshMusicPlaylistAccess(sel.value);
      });
      addAllBtn.addEventListener('click', async () => {
        if (document.getElementById('playlist-available-search').value.trim()) return;
        const sid = sel.value;
        if (!sid) return;
        const access = _playlistAccess;
        if (access?.studentId !== sid || access.status !== 'ready') return;
        const assigned = new Set(_assignments[sid] || []);
        const tracks = _allTracks.filter(t => t.screened && t.active !== 0 && !assigned.has(t.id) && !access.songs.has(t.youtube_id));
        addAllBtn.disabled = sel.disabled = true;
        let failed = 0;
        try {
          for (const track of tracks) {
            try { await mpost('/api/music/assign', { student_id: sid, track_id: track.id }); rememberMusicAssignment(sid, track.id); }
            catch { failed++; }
          }
          window.showToast?.(failed ? (tracks.length - failed) + ' songs added; ' + failed + ' could not be added. Try again to finish.' : 'Screened songs added.', !!failed);
        } finally { sel.disabled = false; loadPlaylistAssignView(); }
      });
      quickAddTrigger.textContent = '+ Add songs directly';
      quickAddTrigger.addEventListener('click', () => {
        const student = _allStudents.find(item => item.id === sel.value);
        if (!student) return;
        document.getElementById('quick-add-child-name').textContent = student.name;
        document.getElementById('quick-add-card').style.display = 'block';
        document.getElementById('quick-add-fields').style.display = 'none';
        document.getElementById('quick-add-yt-url').focus();
      });
      document.getElementById('quick-add-close').addEventListener('click', () => {
        if (_musicBatchBusy) return;
        document.getElementById('quick-add-card').style.display = 'none';
        _musicBatch = null; renderMusicBatch();
      });
      document.getElementById('quick-add-lookup').addEventListener('click', () => {
        try { return prepareMusicBatch('child', parseMusicLinks(document.getElementById('quick-add-yt-url').value)); }
        catch (error) { window.showToast?.(error.message, true); }
      });
    }
    void refreshMusicPlaylistAccess(sel.value);
  } catch (error) { ++_playlistAccessRequest; _playlistAccess = null; playlistNotice(error.message || 'Could not load playlists.', true); }
  finally {
    _playlistLoading = false;
    sel.disabled = !_allStudents.length;
    quickAddTrigger.disabled = !_allStudents.length;
    addAllBtn.disabled = !_allStudents.length || _musicBatchBusy || _playlistAccess?.studentId !== sel.value || _playlistAccess.status !== 'ready' || !_allTracks.some(t => t.screened && t.active !== 0 && !(_assignments[sel.value] || []).includes(t.id) && !_playlistAccess.songs.has(t.youtube_id));
  }
}

function rememberMusicAssignment(studentId, trackId) {
  if (!_assignments[studentId]) _assignments[studentId] = [];
  if (!_assignments[studentId].includes(trackId)) _assignments[studentId].push(trackId);
}

function loadPlaylistAssignView() {
  const sel = document.getElementById('playlist-student-sel');
  const sid = sel.value;
  const assignedList = document.getElementById('playlist-assigned-list');
  const availableList = document.getElementById('playlist-available-list');
  const currentTitle = document.getElementById('playlist-current-title');

  const student = _allStudents.find(s => s.id === sid);
  if (!student) { playlistNotice('Add a child to your family to create their music playlist.'); return; }
  const studentName = musicEscape(student.name);

  const assignedIds = new Set(_assignments[sid] || []);
  const screened = _allTracks.filter(t => t.screened && t.active !== 0);

  const assignedTracks = screened.filter(t => assignedIds.has(t.id));
  const availableTracks = screened.filter(t => !assignedIds.has(t.id));
  const access = _playlistAccess?.studentId === sid ? _playlistAccess : { status: 'checking', songs: new Map() };
  const individuallyAvailable = availableTracks.filter(t => !access.songs.has(t.youtube_id));

  if (currentTitle) currentTitle.textContent = `${student.name}'s individual songs (${assignedTracks.length} song${assignedTracks.length !== 1 ? 's' : ''})`;

  document.getElementById('playlist-add-all-btn').disabled = _musicBatchBusy || access.status !== 'ready' || !individuallyAvailable.length;
  // 1. Render Left Column: Assigned Songs
  if (!assignedTracks.length) {
    assignedList.innerHTML = `
      <div style="text-align:center; padding:30px 14px; color:var(--text-muted); font-size:13px; border:1px dashed rgba(255,255,255,0.08); border-radius:10px;">
        <div style="margin-bottom:8px; display:flex; justify-content:center; color:var(--text-muted); opacity:0.6;"><i data-lucide="music-4" style="width:24px;height:24px;"></i></div>
        No individual songs assigned to ${studentName} yet.<br>Choose <strong>Add song</strong> from the approved library.
      </div>`;
  } else {
    assignedList.innerHTML = assignedTracks.map((t, idx) => {
      const thumb = t.thumbnail_url || `https://img.youtube.com/vi/${t.youtube_id}/mqdefault.jpg`;
      return `
      <div style="display:flex; align-items:center; gap:10px; padding:10px 12px; background:rgba(99,102,241,0.08); border:1px solid rgba(99,102,241,0.2); border-radius:10px;">
        <span style="font-size:12px; color:var(--text-muted); width:18px; text-align:center;">${idx + 1}</span>
        <img src="${musicEscape(thumb)}" style="width:48px; height:36px; object-fit:cover; border-radius:6px; flex-shrink:0;" alt="">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#f1f5f9;">${musicEscape(t.title)}</div>
          <div style="font-size:11px; color:var(--text-muted);">${musicEscape(t.artist || '—')}</div>
        </div>
        <button onclick="toggleAssign('${sid}','${t.id}',true,this)" style="display:flex;align-items:center;padding:5px 12px; border-radius:8px; font-size:12px; font-weight:600; cursor:pointer; flex-shrink:0; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.3); color:#f87171;">
          <i data-lucide="x" style="width:12px;height:12px;margin-right:4px;"></i> Remove
        </button>
        ${chooseChildrenButton(t, true)}
      </div>`;
    }).join('');
  }

  // 2. Render Right Column: Available Library Songs
  if (!availableTracks.length) {
    availableList.innerHTML = `
      <div style="text-align:center; padding:30px 14px; color:var(--text-muted); font-size:13px; border:1px dashed rgba(255,255,255,0.08); border-radius:10px;">
        <div style="margin-bottom:8px; display:flex; justify-content:center; color:var(--text-muted); opacity:0.6;"><i data-lucide="party-popper" style="width:24px;height:24px;"></i></div>
        ${screened.length ? 'All approved library songs are individually assigned to ' + studentName + '.' : 'No screened songs yet. Add songs directly or approve songs in the Library.'}
      </div>`;
  } else {
    availableList.innerHTML = availableTracks.map(t => {
      const thumb = t.thumbnail_url || `https://img.youtube.com/vi/${t.youtube_id}/mqdefault.jpg`;
      const source = access.songs.get(t.youtube_id);
      const checking = access.status === 'checking';
      const uncertain = access.status === 'error' || access.status === 'partial';
      const note = source
        ? `<div style="font-size:11px;color:#a78bfa;">Already available through a playlist: ${musicEscape(source)}</div>`
        : uncertain ? '<div style="font-size:11px;color:#fbbf24;">Could not confirm playlist access</div>' : '';
      const buttonText = source ? 'Also add individually' : uncertain ? 'Add individually' : checking ? 'Checking playlists…' : 'Add song';
      return `
      <div class="music-playlist-song-row" data-song-search="${musicEscape(songSearchText([t.title, t.artist, source].join(' ')))}" style="display:flex; align-items:center; gap:10px; padding:10px 12px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05); border-radius:10px;">
        <img src="${musicEscape(thumb)}" style="width:48px; height:36px; object-fit:cover; border-radius:6px; flex-shrink:0;" alt="">
        <div class="music-playlist-song-info" style="flex:1; min-width:0;">
          <div style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#f1f5f9;">${musicEscape(t.title)}</div>
          <div style="font-size:11px; color:var(--text-muted);">${musicEscape(t.artist || '—')}</div>
          ${note}
        </div>
        <div class="music-song-actions">
        <button class="music-playlist-song-action" data-music-track="${musicEscape(t.id)}" ${checking ? 'disabled' : ''} onclick="toggleAssign('${sid}','${t.id}',false,this)" style="display:flex;align-items:center;padding:5px 12px; border-radius:8px; font-size:12px; font-weight:600; cursor:pointer; flex-shrink:0; background:rgba(52,211,153,0.12); border:1px solid rgba(52,211,153,0.3); color:#34d399;">
          <i data-lucide="plus" style="width:12px;height:12px;margin-right:4px;"></i> ${buttonText}
        </button>
        ${chooseChildrenButton(t)}
        </div>
      </div>`;
    }).join('');
  }

  document.getElementById('playlist-available-search').disabled = false;
  filterApprovedSongs();
  if (window.lucide) { setTimeout(() => window.lucide.createIcons(), 0); }
}

window.toggleAssign = async function(studentId, trackId, isAssigned, btn) {
  btn.disabled = true;
  try {
    if (isAssigned) {
      await mdel(`/api/music/assign/${studentId}/${trackId}`);
      if (_assignments[studentId]) _assignments[studentId] = _assignments[studentId].filter(id => id !== trackId);
    } else {
      await mpost('/api/music/assign', { student_id: studentId, track_id: trackId });
      rememberMusicAssignment(studentId, trackId);
      const child = _allStudents.find(s => s.id === studentId);
      window.showToast?.(child ? `Song added for ${child.name}.` : 'Song added.');
    }
    loadPlaylistAssignView();
  } catch(e) { btn.disabled = false; window.showToast?.(e.message || 'Could not update this playlist. Try again.', true); }
};

// ── Per-Student Settings Tab ─────────────────────────
async function refreshSettingsTab() {
  await initMusicAdmin();
  const sel = document.getElementById('msett-student-sel');
  if (!sel.options.length) {
    _allStudents.forEach(s => {
      const o = document.createElement('option');
      o.value = s.id;
      const avatarTxt = '👤';
      o.textContent = `${avatarTxt} ${s.name}`;
      sel.appendChild(o);
    });
    sel.addEventListener('change', loadStudentMusicSettings);
    document.getElementById('msett-save-btn').addEventListener('click', saveStudentMusicSettings);
  }
  loadStudentMusicSettings();
}

async function loadStudentMusicSettings() {
  const sid = document.getElementById('msett-student-sel').value;
  if (!sid) return;
  try {
    const s = await mget(`/api/music/student-settings/${sid}`);
    document.getElementById('msett-max-min').value         = s.max_daily_minutes ?? MUSIC_DEFAULT_MINUTES;
    document.getElementById('msett-max-vol').value         = s.max_volume        ?? 100;
    document.getElementById('msett-req-completion').checked = !!s.require_completion;
  } catch(e) {}
}

async function saveStudentMusicSettings() {
  const sid = document.getElementById('msett-student-sel').value;
  if (!sid) return;
  const btn = document.getElementById('msett-save-btn');
  btn.disabled = true;
  try {
    await mpost(`/api/music/student-settings/${sid}`, {
      max_daily_minutes: parseInt(document.getElementById('msett-max-min').value),
      max_volume:        parseInt(document.getElementById('msett-max-vol').value),
      require_completion: document.getElementById('msett-req-completion').checked
    }, 'PUT');
    const s = document.getElementById('msett-saved');
    s.style.display = 'inline';
    setTimeout(() => s.style.display = 'none', 2200);
  } catch(e) { alert('Failed to save.'); }
  btn.disabled = false;
}

// ── Song Requests Tab ────────────────────────────────
async function loadMusicRequests() { return window.loadCloudSongRequests?.(); }
async function loadMusicRequestsBadge() { return window.refreshMusicRequestsCount?.(); }

// ── Music Listening History ─────────────────────────
async function refreshMusicHistory() {
  await initMusicAdmin();
  const sel = document.getElementById('mhist-student-sel');
  const curVal = sel.value;
  sel.innerHTML = '';
  _allStudents.forEach(s => {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = `${'👤'} ${s.name}`;
    sel.appendChild(o);
  });
  if (curVal && sel.querySelector(`option[value="${curVal}"]`)) sel.value = curVal;
  if (!sel.dataset.wired) {
    sel.dataset.wired = 'true';
    sel.addEventListener('change', loadMusicHistoryTable);
  }
  loadMusicHistoryTable();
}

async function loadMusicHistoryTable() {
  const sid  = document.getElementById('mhist-student-sel').value;
  const wrap = document.getElementById('mhist-table');
  if (!sid) { wrap.innerHTML = ''; return; }
  wrap.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">Loading…</p>';
  try {
    const data = await mget(`/api/music/listen/${sid}/history`);
    if (!data.length) {
      wrap.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No listening sessions recorded yet.</p>';
      return;
    }
    const total = data.reduce((s, r) => s + r.listened_seconds, 0);
    wrap.innerHTML = `
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">Total last 30 days: <strong style="color:var(--text);">${Math.round(total/60)} minutes</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr style="color:var(--text-muted);border-bottom:1px solid rgba(255,255,255,0.08);">
          <th style="text-align:left;padding:6px 10px;">Date</th>
          <th style="text-align:right;padding:6px 10px;">Minutes</th>
          <th style="padding:6px 10px;min-width:120px;"></th>
        </tr></thead>
        <tbody>
          ${data.map(r => {
            const mins = Math.round(r.listened_seconds / 60);
            const barW = Math.min(100, Math.round((r.listened_seconds / 5400) * 100));
            return `<tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
              <td style="padding:8px 10px;">${r.date}</td>
              <td style="padding:8px 10px;text-align:right;font-weight:600;">${mins}</td>
              <td style="padding:8px 10px;">
                <div style="height:5px;background:rgba(255,255,255,0.08);border-radius:3px;">
                  <div style="height:100%;width:${barW}%;background:linear-gradient(90deg,var(--accent-purple),var(--accent-green));border-radius:3px;"></div>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  } catch(e) { wrap.innerHTML = '<p style="color:var(--text-muted);">Failed to load.</p>'; }
}

// Bulk imports share the existing parent-only track and assignment routes.
// A review captures its audience once; retries never move songs to another child.
function parseMusicLinks(value) {
  const text = String(value || '').replace(/\[[^\]\r\n]*\]\(([^\s)]+)\)/g, '$1');
  if (text.length > 20000) throw Error('Paste up to 50 music links at a time.');
  const tokens = text.split(/[\s,;]+/).filter(token => token && !/^(?:[-*•]|\d+[.)])$/.test(token))
    .map(token => token.replace(/^[<"']+|[>"'.)]+$/g, ''));
  const ids = [], invalid = [], seen = new Set();
  let duplicates = 0;
  for (const token of tokens) {
    let id = /^[A-Za-z0-9_-]{11}$/.test(token) ? token : '';
    if (!id) try {
      const url = new URL(/^https?:\/\//i.test(token) ? token : 'https://' + token);
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && !url.port) {
        if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
        else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) {
          id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
        }
      }
    } catch { /* The invalid entry stays visible for correction. */ }
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) invalid.push(token);
    else if (seen.has(id)) duplicates++;
    else { seen.add(id); ids.push(id); }
  }
  if (ids.length > 50) throw Error('Paste up to 50 different songs at a time. Nothing has been added.');
  return { ids, invalid, duplicates };
}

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
    .music-batch label {display:flex;gap:7px;flex-direction:column;min-width:0}
    .music-batch select,.music-batch input {width:100%;min-width:0;box-sizing:border-box;padding:10px;color:var(--text,#fff);background:var(--bg-input,#111123);border:1px solid #615287;border-radius:8px;font:inherit}
    .music-batch-list {list-style:none;margin:14px 0;padding:0;display:grid;gap:10px;max-height:440px;overflow:auto}
    .music-batch-list li {padding:12px;border:1px solid #514568;border-radius:10px;display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:10px}
    .music-batch-list .music-batch-status {grid-column:1/-1;overflow-wrap:anywhere;font-size:13px}
    .music-batch-list a {color:#b5a3ff}.music-batch-actions {display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
    .music-batch-invalid {overflow-wrap:anywhere;color:#fbbf24}
    #tab-music .music-links-row {flex-wrap:wrap;align-items:flex-start!important}
    @media(max-width:600px){.music-batch{padding:12px}.music-batch-list li{grid-template-columns:minmax(0,1fr)}.music-batch-actions button{width:100%}}
  `;
  document.head.append(style);
  for (const [id, buttonId, mode] of [['music-yt-url', 'music-lookup-btn', 'library'], ['quick-add-yt-url', 'quick-add-lookup', 'child']]) {
    const old = document.getElementById(id);
    const input = document.createElement('textarea');
    input.id = id; input.className = old.className + ' music-links'; input.value = old.value;
    input.placeholder = 'Paste YouTube links or video IDs, one per line (up to 50)';
    input.setAttribute('aria-label', mode === 'child' ? 'Songs for this child' : 'Music links or video IDs');
    old.replaceWith(input); input.parentElement.classList.add('music-links-row');
    const help = document.createElement('p'); help.className = 'settings-hint'; help.textContent = 'Paste a list, review the songs, then approve them together. Ctrl+Enter reviews your links.';
    input.parentElement.after(help);
    const panel = document.createElement('section'); panel.className = 'music-batch'; panel.id = 'music-batch-' + mode; panel.hidden = true;
    panel.setAttribute('aria-label', 'Review music import'); help.after(panel);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); document.getElementById(buttonId).click(); }
    });
    document.getElementById(buttonId).textContent = 'Review links';
  }
}

function setMusicBatchBusy(value) {
  _musicBatchBusy = value;
  for (const id of ['music-yt-url', 'music-lookup-btn', 'quick-add-yt-url', 'quick-add-lookup', 'quick-add-close', 'playlist-student-sel', 'playlist-quick-add-btn', 'playlist-add-all-btn']) {
    const node = document.getElementById(id); if (node) node.disabled = value;
  }
  if (!value) {
    const sid = document.getElementById('playlist-student-sel').value;
    const validChild = _allStudents.some(student => student.id === sid);
    document.getElementById('playlist-student-sel').disabled = !_allStudents.length;
    document.getElementById('playlist-quick-add-btn').disabled = !validChild;
    document.getElementById('playlist-add-all-btn').disabled = !validChild || _playlistAccess?.studentId !== sid || _playlistAccess.status !== 'ready' || !_allTracks.some(track => track.screened && track.active !== 0 && !(_assignments[sid] || []).includes(track.id) && !_playlistAccess.songs.has(track.youtube_id));
  }
  // Prevent switching tabs/children midway through a saved audience.
  document.querySelectorAll('#tab-music [data-stab]').forEach(button => { button.disabled = value; });
}

async function prepareMusicBatch(mode, parsed) {
  if (_musicBatchBusy) return;
  if (!parsed.ids.length && !parsed.invalid.length) return window.showToast?.('Paste a YouTube link or video ID first.', true);
  _musicBatch = null; renderMusicBatch();
  setMusicBatchBusy(true);
  const button = document.getElementById(mode === 'child' ? 'quick-add-lookup' : 'music-lookup-btn');
  button.textContent = 'Reviewing…';
  try {
    await initMusicAdmin();
    const student = mode === 'child' ? _allStudents.find(item => item.id === document.getElementById('playlist-student-sel').value) : null;
    if (mode === 'child' && !student) throw Error('Choose a child first.');
    const tracks = await mget('/api/music/tracks');
    if (!Array.isArray(tracks)) throw Error('Could not load the music library. Try again.');
    _allTracks = tracks;
    const assignments = await mget('/api/music/assignments');
    if (!assignments || Array.isArray(assignments) || typeof assignments !== 'object' || assignments.error) throw Error('Could not load playlists. Try again.');
    _assignments = assignments;
    const entries = new Array(parsed.ids.length); let next = 0;
    await Promise.all(Array.from({ length: Math.min(3, entries.length) }, async () => {
      while (next < entries.length) {
        const index = next++, id = parsed.ids[index], existing = tracks.find(track => track.youtube_id === id);
        let info = null;
        if (!existing) try { info = await musicPlaylistFetch('/api/music/lookup?youtube_id=' + id, { signal: AbortSignal.timeout(8000) }); } catch { /* Manual title entry remains available. */ }
        entries[index] = { youtube_id: id, title: existing?.title || info?.title || '', artist: existing?.artist || info?.author_name || '',
          trackId: existing?.id || '', approved: !!existing?.screened && existing?.active !== 0, state: 'ready', error: '', existing: !!existing, metadataHidden: !existing && !info };
      }
    }));
    _musicBatch = { mode, entries, invalid: parsed.invalid, duplicates: parsed.duplicates,
      audience: student?.id || 'library', audienceName: student?.name || 'Library only', targets: null, saving: false, finished: false };
    document.getElementById('music-preview').style.display = 'none';
    document.getElementById('quick-add-fields').style.display = 'none';
  } catch (error) { window.showToast?.(error.message || 'Could not review these links. Try again.', true); }
  finally { setMusicBatchBusy(false); button.textContent = 'Review links'; renderMusicBatch(); }
}

function renderMusicBatch() {
  for (const mode of ['library', 'child']) {
    const panel = document.getElementById('music-batch-' + mode); if (!panel) continue;
    panel.hidden = !_musicBatch || _musicBatch.mode !== mode;
    if (panel.hidden) { panel.replaceChildren(); continue; }
    const batch = _musicBatch, done = batch.entries.filter(item => item.state === 'added').length;
    const pending = batch.entries.length - done;
    panel.innerHTML = '<h4>' + (batch.finished ? 'Music import results' : 'Review your songs') + '</h4>' +
      '<p role="status" aria-live="polite">' + (batch.finished ? done + ' songs ready · ' + pending + ' remaining' : batch.entries.length + ' songs to review') + ' · ' + batch.duplicates + ' duplicate links skipped</p>' +
      (mode === 'library' ? '<label>Add approved songs to<select id="music-batch-audience"' + (batch.targets || batch.saving ? ' disabled' : '') + '><option value="library">Library only</option><option value="all">Every child’s playlist</option>' + _allStudents.map(student => '<option value="' + musicEscape(student.id) + '">' + musicEscape(student.name) + '’s playlist</option>').join('') + '</select></label>' : '<p><strong>For ' + musicEscape(batch.audienceName) + '’s playlist</strong></p>') +
      '<p>Preview the songs and check their titles. Approving marks them as screened. Existing songs are reused; only the selected playlists change.</p>' +
      '<ol class="music-batch-list">' + batch.entries.map((item, index) => '<li><label>Song title<input data-music-title="' + index + '" maxlength="180" value="' + musicEscape(item.title) + '"' + (batch.saving || item.state === 'added' ? ' disabled' : '') + '></label><label>Artist<input data-music-artist="' + index + '" maxlength="180" value="' + musicEscape(item.artist) + '"' + (batch.saving || item.state === 'added' ? ' disabled' : '') + '></label><div class="music-batch-status"><a href="https://www.youtube.com/watch?v=' + item.youtube_id + '" target="_blank" rel="noopener">Preview song</a> · ' + musicEscape(item.error || (item.state === 'added' ? 'Ready in your selected destination' : item.state === 'saving' ? 'Saving…' : item.metadataHidden ? 'Title unavailable — enter a title before approval' : item.existing ? 'Already in the library' : 'Ready for review')) + '</div></li>').join('') + '</ol>' +
      (batch.invalid.length ? '<div class="music-batch-invalid">These entries need correction:<ul>' + batch.invalid.map(value => '<li>' + musicEscape(value) + '</li>').join('') + '</ul>They will stay in the paste box.</div>' : '') +
      '<div class="music-batch-actions"><button class="btn btn-secondary" id="music-batch-close" type="button">' + (batch.saving ? 'Stop after this song' : batch.finished ? 'Done' : 'Cancel') + '</button>' +
      (pending ? '<button class="btn btn-primary" id="music-batch-save" type="button"' + (batch.saving ? ' disabled' : '') + '>' + (batch.saving ? 'Saving…' : batch.finished ? 'Retry remaining songs' : 'Approve & add ' + pending + ' songs') + '</button>' : '') + '</div>';
    const audience = panel.querySelector('#music-batch-audience');
    if (audience) { audience.value = batch.audience; audience.addEventListener('change', () => { batch.audience = audience.value; }); }
    for (const field of ['title', 'artist']) panel.querySelectorAll('[data-music-' + field + ']').forEach(input => input.addEventListener('input', () => { batch.entries[Number(input.dataset[field === 'title' ? 'musicTitle' : 'musicArtist'])][field] = input.value; }));
    panel.querySelector('#music-batch-close').addEventListener('click', event => {
      if (batch.saving) { batch.stop = true; event.target.disabled = true; event.target.textContent = 'Finishing current song…'; }
      else { _musicBatch = null; renderMusicBatch(); }
    });
    panel.querySelector('#music-batch-save')?.addEventListener('click', saveMusicBatch);
  }
}

async function saveMusicBatch() {
  const batch = _musicBatch;
  if (!batch || _musicBatchBusy) return;
  if (batch.entries.some(item => item.state !== 'added' && !item.title.trim())) return window.showToast?.('Enter a title for each song before approving.', true);
  if (!batch.targets) {
    batch.targets = batch.audience === 'library' ? [] : batch.audience === 'all' ? _allStudents.map(student => student.id) : [batch.audience];
    if (batch.audience !== 'library' && (!batch.targets.length || batch.targets.some(id => !_allStudents.some(student => student.id === id)))) { batch.targets = null; return window.showToast?.('Choose an available child first.', true); }
  }
  setMusicBatchBusy(true); batch.saving = true; batch.stop = false;
  try {
    for (const item of batch.entries) {
      if (batch.stop) break;
      if (item.state === 'added') continue;
      item.state = 'saving'; item.error = ''; renderMusicBatch();
      try {
        if (!item.approved) {
          const result = await mpost('/api/music/tracks', { youtube_id: item.youtube_id, title: item.title.trim(), artist: item.artist.trim(), screened: true });
          if (!result.id || result.success === false) throw Error('No confirmation received. Retry this song.');
          item.trackId = result.id; item.approved = true;
        }
        // Parent edits to existing metadata use the same verified track identity.
        const old = _allTracks.find(track => track.id === item.trackId);
        if (old && (old.title !== item.title.trim() || (old.artist || '') !== item.artist.trim())) {
          await mpost('/api/music/tracks/' + encodeURIComponent(item.trackId), { title: item.title.trim(), artist: item.artist.trim() }, 'PATCH');
          old.title = item.title.trim(); old.artist = item.artist.trim();
        }
        for (const studentId of batch.targets) {
          if ((_assignments[studentId] || []).includes(item.trackId)) continue;
          await mpost('/api/music/assign', { student_id: studentId, track_id: item.trackId });
          rememberMusicAssignment(studentId, item.trackId);
        }
        item.state = 'added';
      } catch (error) {
        item.state = 'failed'; item.error = error.name === 'TimeoutError' || error.name === 'AbortError' ? 'No confirmation received. Retry safely to finish this song.' : error.message;
      }
    }
    batch.finished = true;
    document.getElementById(batch.mode === 'child' ? 'quick-add-yt-url' : 'music-yt-url').value = [...batch.entries.filter(item => item.state !== 'added').map(item => item.youtube_id), ...batch.invalid].join('\n');
    await loadMusicTracks();
    if (document.getElementById('playlist-student-sel').value) loadPlaylistAssignView();
  } catch (error) { window.showToast?.('Songs were saved, but the library could not refresh. Open the tab again to refresh.', true); }
  finally { batch.saving = false; setMusicBatchBusy(false); renderMusicBatch(); }
}

export { initMusicAdmin };
