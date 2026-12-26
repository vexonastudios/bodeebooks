export function createMusicPlaylists({
  musicRecipients,
  musicLibrary,
  mget,
  mpost,
  musicEscape,
  musicPlaylistFetch,
  playlistVideosCache,
}) {
  let musicSources;
  let _youtubePlaylists = [];
  let _youtubePlaylistAssignments = {};
  // ── Approved YouTube Playlists ───────────────────────
  function wireMusicYoutubePlaylistButtons() {
    musicSources = musicRecipients.createSourcePicker(
      () => musicLibrary.students,
      (path, body) => (body ? mpost('/api/music/' + path, body) : mget('/api/music/' + path))
    );
    musicSources.setupForms('music-ypl-global');
    const studentSelect = document.getElementById('music-ypl-student');
    studentSelect.innerHTML = musicLibrary.students
      .map(student => `<option value="${musicEscape(student.id)}">${musicEscape(student.name)}</option>`)
      .join('');
    studentSelect.addEventListener('change', renderMusicYoutubePlaylistAssignments);

    document.getElementById('music-ypl-add').addEventListener('click', async () => {
      const name = document.getElementById('music-ypl-name').value.trim();
      const url = document.getElementById('music-ypl-url').value.trim();
      if (!name || !url) return alert('Enter a display name and YouTube playlist URL.');
      const button = document.getElementById('music-ypl-add');
      button.disabled = true;
      button.textContent = 'Loading playlist…';
      try {
        const result = await musicSources.create('music-ypl-global', access =>
          musicPlaylistFetch('/api/music/youtube-playlists', {
            method: 'POST',
            body: JSON.stringify({ name, url, ...access }),
          })
        );
        document.getElementById('music-ypl-name').value = '';
        document.getElementById('music-ypl-url').value = '';
        await refreshMusicYoutubePlaylists();
        const skipped = Number(result.skipped_unavailable || 0);
        window.showToast?.(
          result.already_exists
            ? 'Playlist access saved.'
            : `Added ${result.item_count ?? result.video_count ?? 0} playable songs from "${name}".${skipped ? ` Skipped ${skipped} unavailable.` : ''}`
        );
      } catch (error) {
        const message = error.message || 'Could not add that playlist.';
        if (window.showToast) window.showToast(message, true);
        else alert(message);
      } finally {
        button.disabled = false;
        button.innerHTML =
          '<i data-lucide="plus" style="width:16px;height:16px;margin-right:5px;vertical-align:-3px;"></i> Add Playlist';
        window.lucide?.createIcons({ el: button });
      }
    });

    document.getElementById('music-ypl-list').addEventListener('change', async event => {
      const input = event.target.closest('[data-music-ypl-global]');
      if (!input) return;
      try {
        await musicPlaylistFetch(`/api/music/youtube-playlists/${input.dataset.musicYplGlobal}`, {
          method: 'PATCH',
          body: JSON.stringify({ is_global: input.checked }),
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
      } catch (error) {
        alert(error.message || 'Could not remove that playlist.');
      }
    });

    document.getElementById('music-ypl-assignments').addEventListener('click', async event => {
      const button = event.target.closest('[data-music-ypl-assign]');
      if (!button) return;
      const studentId = studentSelect.value;
      const playlistId = button.dataset.id;
      try {
        if (button.dataset.musicYplAssign === 'add') {
          await musicPlaylistFetch(`/api/music/youtube-playlists/${playlistId}/assign`, {
            method: 'POST',
            body: JSON.stringify({ student_id: studentId }),
          });
        } else {
          await musicPlaylistFetch(`/api/music/youtube-playlists/${playlistId}/assign/${studentId}`, {
            method: 'DELETE',
          });
        }
        await refreshMusicYoutubePlaylists();
      } catch (error) {
        alert(error.message || 'Could not change playlist access.');
      }
    });
  }

  async function refreshMusicYoutubePlaylists() {
    playlistVideosCache.clear();
    try {
      const playlists = await musicPlaylistFetch('/api/music/youtube-playlists');
      _youtubePlaylistAssignments = await musicSources.assignmentsFor('playlist', playlists);
      _youtubePlaylists = playlists;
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
      musicSources.bind(list, [], 'playlist');
      list.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No approved music playlists yet.</p>';
      return;
    }
    list.innerHTML = _youtubePlaylists
      .map(
        playlist => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,255,255,.03);border:1px solid ${playlist.is_global ? 'rgba(139,92,246,.35)' : 'rgba(255,255,255,.08)'};border-radius:10px;">
      <img src="${musicEscape(playlist.thumbnail_url || '')}" alt="" style="width:72px;height:48px;object-fit:cover;border-radius:7px;background:rgba(255,255,255,.05);">
      <div style="flex:1;min-width:0;"><div style="font-weight:700;">${musicEscape(playlist.name)}</div><div style="font-size:11px;color:var(--text-muted);font-family:monospace;margin-top:3px;">${musicEscape(playlist.playlist_id)}</div></div>
      <label style="font-size:12px;color:#a78bfa;white-space:nowrap;"><input type="checkbox" data-music-ypl-global="${playlist.id}" ${playlist.is_global ? 'checked' : ''}> All current and future children</label>
      <a href="https://www.youtube.com/playlist?list=${encodeURIComponent(playlist.playlist_id)}" target="_blank" rel="noopener" style="font-size:12px;color:#a78bfa;text-decoration:none;">Preview</a>
      <button class="btn btn-secondary" data-music-ypl-delete="${playlist.id}" style="font-size:11px;padding:4px 8px;color:#f87171;">Delete</button>
    </div>`
      )
      .join('');
    musicSources.bind(list, _youtubePlaylists, 'playlist', {
      assignments: _youtubePlaylistAssignments,
      onSaved: renderMusicYoutubePlaylistAssignments,
    });
  }

  function renderMusicYoutubePlaylistAssignments() {
    const container = document.getElementById('music-ypl-assignments');
    const studentId = document.getElementById('music-ypl-student').value;
    const personal = _youtubePlaylists.filter(playlist => !playlist.is_global);
    const assigned = new Set(_youtubePlaylistAssignments[studentId] || []);
    if (!personal.length) {
      musicSources.bind(container, [], 'playlist', { currentId: studentId });
      container.innerHTML =
        '<p style="color:var(--text-muted);font-size:13px;">All approved playlists are currently global.</p>';
      return;
    }
    container.innerHTML = personal
      .map(playlist => {
        const hasAccess = assigned.has(playlist.id);
        return `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:9px;">
      <span style="font-size:20px;">🎵</span><div style="flex:1;font-size:13px;font-weight:600;">${musicEscape(playlist.name)}</div>
      <button class="btn btn-secondary" data-music-ypl-assign="${hasAccess ? 'remove' : 'add'}" data-id="${playlist.id}" style="font-size:11px;padding:4px 9px;">${hasAccess ? 'Remove' : 'Add'}</button>
    </div>`;
      })
      .join('');
    musicSources.bind(container, personal, 'playlist', {
      currentId: studentId,
      onSaved: renderMusicYoutubePlaylistAssignments,
    });
  }
  return {
    wireMusicYoutubePlaylistButtons,
    refreshMusicYoutubePlaylists,
    refreshForms: () => musicSources.refreshForms(),
  };
}
