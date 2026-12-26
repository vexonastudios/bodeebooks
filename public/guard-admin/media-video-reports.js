export function createVideoReports({
  API,
  fetch,
  logger,
  apiKey,
  authHeaders,
  escapeHtml,
  loadApprovedChannels,
  loadYouTubePlaylists,
}) {
  function updateVideoFlagBadge(count) {
    const badge = document.getElementById('video-flags-badge');
    if (!badge) return;
    const pendingCount = Math.max(0, Number(count) || 0);
    badge.textContent = pendingCount > 99 ? '99+' : String(pendingCount);
    badge.style.display = pendingCount ? 'inline-flex' : 'none';
  }

  function formatVideoFlagTime(value) {
    if (!value) return '';
    const normalized = /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${String(value).replace(' ', 'T')}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  async function fetchPendingVideoFlags() {
    const response = await fetch(`${API}/video/flags?status=pending&limit=100`, {
      headers: { 'x-kiosk-key': apiKey() },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Could not load video flags');
    updateVideoFlagBadge(payload.pending_count);
    return payload;
  }

  async function refreshVideoFlagBadge() {
    try {
      return await fetchPendingVideoFlags();
    } catch (error) {
      logger.warn('video', 'Failed to refresh the video flag badge', error);
      return { items: [], pending_count: 0 };
    }
  }

  async function loadVideoFlags() {
    const section = document.getElementById('video-flag-review-section');
    const list = document.getElementById('video-flag-review-list');
    const count = document.getElementById('video-flag-review-count');
    if (!section || !list || !count) return;

    try {
      const payload = await fetchPendingVideoFlags();
      const flags = Array.isArray(payload.items) ? payload.items : [];
      section.style.display = flags.length ? 'block' : 'none';
      count.textContent = `${flags.length} awaiting review`;
      if (!flags.length) {
        list.innerHTML = '';
        return;
      }

      list.innerHTML = flags
        .map(flag => {
          const studentColor = /^#[0-9a-f]{3,8}$/i.test(flag.student_color || '') ? flag.student_color : '#a78bfa';
          const sourceKind = flag.source_type === 'playlist' ? 'playlist' : 'channel';
          const note = flag.reason_note
            ? `<div style="margin-top:7px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.045);color:var(--text-secondary);font-size:13px;line-height:1.45;">&ldquo;${escapeHtml(flag.reason_note)}&rdquo;</div>`
            : '';
          return `
        <article data-video-flag-card="${escapeHtml(flag.id)}" style="display:grid;grid-template-columns:132px minmax(0,1fr);gap:14px;padding:14px;border:1px solid rgba(255,255,255,0.09);border-radius:12px;background:rgba(10,15,28,0.58);">
          <a href="https://www.youtube.com/watch?v=${encodeURIComponent(flag.youtube_id)}" target="_blank" rel="noopener" title="Open this video on YouTube" style="display:block;position:relative;align-self:start;">
            <img src="https://img.youtube.com/vi/${encodeURIComponent(flag.youtube_id)}/mqdefault.jpg" alt="" style="display:block;width:132px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#111827;">
            <span style="position:absolute;inset:auto 7px 7px auto;padding:3px 7px;border-radius:6px;background:rgba(0,0,0,.78);color:#fff;font-size:10px;font-weight:700;">Preview</span>
          </a>
          <div style="min-width:0;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:750;color:var(--text-primary);line-height:1.35;overflow-wrap:anywhere;">${escapeHtml(flag.title || 'Untitled video')}</div>
                <div style="margin-top:4px;color:var(--text-muted);font-size:12px;">From ${escapeHtml(flag.source_name || 'removed source')} ${sourceKind}${flag.video_channel ? ` &bull; ${escapeHtml(flag.video_channel)}` : ''}</div>
              </div>
              <div style="color:var(--text-muted);font-size:11px;white-space:nowrap;">${escapeHtml(formatVideoFlagTime(flag.created_at))}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px;font-size:12px;">
              <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:999px;background:${studentColor}22;color:${studentColor};font-weight:800;">
                <span style="width:7px;height:7px;border-radius:50%;background:${studentColor};"></span>${escapeHtml(flag.student_name)}
              </span>
              <span style="color:#fca5a5;font-weight:700;">Flagged: ${escapeHtml(flag.reason_label || 'Something else')}</span>
            </div>
            ${note}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:11px;">
              <button type="button" class="btn btn-danger" data-video-flag-approve="${escapeHtml(flag.id)}" data-video-flag-source="${escapeHtml(flag.source_name || sourceKind)}" style="padding:7px 11px;font-size:12px;">Approve &amp; Block from this ${sourceKind}</button>
              <button type="button" class="btn btn-secondary" data-video-flag-dismiss="${escapeHtml(flag.id)}" style="padding:7px 11px;font-size:12px;">Keep Video</button>
            </div>
          </div>
        </article>`;
        })
        .join('');

      list.querySelectorAll('[data-video-flag-approve]').forEach(button => {
        button.addEventListener('click', () =>
          approveVideoFlag(button.dataset.videoFlagApprove, button.dataset.videoFlagSource)
        );
      });
      list.querySelectorAll('[data-video-flag-dismiss]').forEach(button => {
        button.addEventListener('click', () => dismissVideoFlag(button.dataset.videoFlagDismiss));
      });
    } catch (error) {
      logger.warn('video', 'Failed to load video flags', error);
      section.style.display = 'block';
      count.textContent = 'Could not load';
      list.innerHTML = `<div style="color:#fca5a5;font-size:13px;">${escapeHtml(error.message || 'Could not load video flags')}</div>`;
    }
  }

  async function approveVideoFlag(id, sourceName) {
    const confirmed = window.confirm(
      `Block this video from ${sourceName || 'its approved source'}? It will no longer appear for any child through that channel or playlist.`
    );
    if (!confirmed) return;
    try {
      const response = await fetch(`${API}/video/flags/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        headers: authHeaders(),
        body: '{}',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not block this video');
      window.showToast?.('Video blocked from its approved source');
      await loadVideoFlags();
      await Promise.all([loadApprovedChannels(), loadYouTubePlaylists()]);
    } catch (error) {
      window.showToast?.(error.message || 'Could not block this video', true);
    }
  }

  async function dismissVideoFlag(id) {
    try {
      const response = await fetch(`${API}/video/flags/${encodeURIComponent(id)}/dismiss`, {
        method: 'POST',
        headers: authHeaders(),
        body: '{}',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not dismiss this flag');
      window.showToast?.('Video kept; the child’s flag was dismissed');
      await loadVideoFlags();
    } catch (error) {
      window.showToast?.(error.message || 'Could not dismiss this flag', true);
    }
  }
  return { refreshVideoFlagBadge, loadVideoFlags };
}
