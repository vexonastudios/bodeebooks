// Keep titles as data. The dashboard delegates button actions by ID.
export function createVideoSources({
  API,
  fetch,
  logger,
  apiKey,
  authHeaders,
  escapeHtml,
  videoSources,
  videoJson,
  extractChannelId,
}) {
  let _channelSyncPollTimer = null;
  let _channelSyncInFlight = false;
  const _channelSyncPaused = new Map();
  let channelNames = new Map();
  let playlistNames = new Map();
  // ─────────────────────────────────────────────
  //  CHANNELS
  // ─────────────────────────────────────────────
  function setupVideoChannels() {
    videoSources.setupForms('channel-global-input', 'youtube-playlist-global-input');
    document.getElementById('channel-add-btn')?.addEventListener('click', addChannel);
    document.getElementById('youtube-playlist-add-btn')?.addEventListener('click', addYouTubePlaylist);
    document.getElementById('youtube-playlist-url-input')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') addYouTubePlaylist();
    });
    document.getElementById('channel-lookup-btn')?.addEventListener('click', async () => {
      const input = document.getElementById('channel-id-input')?.value.trim();
      if (!input) return;
      const extracted = extractChannelId(input);
      if (extracted) {
        document.getElementById('channel-id-input').value = extracted;
      } else if (input.includes('youtube.com/') || input.startsWith('@')) {
        const btn = document.getElementById('channel-lookup-btn');
        const oldHtml = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = 'Looking up...';
        try {
          const url = input.startsWith('@') ? `https://www.youtube.com/${input}` : input;
          const res = await fetch(`${API}/video/resolve-channel`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ url }),
          });
          const data = await res.json();
          if (data.channel_id) {
            document.getElementById('channel-id-input').value = data.channel_id;
          } else {
            if (window.showToast) window.showToast('⚠️ Could not resolve channel ID from that URL.', true);
          }
        } catch (e) {
          if (window.showToast) window.showToast('⚠️ Failed to look up channel.', true);
        } finally {
          btn.disabled = false;
          btn.innerHTML = oldHtml;
        }
      } else {
        if (window.showToast) window.showToast('⚠️ Paste a Channel ID (UC...) or a full YouTube URL.', true);
      }
    });
  }

  async function loadVideoChannels() {
    await Promise.all([loadApprovedChannels(), loadYouTubePlaylists()]);
  }

  async function loadApprovedChannels() {
    try {
      const response = await fetch(`${API}/video/channels`, { headers: { 'x-kiosk-key': apiKey() } });
      const channels = await response.json();
      if (!response.ok || !Array.isArray(channels)) throw new Error(channels.error || 'Could not load channels.');
      renderChannelList(channels);
      const pending = channels.find(
        channel =>
          channel.cloud_import_batches &&
          ['pending', 'syncing', 'screening'].includes(channel.sync_status) &&
          !_channelSyncPaused.has(channel.id)
      );
      if (pending && !_channelSyncInFlight) continueChannelImport(pending.id);
    } catch (e) {
      logger.warn('video', 'Failed to load video channels', e);
    }
  }

  async function continueChannelImport(id) {
    if (_channelSyncInFlight) return;
    _channelSyncInFlight = true;
    try {
      const response = await fetch(`${API}/video/channels/${id}/sync`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ continue: true }),
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'Channel import paused. Retry Sync.');
    } catch (error) {
      _channelSyncPaused.set(id, error.message || 'Channel import paused. Retry Sync.');
    } finally {
      _channelSyncInFlight = false;
      loadApprovedChannels();
    }
  }

  async function addChannel() {
    const name = document.getElementById('channel-name-input')?.value.trim();
    const channelId = document.getElementById('channel-id-input')?.value.trim();
    const excludeShorts = document.getElementById('channel-exclude-shorts-input')?.checked !== false;

    if (!name || !channelId) {
      if (window.showToast) window.showToast('❌ Channel name and ID are required.', true);
      return;
    }

    const btn = document.getElementById('channel-add-btn');
    if (btn?.disabled) return;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Adding…';
    }

    try {
      const result = await videoSources.create('channel-global-input', access =>
        videoJson('channels', { name, channel_id: channelId, exclude_shorts: excludeShorts, ...access })
      );
      document.getElementById('channel-name-input').value = '';
      document.getElementById('channel-id-input').value = '';
      loadVideoChannels();
      if (window.showToast)
        window.showToast(
          result.already_exists
            ? 'Channel access saved.'
            : result.sync_status === 'ready'
              ? 'Channel added and ready.'
              : 'Channel added. Keep this dashboard open to finish importing; you can resume later.'
        );
    } catch (e) {
      if (window.showToast) window.showToast(e.message || 'Failed to add channel.', true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML =
          '<i data-lucide="plus" style="width:16px;height:16px;margin-right:4px;vertical-align:-3px;"></i> Add Channel';
        if (window.lucide) lucide.createIcons({ el: btn });
      }
    }
  }

  function renderChannelList(channels) {
    channelNames = new Map(channels.map(item => [String(item.id), item.name]));
    const list = document.getElementById('video-channel-list');
    if (!list) return;

    if (_channelSyncPollTimer) clearTimeout(_channelSyncPollTimer);
    if (!channels.length) {
      videoSources.bind(list, [], 'channel');
      list.innerHTML =
        '<p style="color:var(--text-muted); font-size:14px; padding:12px 0;">No channels added yet. Add one above.</p>';
      return;
    }

    const hasActiveSync = channels.some(
      channel =>
        !_channelSyncPaused.has(channel.id) &&
        ['pending', 'syncing', 'screening'].includes(channel.sync_status || 'pending')
    );
    if (hasActiveSync) _channelSyncPollTimer = setTimeout(loadApprovedChannels, 2500);

    const describeSync = channel => {
      if (_channelSyncPaused.has(channel.id))
        return { color: '#f87171', text: _channelSyncPaused.get(channel.id) + ' Your imported videos are saved.' };
      const status = channel.sync_status || 'pending';
      const processed = Number(channel.sync_processed_count || 0);
      const total = Number(channel.source_video_count || 0);
      if (status === 'ready') {
        const playable = Number(channel.catalog_video_count || 0);
        const unavailable = Number(channel.unavailable_video_count || 0);
        return {
          color: '#34d399',
          text: `${playable.toLocaleString()} playable video${playable === 1 ? '' : 's'}${total ? ` from ${total.toLocaleString()} public uploads` : ''}${unavailable ? ` · ${unavailable.toLocaleString()} unavailable skipped` : ''}${channel.exclude_shorts !== 0 && channel.shorts_video_count ? ` · ${Number(channel.shorts_video_count).toLocaleString()} Shorts hidden` : ''}${channel.exclude_shorts !== 0 && channel.unverified_video_count ? ` · ${Number(channel.unverified_video_count).toLocaleString()} awaiting Shorts verification` : ''}`,
        };
      }
      if (status === 'syncing') {
        return {
          color: '#38bdf8',
          text: `Importing uploads${total ? ` · ${processed.toLocaleString()} of ${total.toLocaleString()}` : processed ? ` · ${processed.toLocaleString()} found` : ''}…`,
        };
      }
      if (status === 'screening') {
        return {
          color: '#fbbf24',
          text: `Screening videos and removing Shorts${total ? ` · ${processed.toLocaleString()} of ${total.toLocaleString()}` : ''}…`,
        };
      }
      if (status === 'error') {
        return {
          color: '#f87171',
          text: `Sync needs attention: ${channel.sync_error || 'Unknown YouTube error'}`,
        };
      }
      return { color: '#a78bfa', text: 'Complete channel sync queued…' };
    };

    list.innerHTML = channels
      .map(ch => {
        const sync = describeSync(ch);
        const syncActive =
          !_channelSyncPaused.has(ch.id) &&
          ['pending', 'syncing', 'screening'].includes(ch.sync_status || 'pending');
        return `
    <div style="display:flex; align-items:center; gap:12px; padding:12px; background:rgba(255,255,255,0.03); border:1px solid ${ch.is_global ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.07)'}; border-radius:10px;">
      <div style="width:48px;height:48px;background:rgba(99,102,241,0.15);border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <i data-lucide="tv-2" style="width:22px;height:22px;color:#818cf8;"></i>
      </div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:700;font-size:13px;">${escapeHtml(ch.name)}</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px;font-family:monospace;">${escapeHtml(ch.channel_id)}</div>
        <div style="font-size:11px;color:${sync.color};margin-top:5px;">${escapeHtml(sync.text)}</div>
        <label style="display:flex;align-items:center;gap:6px;margin-top:6px;cursor:pointer;font-size:12px;color:${ch.is_global ? '#818cf8' : 'var(--text-muted)'};">
          <input type="checkbox" ${ch.is_global ? 'checked' : ''} onchange="window._channelToggleGlobal('${ch.id}', this.checked)"
                 style="width:13px;height:13px;cursor:pointer;">
          🌐 All current and future children
        </label>
        <label style="display:flex;align-items:center;gap:6px;margin-top:5px;cursor:pointer;font-size:12px;color:${ch.exclude_shorts !== 0 ? '#fbbf24' : 'var(--text-muted)'};">
          <input type="checkbox" ${ch.exclude_shorts !== 0 ? 'checked' : ''} onchange="window._channelToggleShorts('${ch.id}', this.checked)"
                 style="width:13px;height:13px;cursor:pointer;">
          Exclude Shorts
        </label>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <a href="https://www.youtube.com/channel/${ch.channel_id}" target="_blank" rel="noopener"
           style="font-size:11px;color:#a78bfa;text-decoration:none;display:flex;align-items:center;gap:4px;">
          <i data-lucide="external-link" style="width:12px;height:12px;"></i> View
        </a>
        <button onclick="window._channelSync('${ch.id}')" ${syncActive ? 'disabled' : ''}
          style="font-size:11px;padding:3px 9px;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.25);color:#7dd3fc;border-radius:6px;cursor:${syncActive ? 'wait' : 'pointer'};opacity:${syncActive ? '.55' : '1'};">
          ${syncActive ? 'Syncing…' : _channelSyncPaused.has(ch.id) ? 'Retry Sync' : 'Sync Now'}
        </button>
        <button onclick="window._channelManageExclusions('${ch.id}')"
          style="font-size:11px;padding:3px 9px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.25);color:#fbbf24;border-radius:6px;cursor:pointer;">
          🚩 Exclusions
        </button>
        <button onclick="window._channelDelete('${ch.id}')"
          style="font-size:11px;padding:3px 9px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.25);color:#f87171;border-radius:6px;cursor:pointer;">
          🗑️ Delete
        </button>
      </div>
    </div>
  `;
      })
      .join('');

    videoSources.bind(list, channels, 'channel');
  }

  window._channelToggleGlobal = async (id, is_global) => {
    await fetch(`${API}/video/channels/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ is_global }),
    });
    loadVideoChannels();
  };

  window._channelToggleShorts = async (id, exclude_shorts) => {
    await fetch(`${API}/video/channels/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ exclude_shorts }),
    });
    loadVideoChannels();
    if (window.showToast)
      window.showToast(exclude_shorts ? 'YouTube Shorts are now hidden.' : 'YouTube Shorts may now appear.');
  };

  window._channelSync = async id => {
    if (_channelSyncInFlight) return;
    _channelSyncInFlight = true;
    const resume = _channelSyncPaused.has(id);
    _channelSyncPaused.delete(id);
    try {
      const response = await fetch(`${API}/video/channels/${id}/sync`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ continue: resume }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not start channel sync');
      loadApprovedChannels();
      if (window.showToast)
        window.showToast(
          result.sync_status === 'ready'
            ? 'Channel is up to date.'
            : 'Channel import started. Keep this dashboard open to finish.'
        );
    } catch (error) {
      _channelSyncPaused.set(id, error.message || 'Could not start channel sync.');
      if (window.showToast) window.showToast(error.message || 'Could not start channel sync.', true);
    } finally {
      _channelSyncInFlight = false;
      loadApprovedChannels();
    }
  };

  async function loadYouTubePlaylists() {
    try {
      const response = await fetch(`${API}/video/youtube-playlists`, { headers: { 'x-kiosk-key': apiKey() } });
      renderYouTubePlaylistList(await response.json());
    } catch (error) {
      logger.warn('video', 'Failed to load YouTube playlists', error);
    }
  }

  async function addYouTubePlaylist() {
    const url = document.getElementById('youtube-playlist-url-input')?.value.trim();
    const name = document.getElementById('youtube-playlist-name-input')?.value.trim();
    if (!url) {
      if (window.showToast) window.showToast('Paste a YouTube playlist URL first.', true);
      return;
    }

    const button = document.getElementById('youtube-playlist-add-btn');
    if (button?.disabled) return;
    if (button) {
      button.disabled = true;
      button.textContent = 'Loading playlist…';
    }
    try {
      const result = await videoSources.create('youtube-playlist-global-input', access =>
        videoJson('youtube-playlists', { url, name, ...access })
      );
      document.getElementById('youtube-playlist-url-input').value = '';
      document.getElementById('youtube-playlist-name-input').value = '';
      await loadYouTubePlaylists();
      const skipped = Number(result.skipped_unavailable || 0);
      if (window.showToast)
        window.showToast(
          result.already_exists
            ? 'Playlist access saved.'
            : `Playlist added with ${result.video_count} playable videos.${skipped ? ` Skipped ${skipped} unavailable.` : ''}`
        );
    } catch (error) {
      if (window.showToast) window.showToast(error.message || 'Failed to add playlist.', true);
    } finally {
      if (button) {
        button.disabled = false;
        button.innerHTML =
          '<i data-lucide="plus" style="width:16px;height:16px;margin-right:4px;"></i> Add Playlist';
        if (window.lucide) lucide.createIcons({ el: button });
      }
    }
  }

  function renderYouTubePlaylistList(playlists) {
    playlistNames = new Map(playlists.map(item => [String(item.id), item.name]));
    const list = document.getElementById('youtube-playlist-list');
    if (!list) return;
    if (!playlists.length) {
      videoSources.bind(list, [], 'playlist');
      list.innerHTML =
        '<p style="color:var(--text-muted);font-size:14px;padding:12px 0;">No YouTube playlists added yet.</p>';
      return;
    }

    list.innerHTML = playlists
      .map(
        playlist => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,255,255,0.03);border:1px solid ${playlist.is_global ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.07)'};border-radius:10px;">
      ${
        playlist.thumbnail_url
          ? `<img src="${playlist.thumbnail_url}" style="width:72px;height:48px;object-fit:cover;border-radius:7px;flex-shrink:0;">`
          : '<div style="width:48px;height:48px;background:rgba(99,102,241,0.15);border-radius:9px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i data-lucide="list-video" style="width:22px;height:22px;color:#818cf8;"></i></div>'
      }
      <div style="flex:1;min-width:0;">
        <div style="font-weight:700;font-size:13px;">${escapeHtml(playlist.name)}</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px;font-family:monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${playlist.playlist_id}</div>
        <label style="display:flex;align-items:center;gap:6px;margin-top:6px;cursor:pointer;font-size:12px;color:${playlist.is_global ? '#818cf8' : 'var(--text-muted)'};">
          <input type="checkbox" ${playlist.is_global ? 'checked' : ''} onchange="window._youtubePlaylistToggleGlobal('${playlist.id}', this.checked)" style="width:13px;height:13px;cursor:pointer;">
          All current and future children
        </label>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <a href="https://www.youtube.com/playlist?list=${playlist.playlist_id}" target="_blank" rel="noopener" style="font-size:11px;color:#a78bfa;text-decoration:none;">View</a>
        <button onclick="window._youtubePlaylistManageExclusions('${playlist.id}')" style="font-size:11px;padding:3px 9px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.25);color:#fbbf24;border-radius:6px;cursor:pointer;">Exclusions</button>
        <button onclick="window._youtubePlaylistDelete('${playlist.id}')" style="font-size:11px;padding:3px 9px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.25);color:#f87171;border-radius:6px;cursor:pointer;">Delete</button>
      </div>
    </div>
  `
      )
      .join('');
    videoSources.bind(list, playlists, 'playlist');
  }

  window._youtubePlaylistToggleGlobal = async (id, is_global) => {
    await fetch(`${API}/video/youtube-playlists/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ is_global }),
    });
    loadYouTubePlaylists();
  };

  window._youtubePlaylistDelete = async (id, name = playlistNames.get(String(id))) => {
    if (!confirm(`Remove the YouTube playlist "${name}"?\n\nKids will no longer see its videos.`)) return;
    await fetch(`${API}/video/youtube-playlists/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadYouTubePlaylists();
    if (window.showToast) window.showToast('YouTube playlist removed.');
  };

  window._youtubePlaylistManageExclusions = playlistId => {
    openVideoSourceExclusions(`youtube-playlists/${playlistId}`, 'playlist');
  };

  window._channelDelete = async (id, name = channelNames.get(String(id))) => {
    if (!confirm(`Remove the channel "${name}"?\n\nKids will no longer see it in their video home.`)) return;
    await fetch(`${API}/video/channels/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadVideoChannels();
    if (window.showToast) window.showToast('🗑️ Channel removed.');
  };

  window._channelManageExclusions = channelId => {
    openVideoSourceExclusions(`channels/${channelId}`, 'channel');
  };

  function openVideoSourceExclusions(sourcePath, sourceLabel) {
    const modal = document.getElementById('channel-exclusions-modal');
    modal.classList.add('active');
    window._currentExclusionSourcePath = sourcePath;
    document.getElementById('exclusion-youtube-url').value = '';
    loadVideoSourceExclusions(sourcePath, sourceLabel);
  }

  async function loadVideoSourceExclusions(sourcePath, sourceLabel = 'source') {
    const listEl = document.getElementById('exclusions-list');
    listEl.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">Loading...</p>';
    try {
      const res = await fetch(`${API}/video/${sourcePath}/exclusions`, { headers: authHeaders() });
      const exclusions = await res.json();
      if (!exclusions.length) {
        listEl.innerHTML = `<p style="color:var(--text-muted);font-size:13px;padding:12px 0;">No excluded videos for this ${sourceLabel}.</p>`;
        return;
      }
      listEl.innerHTML = exclusions
        .map(
          ex => `
      <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.03);padding:10px;border-radius:8px;">
        <div>
          <div style="font-size:13px;font-weight:600;color:var(--text-primary);">${ex.title || ex.youtube_id}</div>
          ${ex.flagged_by_student ? '<span style="font-size:11px;color:#fbbf24;margin-top:4px;display:inline-block;">🚩 Flagged by Student</span>' : ''}
        </div>
        <button onclick="window._removeExclusion('${sourcePath}', '${ex.youtube_id}', '${sourceLabel}')" style="background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.3);color:#fca5a5;padding:4px 8px;border-radius:4px;font-size:12px;cursor:pointer;">Remove</button>
      </div>
    `
        )
        .join('');
    } catch (e) {
      listEl.innerHTML = '<p style="color:var(--accent-red);font-size:12px;">Failed to load exclusions</p>';
    }
  }

  window._removeExclusion = async (sourcePath, youtubeId, sourceLabel) => {
    await fetch(`${API}/video/${sourcePath}/exclusions/${youtubeId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    loadVideoSourceExclusions(sourcePath, sourceLabel);
  };

  // Wire up the add button in the modal
  document.addEventListener('DOMContentLoaded', () => {
    const addBtn = document.getElementById('exclusion-add-btn');
    if (addBtn) {
      addBtn.addEventListener('click', async () => {
        const url = document.getElementById('exclusion-youtube-url').value;
        if (!url) return;
        const match = url.match(/(?:v=|\/)([0-9A-Za-z_-]{11}).*/);
        const videoId = match ? match[1] : url.trim(); // Fallback to raw input if not a URL
        if (!videoId || videoId.length !== 11) {
          alert('Invalid YouTube URL or ID');
          return;
        }

        const sourcePath = window._currentExclusionSourcePath;
        if (!sourcePath) return;

        addBtn.disabled = true;
        addBtn.textContent = 'Adding...';

        try {
          await fetch(`${API}/video/${sourcePath}/exclusions`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
              youtube_id: videoId,
              flagged_by_student: false,
              title: 'Manually Excluded Video',
            }),
          });
          document.getElementById('exclusion-youtube-url').value = '';
          loadVideoSourceExclusions(
            sourcePath,
            sourcePath.startsWith('youtube-playlists/') ? 'playlist' : 'channel'
          );
        } catch (e) {
          console.error(e);
        } finally {
          addBtn.disabled = false;
          addBtn.textContent = 'Exclude';
        }
      });
    }
  });
  return { setupVideoChannels, loadVideoChannels, loadApprovedChannels, loadYouTubePlaylists, addChannel };
}
