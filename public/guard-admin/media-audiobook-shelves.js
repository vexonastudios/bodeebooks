export function createAudiobookShelves({
  AUDIOBOOK_API,
  bookSources,
  bookCatalog,
  bindMediaTitles,
  escapeHtml,
  jsonFetch,
  toast,
  getStudents,
  getItems,
}) {
  let assignments = null;
  let channelAssignments = {};
  let youtubePlaylistAssignments = {};
  function bindAudiobookTitles(list, books, view, currentId) {
    bindMediaTitles(list, books, {
      kind: 'audiobook',
      view,
      currentId,
      students: getStudents,
      getAssignments: async () => (assignments ??= await jsonFetch(`${AUDIOBOOK_API}/assignments`)),
      submit: (audiobook_id, student_ids) =>
        jsonFetch(`${AUDIOBOOK_API}/assign-many`, {
          method: 'POST',
          body: JSON.stringify({ audiobook_id, student_ids }),
        }),
      onSaved: view === 'library' ? null : renderStudentShelf,
    });
  }
  let shelfEpoch = 0;
  async function loadAssignmentsAndRender() {
    const epoch = ++shelfEpoch;
    assignments = null;
    document.getElementById('ab-current-title').textContent = 'Loading shelves…';
    for (const id of [
      'ab-assigned-list',
      'ab-available-list',
      'ab-assigned-channels',
      'ab-available-channels',
      'ab-assigned-youtube-playlists',
      'ab-available-youtube-playlists',
    ])
      document.getElementById(id).replaceChildren();
    try {
      const maps = await Promise.all([
        jsonFetch(`${AUDIOBOOK_API}/assignments`),
        jsonFetch(`${AUDIOBOOK_API}/channel-assignments`),
        jsonFetch(`${AUDIOBOOK_API}/youtube-playlist-assignments`),
      ]);
      if (epoch !== shelfEpoch) return;
      [assignments, channelAssignments, youtubePlaylistAssignments] = maps;
    } catch (error) {
      if (epoch !== shelfEpoch) return;
      document.getElementById('ab-current-title').textContent =
        'Could not load the shelves. Open Student Shelves to retry.';
      return;
    }
    bookSources.remember('channel', channelAssignments);
    bookSources.remember('playlist', youtubePlaylistAssignments);
    renderStudentShelf();
  }

  function shelfRow(item, action, index) {
    const isGlobal = !!item.is_global;
    return `<div data-title-index="${index}" style="display:flex;align-items:center;gap:10px;padding:9px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:9px;">
    <img src="${escapeHtml(item.thumbnail_url || `https://img.youtube.com/vi/${item.youtube_id}/default.jpg`)}" alt="" style="width:52px;height:39px;object-fit:cover;border-radius:5px;">
    <div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.title)}</div><div style="font-size:11px;color:var(--text-muted);">${isGlobal ? 'All students' : escapeHtml(item.author || '')}</div></div>
    ${isGlobal ? '<span style="font-size:11px;color:#fbbf24;">Global</span>' : `<button class="btn btn-secondary" data-ab-shelf-action="${action}" data-id="${item.id}" style="font-size:11px;padding:4px 8px;">${action === 'remove' ? 'Remove' : 'Add'}</button>`}
  </div>`;
  }

  function renderStudentShelf() {
    const { channels, youtubePlaylists } = bookCatalog;
    if (!assignments) return;
    const studentId = document.getElementById('ab-play-student').value;
    const student = getStudents().find(candidate => candidate.id === studentId);
    const assignedIds = new Set(assignments[studentId] || []);
    const screened = getItems().filter(item => item.active !== 0 && item.screened);
    const current = screened.filter(item => item.is_global || assignedIds.has(item.id));
    const available = screened.filter(item => !item.is_global && !assignedIds.has(item.id));
    document.getElementById('ab-current-title').textContent =
      `${student?.name || 'Student'}'s Shelf (${current.length})`;
    document.getElementById('ab-assigned-list').innerHTML = current.length
      ? current.map((item, index) => shelfRow(item, 'remove', index)).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No audiobooks assigned yet.</p>';
    document.getElementById('ab-available-list').innerHTML = available.length
      ? available.map((item, index) => shelfRow(item, 'add', index)).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No additional screened audiobooks available.</p>';

    bindAudiobookTitles(document.getElementById('ab-assigned-list'), current, 'current', studentId);
    bindAudiobookTitles(document.getElementById('ab-available-list'), available, 'available', studentId);

    const assignedChannelIds = new Set(channelAssignments[studentId] || []);
    const currentChannels = channels.filter(channel => channel.is_global || assignedChannelIds.has(channel.id));
    const availableChannels = channels.filter(
      channel => !channel.is_global && !assignedChannelIds.has(channel.id)
    );
    document.getElementById('ab-assigned-channels').innerHTML = currentChannels.length
      ? currentChannels.map(channel => channelShelfRow(channel, channel.is_global ? null : 'remove')).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No audiobook channels assigned.</p>';
    document.getElementById('ab-available-channels').innerHTML = availableChannels.length
      ? availableChannels.map(channel => channelShelfRow(channel, 'add')).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No additional personal channels available.</p>';

    const assignedYoutubeIds = new Set(youtubePlaylistAssignments[studentId] || []);
    const currentYoutubePlaylists = youtubePlaylists.filter(
      playlist => playlist.is_global || assignedYoutubeIds.has(playlist.id)
    );
    const availableYoutubePlaylists = youtubePlaylists.filter(
      playlist => !playlist.is_global && !assignedYoutubeIds.has(playlist.id)
    );
    document.getElementById('ab-assigned-youtube-playlists').innerHTML = currentYoutubePlaylists.length
      ? currentYoutubePlaylists
          .map(playlist => youtubePlaylistShelfRow(playlist, playlist.is_global ? null : 'remove'))
          .join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No audiobook playlists assigned.</p>';
    document.getElementById('ab-available-youtube-playlists').innerHTML = availableYoutubePlaylists.length
      ? availableYoutubePlaylists.map(playlist => youtubePlaylistShelfRow(playlist, 'add')).join('')
      : '<p style="color:var(--text-muted);font-size:13px;">No additional personal playlists available.</p>';
    const options = { currentId: studentId, onSaved: renderStudentShelf };
    const currentOptions = { ...options, current: true };
    bookSources.bind(document.getElementById('ab-assigned-channels'), currentChannels, 'channel', currentOptions);
    bookSources.bind(document.getElementById('ab-available-channels'), availableChannels, 'channel', options);
    bookSources.bind(
      document.getElementById('ab-assigned-youtube-playlists'),
      currentYoutubePlaylists,
      'playlist',
      currentOptions
    );
    bookSources.bind(
      document.getElementById('ab-available-youtube-playlists'),
      availableYoutubePlaylists,
      'playlist',
      options
    );
  }

  function channelShelfRow(channel, action) {
    const actionButton = action
      ? `<button class="btn btn-secondary" data-ab-channel-shelf-action="${action}" data-id="${channel.id}" style="font-size:11px;padding:4px 8px;">${action === 'remove' ? 'Remove' : 'Add'}</button>`
      : '<span style="font-size:11px;color:#fbbf24;">Global</span>';
    return `<div style="display:flex;align-items:center;gap:10px;padding:9px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:9px;">
    <div style="width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(245,158,11,0.12);color:#f59e0b;"><i data-lucide="radio-tower" style="width:18px;height:18px;"></i></div>
    <div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(channel.name)}</div><div style="font-size:10px;color:var(--text-muted);">Whole YouTube channel</div></div>
    ${actionButton}
  </div>`;
  }

  function youtubePlaylistShelfRow(playlist, action) {
    const actionButton = action
      ? `<button class="btn btn-secondary" data-ab-ypl-shelf-action="${action}" data-id="${playlist.id}" style="font-size:11px;padding:4px 8px;">${action === 'remove' ? 'Remove' : 'Add'}</button>`
      : '<span style="font-size:11px;color:#fbbf24;">Global</span>';
    return `<div style="display:flex;align-items:center;gap:10px;padding:9px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:9px;">
    <div style="width:38px;height:38px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:rgba(245,158,11,.12);color:#f59e0b;"><i data-lucide="list-video" style="width:18px;height:18px;"></i></div>
    <div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(playlist.name)}</div><div style="font-size:10px;color:var(--text-muted);">Synchronized YouTube playlist</div></div>
    ${actionButton}
  </div>`;
  }

  async function handleShelfClick(event) {
    const button = event.target.closest('[data-ab-shelf-action]');
    if (!button) return;
    const studentId = document.getElementById('ab-play-student').value;
    try {
      if (button.dataset.abShelfAction === 'add') {
        await jsonFetch(`${AUDIOBOOK_API}/assign`, {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId, audiobook_id: button.dataset.id }),
        });
      } else {
        await jsonFetch(`${AUDIOBOOK_API}/assign/${studentId}/${button.dataset.id}`, { method: 'DELETE' });
      }
      await loadAssignmentsAndRender();
    } catch (error) {
      toast('Could not update the student shelf.', true);
    }
  }

  async function handleChannelShelfClick(event) {
    const button = event.target.closest('[data-ab-channel-shelf-action]');
    if (!button) return;
    const studentId = document.getElementById('ab-play-student').value;
    try {
      if (button.dataset.abChannelShelfAction === 'add') {
        await jsonFetch(`${AUDIOBOOK_API}/channels/${button.dataset.id}/assign`, {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId }),
        });
      } else {
        await jsonFetch(`${AUDIOBOOK_API}/channels/${button.dataset.id}/assign/${studentId}`, {
          method: 'DELETE',
        });
      }
      await loadAssignmentsAndRender();
      window.lucide?.createIcons();
    } catch (error) {
      toast('Could not update the student channel.', true);
    }
  }

  async function handleYoutubePlaylistShelfClick(event) {
    const button = event.target.closest('[data-ab-ypl-shelf-action]');
    if (!button) return;
    const studentId = document.getElementById('ab-play-student').value;
    try {
      if (button.dataset.abYplShelfAction === 'add') {
        await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists/${button.dataset.id}/assign`, {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId }),
        });
      } else {
        await jsonFetch(`${AUDIOBOOK_API}/youtube-playlists/${button.dataset.id}/assign/${studentId}`, {
          method: 'DELETE',
        });
      }
      await loadAssignmentsAndRender();
    } catch (error) {
      toast('Could not update the student playlist.', true);
    }
  }

  return {
    bindAudiobookTitles,
    loadAssignmentsAndRender,
    renderStudentShelf,
    handleShelfClick,
    handleChannelShelfClick,
    handleYoutubePlaylistShelfClick,
    invalidateAssignments() {
      assignments = null;
    },
  };
}
