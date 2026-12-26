import { mediaFetch as fetch } from './cloud-media-transport.js';
import { createVideoPlaylists } from './media-video-playlists.js';
import { createVideoSources } from './media-video-sources.js';
import { createVideoReports } from './media-video-reports.js';
import { setupVideoImport } from './media-video-import.js?v=20261221-batch-children';
import { parseLearningVideoLinks } from './media-learning-videos.js';
const API = '/api';
const logger = console;

import { bindMediaTitles, createMediaRecipients, createSourcePicker } from './media-children.js?v=20261221-audio-children';

const VIDEO_DEFAULT_MINUTES = window.BODEE_MEDIA_DEFAULTS.video.dailyMinutes;

// ─────────────────────────────────────────────
//  UTILITIES
// ─────────────────────────────────────────────
function apiKey() { return window._adminApiKey || ''; }
function authHeaders() { return { 'x-kiosk-key': apiKey(), 'Content-Type': 'application/json' }; }

function escapeHtml(value) {
  const element = document.createElement('div');
  element.textContent = String(value ?? '');
  return element.innerHTML;
}

function extractChannelId(input) {
  input = input.trim();
  // UC... format channel ID
  const direct = input.match(/^(UC[A-Za-z0-9_-]{22})$/);
  if (direct) return direct[1];
  // youtube.com/channel/UCxxxxxxx
  const fromUrl = input.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/);
  if (fromUrl) return fromUrl[1];
  return null;
}

function fmtMin(s) {
  const m = Math.round(s / 60);
  return m + ' min';
}

// Shared students list (loaded once)
let _students = [];
let studentLoad, videoRecipients, libraryLoad;
const videoSources = createSourcePicker(() => _students, (path, body) => videoJson(path, body));
const videoApi = { API, fetch, logger, apiKey, authHeaders, escapeHtml };
const videoCatalog = createVideoSources({ ...videoApi, videoSources, videoJson, extractChannelId });
const { setupVideoChannels, loadVideoChannels, loadApprovedChannels, loadYouTubePlaylists } = videoCatalog;
export const { refreshVideoFlagBadge, loadVideoFlags } =
  createVideoReports({ ...videoApi, loadApprovedChannels, loadYouTubePlaylists });

const playlists = createVideoPlaylists({
  ...videoApi, videoSources, videoJson, bindMediaTitles, getStudents: () => _students,
});
const { setupVideoPlaylists, populateVideoStudentSelects, renderVideoPlaylistTab, bindVideoTitles } = playlists;

export function loadVideoRecipients() {
  return studentLoad ??= loadStudents().finally(() => { studentLoad = null; });
}

async function loadStudents() {
  try {
    const res = await fetch(`${API}/students`, { headers: { 'x-kiosk-key': apiKey() } });
    const data = await res.json();
    _students = res.ok && Array.isArray(data) ? data : [];
  } catch(e) { _students = []; }
  videoSources.refreshForms();
  videoRecipients?.refresh(_students);
  return _students;
}

// ─────────────────────────────────────────────
//  SETUP ENTRY POINT
// ─────────────────────────────────────────────
export function setupVideoTab() {
  setupVideoLibrary();
  setupVideoChannels();
  setupVideoPlaylists();
  setupVideoStudentSettings();
  setupVideoHistory();
  setupVideoSubNav();

  window._refreshVideoPlaylists = () => {
    if (document.getElementById('vplay')?.style.display !== 'none') {
      renderVideoPlaylistTab();
    }
  };
  window._refreshVideoFlags = loadVideoFlags;
}

export function loadVideoTab() {
  videoSources.reset();
  loadVideoFlags();
  loadVideoSettings();
  loadVideoChannels();
  return Promise.all([loadVideoRecipients(), loadVideoLibrary()]).then(([, videos]) => {
    populateVideoStudentSelects();
    if (document.querySelector('.video-stab.active-stab')?.dataset.vstab === 'vplay') return renderVideoPlaylistTab(videos);
  });
}

// ─────────────────────────────────────────────
//  SUB-NAV
// ─────────────────────────────────────────────
function setupVideoSubNav() {
  document.querySelectorAll('.video-stab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.video-stab').forEach(b => b.classList.remove('active-stab'));
      document.querySelectorAll('.video-stab-body').forEach(b => b.style.display = 'none');
      btn.classList.add('active-stab');
      const id = btn.dataset.vstab;
      const body = document.getElementById(id);
      if (body) body.style.display = 'block';

      if (id === 'vplay')  renderVideoPlaylistTab();
      if (id === 'vsett')  loadVideoStudentSettingsForm();
      if (id === 'vhist')  loadVideoHistory();
    });
  });
}

