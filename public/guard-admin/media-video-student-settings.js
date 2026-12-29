// Keep the read sequence per dashboard so a late response cannot populate a different child.
export function createVideoStudentSettings({ API, fetch, logger, apiKey, authHeaders, getStudents }) {
  const VIDEO_DEFAULT_MINUTES = window.BODEE_MEDIA_DEFAULTS.video.dailyMinutes;
  function setupVideoStudentSettings() {
    const sel = document.getElementById('vsett-student-sel');
    if (sel) sel.addEventListener('change', loadVideoStudentSettingsForm);

    document.getElementById('vsett-save-btn')?.addEventListener('click', saveVideoStudentSettings);

    // Override Today button
    document.getElementById('vsett-override-btn')?.addEventListener('click', toggleOverrideToday);
    document.getElementById('vsett-override-all-btn')?.addEventListener('click', overrideAllToday);
  }

  let videoSettingsLoadSequence = 0;
  async function loadVideoStudentSettingsForm() {
    const sel = document.getElementById('vsett-student-sel');
    if (!sel?.value) return;
    const child = sel.value,
      sequence = ++videoSettingsLoadSequence;
    const maxEl = document.getElementById('vsett-max-min'),
      reqEl = document.getElementById('vsett-req-completion'),
      button = document.getElementById('vsett-save-btn');
    for (const node of [maxEl, reqEl, button]) if (node) node.disabled = true;
    if (button) {
      button.dataset.loadFailed = '';
      button.textContent = 'Loading…';
    }
    const saved = document.getElementById('vsett-saved');
    if (saved) saved.style.display = 'none';
    try {
      const response = await fetch(API + '/video/student-settings/' + child, {
        headers: { 'x-kiosk-key': apiKey() },
        signal: AbortSignal.timeout(20000),
      });
      const settings = await response.json();
      if (sequence !== videoSettingsLoadSequence || sel.value !== child) return;
      if (!response.ok || settings.error) throw new Error(settings.error || 'Could not load these settings.');
      if (maxEl) maxEl.value = settings.max_daily_minutes ?? VIDEO_DEFAULT_MINUTES;
      if (reqEl) reqEl.checked = !!settings.require_completion;
      renderOverrideState(settings.override_date);
      for (const node of [maxEl, reqEl, button]) if (node) node.disabled = false;
      if (button) button.textContent = 'Save Settings';
    } catch (error) {
      if (sequence !== videoSettingsLoadSequence || sel.value !== child) return;
      if (button) {
        button.disabled = false;
        button.dataset.loadFailed = 'true';
        button.textContent = 'Retry loading settings';
      }
      window.showToast?.('Could not load this child’s video settings. Choose Retry loading settings.', true);
      logger.warn('video', 'Failed to load student video settings', error);
    }
  }

  function renderOverrideState(overrideDate) {
    const _now = new Date();
    const today = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;
    const isOverridden = overrideDate === today;
    const btn = document.getElementById('vsett-override-btn');
    const badge = document.getElementById('vsett-override-badge');
    if (btn) {
      btn.style.background = isOverridden ? 'rgba(251,191,36,0.15)' : 'rgba(52,211,153,0.1)';
      btn.style.borderColor = isOverridden ? 'rgba(251,191,36,0.3)' : 'rgba(52,211,153,0.2)';
      btn.style.color = isOverridden ? '#fbbf24' : '#34d399';
      btn.innerHTML = isOverridden
        ? '<i data-lucide="lock-open" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlock Active — Click to Re-Lock'
        : '<i data-lucide="unlock" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlock Videos for Today';
      if (window.lucide) lucide.createIcons({ el: btn });
    }
    if (badge) {
      badge.style.display = isOverridden ? 'inline-flex' : 'none';
      badge.textContent = '🟡 School requirement bypassed today';
    }
  }

  async function toggleOverrideToday() {
    const sel = document.getElementById('vsett-student-sel');
    if (!sel || !sel.value) return;
    try {
      const res = await fetch(`${API}/video/student-settings/${sel.value}/override-today`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      renderOverrideState(data.override_date);
      const student = getStudents().find(s => s.id === sel.value);
      const name = student ? student.name : 'Student';
      if (window.showToast)
        window.showToast(
          data.overridden
            ? `🟡 ${name} can now watch videos without finishing school today!`
            : `🔒 ${name}'s video access is back to normal.`
        );
    } catch (e) {
      logger.warn('video', 'Failed to toggle override', e);
    }
  }

  async function overrideAllToday() {
    const btn = document.getElementById('vsett-override-all-btn');
    if (!btn) return;
    const originalHtml = btn.innerHTML;
    btn.innerHTML =
      '<i data-lucide="loader" style="width:15px;height:15px;margin-right:6px;vertical-align:-3px;"></i> Unlocking All...';
    btn.disabled = true;
    if (window.lucide) lucide.createIcons({ el: btn });

    const _now = new Date();
    const today = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;

    let successCount = 0;
    for (const s of getStudents() || []) {
      try {
        // Get current state
        const res = await fetch(`${API}/video/student-settings/${s.id}`, { headers: { 'x-kiosk-key': apiKey() } });
        const current = await res.json();

        // If they are not currently overridden for today, toggle them (which unlocks them)
        if (current.override_date !== today) {
          const tRes = await fetch(`${API}/video/student-settings/${s.id}/override-today`, {
            method: 'POST',
            headers: authHeaders(),
          });
          if (tRes.ok) successCount++;
        } else {
          // They were already unlocked today
          successCount++;
        }
      } catch (e) {
        logger.warn('video', 'Failed to override student ' + s.id, e);
      }
    }

    btn.innerHTML = originalHtml;
    btn.disabled = false;
    if (window.lucide) lucide.createIcons({ el: btn });
    if (window.showToast) window.showToast(`✅ Unlocked videos for all ${successCount} students today!`);

    // Refresh UI for the currently selected student
    loadVideoStudentSettingsForm();
  }

  async function saveVideoStudentSettings() {
    const sel = document.getElementById('vsett-student-sel');
    const button = document.getElementById('vsett-save-btn');
    if (!sel?.value || button?.disabled) return;
    if (button?.dataset.loadFailed === 'true') {
      await loadVideoStudentSettingsForm();
      return;
    }
    const studentId = sel.value;
    const minutes = Number(document.getElementById('vsett-max-min')?.value);
    const savedEl = document.getElementById('vsett-saved');
    if (savedEl) savedEl.style.display = 'none';
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
      window.showToast?.('Choose a whole number from 5 to 480 minutes.', true);
      return;
    }
    const original = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }
    sel.disabled = true;
    const fields = ['vsett-max-min', 'vsett-req-completion'].map(id => document.getElementById(id));
    fields.forEach(node => {
      if (node) node.disabled = true;
    });
    try {
      const response = await fetch(API + '/video/student-settings/' + studentId, {
        method: 'PUT',
        headers: authHeaders(),
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          max_daily_minutes: minutes,
          require_completion: document.getElementById('vsett-req-completion')?.checked ?? true,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.success !== true)
        throw new Error(result.error || 'Your settings could not be saved.');
      if (savedEl) {
        savedEl.style.display = 'inline';
        setTimeout(() => (savedEl.style.display = 'none'), 2500);
      }
      window.showToast?.('Video settings saved.');
    } catch (error) {
      window.showToast?.(
        (error.name === 'TimeoutError' ? 'The connection timed out.' : error.message) +
          ' Your edits are still here. Choose Save to retry.',
        true
      );
    } finally {
      fields.forEach(node => {
        if (node) node.disabled = false;
      });
      sel.disabled = false;
      if (button) {
        button.disabled = false;
        button.textContent = original;
      }
    }
  }
  return { setupVideoStudentSettings, loadVideoStudentSettingsForm };
}
