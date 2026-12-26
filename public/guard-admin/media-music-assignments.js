export function createMusicAssignments({
  musicLibrary,
  musicRecipients,
  musicImport,
  mget,
  mpost,
  mdel,
  musicEscape,
  initMusicAdmin,
  loadStudents,
  playlistVideosCache,
  rememberMusicAssignment,
}) {
  let _playlistWired = false;
  let _playlistLoading = false;
  let _playlistAccessRequest = 0;
  function chooseChildrenButton(track, compact = false) {
    if (musicLibrary.students.length < 2) return '';
    const label = 'Choose children for ' + musicEscape(track.title);
    return `<button type="button" class="music-choose-children" data-song-children="${musicEscape(track.id)}" aria-haspopup="dialog" aria-label="${label}" title="${label}">
    <i data-lucide="users" aria-hidden="true"></i>${compact ? '' : 'Choose children'}</button>`;
  }

  function chooseSongChildren(track, opener) {
    if (musicImport.busy || _playlistLoading) return;
    musicRecipients.chooseMediaChildren({
      kind: 'song',
      heading: 'Add song to playlists',
      limits: 'Music limits',
      title: [track.title, track.artist].filter(Boolean).join(' · '),
      itemId: track.id,
      students: musicLibrary.students,
      assignments: musicLibrary.assignments,
      currentId: document.getElementById('playlist-student-sel').value,
      opener,
      search: document.getElementById('playlist-available-search'),
      submit: ids => mpost('/api/music/assign-many', { track_id: track.id, student_ids: ids }),
      onSaved(ids) {
        for (const id of ids) rememberMusicAssignment(id, track.id);
        loadPlaylistAssignView();
      },
    });
  }

  // Keep existing song buttons and in-flight assignments intact while typing.
  function filterApprovedSongs() {
    const search = document.getElementById('playlist-available-search');
    const list = document.getElementById('playlist-available-list');
    const rows = list.querySelectorAll('[data-song-search]');
    const terms = musicRecipients.mediaSearchText(search.value).split(' ').filter(Boolean);
    const filtering = Boolean(search.value.trim());
    let shown = 0;
    for (const row of rows) {
      row.hidden = !terms.every(term => row.dataset.songSearch.includes(term));
      if (!row.hidden) shown++;
    }
    document.getElementById('playlist-available-count').textContent = filtering
      ? `${shown} of ${rows.length} songs`
      : `${rows.length} not individually assigned`;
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
      const track = musicLibrary.tracks.find(
        t => t.id === button.dataset.songChildren && t.screened && t.active !== 0
      );
      if (track) chooseSongChildren(track, button);
    });
    const tab = document.querySelector('#tab-music [data-stab="mplay"]');
    tab.innerHTML = '<i data-lucide="list-music" style="width:16px;height:16px;"></i> Individual songs';
    panel.querySelector('h3').innerHTML =
      '<i data-lucide="list-music" class="h3-icon"></i> Individual songs for each child';
    panel.querySelector('.settings-hint').textContent =
      'Choose songs for the selected child here. Whole YouTube playlists have their own access controls.';
    const note = document.createElement('div');
    note.className = 'music-library-explanation';
    note.innerHTML =
      '<p>This library can include songs children saved from an approved YouTube playlist into their own mixes. Those songs appear individually here; the original playlist stays in YouTube Playlists.</p>' +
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
    searchBar.innerHTML =
      '<i data-lucide="search" aria-hidden="true"></i>' +
      '<input type="search" id="playlist-available-search" placeholder="Search by title or artist" aria-label="Search other approved songs by title or artist" aria-controls="playlist-available-list" autocomplete="off" disabled>' +
      '<button id="playlist-search-clear" type="button" hidden>Clear</button>';
    const empty = document.createElement('p');
    empty.id = 'playlist-search-empty';
    empty.hidden = true;
    empty.textContent = 'No matching songs. Try another title or artist.';
    available.before(searchBar, empty);
    const search = searchBar.querySelector('input');
    search.addEventListener('input', () => {
      filterApprovedSongs();
      available.scrollTop = 0;
    });
    searchBar.querySelector('button').addEventListener('click', () => {
      search.value = '';
      filterApprovedSongs();
      available.scrollTop = 0;
      search.focus();
    });
    document.getElementById('playlist-available-count').setAttribute('role', 'status');
    const assignedHelp = document.createElement('p');
    assignedHelp.className = 'settings-hint';
    assignedHelp.textContent =
      'Removing a song here removes its individual assignment. Access through an approved YouTube playlist is managed separately.';
    document.getElementById('playlist-assigned-list').before(assignedHelp);
    document.getElementById('playlist-add-all-btn').textContent = 'Add songs not in playlists';
    document
      .getElementById('playlist-assigned-list')
      .parentElement.parentElement.classList.add('music-playlist-columns');
    const layout = document.createElement('style');
    layout.textContent =
      '@media (max-width: 620px) { .music-playlist-columns { grid-template-columns: minmax(0, 1fr) !important; } .music-playlist-columns > div { min-width: 0; padding: 12px !important; } .music-playlist-columns > div > div:first-child { flex-wrap: wrap; } .music-playlist-song-row { flex-wrap: wrap; align-items: flex-start !important; } .music-playlist-song-row .music-playlist-song-info { flex: 1 1 calc(100% - 72px) !important; } .music-playlist-song-row .music-playlist-song-info > div:first-child { white-space: normal !important; overflow-wrap: anywhere; } .music-playlist-song-row .music-playlist-song-action { margin-left: 58px; max-width: calc(100% - 58px); white-space: normal; text-align: left; } }';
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
    const cached = playlistVideosCache.get(source.id);
    if (cached && cached.until > Date.now()) return cached.promise;
    const promise = mget(`/api/music/youtube-playlists/${encodeURIComponent(source.id)}/videos`);
    playlistVideosCache.set(source.id, { promise, until: Date.now() + 5 * 60000 });
    try {
      const videos = await promise;
      if (!Array.isArray(videos)) throw Error('Could not verify playlist songs.');
      return videos;
    } catch (error) {
      playlistVideosCache.delete(source.id);
      throw error;
    }
  }

  async function refreshMusicPlaylistAccess(studentId) {
    const request = ++_playlistAccessRequest;
    musicLibrary.playlistAccess = { studentId, status: 'checking', songs: new Map() };
    loadPlaylistAssignView();
    const assigned = new Set(musicLibrary.assignments[studentId] || []);
    const candidates = new Set(
      musicLibrary.tracks
        .filter(track => track.screened && track.active !== 0 && !assigned.has(track.id))
        .map(track => track.youtube_id)
        .filter(Boolean)
    );
    if (!candidates.size) {
      musicLibrary.playlistAccess = { studentId, status: 'ready', songs: new Map() };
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
              if (candidates.has(video.youtube_id) && !songs.has(video.youtube_id))
                songs.set(video.youtube_id, source.name || 'a playlist');
            }
          } catch (_) {
            failed++;
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(2, sources.length) }, worker));
      if (request !== _playlistAccessRequest) return;
      musicLibrary.playlistAccess = { studentId, status: failed ? 'partial' : 'ready', songs };
    } catch (_) {
      if (request !== _playlistAccessRequest) return;
      musicLibrary.playlistAccess = { studentId, status: 'error', songs: new Map() };
    }
    loadPlaylistAssignView();
  }

  // ── Playlists Tab ─────────────────────────────────────
  function populateMusicStudents(select) {
    const selected = select.value;
    select.replaceChildren(...musicLibrary.students.map(student => new Option(student.name, student.id)));
    if (musicLibrary.students.some(student => student.id === selected)) select.value = selected;
    if (!musicLibrary.students.length) select.add(new Option('No children available', ''));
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
      const text = document.createElement('p');
      text.textContent = message;
      text.setAttribute('role', 'status');
      list.append(text);
      if (retry) {
        const button = document.createElement('button');
        button.className = 'btn btn-secondary';
        button.textContent = 'Try again';
        button.addEventListener('click', refreshPlaylistsTab);
        list.append(button);
      }
    }
  }

  async function refreshPlaylistsTab() {
    if (_playlistLoading || musicImport.busy) return;
    _playlistLoading = true;
    const sel = document.getElementById('playlist-student-sel');
    const addAllBtn = document.getElementById('playlist-add-all-btn');
    const quickAddTrigger = document.getElementById('playlist-quick-add-btn');
    sel.disabled = addAllBtn.disabled = quickAddTrigger.disabled = true;
    playlistNotice('Loading children and playlists…');
    try {
      await initMusicAdmin();
      if (!musicLibrary.students.length) await loadStudents();
      populateMusicStudents(sel);
      const assignments = await mget('/api/music/assignments');
      if (!assignments || Array.isArray(assignments) || typeof assignments !== 'object' || assignments.error)
        throw Error('Could not load playlists.');
      musicLibrary.assignments = assignments;
      if (!_playlistWired) {
        _playlistWired = true;
        sel.addEventListener('change', () => {
          document.getElementById('quick-add-card').style.display = 'none';
          if (musicImport.mode === 'child') {
            musicImport.clear();
          }
          void refreshMusicPlaylistAccess(sel.value);
        });
        addAllBtn.addEventListener('click', async () => {
          if (document.getElementById('playlist-available-search').value.trim()) return;
          const sid = sel.value;
          if (!sid) return;
          const access = musicLibrary.playlistAccess;
          if (access?.studentId !== sid || access.status !== 'ready') return;
          const assigned = new Set(musicLibrary.assignments[sid] || []);
          const tracks = musicLibrary.tracks.filter(
            t => t.screened && t.active !== 0 && !assigned.has(t.id) && !access.songs.has(t.youtube_id)
          );
          addAllBtn.disabled = sel.disabled = true;
          let failed = 0;
          try {
            for (const track of tracks) {
              try {
                await mpost('/api/music/assign', { student_id: sid, track_id: track.id });
                rememberMusicAssignment(sid, track.id);
              } catch {
                failed++;
              }
            }
            window.showToast?.(
              failed
                ? tracks.length - failed + ' songs added; ' + failed + ' could not be added. Try again to finish.'
                : 'Screened songs added.',
              !!failed
            );
          } finally {
            sel.disabled = false;
            loadPlaylistAssignView();
          }
        });
        quickAddTrigger.textContent = '+ Add songs directly';
        quickAddTrigger.addEventListener('click', () => {
          const student = musicLibrary.students.find(item => item.id === sel.value);
          if (!student) return;
          document.getElementById('quick-add-child-name').textContent = student.name;
          document.getElementById('quick-add-card').style.display = 'block';
          document.getElementById('quick-add-fields').style.display = 'none';
          document.getElementById('quick-add-yt-url').focus();
        });
        document.getElementById('quick-add-close').addEventListener('click', () => {
          if (musicImport.busy) return;
          document.getElementById('quick-add-card').style.display = 'none';
          musicImport.clear();
        });
        document.getElementById('quick-add-lookup').addEventListener('click', () => {
          try {
            return musicImport.prepareMusicBatch(
              'child',
              musicImport.parseMusicLinks(document.getElementById('quick-add-yt-url').value)
            );
          } catch (error) {
            window.showToast?.(error.message, true);
          }
        });
      }
      void refreshMusicPlaylistAccess(sel.value);
    } catch (error) {
      ++_playlistAccessRequest;
      musicLibrary.playlistAccess = null;
      playlistNotice(error.message || 'Could not load playlists.', true);
    } finally {
      _playlistLoading = false;
      sel.disabled = !musicLibrary.students.length;
      quickAddTrigger.disabled = !musicLibrary.students.length;
      addAllBtn.disabled =
        !musicLibrary.students.length ||
        musicImport.busy ||
        musicLibrary.playlistAccess?.studentId !== sel.value ||
        musicLibrary.playlistAccess.status !== 'ready' ||
        !musicLibrary.tracks.some(
          t =>
            t.screened &&
            t.active !== 0 &&
            !(musicLibrary.assignments[sel.value] || []).includes(t.id) &&
            !musicLibrary.playlistAccess.songs.has(t.youtube_id)
        );
    }
  }

  function loadPlaylistAssignView() {
    const sel = document.getElementById('playlist-student-sel');
    const sid = sel.value;
    const assignedList = document.getElementById('playlist-assigned-list');
    const availableList = document.getElementById('playlist-available-list');
    const currentTitle = document.getElementById('playlist-current-title');

    const student = musicLibrary.students.find(s => s.id === sid);
    if (!student) {
      playlistNotice('Add a child to your family to create their music playlist.');
      return;
    }
    const studentName = musicEscape(student.name);

    const assignedIds = new Set(musicLibrary.assignments[sid] || []);
    const screened = musicLibrary.tracks.filter(t => t.screened && t.active !== 0);

    const assignedTracks = screened.filter(t => assignedIds.has(t.id));
    const availableTracks = screened.filter(t => !assignedIds.has(t.id));
    const access =
      musicLibrary.playlistAccess?.studentId === sid
        ? musicLibrary.playlistAccess
        : { status: 'checking', songs: new Map() };
    const individuallyAvailable = availableTracks.filter(t => !access.songs.has(t.youtube_id));

    if (currentTitle)
      currentTitle.textContent = `${student.name}'s individual songs (${assignedTracks.length} song${assignedTracks.length !== 1 ? 's' : ''})`;

    document.getElementById('playlist-add-all-btn').disabled =
      musicImport.busy || access.status !== 'ready' || !individuallyAvailable.length;
    // 1. Render Left Column: Assigned Songs
    if (!assignedTracks.length) {
      assignedList.innerHTML = `
      <div style="text-align:center; padding:30px 14px; color:var(--text-muted); font-size:13px; border:1px dashed rgba(255,255,255,0.08); border-radius:10px;">
        <div style="margin-bottom:8px; display:flex; justify-content:center; color:var(--text-muted); opacity:0.6;"><i data-lucide="music-4" style="width:24px;height:24px;"></i></div>
        No individual songs assigned to ${studentName} yet.<br>Choose <strong>Add song</strong> from the approved library.
      </div>`;
    } else {
      assignedList.innerHTML = assignedTracks
        .map((t, idx) => {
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
        })
        .join('');
    }

    // 2. Render Right Column: Available Library Songs
    if (!availableTracks.length) {
      availableList.innerHTML = `
      <div style="text-align:center; padding:30px 14px; color:var(--text-muted); font-size:13px; border:1px dashed rgba(255,255,255,0.08); border-radius:10px;">
        <div style="margin-bottom:8px; display:flex; justify-content:center; color:var(--text-muted); opacity:0.6;"><i data-lucide="party-popper" style="width:24px;height:24px;"></i></div>
        ${screened.length ? 'All approved library songs are individually assigned to ' + studentName + '.' : 'No screened songs yet. Add songs directly or approve songs in the Library.'}
      </div>`;
    } else {
      availableList.innerHTML = availableTracks
        .map(t => {
          const thumb = t.thumbnail_url || `https://img.youtube.com/vi/${t.youtube_id}/mqdefault.jpg`;
          const source = access.songs.get(t.youtube_id);
          const checking = access.status === 'checking';
          const uncertain = access.status === 'error' || access.status === 'partial';
          const note = source
            ? `<div style="font-size:11px;color:#a78bfa;">Already available through a playlist: ${musicEscape(source)}</div>`
            : uncertain
              ? '<div style="font-size:11px;color:#fbbf24;">Could not confirm playlist access</div>'
              : '';
          const buttonText = source
            ? 'Also add individually'
            : uncertain
              ? 'Add individually'
              : checking
                ? 'Checking playlists…'
                : 'Add song';
          return `
      <div class="music-playlist-song-row" data-song-search="${musicEscape(musicRecipients.mediaSearchText([t.title, t.artist, source].join(' ')))}" style="display:flex; align-items:center; gap:10px; padding:10px 12px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05); border-radius:10px;">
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
        })
        .join('');
    }

    document.getElementById('playlist-available-search').disabled = false;
    filterApprovedSongs();
    if (window.lucide) {
      setTimeout(() => window.lucide.createIcons(), 0);
    }
  }

  window.toggleAssign = async function (studentId, trackId, isAssigned, btn) {
    btn.disabled = true;
    try {
      if (isAssigned) {
        await mdel(`/api/music/assign/${studentId}/${trackId}`);
        if (musicLibrary.assignments[studentId])
          musicLibrary.assignments[studentId] = musicLibrary.assignments[studentId].filter(id => id !== trackId);
      } else {
        await mpost('/api/music/assign', { student_id: studentId, track_id: trackId });
        rememberMusicAssignment(studentId, trackId);
        const child = musicLibrary.students.find(s => s.id === studentId);
        window.showToast?.(child ? `Song added for ${child.name}.` : 'Song added.');
      }
      loadPlaylistAssignView();
    } catch (e) {
      btn.disabled = false;
      window.showToast?.(e.message || 'Could not update this playlist. Try again.', true);
    }
  };
  return { playlistNotice, refreshPlaylistsTab, loadPlaylistAssignView, populateMusicStudents, clarifyMusicLibraryViews };
}