// ─────────────────────────────────────────────
//  GLOBAL SETTINGS
// ─────────────────────────────────────────────
async function loadVideoSettings() {
  try {
    const res = await fetch(`${API}/video/settings`, { headers: { 'x-kiosk-key': apiKey() } });
    const s = await res.json();
    const startEl = document.getElementById('video-start-time');
    const endEl   = document.getElementById('video-end-time');
    const enEl    = document.getElementById('video-enabled');
    if (startEl) startEl.value = s.video_start_time || '13:00';
    if (endEl)   endEl.value   = s.video_end_time   || '21:00';
    if (enEl)    enEl.checked  = !!s.video_enabled;
    updateHoursSummary();
  } catch(e) { logger.warn('video', 'Failed to load video settings', e); }
}

function setupVideoLibrary() {
  const saveBtn = document.getElementById('save-video-settings-btn');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const body = {
        video_enabled:    document.getElementById('video-enabled')?.checked,
        video_start_time: document.getElementById('video-start-time')?.value,
        video_end_time:   document.getElementById('video-end-time')?.value
      };
      if(saveBtn.disabled)return;
      const savedEl=document.getElementById('video-settings-saved');if(savedEl)savedEl.style.display='none';
      saveBtn.disabled=true;
      try {
        const response=await fetch(API+'/video/settings',{method:'PATCH',headers:authHeaders(),body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||result.error)throw new Error(result.error||'Video hours could not be saved.');
        updateHoursSummary();
        if(savedEl){savedEl.style.display='inline';setTimeout(()=>savedEl.style.display='none',2500);}
      }catch(error){window.showToast?.(error.message+' Your edits are still here. Choose Save to retry.',true);}
      finally{saveBtn.disabled=false;}
    });
  }

  if (document.getElementById('video-yt-url')) {
    videoRecipients = createMediaRecipients(document.getElementById('video-global-input'), 'video');
    setupVideoImport({ parse: parseLearningVideoLinks, lookup: lookupVideo, request: videoJson,
      recipients: videoRecipients, refresh: loadVideoLibrary,
      students: () => studentLoad || (_students.length ? _students : loadVideoRecipients()) });
  }
}

function updateHoursSummary() {
  const label = document.getElementById('video-hours-summary');
  if (!label) return;
  const time = id => {
    const value = document.getElementById(id).valueAsDate;
    return value?.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit', timeZone:'UTC'}) || '';
  };
  label.textContent = document.getElementById('video-enabled').checked
    ? time('video-start-time') + ' – ' + time('video-end-time') : 'Videos off';
}

