import { mediaFetch as fetch } from './cloud-media-transport.js';
/* global AbortSignal, URL, Option */
let musicRecipients, musicSources, songRecipients, musicImport, musicAssignments;
let _musicInited = false;
let _musicReady = null;
const musicLibrary = { tracks: [], students: [], assignments: {}, playlistAccess: null };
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

  if (btn.dataset.stab === 'mplay') void openChildPlaylists();
  if (btn.dataset.stab === 'mytplay') {
    void initMusicAdmin().then(() => musicSources.refreshMusicYoutubePlaylists())
      .catch(error => window.showToast?.(error.message, true));
  }
  if (btn.dataset.stab === 'msett') void refreshSettingsTab().catch(error => window.showToast?.(error.message, true));
  if (btn.dataset.stab === 'mreq')   loadMusicRequests();
  if (btn.dataset.stab === 'mhist') void refreshMusicHistory().catch(error => window.showToast?.(error.message, true));
});

// ── Init ─────────────────────────────────────────────
async function openChildPlaylists() {
  try {
    if (!musicAssignments) await initMusicAdmin();
    await musicAssignments.refreshPlaylistsTab();
  } catch (error) {
    // The modules can be ready while the first roster request fails.
    if (musicAssignments) musicAssignments.playlistNotice(error.message, true);
    else window.showToast?.(error.message, true);
  }
}

async function initMusicAdmin() {
  if (_musicReady) return _musicReady;
  _musicReady = initializeMusicAdmin().catch(error => { _musicReady = null; throw error; });
  return _musicReady;
}
async function initializeMusicAdmin() {
  if (!_musicInited) {
    const [recipients, { createMusicImport }, { createMusicPlaylists }, { createMusicAssignments }] = await Promise.all([
      import('./media-children.js?v=20261221-audio-children'),
      import('./media-music-import.js'),
      import('./media-music-sources.js'),
      import('./media-music-assignments.js'),
    ]);
    musicRecipients = recipients;
    const tools = { musicRecipients, musicLibrary, mget, mpost, musicEscape, musicPlaylistFetch };
    musicSources = createMusicPlaylists({ ...tools, playlistVideosCache: _playlistVideosCache });
    musicImport = createMusicImport({
      ...tools, initMusicAdmin, loadMusicTracks, rememberMusicAssignment,
      loadPlaylistAssignView: () => musicAssignments.loadPlaylistAssignView(),
    });
    musicAssignments = createMusicAssignments({
      ...tools, musicImport, mdel, initMusicAdmin, loadStudents, rememberMusicAssignment,
      playlistVideosCache: _playlistVideosCache,
    });
    _musicInited = true;
    wireLibraryButtons();
    musicSources.wireMusicYoutubePlaylistButtons();
    musicImport.wireMusicBulkImport();
    songRecipients = musicRecipients.wireTitleRecipients({
      kind:'song', roster:() => musicLibrary.students,
      ids:{input:'music-yt-url', lookup:'music-lookup-btn', preview:'music-preview', title:'music-title-input',
        creator:'music-artist-input', code:'music-video-id', approved:'music-screened-input',
        global:'music-all-students-input', add:'music-add-btn', cancel:'music-cancel-btn'},
      create(data, artist, global, ids) {
        const existing = musicLibrary.tracks.find(track => track.youtube_id === data.youtube_id);
        if (existing) {
          if (!existing.screened || !existing.active) throw Error('Review the existing song in the library before restoring access.');
          if (!ids.length) throw Error('Already in your library. Choose children to share it.');
          return {success:true, id:existing.id};
        }
        return mpost('/api/music/tracks', {...data, artist});
      },
      async assign(track_id, student_ids) {
        const grant = await mpost('/api/music/assign-many', {track_id, student_ids});
        if (grant.success && grant.studentCount === student_ids.length) {
          for (const id of student_ids) {
            const tracks = musicLibrary.assignments[id] ??= [];
            if (!tracks.includes(track_id)) tracks.push(track_id);
          }
        }
        return grant;
      },
      refresh:loadMusicTracks
    });
    musicAssignments.clarifyMusicLibraryViews();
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
  musicAssignments.populateMusicStudents(document.getElementById('music-ypl-student'));
  loadMusicRequestsBadge();
}

async function loadStudents() {
  try {
    const students = await mget('/api/students');
    if (!Array.isArray(students)) throw Error('Could not load your children.');
    musicLibrary.students = students;
    musicSources.refreshForms();
    songRecipients.refresh();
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
    try { parsed = musicImport.parseMusicLinks(raw); } catch (error) { return window.showToast?.(error.message, true); }
    const batch = parsed.ids.length !== 1 || !!parsed.duplicates || !!parsed.invalid.length;
    if (!songRecipients.start(batch)) return;
    if (batch) return musicImport.prepareMusicBatch('library', parsed);
    musicImport.clear();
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
    if (raw === document.getElementById('music-yt-url').value) songRecipients.show();
    btn.disabled = false; btn.textContent = 'Review links';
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
    musicLibrary.tracks = tracks;
    label.textContent = `${musicLibrary.tracks.length} song${musicLibrary.tracks.length !== 1 ? 's' : ''} in library`;
    if (!musicLibrary.tracks.length) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No songs yet — add the first one above.</p>';
      return;
    }
    list.innerHTML = musicLibrary.tracks.map((t, i) => {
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
  const title = musicLibrary.tracks.find(track => track.id === id)?.title || 'this song';
  if (!confirm(`Remove "${title}" from the library? It will also be removed from all student playlists.`)) return;
  btn.disabled = true;
  await mdel(`/api/music/tracks/${id}`);
  await loadMusicTracks();
};

function rememberMusicAssignment(studentId, trackId) {
  if (!musicLibrary.assignments[studentId]) musicLibrary.assignments[studentId] = [];
  if (!musicLibrary.assignments[studentId].includes(trackId)) musicLibrary.assignments[studentId].push(trackId);
}

// ── Per-Student Settings Tab ─────────────────────────
async function refreshSettingsTab() {
  await initMusicAdmin();
  const sel = document.getElementById('msett-student-sel');
  if (!sel.options.length) {
    musicLibrary.students.forEach(s => {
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
  musicLibrary.students.forEach(s => {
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

export { initMusicAdmin };
