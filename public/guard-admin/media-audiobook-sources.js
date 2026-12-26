export function createAudiobookSources({
  logger,
  AUDIOBOOK_API,
  bookSources,
  escapeHtml,
  extractYouTubeChannelId,
  jsonFetch,
  toast,
}) {
  let channels = [];
  let youtubePlaylists = [];
  async function resolveAudiobookChannel() {
    const input = document.getElementById('ab-channel-id');
    const directId = extractYouTubeChannelId(input.value);
    if (directId) {
      input.value = directId;
      toast('YouTube channel ID extracted.');
      return directId;
    }
    if (!input.value.trim()) return toast('Paste a YouTube channel URL or UC channel ID.', true);
    const button = document.getElementById('ab-channel-resolve');
    button.disabled = true;
    button.textContent = 'Looking up...';
    try {
      const result = await jsonFetch(`${AUDIOBOOK_API}/resolve-channel`, {
        method: 'POST',
        body: JSON.stringify({ url: input.value.trim() }),
      });
      input.value = result.channel_id;
      toast('YouTube channel ID found.');
      return result.channel_id;
    } catch (error) {
      toast(error.message || 'Could not resolve that YouTube channel.', true);
      return null;
    } finally {
      button.disabled = false;
      button.textContent = 'Extract ID';
    }
  }

  async function addAudiobookChannel() {
    const nameInput = document.getElementById('ab-channel-name');
    const idInput = document.getElementById('ab-channel-id');
    const name = nameInput.value.trim();
    const button = document.getElementById('ab-channel-add');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const result = await bookSources.create('ab-channel-global', async access => {
        const channelId =
          extractYouTubeChannelId(idInput.value) || (idInput.value.trim() && (await resolveAudiobookChannel()));
        if (!name || !channelId) throw Error('Enter a channel name and valid YouTube channel.');
        return jsonFetch(`${AUDIOBOOK_API}/channels`, {
          method: 'POST',
          body: JSON.stringify({ name, channel_id: channelId, ...access }),
        });
      });
      nameInput.value = '';
      idInput.value = '';
      await loadChannels();
      const skipped = Number(result.skipped_unavailable || 0);
      toast(
        result.already_exists
          ? 'Channel access saved.'
          : `Audiobook channel added with ${result.video_count} playable recent items.${skipped ? ` Skipped ${skipped} unavailable.` : ''}`
      );
    } catch (error) {
      toast(error.message || 'Could not add audiobook channel.', true);
    } finally {
      button.disabled = false;
    }
  }

  async function loadChannels() {
    try {
      const data = await jsonFetch(`${AUDIOBOOK_API}/channels`);
      channels = Array.isArray(data) ? data : [];
    } catch (error) {
      channels = [];
      logger.warn('audiobooks', 'Failed to load audiobook channels', error);
    }
    renderChannels();
  }

  function renderChannels() {
    const list = document.getElementById('ab-channel-list');
    if (!list) return;
    if (!channels.length) {
      bookSources.bind(list, [], 'channel');
      list.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No audiobook channels yet.</p>';
      return;
    }
    list.innerHTML = channels
      .map(
        channel => `
    <div style="padding:12px;background:rgba(255,255,255,0.03);border:1px solid ${channel.is_global ? 'rgba(245,158,11,0.3)' : 'rgba(255,255,255,0.07)'};border-radius:10px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(245,158,11,0.12);color:#f59e0b;flex-shrink:0;"><i data-lucide="radio-tower" style="width:22px;height:22px;"></i></div>
        <div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:14px;">${escapeHtml(channel.name)}</div><div style="font-size:11px;color:var(--text-muted);font-family:monospace;margin-top:3px;">${escapeHtml(channel.channel_id)}</div></div>
        <label style="font-size:12px;color:#fbbf24;white-space:nowrap;"><input type="checkbox" data-ab-channel-global="${channel.id}" ${channel.is_global ? 'checked' : ''}> All current and future children</label>
        <a href="https://www.youtube.com/channel/${encodeURIComponent(channel.channel_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#f59e0b;text-decoration:none;">Preview</a>
        <button class="btn btn-secondary" data-ab-channel-exclusions="${channel.id}" style="font-size:11px;padding:4px 8px;">Flagged</button>
        <button class="btn btn-secondary" data-ab-channel-delete="${channel.id}" style="font-size:11px;padding:4px 8px;color:#f87171;">Delete</button>
      </div>
      <div id="ab-channel-exclusions-${channel.id}" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);"></div>
    </div>
  `
      )
      .join('');
    bookSources.bind(list, channels, 'channel');
  }

  async function addAudiobookYoutubePlaylist() {
    const nameInput = document.getElementById('ab-ypl-name');
    const urlInput = document.getElementById('ab-ypl-url');
    const name = nameInput.value.trim();
    const url = urlInput.value.trim();
    if (!name || !url) return toast('Enter a display name and YouTube playlist URL.', true);
    const button = document.getElementById('ab-ypl-add');
    button.disabled = true;
    button.textContent = 'Loading playlist...';
    try {
      const result = await bookSources.create('ab-ypl-global', access =>
        jsonFetch(`${AUDIOBOOK_API}/youtube-playlists`, {
          method: 'POST',
          body: JSON.stringify({ name, url, ...access }),
        })
      );
      nameInput.value = '';
      urlInput.value = '';
      await loadYoutubePlaylists();
      const skipped = Number(result.skipped_unavailable || 0);
      toast(
        result.already_exists
          ? 'Playlist access saved.'
          : `Added ${result.item_count ?? result.video_count ?? 0} playable audiobooks from "${name}".${skipped ? ` Skipped ${skipped} unavailable.` : ''}`
      );
    } catch (error) {
      toast(error.message || 'Could not add that playlist.', true);
    } finally {
      button.disabled = false;
      button.innerHTML =
        '<i data-lucide="plus" style="width:16px;height:16px;margin-right:5px;vertical-align:-3px;"></i> Add Playlist';
      window.lucide?.createIcons({ el: button });
    }
  }

  async function loadYoutubePlaylists() {
    try {
      const data = await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists`);
      youtubePlaylists = Array.isArray(data) ? data : [];
    } catch (error) {
      youtubePlaylists = [];
      logger.warn('audiobooks', 'Failed to load audiobook playlists', error);
    }
    renderYoutubePlaylists();
  }

  function renderYoutubePlaylists() {
    const list = document.getElementById('ab-ypl-list');
    if (!list) return;
    if (!youtubePlaylists.length) {
      bookSources.bind(list, [], 'playlist');
      list.innerHTML =
        '<p style="color:var(--text-muted);font-size:13px;">No approved audiobook playlists yet.</p>';
      return;
    }
    list.innerHTML = youtubePlaylists
      .map(
        playlist => `
    <div style="padding:12px;background:rgba(255,255,255,.03);border:1px solid ${playlist.is_global ? 'rgba(245,158,11,.35)' : 'rgba(255,255,255,.08)'};border-radius:10px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="${escapeHtml(playlist.thumbnail_url || '')}" alt="" style="width:72px;height:48px;object-fit:cover;border-radius:7px;background:rgba(255,255,255,.05);">
        <div style="flex:1;min-width:0;"><div style="font-weight:700;">${escapeHtml(playlist.name)}</div><div style="font-size:11px;color:var(--text-muted);font-family:monospace;margin-top:3px;">${escapeHtml(playlist.playlist_id)}</div></div>
        <label style="font-size:12px;color:#fbbf24;white-space:nowrap;"><input type="checkbox" data-ab-ypl-global="${playlist.id}" ${playlist.is_global ? 'checked' : ''}> All current and future children</label>
        <a href="https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.playlist_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#f59e0b;text-decoration:none;">Preview</a>
        <button class="btn btn-secondary" data-ab-ypl-exclusions="${playlist.id}" style="font-size:11px;padding:4px 8px;">Flagged</button>
        <button class="btn btn-secondary" data-ab-ypl-delete="${playlist.id}" style="font-size:11px;padding:4px 8px;color:#f87171;">Delete</button>
      </div>
      <div id="ab-ypl-exclusions-${playlist.id}" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.08);"></div>
    </div>`
      )
      .join('');
    bookSources.bind(list, youtubePlaylists, 'playlist');
  }

  async function handleYoutubePlaylistChange(event) {
    const input = event.target.closest('[data-ab-ypl-global]');
    if (!input) return;
    try {
      await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists/${input.dataset.abYplGlobal}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_global: input.checked }),
      });
      await loadYoutubePlaylists();
    } catch (error) {
      input.checked = !input.checked;
      toast('Could not update that playlist.', true);
    }
  }

  async function handleYoutubePlaylistClick(event) {
    const exclusionsButton = event.target.closest('[data-ab-ypl-exclusions]');
    if (exclusionsButton) {
      const playlistId = exclusionsButton.dataset.abYplExclusions;
      const container = document.getElementById(`ab-ypl-exclusions-${playlistId}`);
      if (container.style.display === 'block') {
        container.style.display = 'none';
        return;
      }
      container.style.display = 'block';
      container.innerHTML =
        '<span style="font-size:12px;color:var(--text-muted);">Loading flagged audiobooks...</span>';
      try {
        const exclusions = await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists/${playlistId}/exclusions`);
        container.innerHTML = exclusions.length
          ? exclusions
              .map(
                item => `
        <div style="display:flex;gap:8px;align-items:center;padding:6px 0;">
          <span style="flex:1;font-size:12px;">${escapeHtml(item.title || item.youtube_id)}</span>
          <button class="btn btn-secondary" data-ab-ypl-restore="${playlistId}" data-youtube-id="${escapeHtml(item.youtube_id)}" style="font-size:10px;padding:3px 7px;">Restore</button>
        </div>`
              )
              .join('')
          : '<span style="font-size:12px;color:var(--text-muted);">No flagged audiobooks in this playlist.</span>';
      } catch (error) {
        container.innerHTML =
          '<span style="font-size:12px;color:#f87171;">Could not load flagged audiobooks.</span>';
      }
      return;
    }

    const restoreButton = event.target.closest('[data-ab-ypl-restore]');
    if (restoreButton) {
      try {
        await jsonFetch(
          `${AUDIOBOOK_API}/youtube-playlists/${restoreButton.dataset.abYplRestore}/exclusions/${encodeURIComponent(restoreButton.dataset.youtubeId)}`,
          { method: 'DELETE' }
        );
        const container = document.getElementById(`ab-ypl-exclusions-${restoreButton.dataset.abYplRestore}`);
        container.style.display = 'none';
        document.querySelector(`[data-ab-ypl-exclusions="${restoreButton.dataset.abYplRestore}"]`)?.click();
      } catch (error) {
        toast('Could not restore that audiobook.', true);
      }
      return;
    }

    const button = event.target.closest('[data-ab-ypl-delete]');
    if (!button) return;
    const playlist = youtubePlaylists.find(item => item.id === button.dataset.abYplDelete);
    if (!playlist || !confirm(`Remove the audiobook playlist "${playlist.name}"?`)) return;
    try {
      await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists/${playlist.id}`, { method: 'DELETE' });
      await loadYoutubePlaylists();
    } catch (error) {
      toast('Could not remove that playlist.', true);
    }
  }

  async function handleChannelListChange(event) {
    const input = event.target.closest('[data-ab-channel-global]');
    if (!input) return;
    try {
      await jsonFetch(`${AUDIOBOOK_API}/channels/${input.dataset.abChannelGlobal}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_global: input.checked }),
      });
      await loadChannels();
    } catch (error) {
      input.checked = !input.checked;
      toast('Could not update the channel.', true);
    }
  }

  async function handleChannelListClick(event) {
    const deleteButton = event.target.closest('[data-ab-channel-delete]');
    if (deleteButton) {
      const channel = channels.find(item => item.id === deleteButton.dataset.abChannelDelete);
      if (!channel || !confirm(`Remove the audiobook channel "${channel.name}"?`)) return;
      try {
        await jsonFetch(`${AUDIOBOOK_API}/channels/${channel.id}`, { method: 'DELETE' });
        await loadChannels();
      } catch (error) {
        toast('Could not remove the channel.', true);
      }
      return;
    }

    const exclusionsButton = event.target.closest('[data-ab-channel-exclusions]');
    if (exclusionsButton) {
      const channelId = exclusionsButton.dataset.abChannelExclusions;
      const container = document.getElementById(`ab-channel-exclusions-${channelId}`);
      if (container.style.display === 'block') {
        container.style.display = 'none';
        return;
      }
      container.style.display = 'block';
      container.innerHTML =
        '<span style="font-size:12px;color:var(--text-muted);">Loading flagged items...</span>';
      try {
        const exclusions = await jsonFetch(`${AUDIOBOOK_API}/channels/${channelId}/exclusions`);
        container.innerHTML = exclusions.length
          ? exclusions
              .map(
                item => `
        <div style="display:flex;gap:8px;align-items:center;padding:6px 0;">
          <span style="flex:1;font-size:12px;">${escapeHtml(item.title || item.youtube_id)}</span>
          <button class="btn btn-secondary" data-ab-remove-exclusion="${channelId}" data-youtube-id="${escapeHtml(item.youtube_id)}" style="font-size:10px;padding:3px 7px;">Restore</button>
        </div>
      `
              )
              .join('')
          : '<span style="font-size:12px;color:var(--text-muted);">No flagged items in this channel.</span>';
      } catch (error) {
        container.innerHTML = '<span style="font-size:12px;color:#f87171;">Could not load flagged items.</span>';
      }
      return;
    }

    const restoreButton = event.target.closest('[data-ab-remove-exclusion]');
    if (restoreButton) {
      try {
        await jsonFetch(
          `${AUDIOBOOK_API}/channels/${restoreButton.dataset.abRemoveExclusion}/exclusions/${encodeURIComponent(restoreButton.dataset.youtubeId)}`,
          { method: 'DELETE' }
        );
        const channelButton = document.querySelector(
          `[data-ab-channel-exclusions="${restoreButton.dataset.abRemoveExclusion}"]`
        );
        document.getElementById(`ab-channel-exclusions-${restoreButton.dataset.abRemoveExclusion}`).style.display =
          'none';
        channelButton?.click();
      } catch (error) {
        toast('Could not restore that audiobook.', true);
      }
    }
  }

  return {
    get channels() {
      return channels;
    },
    get youtubePlaylists() {
      return youtubePlaylists;
    },
    resolveAudiobookChannel,
    addAudiobookChannel,
    loadChannels,
    addAudiobookYoutubePlaylist,
    loadYoutubePlaylists,
    handleYoutubePlaylistChange,
    handleYoutubePlaylistClick,
    handleChannelListChange,
    handleChannelListClick,
  };
}