async function lookupVideo(ytId) {
  // The phone shortcut skips the library. Only check it when reviewing a link.
  const videos = await (libraryLoad || videoJson('videos'));
  if (!Array.isArray(videos)) throw Error('Could not check your library. Please try again.');
  const existing = videos.find(video => video.youtube_id === ytId);
  if (existing) {
    if (existing.is_global && existing.screened && existing.active) {
      throw Error('This video is already available to all current and future children.');
    }
    // Re-screening a video can restore older grants. Never do that implicitly.
    if (!existing.screened || !existing.active) {
      const grants = await videoJson('assignments');
      if (existing.is_global || Object.values(grants).some(ids => ids.includes(existing.id))) {
        throw Error('This video has earlier sharing settings. Review them in the library before restoring access.');
      }
    }
    return { title:existing.title, channel:existing.channel, existing };
  }
  try {
    const response = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${ytId}`, { signal: AbortSignal.timeout(8000) });
    if (response.ok) {
      const data = await response.json();
      if (!data.error) return { title:data.title, channel:data.author_name };
    }
  } catch { /* A parent can enter a title even without public metadata. */ }
  return {};
}

// ─────────────────────────────────────────────
//  MASTER LIBRARY
// ─────────────────────────────────────────────
async function loadVideoLibrary() {
  const pending = libraryLoad = videoJson('videos');
  try {
    const videos = await pending;
    if (!Array.isArray(videos)) throw Error('Video library unavailable');
    if (pending === libraryLoad) renderVideoLibrary(videos);
    return videos;
  } catch(e) {
    if (pending === libraryLoad) libraryLoad = null;
    logger.warn('video', 'Failed to load video library', e);
  }
}

function renderVideoLibrary(videos) {
  playlists.invalidateAssignments();
  const list = document.getElementById('video-track-list');
  const countLabel = document.getElementById('video-count-label');
  if (!list) return;
  if (countLabel) countLabel.textContent = `${videos.length} video${videos.length !== 1 ? 's' : ''} in library`;

  if (!videos.length) {
    list.innerHTML = '<p style="color:var(--text-muted); font-size:14px; padding:12px 0;">No videos yet. Add one above.</p>';
    bindVideoTitles(list, [], 'library');
    return;
  }

  list.innerHTML = videos.map((v, index) => `
    <div data-title-index="${index}" style="display:flex; align-items:center; gap:12px; padding:12px; background:rgba(255,255,255,0.03); border:1px solid ${v.is_global ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.07)'}; border-radius:10px; position:relative;">
      ${v.is_global ? '<div style="position:absolute;top:8px;right:8px;background:rgba(99,102,241,0.15);border:1px solid rgba(99,102,241,0.35);color:#818cf8;border-radius:20px;font-size:10px;padding:2px 8px;font-weight:600;">🌐 Global</div>' : ''}
      <img src="${v.thumbnail_url || `https://img.youtube.com/vi/${v.youtube_id}/default.jpg`}"
           style="width:72px; height:54px; object-fit:cover; border-radius:6px; flex-shrink:0;"
           onerror="this.src='https://img.youtube.com/vi/${v.youtube_id}/default.jpg'">
      <div style="flex:1; min-width:0;">
        <div style="font-weight:700; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(v.title)}</div>
        <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${escapeHtml(v.channel || '')}${v.youtube_id ? ` &bull; <code style="font-size:10px;">${escapeHtml(v.youtube_id)}</code>` : ''}</div>
        <div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:6px;">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; color:${v.screened ? '#34d399' : 'var(--text-muted)'};">
            <input type="checkbox" ${v.screened ? 'checked' : ''} onchange="window._videoToggleScreened('${v.id}', this.checked)"
                   style="width:13px;height:13px;cursor:pointer;">
            ${v.screened ? 'Approved' : 'Approve after preview'}
          </label>
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:12px; color:${v.is_global ? '#818cf8' : 'var(--text-muted)'};">
            <input type="checkbox" ${v.is_global ? 'checked' : ''} onchange="window._videoToggleGlobal('${v.id}', this.checked)"
                   style="width:13px;height:13px;cursor:pointer;">
            All current and future children
          </label>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px; align-items:flex-end; flex-shrink:0; ${v.is_global ? 'margin-right:60px;' : ''}">
        <a href="https://www.youtube.com/watch?v=${v.youtube_id}" target="_blank" rel="noopener"
           style="font-size:11px; color:#a78bfa; text-decoration:none; display:flex; align-items:center; gap:4px;">
          <i data-lucide="external-link" style="width:12px;height:12px;"></i> Preview
        </a>
        <button onclick="window._videoDelete('${v.id}')"
          style="font-size:11px; padding:3px 9px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.25); color:#f87171; border-radius:6px; cursor:pointer;">
          🗑️ Delete
        </button>
      </div>
    </div>
  `).join('');

  bindVideoTitles(list, videos, 'library');
}

window._videoToggleScreened = async (id, screened) => {
  await fetch(`${API}/video/videos/${id}`, {
    method: 'PATCH', headers: authHeaders(),
    body: JSON.stringify({ screened })
  });
  loadVideoLibrary();
};

window._videoToggleGlobal = async (id, is_global) => {
  await fetch(`${API}/video/videos/${id}`, {
    method: 'PATCH', headers: authHeaders(),
    body: JSON.stringify({ is_global })
  });
  loadVideoLibrary();
  if (window.showToast) window.showToast(is_global ? '🌐 Video is now in ALL students\' playlists!' : '📋 Video is now per-student only.');
};

window._videoDelete = async (id, title) => {
  if (!confirm(`Delete "${title}" from the video library?\n\nThis will also remove it from all student playlists.`)) return;
  await fetch(`${API}/video/videos/${id}`, { method: 'DELETE', headers: authHeaders() });
  loadVideoLibrary();
  if (window.showToast) window.showToast('🗑️ Video removed from library.');
};


async function videoJson(path, body) {
  const response = await fetch(`${API}/video/${path}`, {
    headers: authHeaders(),
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {})
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not update the video library. Try again.');
  return data;
}

// ─────────────────────────────────────────────
//  PER-STUDENT SETTINGS
// ─────────────────────────────────────────────
function setupVideoStudentSettings() {
  const sel = document.getElementById('vsett-student-sel');
  if (sel) sel.addEventListener('change', loadVideoStudentSettingsForm);

  document.getElementById('vsett-save-btn')?.addEventListener('click', saveVideoStudentSettings);

  // Override Today button
  document.getElementById('vsett-override-btn')?.addEventListener('click', toggleOverrideToday);
  document.getElementById('vsett-override-all-btn')?.addEventListener('click', overrideAllToday);
}

let videoSettingsLoadSequence=0;
async function loadVideoStudentSettingsForm() {
  const sel=document.getElementById('vsett-student-sel');if(!sel?.value)return;
  const child=sel.value,sequence=++videoSettingsLoadSequence;
  const maxEl=document.getElementById('vsett-max-min'),reqEl=document.getElementById('vsett-req-completion'),button=document.getElementById('vsett-save-btn');
  for(const node of [maxEl,reqEl,button])if(node)node.disabled=true;
  if(button){button.dataset.loadFailed='';button.textContent='Loading…';}
  const saved=document.getElementById('vsett-saved');if(saved)saved.style.display='none';
  try {
    const response=await fetch(API+'/video/student-settings/'+child,{headers:{'x-kiosk-key':apiKey()},signal:AbortSignal.timeout(20000)});
    const settings=await response.json();
    if(sequence!==videoSettingsLoadSequence||sel.value!==child)return;
    if(!response.ok||settings.error)throw new Error(settings.error||'Could not load these settings.');
    if(maxEl)maxEl.value=settings.max_daily_minutes??VIDEO_DEFAULT_MINUTES;
    if(reqEl)reqEl.checked=!!settings.require_completion;
    renderOverrideState(settings.override_date);
    for(const node of [maxEl,reqEl,button])if(node)node.disabled=false;
    if(button)button.textContent='Save Settings';
  } catch(error) {
    if(sequence!==videoSettingsLoadSequence||sel.value!==child)return;
    if(button){button.disabled=false;button.dataset.loadFailed='true';button.textContent='Retry loading settings';}
    window.showToast?.('Could not load this child’s video settings. Choose Retry loading settings.',true);
    logger.warn('video','Failed to load student video settings',error);
  }
}

function renderOverrideState(overrideDate) {
  const _now = new Date();
  const today = `${_now.getFullYear()}-${String(_now.getMonth()+1).padStart(2,'0')}-${String(_now.getDate()).padStart(2,'0')}`;
  const isOverridden = overrideDate === today;
  const btn = document.getElementById('vsett-override-btn');
  const badge = document.getElementById('vsett-override-badge');
  if (btn) {
    btn.style.background = isOverridden ? 'rgba(251,191,36,0.15)' : 'rgba(52,211,153,0.1)';
    btn.style.borderColor = isOverridden ? 'rgba(251,191,36,0.3)' : 'rgba(52,211,153,0.2)';
    btn.style.color = isOverridden ? '#fbbf24' : '#34d399';
    btn.innerHTML = isOverridden
      ? '<i data-lucide="lock-open" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlock Active — Click to Re-Lock'
      : '<i data-lucide="unlock" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlock Videos for Today';
    if (window.lucide) lucide.createIcons({ el: btn });
  }
  if (badge) {
    badge.style.display = isOverridden ? 'inline-flex' : 'none';
    badge.textContent = '🟡 School requirement bypassed today';
  }
}

async function toggleOverrideToday() {
  const sel = document.getElementById('vsett-student-sel');
  if (!sel || !sel.value) return;
  try {
    const res = await fetch(`${API}/video/student-settings/${sel.value}/override-today`, {
      method: 'POST', headers: authHeaders()
    });
    const data = await res.json();
    renderOverrideState(data.override_date);
    const student = _students.find(s => s.id === sel.value);
    const name = student ? student.name : 'Student';
    if (window.showToast) window.showToast(data.overridden
      ? `🟡 ${name} can now watch videos without finishing school today!`
      : `🔒 ${name}'s video access is back to normal.`);
  } catch(e) { logger.warn('video', 'Failed to toggle override', e); }
}

