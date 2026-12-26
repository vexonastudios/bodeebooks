import { mediaFetch as fetch } from './cloud-media-transport.js';
import { createAudiobookShelves } from './media-audiobook-shelves.js';
import { renderAudiobookShell } from './media-audiobook-shell.js';
import { createAudiobookSources } from './media-audiobook-sources.js';
const API = '/api';
const logger = console;

import { bindMediaTitles, createSourcePicker, wireTitleRecipients } from './media-children.js?v=20261221-audio-children';

const AUDIOBOOK_API = `${API}/audiobooks`;
const AUDIOBOOK_DEFAULT_MINUTES = window.BODEE_MEDIA_DEFAULTS.audiobook.dailyMinutes;

let initialized = false;
let bookRecipients;
let studentSettingsReady = '';
let studentSettingsEpoch = 0;
let studentSettingsSaving = false;
let globalSettingsReady = false;
let globalSettingsSaving = false;
let students = [];
let items = [];
const bookSources = createSourcePicker(() => students, (path, body) =>
  jsonFetch(`${AUDIOBOOK_API}/${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}));

function apiKey() { return window._adminApiKey || ''; }
function headers() { return { 'Content-Type': 'application/json', 'x-kiosk-key': apiKey() }; }
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
function extractYouTubeId(input) {
  const value = String(input || '').trim();
  const match = value.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
  if (match) return match[1];
  return /^[A-Za-z0-9_-]{11}$/.test(value) ? value : null;
}
function extractYouTubeChannelId(input) {
  const value = String(input || '').trim();
  if (/^UC[A-Za-z0-9_-]{22}$/.test(value)) return value;
  return value.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/i)?.[1] || null;
}
function formatDuration(seconds) {
  const totalMinutes = Math.round((Number(seconds) || 0) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes} min`;
}
async function jsonFetch(url, options = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    ...options,
    headers: { ...headers(), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
function toast(message, isError = false) {
  window.showToast?.(message, isError);
}

const bookCatalog = createAudiobookSources({logger, AUDIOBOOK_API, bookSources, escapeHtml, extractYouTubeChannelId, jsonFetch, toast});
const {
  resolveAudiobookChannel,
  addAudiobookChannel,
  loadChannels,
  addAudiobookYoutubePlaylist,
  loadYoutubePlaylists,
  handleYoutubePlaylistChange,
  handleYoutubePlaylistClick,
  handleChannelListChange,
  handleChannelListClick,
} = bookCatalog;

const shelves = createAudiobookShelves({
  AUDIOBOOK_API, bookSources, bookCatalog, bindMediaTitles, escapeHtml, jsonFetch, toast,
  getStudents: () => students, getItems: () => items,
});
const {
  bindAudiobookTitles,
  loadAssignmentsAndRender,
  renderStudentShelf,
  handleShelfClick,
  handleChannelShelfClick,
  handleYoutubePlaylistShelfClick,
} = shelves;

export function setupAudiobookTab() {
  if (initialized) return;
  initialized = true;
  renderAudiobookShell(AUDIOBOOK_DEFAULT_MINUTES);
  bookSources.setupForms('ab-channel-global', 'ab-ypl-global');

  document.querySelectorAll('.audiobook-stab').forEach(button => {
    button.addEventListener('click', async () => {
      document.querySelectorAll('.audiobook-stab').forEach(tab => tab.classList.remove('active-stab'));
      document.querySelectorAll('.audiobook-stab-body').forEach(body => { body.style.display = 'none'; });
      button.classList.add('active-stab');
      document.getElementById(button.dataset.abtab).style.display = 'block';
      if (button.dataset.abtab === 'ab-channels') await loadChannels();
      if (button.dataset.abtab === 'ab-youtube-playlists') await loadYoutubePlaylists();
      if (button.dataset.abtab === 'ab-playlists') await loadAssignmentsAndRender();
      if (button.dataset.abtab === 'ab-settings') await loadStudentSettings();
      if (button.dataset.abtab === 'ab-history') await loadHistory();
    });
  });

  document.getElementById('ab-retry-global').addEventListener('click', loadGlobalSettings);
  document.getElementById('ab-retry-settings').addEventListener('click', loadStudentSettings);
  document.getElementById('ab-save-global').addEventListener('click', saveGlobalSettings);
  document.getElementById('ab-lookup').addEventListener('click', lookupAudiobook);
  document.getElementById('ab-youtube-url').addEventListener('keydown', event => {
    if (event.key === 'Enter') lookupAudiobook();
  });
  bookRecipients = setupBookRecipients();
  document.getElementById('ab-library-list').addEventListener('change', handleLibraryChange);
  document.getElementById('ab-library-list').addEventListener('click', handleLibraryClick);
  document.getElementById('ab-channel-resolve').addEventListener('click', resolveAudiobookChannel);
  document.getElementById('ab-channel-add').addEventListener('click', addAudiobookChannel);
  document.getElementById('ab-channel-list').addEventListener('change', handleChannelListChange);
  document.getElementById('ab-channel-list').addEventListener('click', handleChannelListClick);
  document.getElementById('ab-ypl-add').addEventListener('click', addAudiobookYoutubePlaylist);
  document.getElementById('ab-ypl-list').addEventListener('change', handleYoutubePlaylistChange);
  document.getElementById('ab-ypl-list').addEventListener('click', handleYoutubePlaylistClick);
  document.getElementById('ab-play-student').addEventListener('change', renderStudentShelf);
  document.getElementById('ab-assigned-list').addEventListener('click', handleShelfClick);
  document.getElementById('ab-available-list').addEventListener('click', handleShelfClick);
  document.getElementById('ab-assigned-channels').addEventListener('click', handleChannelShelfClick);
  document.getElementById('ab-available-channels').addEventListener('click', handleChannelShelfClick);
  document.getElementById('ab-assigned-youtube-playlists').addEventListener('click', handleYoutubePlaylistShelfClick);
  document.getElementById('ab-available-youtube-playlists').addEventListener('click', handleYoutubePlaylistShelfClick);
  document.getElementById('ab-settings-student').addEventListener('change', loadStudentSettings);
  document.getElementById('ab-save-student').addEventListener('click', saveStudentSettings);
  document.getElementById('ab-override').addEventListener('click', toggleOverride);
  document.getElementById('ab-override-all').addEventListener('click', overrideAll);
  document.querySelectorAll('.ab-add-time').forEach(button => button.addEventListener('click', addExtraTime));
  document.getElementById('ab-history-student').addEventListener('change', loadHistory);

  window._refreshAudiobooks = async () => {
    await loadAudiobookTab();
    const activePanel = document.querySelector('.audiobook-stab.active-stab')?.dataset.abtab;
    if (activePanel === 'ab-channels') await loadChannels();
    if (activePanel === 'ab-youtube-playlists') await loadYoutubePlaylists();
    if (activePanel === 'ab-settings') await loadStudentSettings();
    if (activePanel === 'ab-history') await loadHistory();
  };
}

export async function loadAudiobookTab() {
  if (!initialized) setupAudiobookTab();
  bookSources.reset();
  await Promise.all([loadGlobalSettings(), loadBookRecipients(), loadLibrary(), loadChannels(), loadYoutubePlaylists()]);
  populateStudentSelects();
  if (document.querySelector('.audiobook-stab.active-stab')?.dataset.abtab === 'ab-playlists') await loadAssignmentsAndRender();
}

function audiobookSettingsStatus(scope, message, isError = false) {
  const status = document.getElementById(scope === 'global' ? 'ab-global-saved' : 'ab-settings-status');
  status.textContent = message;
  status.style.color = isError ? 'var(--danger, #f87171)' : 'var(--text-muted)';
}
function setAudiobookSettingsBusy(scope, busy) {
  const ids = scope === 'global'
    ? ['ab-enabled', 'ab-start-time', 'ab-end-time', 'ab-save-global']
    : ['ab-max-minutes', 'ab-require-completion', 'ab-save-student', 'ab-override'];
  ids.forEach(id => { document.getElementById(id).disabled = busy; });
  if (scope === 'student') document.querySelectorAll('.ab-add-time').forEach(button => { button.disabled = busy; });
}
async function loadGlobalSettings() {
  if (globalSettingsSaving) return;
  globalSettingsReady = false;
  setAudiobookSettingsBusy('global', true);
  document.getElementById('ab-retry-global').hidden = true;
  audiobookSettingsStatus('global', 'Loading hours…');
  try {
    const settings = await jsonFetch(AUDIOBOOK_API + '/settings');
    document.getElementById('ab-start-time').value = settings.audiobook_start_time || '08:00';
    document.getElementById('ab-end-time').value = settings.audiobook_end_time || '21:00';
    document.getElementById('ab-enabled').checked = !!settings.audiobook_enabled;
    globalSettingsReady = true;
    setAudiobookSettingsBusy('global', false);
    audiobookSettingsStatus('global', '');
  } catch (error) {
    audiobookSettingsStatus('global', 'Could not load audiobook hours. Try again before editing.', true);
    document.getElementById('ab-retry-global').hidden = false;
  }
}
async function saveGlobalSettings() {
  if (!globalSettingsReady || globalSettingsSaving) return;
  globalSettingsSaving = true;
  setAudiobookSettingsBusy('global', true);
  audiobookSettingsStatus('global', 'Saving…');
  try {
    await jsonFetch(AUDIOBOOK_API + '/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        audiobook_enabled: document.getElementById('ab-enabled').checked,
        audiobook_start_time: document.getElementById('ab-start-time').value,
        audiobook_end_time: document.getElementById('ab-end-time').value
      })
    });
    audiobookSettingsStatus('global', 'Audiobook hours saved.');
  } catch (error) { audiobookSettingsStatus('global', 'Could not save audiobook hours. Your changes are still here; try Save again.', true); }
  finally { globalSettingsSaving = false; setAudiobookSettingsBusy('global', false); }
}

