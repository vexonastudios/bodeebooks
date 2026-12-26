export function createVideoPlaylists({
  API,
  fetch,
  authHeaders,
  logger,
  escapeHtml,
  bindMediaTitles,
  videoSources,
  videoJson,
  getStudents,
}) {
  function setupVideoPlaylists() {
    const sel = document.getElementById('vplay-student-sel');
    if (sel) {
      sel.addEventListener('change', () => renderVideoPlaylistTab());
    }
  }

  function populateVideoStudentSelects() {
    ['vplay-student-sel', 'vsett-student-sel', 'vhist-student-sel'].forEach(selId => {
      const sel = document.getElementById(selId);
      if (!sel) return;
      const val = sel.value;
      sel.innerHTML = getStudents().length
        ? getStudents()
            .map(s => {
              const av =
                !s.avatar || s.avatar.startsWith('data:') || s.avatar.startsWith('http') ? '👤' : s.avatar;
              return `<option value="${s.id}">${av} ${s.name}</option>`;
            })
            .join('')
        : '<option value="">No students</option>';
      if (getStudents().some(student => student.id === val)) sel.value = val;
    });
  }

  let _allLibraryVideos = [];
  let _assignedMap = null;
  let playlistEpoch = 0;
  function bindVideoTitles(list, videos, view, currentId) {
    bindMediaTitles(list, videos, {
      kind: 'video',
      view,
      currentId,
      students: () => getStudents(),
      getAssignments: async () => (_assignedMap ??= await videoJson('assignments')),
      submit: (video_id, student_ids) => videoJson('assign-many', { video_id, student_ids }),
      onSaved: view === 'library' ? null : renderVideoTitles,
    });
  }

  async function renderVideoPlaylistTab(loadedVideos) {
    const sel = document.getElementById('vplay-student-sel');
    if (!sel?.value) return;
    const epoch = ++playlistEpoch;
    const studentId = sel.value;
    // A reopened tab must not offer the previous child's controls during a refresh.
    for (const id of [
      'vplay-available-list',
      'vplay-assigned-list',
      'vplay-available-sources',
      'vplay-assigned-sources',
    ]) {
      document.getElementById(id)?.replaceChildren();
    }
    document.getElementById('vplay-current-title').textContent = 'Loading playlist…';
    try {
      const [videos, assignments] = await Promise.all([
        loadedVideos ?? videoJson('videos'),
        videoJson('assignments'),
      ]);
      if (epoch !== playlistEpoch || sel.value !== studentId) return;
      _allLibraryVideos = videos;
      _assignedMap = assignments;
    } catch (error) {
      if (epoch === playlistEpoch) {
        document.getElementById('vplay-current-title').textContent =
          'Could not load this playlist. Open Playlists to retry.';
        window.showToast?.(error.message, true);
      }
      return;
    }
    renderVideoTitles();
    await renderVideoSourceAssignments(studentId);
  }

  function renderVideoTitles() {
    if (!_assignedMap) return;
    const studentId = document.getElementById('vplay-student-sel').value;
    const childName = getStudents().find(s => s.id === studentId)?.name || 'Student';
    document.getElementById('vplay-current-title').textContent = `${childName}'s Playlist`;

    const assignedIds = new Set(_assignedMap[studentId] || []);
    const assigned = _allLibraryVideos.filter(v => assignedIds.has(v.id) && !v.is_global);
    const globalVids = _allLibraryVideos.filter(v => v.is_global && v.screened && v.active);
    const available = _allLibraryVideos.filter(
      v => !assignedIds.has(v.id) && !v.is_global && v.screened && v.active
    );

    const assignedList = document.getElementById('vplay-assigned-list');
    if (assignedList) {
      let html = '';
      if (globalVids.length) {
        html += `<div style="font-size:11px;color:#818cf8;font-weight:600;margin-bottom:6px;display:flex;align-items:center;gap:5px;"><i data-lucide="globe" style="width:12px;height:12px;"></i> Global Videos (all students)</div>`;
        html += globalVids
          .map(
            v => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:rgba(99,102,241,0.07);border:1px solid rgba(99,102,241,0.2);border-radius:8px;margin-bottom:4px;">
          <img src="${v.thumbnail_url || `https://img.youtube.com/vi/${v.youtube_id}/default.jpg`}" style="width:52px;height:39px;object-fit:cover;border-radius:5px;flex-shrink:0;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.title)}</div>
            <div style="font-size:10px;color:#818cf8;">🌐 Global — all students see this</div>
          </div>
        </div>`
          )
          .join('');
      }
      if (assigned.length) {
        if (globalVids.length)
          html += `<div style="font-size:11px;color:var(--text-muted);font-weight:600;margin:10px 0 6px;display:flex;align-items:center;gap:5px;"><i data-lucide="user" style="width:12px;height:12px;"></i> ${escapeHtml(childName)}'s Personal Playlist</div>`;
        html += assigned
          .map(
            (v, index) => `
        <div data-title-index="${index}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:8px;margin-bottom:4px;">
          <img src="${v.thumbnail_url || `https://img.youtube.com/vi/${v.youtube_id}/default.jpg`}" style="width:52px;height:39px;object-fit:cover;border-radius:5px;flex-shrink:0;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.title)}</div>
            <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(v.channel || '')}</div>
          </div>
          <button onclick="window._videoUnassign('${studentId}','${v.id}')"
            style="font-size:11px;padding:3px 8px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.2);color:#f87171;border-radius:6px;cursor:pointer;flex-shrink:0;">
            Remove
          </button>
        </div>`
          )
          .join('');
      }
      if (!globalVids.length && !assigned.length) {
        html =
          '<p style="color:var(--text-muted);font-size:13px;padding:12px 0;">No videos assigned yet. Add some from the library →</p>';
      }
      assignedList.innerHTML = html;
      bindVideoTitles(assignedList, assigned, 'current', studentId);
    }

    const availList = document.getElementById('vplay-available-list');
    const availCount = document.getElementById('vplay-available-count');
    if (availCount)
      availCount.textContent = `${available.length} screened video${available.length !== 1 ? 's' : ''}`;
    if (availList) {
      availList.innerHTML = available.length
        ? available
            .map(
              (v, index) => `
          <div data-title-index="${index}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:8px;margin-bottom:4px;">
            <img src="${v.thumbnail_url || `https://img.youtube.com/vi/${v.youtube_id}/default.jpg`}" style="width:52px;height:39px;object-fit:cover;border-radius:5px;flex-shrink:0;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.title)}</div>
              <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(v.channel || '')}</div>
            </div>
            <button onclick="window._videoAssign('${studentId}','${v.id}')"
              style="font-size:11px;padding:3px 8px;background:rgba(52,211,153,0.1);border:1px solid rgba(52,211,153,0.2);color:#34d399;border-radius:6px;cursor:pointer;flex-shrink:0;">
              + Add
            </button>
          </div>`
            )
            .join('')
        : '<p style="color:var(--text-muted);font-size:13px;padding:12px 0;">All screened videos are already assigned, or the library is empty.</p>';
      bindVideoTitles(availList, available, 'available', studentId);
    }
  }

  async function renderVideoSourceAssignments(studentId) {
    const currentElement = document.getElementById('vplay-assigned-sources');
    const availableElement = document.getElementById('vplay-available-sources');
    if (!currentElement || !availableElement) return;
    try {
      const [channels, playlists] = await Promise.all([videoJson('channels'), videoJson('youtube-playlists')]);
      const [channelAssignments, playlistAssignments] = await Promise.all([
        videoSources.assignmentsFor('channel', channels),
        videoSources.assignmentsFor('playlist', playlists),
      ]);
      if (document.getElementById('vplay-student-sel').value !== studentId) return;
      videoSources.remember('channel', channelAssignments);
      videoSources.remember('playlist', playlistAssignments);
      const render = () => {
        if (document.getElementById('vplay-student-sel').value !== studentId) return;
        const assignedChannelIds = new Set(channelAssignments[studentId] || []);
        const assignedPlaylistIds = new Set(playlistAssignments[studentId] || []);
        const sources = [
          ...channels.map(source => ({
            ...source,
            source_type: 'channel',
            assigned: assignedChannelIds.has(source.id),
          })),
          ...playlists.map(source => ({
            ...source,
            source_type: 'playlist',
            assigned: assignedPlaylistIds.has(source.id),
          })),
        ];
        const current = sources.filter(source => source.is_global || source.assigned);
        const available = sources.filter(source => !source.is_global && !source.assigned);

        const sourceRow = (source, action) => `
        <div style="display:flex;align-items:center;gap:9px;padding:9px 10px;background:${source.is_global ? 'rgba(99,102,241,0.07)' : 'rgba(255,255,255,0.03)'};border:1px solid ${source.is_global ? 'rgba(99,102,241,0.2)' : 'rgba(255,255,255,0.07)'};border-radius:8px;">
          <i data-lucide="${source.source_type === 'channel' ? 'tv-2' : 'list-video'}" style="width:16px;height:16px;color:${source.source_type === 'channel' ? '#34d399' : '#a78bfa'};flex-shrink:0;"></i>
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(source.name)}</div>
            <div style="font-size:10px;color:${source.is_global ? '#818cf8' : 'var(--text-muted)'};">${source.is_global ? 'Global — all students' : source.source_type === 'channel' ? 'YouTube channel' : 'YouTube playlist'}</div>
          </div>
          ${action ? `<button onclick="window._videoSourceAssignment('${source.source_type}','${source.id}','${studentId}','${action}')" style="font-size:11px;padding:3px 8px;background:${action === 'add' ? 'rgba(52,211,153,0.1)' : 'rgba(239,68,68,0.1)'};border:1px solid ${action === 'add' ? 'rgba(52,211,153,0.2)' : 'rgba(239,68,68,0.2)'};color:${action === 'add' ? '#34d399' : '#f87171'};border-radius:6px;cursor:pointer;">${action === 'add' ? '+ Add' : 'Remove'}</button>` : ''}
        </div>`;

        currentElement.innerHTML = current.length
          ? current.map(source => sourceRow(source, source.is_global ? null : 'remove')).join('')
          : '<p style="color:var(--text-muted);font-size:13px;">No approved sources assigned.</p>';
        availableElement.innerHTML = available.length
          ? available.map(source => sourceRow(source, 'add')).join('')
          : '<p style="color:var(--text-muted);font-size:13px;">No other non-global sources available.</p>';
        videoSources.bind(currentElement, current, 'mixed', {
          currentId: studentId,
          current: true,
          onSaved: render,
        });
        videoSources.bind(availableElement, available, 'mixed', { currentId: studentId, onSaved: render });
      };
      render();
    } catch (error) {
      if (document.getElementById('vplay-student-sel').value !== studentId) return;
      videoSources.bind(availableElement, [], 'mixed', { currentId: studentId });
      logger.warn('video', 'Failed to load approved source assignments', error);
      currentElement.innerHTML = '<p style="color:var(--accent-red);font-size:12px;">Failed to load sources.</p>';
      availableElement.innerHTML = '';
    }
  }

  window._videoSourceAssignment = async (sourceType, sourceId, studentId, action) => {
    const base = sourceType === 'channel' ? `channels/${sourceId}` : `youtube-playlists/${sourceId}`;
    await fetch(`${API}/video/${base}/assign${action === 'remove' ? `/${studentId}` : ''}`, {
      method: action === 'remove' ? 'DELETE' : 'POST',
      headers: authHeaders(),
      body: action === 'remove' ? undefined : JSON.stringify({ student_id: studentId }),
    });
    renderVideoSourceAssignments(studentId);
  };

  window._videoAssign = async (studentId, videoId) => {
    await videoJson('assign', { student_id: studentId, video_id: videoId });
    renderVideoPlaylistTab();
    if (window.showToast) window.showToast('✅ Video added to playlist!');
  };

  window._videoUnassign = async (studentId, videoId) => {
    await fetch(`${API}/video/assign/${studentId}/${videoId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    renderVideoPlaylistTab();
  };
  return {
    setupVideoPlaylists,
    populateVideoStudentSelects,
    renderVideoPlaylistTab,
    bindVideoTitles,
    invalidateAssignments() {
      _assignedMap = null;
    },
  };
}