async function overrideAllToday() {
  const btn = document.getElementById('vsett-override-all-btn');
  if (!btn) return;
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<i data-lucide="loader" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlocking All...';
  btn.disabled = true;
  if (window.lucide) lucide.createIcons({ el: btn });
  
  const _now = new Date();
  const today = `${_now.getFullYear()}-${String(_now.getMonth()+1).padStart(2,'0')}-${String(_now.getDate()).padStart(2,'0')}`;
  
  let successCount = 0;
  for (const s of (_students || [])) {
    try {
      // Get current state
      const res = await fetch(`${API}/video/student-settings/${s.id}`, { headers: { 'x-kiosk-key': apiKey() } });
      const current = await res.json();
      
      // If they are not currently overridden for today, toggle them (which unlocks them)
      if (current.override_date !== today) {
        const tRes = await fetch(`${API}/video/student-settings/${s.id}/override-today`, {
          method: 'POST', headers: authHeaders()
        });
        if (tRes.ok) successCount++;
      } else {
        // They were already unlocked today
        successCount++;
      }
    } catch(e) { logger.warn('video', 'Failed to override student ' + s.id, e); }
  }
  
  btn.innerHTML = originalHtml;
  btn.disabled = false;
  if (window.lucide) lucide.createIcons({ el: btn });
  if (window.showToast) window.showToast(`✅ Unlocked videos for all ${successCount} students today!`);
  
  // Refresh UI for the currently selected student
  loadVideoStudentSettingsForm();
}