async function lookupAudiobook() {
  const youtubeId = extractYouTubeId(document.getElementById('ab-youtube-url').value);
  if (!youtubeId) return toast('Paste a valid YouTube URL or 11-character video ID.', true);
  const button = document.getElementById('ab-lookup');
  if (!bookRecipients.start()) return;
  button.disabled = true;
  button.textContent = 'Looking up...';
  document.getElementById('ab-youtube-id').value = youtubeId;
  document.getElementById('ab-preview-thumb').src = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
  document.getElementById('ab-title').value = '';
  document.getElementById('ab-author').value = '';
  try {
    const response = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${youtubeId}`);
    if (response.ok) {
      const metadata = await response.json();
      document.getElementById('ab-title').value = metadata.title || '';
      document.getElementById('ab-author').value = metadata.author_name || '';
    }
  } catch (error) { logger.warn('audiobooks', 'Metadata lookup failed', error); }
  if (document.getElementById('ab-youtube-id').value === youtubeId) bookRecipients.show();
  button.disabled = false;
  button.innerHTML = '<i data-lucide="search" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Look Up';
  window.lucide?.createIcons({ el: button });
}

function setupBookRecipients() {
  return wireTitleRecipients({
    kind:'audiobook', roster:() => students,
    ids:{input:'ab-youtube-url', lookup:'ab-lookup', preview:'ab-preview', title:'ab-title',
      creator:'ab-author', code:'ab-youtube-id', approved:'ab-screened', global:'ab-global',
      add:'ab-add', cancel:'ab-cancel'},
    async create(data, author, is_global, ids) {
      const library = await jsonFetch(AUDIOBOOK_API + '/items');
      if (!Array.isArray(library)) throw Error('Could not check the audiobook library.');
      const existing = library.find(item => item.youtube_id === data.youtube_id);
      if (existing) {
        if (existing.is_global) throw Error('This audiobook already has family-wide access. Check the library.');
        if (!existing.screened || !existing.active) throw Error('Review the existing audiobook in the library before restoring access.');
        if (!is_global) {
          if (!ids.length) throw Error('Already in your library. Choose children to share it.');
          return {success:true, id:existing.id};
        }
      }
      return jsonFetch(AUDIOBOOK_API + '/items', {
        method:'POST', body:JSON.stringify({...data, author, is_global})
      });
    },
    assign:(audiobook_id, student_ids) => jsonFetch(AUDIOBOOK_API + '/assign-many', {
      method:'POST', body:JSON.stringify({audiobook_id, student_ids})
    }),
    refresh:loadLibrary
  });
}

async function loadLibrary() {
  try {
    const data = await jsonFetch(`${AUDIOBOOK_API}/items`);
    items = Array.isArray(data) ? data : [];
    renderLibrary();
  } catch (error) {
    logger.warn('audiobooks', 'Failed to load library', error);
    items = [];
    renderLibrary();
  }
}

function renderLibrary() {
  shelves.invalidateAssignments();
  document.getElementById('ab-count').textContent = `${items.length} audiobook${items.length === 1 ? '' : 's'} in library`;
  const list = document.getElementById('ab-library-list');
  if (!items.length) {
    list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No audiobooks yet. Add the first one above.</p>';
    bindAudiobookTitles(list, [], 'library');
    return;
  }
  list.innerHTML = items.map((item, index) => `
    <div data-title-index="${index}" style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,255,255,0.03);border:1px solid ${item.is_global ? 'rgba(245,158,11,0.3)' : 'rgba(255,255,255,0.07)'};border-radius:10px;">
      <img src="${escapeHtml(item.thumbnail_url || `https://img.youtube.com/vi/${item.youtube_id}/mqdefault.jpg`)}" alt="" style="width:80px;height:60px;object-fit:cover;border-radius:7px;flex-shrink:0;">
      <div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.title)}</div><div style="font-size:12px;color:var(--text-muted);margin-top:3px;">${escapeHtml(item.author || 'Unknown author')}</div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:7px;">
          <label style="font-size:12px;color:${item.screened ? '#34d399' : '#fbbf24'};"><input type="checkbox" data-ab-toggle="screened" data-id="${item.id}" ${item.screened ? 'checked' : ''}> Screened</label>
          <label style="font-size:12px;color:#fbbf24;"><input type="checkbox" data-ab-toggle="global" data-id="${item.id}" ${item.is_global ? 'checked' : ''}> All current and future children</label>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;align-items:flex-end;"><a href="https://www.youtube.com/watch?v=${encodeURIComponent(item.youtube_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#f59e0b;text-decoration:none;">Preview</a><button class="btn btn-secondary" data-ab-delete="${item.id}" style="font-size:11px;padding:4px 9px;color:#f87171;">Delete</button></div>
    </div>
  `).join('');
  bindAudiobookTitles(list, items, 'library');
}

async function handleLibraryChange(event) {
  const input = event.target.closest('[data-ab-toggle]');
  if (!input) return;
  const field = input.dataset.abToggle === 'global' ? 'is_global' : 'screened';
  try {
    await jsonFetch(`${AUDIOBOOK_API}/items/${input.dataset.id}`, {
      method: 'PATCH', body: JSON.stringify({ [field]: input.checked })
    });
    await loadLibrary();
  } catch (error) { input.checked = !input.checked; toast('Could not update audiobook.', true); }
}

async function handleLibraryClick(event) {
  const button = event.target.closest('[data-ab-delete]');
  if (!button) return;
  const item = items.find(candidate => candidate.id === button.dataset.abDelete);
  if (!item || !confirm(`Delete "${item.title}" from the audiobook library?`)) return;
  try {
    await jsonFetch(`${AUDIOBOOK_API}/items/${item.id}`, { method: 'DELETE' });
    await loadLibrary();
  } catch (error) { toast('Could not delete audiobook.', true); }
}

export async function loadBookRecipients() {
  try {
    const data = await jsonFetch(`${API}/students`);
    students = Array.isArray(data) ? data : [];
  } catch (error) { students = []; }
  bookSources.refreshForms();
  bookRecipients.refresh();
}

function populateStudentSelects() {
  ['ab-play-student', 'ab-settings-student', 'ab-history-student'].forEach(id => {
    const select = document.getElementById(id);
    const previous = select.value;
    select.innerHTML = '';
    students.forEach(student => {
      const option = document.createElement('option');
      option.value = student.id;
      option.textContent = student.name;
      select.appendChild(option);
    });
    if (students.some(student => student.id === previous)) select.value = previous;
  });
}

async function loadStudentSettings() {
  if (studentSettingsSaving) return;
  const studentId = document.getElementById('ab-settings-student').value;
  const epoch = ++studentSettingsEpoch;
  studentSettingsReady = '';
  setAudiobookSettingsBusy('student', true);
  document.getElementById('ab-retry-settings').hidden = true;
  audiobookSettingsStatus('student', studentId ? 'Loading settings…' : 'Choose a student.');
  if (!studentId) return;
  try {
    const settings = await jsonFetch(AUDIOBOOK_API + '/student-settings/' + studentId);
    if (epoch !== studentSettingsEpoch || document.getElementById('ab-settings-student').value !== studentId) return;
    document.getElementById('ab-max-minutes').value = settings.max_daily_minutes ?? AUDIOBOOK_DEFAULT_MINUTES;
    document.getElementById('ab-require-completion').checked = !!settings.require_completion;
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const unlocked = settings.override_date === today;
    document.getElementById('ab-override').textContent = unlocked ? 'Use Normal School/Schedule' : 'Bypass School/Schedule Today';
    const status = document.getElementById('ab-override-status');
    status.style.display = unlocked ? 'inline' : 'none';
    status.textContent = unlocked ? 'School and schedule gates are bypassed today. The daily time limit still applies.' : '';
    const bonusMinutes = Math.floor((settings.daily_bonus_seconds || 0) / 60);
    document.getElementById('ab-extra-time-status').textContent = bonusMinutes > 0
      ? bonusMinutes + ' extra minutes have been granted for today.'
      : 'No extra audiobook time has been granted today.';
    studentSettingsReady = studentId;
    setAudiobookSettingsBusy('student', false);
    audiobookSettingsStatus('student', '');
  } catch (error) {
    if (epoch !== studentSettingsEpoch || document.getElementById('ab-settings-student').value !== studentId) return;
    audiobookSettingsStatus('student', 'Could not load this student’s settings. Try again before editing.', true);
    document.getElementById('ab-retry-settings').hidden = false;
  }
}

async function addExtraTime(event) {
  const studentId = document.getElementById('ab-settings-student').value;
  if (!studentId) return;
  const button = event.currentTarget;
  const minutes = Number(button.dataset.minutes);
  button.disabled = true;
  try {
    await jsonFetch(`${AUDIOBOOK_API}/student-settings/${studentId}/add-time`, {
      method: 'POST',
      body: JSON.stringify({ minutes })
    });
    toast(`Added ${minutes} audiobook minutes for today.`);
    await loadStudentSettings();
  } catch (error) { toast('Could not add audiobook time.', true); }
  finally { button.disabled = false; }
}

async function saveStudentSettings() {
  const studentId = document.getElementById('ab-settings-student').value;
  if (!studentId || studentSettingsReady !== studentId || studentSettingsSaving) return;
  const minutes = Number(document.getElementById('ab-max-minutes').value);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 720) {
    audiobookSettingsStatus('student', 'Enter a daily allowance between 5 and 720 minutes.', true);
    return;
  }
  studentSettingsSaving = true;
  document.getElementById('ab-settings-student').disabled = true;
  setAudiobookSettingsBusy('student', true);
  audiobookSettingsStatus('student', 'Saving…');
  try {
    await jsonFetch(AUDIOBOOK_API + '/student-settings/' + studentId, {
      method: 'PUT',
      body: JSON.stringify({
        max_daily_minutes: minutes,
        require_completion: document.getElementById('ab-require-completion').checked
      })
    });
    audiobookSettingsStatus('student', 'Audiobook settings saved.');
  } catch (error) { audiobookSettingsStatus('student', 'Could not save. Your changes are still here; try Save again.', true); }
  finally {
    studentSettingsSaving = false;
    document.getElementById('ab-settings-student').disabled = false;
    setAudiobookSettingsBusy('student', false);
  }
}

async function toggleOverride() {
  const studentId = document.getElementById('ab-settings-student').value;
  if (!studentId) return;
  try {
    await jsonFetch(`${AUDIOBOOK_API}/student-settings/${studentId}/override-today`, { method: 'POST' });
    await loadStudentSettings();
  } catch (error) { toast('Could not change today\'s override.', true); }
}

async function overrideAll() {
  const button = document.getElementById('ab-override-all');
  button.disabled = true;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let count = 0;
  try {
    for (const student of students) {
      const settings = await jsonFetch(`${AUDIOBOOK_API}/student-settings/${student.id}`);
      if (settings.override_date !== today) {
        await jsonFetch(`${AUDIOBOOK_API}/student-settings/${student.id}/override-today`, { method: 'POST' });
      }
      count++;
    }
    toast(`School and schedule gates bypassed for all ${count} students today. Daily time limits still apply.`);
    await loadStudentSettings();
  } catch (error) { toast('Could not unlock every student.', true); }
  finally { button.disabled = false; }
}

async function loadHistory() {
  const studentId = document.getElementById('ab-history-student').value;
  const table = document.getElementById('ab-history-table');
  if (!studentId) { table.innerHTML = ''; return; }
  try {
    const rows = await jsonFetch(`${AUDIOBOOK_API}/watch/${studentId}/history`);
    if (!rows.length) {
      table.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No audiobook listening history yet.</p>';
      return;
    }
    table.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr style="border-bottom:1px solid rgba(255,255,255,0.08);color:var(--text-muted);"><th style="text-align:left;padding:7px 0;">Date</th><th style="text-align:right;padding:7px 0;">Listening Time</th></tr></thead><tbody>${rows.map(row => `<tr style="border-bottom:1px solid rgba(255,255,255,0.04);"><td style="padding:9px 0;">${escapeHtml(row.date)}</td><td style="padding:9px 0;text-align:right;color:#f59e0b;font-weight:600;">${formatDuration(row.listened_seconds)}</td></tr>`).join('')}</tbody></table>`;
  } catch (error) { table.innerHTML = '<p style="color:#f87171;">Error loading history.</p>'; }
}
