export function renderAudiobookShell(AUDIOBOOK_DEFAULT_MINUTES) {
  const root = document.getElementById('audiobook-admin-root');
  if (!root) return;
  root.innerHTML = `
    <div class="tab-header">
      <h1><i data-lucide="book-open" class="h1-icon"></i> Audiobooks</h1>
      <p style="color:var(--text-muted);font-size:14px;margin-top:4px;">Curate long-form audiobooks with their own listening allowance, separate from video and music time.</p>
    </div>

    <div style="display:flex;gap:8px;margin-bottom:24px;flex-wrap:wrap;">
      <button class="btn btn-secondary audiobook-stab active-stab" data-abtab="ab-library"><i data-lucide="library" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Library</button>
      <button class="btn btn-secondary audiobook-stab" data-abtab="ab-channels"><i data-lucide="radio-tower" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Channels</button>
      <button class="btn btn-secondary audiobook-stab" data-abtab="ab-youtube-playlists"><i data-lucide="list-video" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> YouTube Playlists</button>
      <button class="btn btn-secondary audiobook-stab" data-abtab="ab-playlists"><i data-lucide="list-video" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Student Shelves</button>
      <button class="btn btn-secondary audiobook-stab" data-abtab="ab-settings"><i data-lucide="settings" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Per-Student Settings</button>
      <button class="btn btn-secondary audiobook-stab" data-abtab="ab-history"><i data-lucide="bar-chart-2" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Listening History</button>
    </div>

    <div class="audiobook-stab-body" id="ab-library">
      <div class="settings-section" style="margin-bottom:24px;">
        <h3><i data-lucide="clock" class="h3-icon"></i> Global Audiobook Hours</h3>
        <p class="settings-hint">Audiobooks have their own schedule and do not use video or music minutes.</p>
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-top:12px;">
          <div class="form-group" style="margin:0;"><label>From</label><input type="time" id="ab-start-time" class="admin-input" style="max-width:130px;"></div>
          <div class="form-group" style="margin:0;"><label>Until</label><input type="time" id="ab-end-time" class="admin-input" style="max-width:130px;"></div>
          <div style="display:flex;align-items:center;gap:8px;padding-top:18px;"><input type="checkbox" id="ab-enabled" style="width:15px;height:15px;cursor:pointer;"><label for="ab-enabled" style="cursor:pointer;font-size:14px;">Audiobooks enabled</label></div>
          <button class="btn btn-secondary" id="ab-save-global" style="margin-top:18px;">Save</button>
          <span id="ab-global-saved" role="status" style="font-size:13px;margin-top:18px;"></span>
          <button class="btn btn-secondary" id="ab-retry-global" hidden>Try loading hours again</button>
        </div>
      </div>

      <div class="settings-section" style="margin-bottom:24px;">
        <h3><i data-lucide="plus-circle" class="h3-icon"></i> Add an Audiobook</h3>
        <p class="settings-hint">Paste the YouTube URL for a full audiobook or approved long-form reading.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
          <input type="text" id="ab-youtube-url" class="admin-input" placeholder="https://youtube.com/watch?v=... or video ID" style="flex:1;min-width:240px;">
          <button class="btn btn-primary" type="button" data-youtube-search-target="audiobook" data-youtube-search-type="video">Search YouTube</button>
          <button class="btn btn-secondary" id="ab-lookup"><i data-lucide="search" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Look Up</button>
        </div>
        <div id="ab-preview" style="display:none;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px;margin-top:12px;">
          <div style="display:flex;gap:14px;align-items:flex-start;">
            <img id="ab-preview-thumb" src="" alt="" style="width:96px;height:72px;object-fit:cover;border-radius:8px;flex-shrink:0;">
            <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
              <input type="text" id="ab-title" class="admin-input" placeholder="Audiobook title">
              <input type="text" id="ab-author" class="admin-input" placeholder="Author / Narrator">
              <input type="hidden" id="ab-youtube-id">
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-muted);"><input type="checkbox" id="ab-screened" style="width:14px;height:14px;"> I previewed this audiobook and approve it</label>
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#fbbf24;"><input type="checkbox" id="ab-global" style="width:14px;height:14px;"> Add to every student's shelf</label>
            </div>
          </div>
          <div style="display:flex;gap:10px;margin-top:12px;justify-content:flex-end;">
            <button class="btn btn-secondary" id="ab-cancel">Cancel</button>
            <button class="btn btn-primary" id="ab-add"><i data-lucide="plus" style="width:16px;height:16px;margin-right:4px;vertical-align:-3px;"></i> Add to Library</button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3><i data-lucide="library" class="h3-icon"></i> Audiobook Library</h3>
        <p class="settings-hint" id="ab-count">Loading...</p>
        <p class="settings-hint" style="color:#fbbf24;margin-top:6px;">Unscreened items stay hidden from every student until approved.</p>
        <div id="ab-library-list" style="margin-top:14px;display:flex;flex-direction:column;gap:8px;"></div>
      </div>
    </div>

    <div class="audiobook-stab-body" id="ab-channels" style="display:none;">
      <div class="settings-section" style="margin-bottom:24px;">
        <h3><i data-lucide="radio-tower" class="h3-icon"></i> Add an Audiobook Channel</h3>
        <p class="settings-hint">Add a curated YouTube audiobook or read-aloud channel. Its recent uploads appear together on the children's Audiobook shelf.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin-top:14px;">
          <div class="form-group" style="margin:0;"><label>Channel Name</label><input type="text" id="ab-channel-name" class="admin-input" placeholder="e.g. Classic Read Alouds"></div>
          <div class="form-group" style="margin:0;"><label>YouTube Channel ID or URL</label><div style="display:flex;gap:8px;flex-wrap:wrap;"><input type="text" id="ab-channel-id" class="admin-input" placeholder="UC... or youtube.com/@handle" style="flex:1;min-width:min(100%,220px);"><button type="button" class="btn btn-primary" data-youtube-search-target="audiobook-channel" data-youtube-search-type="channel">Search YouTube</button><button class="btn btn-secondary" id="ab-channel-resolve">Extract ID</button></div></div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;color:#fbbf24;"><input type="checkbox" id="ab-channel-global" checked style="width:14px;height:14px;"> Visible to every student</label>
        <button class="btn btn-primary" id="ab-channel-add" style="margin-top:14px;"><i data-lucide="plus" style="width:16px;height:16px;margin-right:4px;vertical-align:-3px;"></i> Add Channel</button>
      </div>
      <div class="settings-section">
        <h3><i data-lucide="list" class="h3-icon"></i> Approved Audiobook Channels</h3>
        <p class="settings-hint">Choose children here or manage individual access in Student Shelves.</p>
        <div id="ab-channel-list" style="margin-top:14px;display:flex;flex-direction:column;gap:8px;"></div>
      </div>
    </div>

    <div class="audiobook-stab-body" id="ab-youtube-playlists" style="display:none;">
      <div class="settings-section" style="margin-bottom:24px;">
        <h3><i data-lucide="list-video" class="h3-icon"></i> Add an Audiobook Playlist</h3>
        <p class="settings-hint">Paste a complete YouTube playlist of audiobooks or read-alouds. New items added on YouTube stay synchronized here.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;margin-top:14px;">
          <div class="form-group" style="margin:0;"><label>Display Name</label><input id="ab-ypl-name" class="admin-input" placeholder="e.g. Classic Adventures"></div>
          <div class="form-group" style="margin:0;"><label>YouTube Playlist URL</label><input id="ab-ypl-url" class="admin-input" placeholder="https://youtube.com/playlist?list=PL..."></div>
        </div>
        <button class="btn btn-secondary" type="button" data-youtube-search-target="audiobook-playlist" data-youtube-search-type="playlist" style="margin-top:14px;">Search YouTube Playlists</button>
        <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;color:#fbbf24;"><input type="checkbox" id="ab-ypl-global" checked> Visible to every student</label>
        <button class="btn btn-primary" id="ab-ypl-add" style="margin-top:14px;"><i data-lucide="plus" style="width:16px;height:16px;margin-right:5px;vertical-align:-3px;"></i> Add Playlist</button>
      </div>
      <div class="settings-section">
        <h3><i data-lucide="list" class="h3-icon"></i> Approved Audiobook Playlists</h3>
        <p class="settings-hint">Choose children here or manage individual access in Student Shelves.</p>
        <div id="ab-ypl-list" style="margin-top:14px;display:flex;flex-direction:column;gap:8px;"></div>
      </div>
    </div>

    <div class="audiobook-stab-body" id="ab-playlists" style="display:none;">
      <div class="settings-section">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:20px;">
          <div><h3 style="margin:0;"><i data-lucide="library" class="h3-icon"></i> Student Audiobook Shelves</h3><p class="settings-hint" style="margin-top:4px;">Assign screened audiobooks to each child. Global items already appear for everyone.</p></div>
          <div class="form-group" style="margin:0;min-width:240px;"><label>Select Child</label><select id="ab-play-student" class="admin-select"></select></div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;">
          <div style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:18px;"><h4 id="ab-current-title" style="margin:0 0 14px;">Current Shelf</h4><div id="ab-assigned-list" style="display:flex;flex-direction:column;gap:8px;min-height:120px;"></div></div>
          <div style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:18px;"><h4 style="margin:0 0 14px;">Available Library</h4><div id="ab-available-list" style="display:flex;flex-direction:column;gap:8px;min-height:120px;"></div></div>
        </div>
        <div style="margin-top:22px;background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:18px;">
          <h4 style="margin:0 0 4px;">Audiobook Channels</h4>
          <p class="settings-hint" style="margin-bottom:14px;">Global channels are automatic. Assign personal channels here.</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;">
            <div><h5 style="margin:0 0 10px;">Current Channels</h5><div id="ab-assigned-channels" style="display:flex;flex-direction:column;gap:8px;"></div></div>
            <div><h5 style="margin:0 0 10px;">Available Channels</h5><div id="ab-available-channels" style="display:flex;flex-direction:column;gap:8px;"></div></div>
          </div>
        </div>
        <div style="margin-top:22px;background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:18px;">
          <h4 style="margin:0 0 4px;">Audiobook YouTube Playlists</h4>
          <p class="settings-hint" style="margin-bottom:14px;">Global playlists are automatic. Assign personal playlists here.</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px;">
            <div><h5 style="margin:0 0 10px;">Current Playlists</h5><div id="ab-assigned-youtube-playlists" style="display:flex;flex-direction:column;gap:8px;"></div></div>
            <div><h5 style="margin:0 0 10px;">Available Playlists</h5><div id="ab-available-youtube-playlists" style="display:flex;flex-direction:column;gap:8px;"></div></div>
          </div>
        </div>
      </div>
    </div>

    <div class="audiobook-stab-body" id="ab-settings" style="display:none;">
      <div class="settings-section">
        <h3><i data-lucide="sliders-horizontal" class="h3-icon"></i> Per-Student Audiobook Settings</h3>
        <p class="settings-hint">The default daily allowance is ${AUDIOBOOK_DEFAULT_MINUTES} minutes, separate from video time.</p>
        <div class="form-group" style="max-width:260px;margin:18px 0;"><label>Student</label><select id="ab-settings-student" class="admin-select"></select></div>
        <div style="display:flex;flex-direction:column;gap:16px;max-width:440px;">
          <div class="form-group"><label>Max Daily Audiobook Time (minutes)</label><input type="number" id="ab-max-minutes" class="admin-input" min="5" max="720" value="${AUDIOBOOK_DEFAULT_MINUTES}" style="max-width:130px;"></div>
          <label style="display:flex;align-items:flex-start;gap:10px;font-size:14px;"><input type="checkbox" id="ab-require-completion" checked style="width:15px;height:15px;margin-top:3px;"><span><strong>Require school completion first</strong><br><span class="settings-hint">The audiobook shelf stays locked until required subjects are complete.</span></span></label>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-primary" id="ab-save-student"><i data-lucide="save" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Save Settings</button>
            <button class="btn btn-secondary" id="ab-override"><i data-lucide="unlock" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Bypass School/Schedule Today</button>
            <button class="btn btn-secondary" id="ab-override-all"><i data-lucide="users" style="width:16px;height:16px;margin-right:6px;vertical-align:-3px;"></i> Bypass for All Today</button>
          </div>
          <p id="ab-settings-status" role="status" style="font-size:13px;margin:0;"></p>
          <button class="btn btn-secondary" id="ab-retry-settings" hidden>Try loading settings again</button>
          <span id="ab-override-status" style="display:none;font-size:12px;color:#fbbf24;"></span>
          <div style="margin-top:4px;padding:14px;border:1px solid rgba(245,158,11,.24);background:rgba(245,158,11,.07);border-radius:10px;">
            <div style="font-size:14px;font-weight:700;color:#fbbf24;">Extra time today</div>
            <p class="settings-hint" style="margin:4px 0 10px;">Adds a limited amount for this student today only. It does not change their normal daily allowance.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-secondary ab-add-time" data-minutes="15">+15 minutes</button>
              <button class="btn btn-secondary ab-add-time" data-minutes="30">+30 minutes</button>
              <button class="btn btn-secondary ab-add-time" data-minutes="60">+60 minutes</button>
            </div>
            <div id="ab-extra-time-status" style="margin-top:9px;font-size:12px;color:#fdba74;"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="audiobook-stab-body" id="ab-history" style="display:none;">
      <div class="settings-section">
        <h3><i data-lucide="bar-chart-3" class="h3-icon"></i> Audiobook Listening History</h3>
        <p class="settings-hint">Daily audiobook time per student for the last 30 days.</p>
        <div class="form-group" style="max-width:260px;margin:18px 0;"><label>Student</label><select id="ab-history-student" class="admin-select"></select></div>
        <div id="ab-history-table"></div>
      </div>
    </div>
  `;
  window.lucide?.createIcons({ el: root });
}