async function saveVideoStudentSettings() {
  const sel = document.getElementById('vsett-student-sel');
  const button = document.getElementById('vsett-save-btn');
  if (!sel?.value || button?.disabled) return;
  if(button?.dataset.loadFailed==='true'){await loadVideoStudentSettingsForm();return;}
  const studentId = sel.value;
  const minutes = Number(document.getElementById('vsett-max-min')?.value);
  const savedEl = document.getElementById('vsett-saved');
  if (savedEl) savedEl.style.display = 'none';
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
    window.showToast?.('Choose a whole number from 5 to 480 minutes.', true); return;
  }
  const original = button?.textContent;
  if (button) { button.disabled = true; button.textContent = 'Saving…'; }
  sel.disabled = true;
  const fields=['vsett-max-min','vsett-req-completion'].map(id=>document.getElementById(id));
  fields.forEach(node=>{if(node)node.disabled=true;});
  try {
    const response = await fetch(API + '/video/student-settings/' + studentId, {
      method: 'PUT', headers: authHeaders(), signal: AbortSignal.timeout(20000),
      body: JSON.stringify({max_daily_minutes: minutes, require_completion: document.getElementById('vsett-req-completion')?.checked ?? true})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) throw new Error(result.error || 'Your settings could not be saved.');
    if (savedEl) { savedEl.style.display = 'inline'; setTimeout(() => savedEl.style.display = 'none', 2500); }
    window.showToast?.('Video settings saved.');
  } catch (error) {
    window.showToast?.((error.name === 'TimeoutError' ? 'The connection timed out.' : error.message) + ' Your edits are still here. Choose Save to retry.', true);
  } finally {
    fields.forEach(node=>{if(node)node.disabled=false;});
    sel.disabled = false; if (button) { button.disabled = false; button.textContent = original; }
  }
}
// ─────────────────────────────────────────────
//  WATCH HISTORY
// ─────────────────────────────────────────────
function setupVideoHistory() {
  const sel = document.getElementById('vhist-student-sel');
  if (sel) sel.addEventListener('change', loadVideoHistory);
}

async function loadVideoHistory() {
  const sel = document.getElementById('vhist-student-sel');
  if (!sel || !sel.value) return;
  const table = document.getElementById('vhist-table');
  if (!table) return;
  try {
    const res = await fetch(`${API}/video/watch/${sel.value}/history`, { headers: authHeaders() });
    const rows = await res.json();
    if (!rows.length) {
      table.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No watch history yet.</p>';
      return;
    }
    table.innerHTML = `
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="border-bottom:1px solid rgba(255,255,255,0.08); color:var(--text-muted); font-size:11px; text-transform:uppercase; letter-spacing:0.08em;">
            <th style="text-align:left;padding:6px 0;">Date</th>
            <th style="text-align:right;padding:6px 0;">Watch Time</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
              <td style="padding:8px 0; color:var(--text-primary);">${r.date}</td>
              <td style="padding:8px 0; text-align:right; color:#a78bfa; font-weight:600;">${fmtMin(r.watched_seconds)}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  } catch(e) {
    if (table) table.innerHTML = '<p style="color:var(--text-muted);">Error loading history.</p>';
  }
}
