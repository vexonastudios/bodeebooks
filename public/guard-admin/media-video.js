import { mediaFetch as fetch } from './cloud-media-transport.js';
import { createVideoStudentSettings } from './media-video-student-settings.js';
import { createVideoPlaylists } from './media-video-playlists.js';
import { createVideoSources } from './media-video-sources.js';
import { createVideoReports } from './media-video-reports.js';
import { setupVideoImport } from './media-video-import.js?v=20261221-batch-children';
import { parseLearningVideoLinks } from './media-learning-videos.js';
const API = '/api';
const logger = console;

import { bindMediaTitles, createMediaRecipients, createSourcePicker } from './media-children.js?v=20261221-audio-children';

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
const { setupVideoStudentSettings, loadVideoStudentSettingsForm } = createVideoStudentSettings({
  ...videoApi, getStudents: () => _students,
});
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
  const tabs = [...document.querySelectorAll('#tab-videos .video-stab')];
  if (!tabs.length) return;

  // Keep the same section handlers for the mobile menu and desktop buttons.
  const nav = tabs[0].parentElement;
  nav.classList.add('video-section-nav');
  const label = document.createElement('label');
  label.className = 'video-section-picker';
  const caption = document.createElement('span');
  caption.textContent = 'View';
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'View video section');
  for (const tab of tabs) {
    const option = document.createElement('option');
    option.value = tab.dataset.vstab;
    option.textContent = tab.textContent.trim();
    option.selected = tab.classList.contains('active-stab');
    picker.append(option);
  }
  picker.addEventListener('change', () => tabs.find(tab => tab.dataset.vstab === picker.value)?.click());
  label.append(caption, picker);
  nav.append(label);

  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(b => b.classList.remove('active-stab'));
      document.querySelectorAll('.video-stab-body').forEach(b => b.style.display = 'none');
      btn.classList.add('active-stab');
      const id = btn.dataset.vstab;
      picker.value = id;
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
