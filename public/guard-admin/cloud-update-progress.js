// Reporting is read-only. Only an explicit parent click can save a request.
const version = value => typeof value === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(value) ? value : '';
function newer(a, b) {
  if (!version(a) || !version(b)) return false;
  const other = b.split('.').map(Number);
  return a.split('.').map((v, i) => Number(v) - other[i]).find(n => n !== 0) > 0;
}
const explanations = {
  'storage-full': 'Windows ran out of space. Free up space on this computer.',
  'storage-access': 'Windows denied access to an update file.',
  'file-busy': 'Another program was using an update file.',
  'install-timeout': 'Windows took too long to finish installing.',
  unchanged: 'The installer finished but the app version stayed the same.',
  server: 'The update service returned an error.',
  network: 'The download lost its connection.', download: 'The app could not download or verify the update.',
  staging: 'Windows could not prepare the downloaded files.', 'staging-status': 'Windows did not confirm the downloaded files were ready.',
  restart: 'Windows did not finish the restart handoff.', handoff: 'The app could not start its restart.',
  'handoff-prepare': 'Windows did not confirm it was ready to restart.', 'handoff-commit': 'Windows did not confirm the restart.',
  'service-status': 'The Windows update helper did not respond.', account: 'The app could not confirm its account.',
  'repair-required': 'Windows could not finish recovery. Contact support before trying again.',
  'rolled-back': 'Windows restored the previous version.', install: 'Windows could not finish installing the update.',
  failed: 'Installation failed. The previous version is still in use.'
};
const activities = { school:'schoolwork', planner:'the planner', games:'a game', apps:'an open app',
  'drivers-education':'Driver’s Ed', messages:'messages', 'device-tools':'device settings', media:'media playback',
  writing:'Writing', typing:'Typing', practice:'practice', 'unsaved-work':'unsaved work' };
const countdown = reason => ['restart-countdown','startup-countdown','overdue-countdown'].includes(reason);
function waitReason(reason, running) {
  if (activities[reason]) return 'Waiting for ' + activities[reason] + ' to finish. Save work and return to the dashboard.';
  return ({
    'using-computer': 'Waiting for ' + (newer(running, '1.2.384') ? '3' : '10') + ' idle minutes on the home screen, then a one-minute warning.',
    'windows-locked':'Unlock Windows and leave BodeeGuard on the home screen. Your restart will wait.',
    dashboard:'Finish the open activity and return to the child’s home screen.',
    starting:'BodeeGuard is checking startup and recovery. It will retry automatically.',
    opening:'An activity is opening. Finish it and return to the home screen.',
    busy:'The PC is busy or locked. Unlock Windows and return to the child’s home screen.',
    'startup-countdown':'An update from last time is ready. The one-minute warning is showing.',
    'overdue-countdown':'The update has waited 24 hours. The one-minute warning is showing.',
    'parent-controls':'Waiting for parent controls to reconnect.', refresh:'Waiting for the current sync to finish.',
    scheduled:'A restart is scheduled.', postponed:'Restart was postponed.', 'restart-countdown':'The one-minute restart warning is showing.'
  })[reason] || 'Save work and leave the child dashboard open for the automatic restart.';
}

export function describeUpdate(device, event, release, connected, now) {
  const issue = device.updateIssue;
  const running = version(event?.running) || version(device.app_version);
  const expected = version(release);
  const live = connected && event && !event.ended;
  const phase = event?.state;
  const target = version(event?.target);
  const behind = newer(expected, running);
  const item = (label, detail = '', tone = 'muted', percent = null, to = target || expected, at = null) =>
    ({ label, detail, tone, percent, running, target: to && newer(to, running) ? to : '', at });
  const last = (label, time) => item('Last reported', label, 'muted', null, expected, time);
  if (live) {
    const age = now - event.at;
    const urgent = event.attempts >= 3;
    if (['checking','downloading','staging','preparing-restart','restarting'].includes(phase) && age >= 10 * 60000) {
      const step = {checking:'the update check',downloading:'the download',staging:'preparing the files',
        'preparing-restart':'preparing to restart',restarting:'the restart'}[phase];
      return item('May be stuck', 'No new progress during ' + step + ' for at least 10 minutes.', 'attention', event.percent, target, event.at);
    }
    switch (phase) {
      case 'checking': return item('Checking for updates', '', 'active');
      case 'downloading': return item(event.percent === 100 ? 'Verifying download' : 'Downloading', '', 'active', event.percent);
      case 'staging': return item('Preparing update', 'Download complete. Windows is checking the files.', 'active');
      case 'waiting-for-idle': return item(countdown(event.reason) ? 'Restarting soon' :
        event.reason === 'windows-locked' ? 'Waiting for Windows unlock' : 'Ready to restart', waitReason(event.reason, running), 'waiting');
      case 'license-review-required': return item('Parent review needed', 'Review the new terms on the child’s computer before installing.', 'attention');
      case 'staged': return item('Ready to restart', 'The download is complete.', 'waiting');
      case 'preparing-restart': return item('Preparing to restart', 'Waiting for Windows to confirm.', 'active');
      case 'restarting': return item('Restarting', 'Waiting for the app to reopen and report its version.', 'active');
      case 'retrying': return item(urgent ? 'Repeated failures' : 'Retrying', (explanations[event.reason] ||
        'The update was interrupted.') + ' BodeeGuard will try again.', urgent ? 'attention' : 'waiting', null, target, event.at);
      case 'repair-required': return item('Recovery needed', explanations['repair-required'], 'attention');
      case 'waiting-for-release': return item('Waiting for a newer release', explanations[event.reason] || 'This update could not be installed.', 'attention');
      case 'waiting-for-account': return item('Waiting for sign-in', 'Check the child app’s account connection.', 'waiting');
      case 'waiting-for-protection': return item('Waiting for protection', 'Parent controls must be running before the update can start.', 'waiting');
      case 'up-to-date': if (!behind) return item('Up to date', '', 'ok'); break;
    }
  }
  const pending = device.connection?.pendingUpdate;
  if (!live && pending?.expiresAt > now && newer(pending.target, running)) {
    return item('Update queued', 'BodeeGuard will check for this version when it connects. Request expires ' +
      new Date(pending.expiresAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) + '.', 'waiting', null, pending.target);
  }
  if (!live && event && phase !== 'up-to-date') {
    const description = {downloading:'Downloading ' + event.percent + '%', 'waiting-for-idle':'Ready to restart',
      staging:'Preparing the update', restarting:'Restart requested. Waiting for confirmation',
      'preparing-restart':'Preparing to restart', 'repair-required':'Recovery needed', retrying:explanations[event.reason] || 'Retrying'}[phase];
    return last(description || 'Waiting for the next update report.', event.at);
  }
  if (issue && !event && (!issue.target || newer(issue.target, running)) && explanations[issue.reason]) {
    const at = Date.parse(issue.at), age = now - at;
    if (Number.isFinite(at) && age < 86400000) {
      const repeated = issue.attempts >= 3;
      const current = connected && age >= -5000 && age < 15 * 60000 && !newer(expected, issue.target);
      return item(current ? (repeated ? 'Repeated failures' : 'Update interrupted') : 'Last update issue',
        explanations[issue.reason] + (repeated ? ' Reported at least 3 times.' : '') +
          (newer(expected, issue.target) ? ' A newer update is available.' : ''), current && (repeated || issue.reason === 'repair-required') ? 'attention' : 'waiting',
        null, issue.target || expected, at);
    }
  }
  if (behind) return item('Update available', !connected ? (device.student_id && newer(running, '1.2.374')
    ? 'BodeeGuard can update when this computer reconnects.' : 'Check again when the computer connects.') :
    !newer(running, '1.2.372') ? 'This version can report errors, but cannot show live download progress.' :
      'Waiting for this computer to report progress.', 'muted', null, expected);
  if (running && running === expected) return item('Up to date', connected ? '' : 'Based on the last reported version.', 'ok');
  return item('Version reported', running ? 'Waiting for the next update check.' : 'No version reported yet.');
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function updateAction(event, connected, behind) {
  if (!connected || event?.ended || event?.controls !== 'available') return null;
  if (event.state === 'waiting-for-idle' && newer(event.target, event.running) &&
      !countdown(event.reason) && event.reason !== 'scheduled') return ['restart', 'Restart when ready'];
  if (event.state === 'retrying') return ['retry', 'Retry update'];
  if (['up-to-date','waiting-for-release'].includes(event.state)) {
    return ['check', behind ? 'Get update' : 'Check for updates'];
  }
  return null;
}

const gameNames = {
  'tank-battle':'Tank Battle', 'marshland-hunt':'Critter County Hunting', 'mountain-rush':'Mountain Rush',
  'rally-rascals':'Rally Rascals', 'family-paintball-showdown':'Family Paintball',
  'conquering-canaan':'Conquering of Canaan', 'berean-rpg':'The Lesson Village'
};
const gameStates = {
  installed:'Installed', downloading:'Downloading', ready:'Downloaded, waiting to install',
  installing:'Installing', approval:'Review terms in Family Game Room', retry:'Update issue. Check for updates in Family Game Room.'
};

export function gameSummary(items) {
  if (!Array.isArray(items) || items.length > 7) return null;
  const rows = [];
  const seen = new Set();
  let issues = 0, pending = 0;
  for (const item of items) {
    if (!Array.isArray(item) || item.length !== 3) return null;
    const [key, installed, phase] = item;
    if (typeof key !== 'string' || typeof phase !== 'string' || !Object.hasOwn(gameNames, key) ||
        !Object.hasOwn(gameStates, phase) || seen.has(key) || (installed !== '' && !version(installed))) return null;
    seen.add(key);
    if (phase === 'approval' || phase === 'retry') issues++;
    else if (phase !== 'installed') pending++;
    rows.push([gameNames[key], installed, gameStates[phase]].filter(Boolean).join(' · '));
  }
  const label = [rows.length + (rows.length === 1 ? ' game' : ' games'),
    issues && (issues === 1 ? '1 needs attention' : issues + ' need attention'),
    pending && (pending === 1 ? '1 update in progress' : pending + ' updates in progress')].filter(Boolean).join(' · ');
  return {label, rows, issues};
}

export function offlineAction(device, connection, running, release, now) {
  if (connection !== 'Not connected' || !device.student_id || !newer(running,'1.2.374')) return null;
  const pending = device.connection?.pendingUpdate;
  if (pending?.expiresAt > now && newer(pending.target, running))
    return { action:'cancel', label:'Cancel queued update', target:pending.target, id:pending.id };
  if (!newer(release, running)) return null;
  return { action:'queue', label:'Install when online', target:release };
}

function updateReview(kind, computer, target) {
  if (kind === 'queue') return {
    title: 'Install BodeeGuard ' + target + ' when ' + computer + ' connects?',
    detail: 'This request expires in 48 hours. BodeeGuard waits until work is saved, then gives a one-minute warning. Windows stays on.',
    confirm: 'Queue update'
  };
  if (kind === 'restart') return {
    title: 'Install BodeeGuard ' + target + ' on ' + computer + '?',
    detail: 'BodeeGuard waits until schoolwork is finished and saved, then gives a one-minute warning before restarting. Windows stays on.',
    confirm: 'Confirm install'
  };
  if (kind === 'reopen') return {
    title: 'Restart BodeeGuard on ' + computer + '?',
    detail: 'Guardian leaves the app open if it can’t confirm work is safe. Windows stays on and no update is installed.',
    confirm: 'Restart app'
  };
}

function reviewPanel(copy, confirm, dismiss) {
  const panel = element('div', 'pc-update-review');
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', copy.title);
  panel.setAttribute('aria-description', copy.detail);
  panel.tabIndex = -1;
  const buttons = element('div', 'pc-review-buttons');
  const cancel = element('button', 'pc-update-action pc-review-cancel', 'Cancel');
  const submit = element('button', 'pc-update-action pc-review-confirm', copy.confirm);
  cancel.type = submit.type = 'button';
  cancel.addEventListener('click', dismiss);
  submit.addEventListener('click', confirm);
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismiss(); }
  });
  buttons.append(cancel, submit);
  panel.append(element('strong', '', copy.title), element('span', '', copy.detail), buttons);
  return panel;
}

export function setupUpdateProgress({ getSnapshot, connectionState, now, refreshReports, sendCommand }) {
  const grid = document.getElementById('overview-grid');
  const details = element('details', 'pc-updates');
  const summary = element('summary', 'pc-updates-heading');
  const icon = element('i', ''); icon.dataset.lucide = 'download'; icon.setAttribute('aria-hidden','true');
  const count = element('span', 'pc-updates-count');
  const list = element('div', 'pc-updates-list');
  summary.append(icon, element('strong', '', 'Child app updates & restarts'), count);
  details.append(summary, list); details.hidden = true;
  grid.before(details);
  const events = new Map(), releases = new Map(), requested = new Map();
  const commands = new Map(), games = new Map(), expanded = new Set();
  // Only the originating row can show a review. Live progress rebuilds both lists.
  let review = null;
  async function saveOffline(device, option) {
    const current = getSnapshot()?.devices.find(d => d.id === device.id && d.student_id === device.student_id);
    if (!current || commands.get(device.id)?.pending) return;
    const fresh = offlineAction(current, connectionState(current, now()), model(current)?.running, releases.get(channel(current)), now());
    if (!fresh || fresh.action !== option.action || fresh.id !== option.id || fresh.target !== option.target) return;
    const cancel = option.action === 'cancel';
    const id = option.id || crypto.randomUUID();
    const cmd = {id, action:option.action, pending:true, text:'Saving request…', until:now()+20000};
    commands.set(device.id, cmd);
    changed();
    try {
      const result = await sendCommand({kind:'update-' + option.action, studentId:device.student_id,
        deviceId:device.id, requestId:id, target:option.target});
      const row = getSnapshot()?.devices.find(d => d.id === device.id && d.student_id === device.student_id);
      if (row?.connection) {
        if (cancel) delete row.connection.pendingUpdate;
        else row.connection.pendingUpdate = {id, target:option.target, expiresAt:result.expiresAt};
      }
      cmd.text = cancel ? 'Queued request cancelled. Normal automatic updates still apply.' : 'Saved for the next connection.';
    } catch (error) {
      cmd.text = error.message || 'Refresh to check the queued request.';
    }
    cmd.pending = false;
    changed();
  }
  async function send(device, event, action) {
    const current = getSnapshot()?.devices.find(d => d.id === device.id && d.student_id === device.student_id);
    if (!current || connectionState(current, now()) !== 'Connected' ||
        events.get(device.id) !== event || event.ended || commands.get(device.id)?.pending) return;
    const cmd = { id: crypto.randomUUID(), action, pending: true, text: 'Sending request…', until: now() + 20000 };
    commands.set(device.id, cmd);
    changed();
    try {
      await sendCommand({kind:'update-' + action, studentId:device.student_id, deviceId:device.id,
        revision:event.at, requestId:cmd.id});
      if (cmd.pending) cmd.text = 'Sent. Waiting for the computer to confirm…';
    } catch (error) {
      if (cmd.pending) {
        cmd.pending = false;
        cmd.text = error.message || 'Could not confirm the request. Check the connection and try again.';
      }
    }
    changed();
  }
  let queued = false, timer;
  function changed() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; render(); refreshReports(); });
  }
  // This public release hint reads the cached release manifest only. One lookup
  // per channel shared by siblings. No timer and no request on progress events.
  async function loadRelease(channel) {
    const stamp = Date.now();
    if (stamp - (requested.get(channel) || 0) < 300000) return;
    requested.set(channel, stamp);
    try {
      const response = await fetch('/guard/download/release/?channel=' + channel,
        {credentials:'omit', signal:AbortSignal.timeout(8000)});
      if (!response.ok) return;
      const hint = await response.json();
      if (hint?.channel === channel && version(hint.version)) { releases.set(channel, hint.version); changed(); }
    } catch { /* Keep local device feedback when the public feed is unavailable. */ }
  }
  const channel = d => d.release_channel === 'stable' ? 'stable' : d.release_channel === 'beta'
    ? (getSnapshot()?.betaChannel === 'family-beta' ? 'family-beta' : 'beta') : '';
  const channels = { stable:'Stable', 'family-beta':'Family Beta', beta:'Beta' };
  const eligible = d => /^(windows|win32)$/i.test(d.platform || '') || (!d.platform && events.has(d.id));
  function model(device) {
    if (!eligible(device)) return null;
    const event = events.get(device.id);
    return describeUpdate(device, event?.studentId === device.student_id ? event : null, releases.get(channel(device)),
      connectionState(device, now()) === 'Connected', now());
  }
  function feedback(status, device, surface = 'reports') {
    const box = element('div', 'pc-update-state');
    box.dataset.tone = status.tone;
    const title = element('strong', 'pc-update-label',status.label);
    box.append(title);
    if (Number.isInteger(status.percent)) {
      title.append(' · ' + status.percent + '%');
      const progress = element('progress', 'pc-download');
      progress.setAttribute('aria-label','Update download'); progress.max = 100; progress.value = status.percent;
      box.append(progress);
    }
    if (status.detail) box.append(element('span', 'pc-update-detail', status.detail));
    if (status.at) box.append(element('small', 'pc-update-time', new Date(status.at).toLocaleString(undefined,
      {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'})));
    if (!device || !device.student_id || !sendCommand) return box;
    const event = events.get(device.id);
    const connected = connectionState(device, now()) === 'Connected';
    const action = event?.studentId === device.student_id && updateAction(event, connected, !!status.target);
    const cmd = commands.get(device.id);
    const actions = element('div','pc-update-buttons');
    const offline = offlineAction(device, connectionState(device, now()), status.running, releases.get(channel(device)), now());
    const active = review?.surface === surface && review.deviceId === device.id ? review : null;
    let panel;
    function addButton(kind, label) {
      const button = element('button', 'pc-update-action', label);
      button.type = 'button';
      button.disabled = !!cmd?.pending || (cmd?.accepted === true && cmd.action === kind);
      button.setAttribute('aria-label', label + ' · ' + (device.computer_name || 'Child computer'));
      actions.append(button);
      if (button.disabled) return;
      const perform = () => offline ? void saveOffline(device, offline) : void send(device, event, kind);
      const computer = device.computer_name || getSnapshot()?.students.find(s => s.id === device.student_id)?.name || 'this computer';
      const target = offline?.target || event?.target;
      const copy = updateReview(kind, computer, target);
      if (!copy) {
        button.addEventListener('click', perform);
        return;
      }
      const key = JSON.stringify([kind, device.student_id, computer, channel(device), target]);
      button.addEventListener('click', () => {
        review = { surface, deviceId: device.id, key };
        changed();
      });
      if (active?.key !== key) return;

      // Refreshing a different computer must not drop keyboard focus or send a request.
      const focus = active.panel ? active.panel.contains(document.activeElement) && document.activeElement : null;
      const first = !active.panel;
      panel = reviewPanel(copy, () => {
        if (review !== active || !panel.isConnected) return;
        review = null;
        perform();
        changed();
      }, () => {
        if (review !== active || !panel.isConnected) return;
        review = null;
        panel.remove();
        box.removeAttribute('data-reviewing');
        button.focus({preventScroll:true});
      });
      active.panel = panel;
      if (first || focus) queueMicrotask(() => {
        if (!panel.isConnected) return;
        const next = focus?.matches('button') ? panel.querySelector(focus.classList.contains('pc-review-confirm') ?
          '.pc-review-confirm' : '.pc-review-cancel') : panel;
        next.focus({preventScroll:true});
        if (first) panel.scrollIntoView({block:'nearest', behavior:'instant'});
      });
    }
    const recovery = connected && !event?.ended && event?.studentId === device.student_id && event.recovery;
    if (offline) {
      addButton(offline.action, offline.label);
    } else if (recovery && recovery !== 'ready') {
      const reason = {checking:'Guardian is confirming the freeze.',restarting:'Guardian requested a restart. Waiting for reconnection.',
        blocked:'Guardian could not confirm a safe restart. Check the child’s computer.'};
      box.append(element('small','pc-update-note',reason[recovery]));
    } else if (action) {
      addButton(action[0],recovery && action[0] === 'restart' ? 'Install when ready' : action[1]);
    } else if (connected && !event?.ended && event?.controls === 'scheduled' && !countdown(event.reason)) {
      box.append(element('small', 'pc-update-note', 'Restart scheduled. BodeeGuard will give a one-minute warning.'));
    } else if (connected && status.target && !event?.controls && !newer(status.running, '1.2.374') && status.running) {
      box.append(element('small', 'pc-update-note', 'Remote controls need a newer app. Open Updates on this PC to finish updating.'));
    }
    if (recovery === 'ready' && event.controls === 'available' && !countdown(event.reason) &&
        !['staging','preparing-restart','restarting'].includes(event.state)) addButton('reopen','Restart BodeeGuard');
    if (actions.childElementCount) box.append(actions);
    if (panel) {
      box.dataset.reviewing = 'true';
      box.append(panel);
    } else if (active) review = null;
    if (cmd) {
      const note = element('span', 'pc-update-note', cmd.text);
      note.setAttribute('role', 'status');
      box.append(note);
    }
    return box;
  }
  function render() {
    clearTimeout(timer);
    const data = getSnapshot();
    if (!data) return;
    const rows = data.devices.filter(eligible).map(d => ({ d, status: model(d) }));
    if (review && !rows.some(({d}) => d.id === review.deviceId && d.student_id)) review = null;
    details.hidden = !rows.length;
    if (!rows.length) return;
    const rank = {attention:0, waiting:1, active:2, muted:3, ok:4};
    rows.sort((a,b) => rank[a.status.tone] - rank[b.status.tone]);
    const total = tone => rows.filter(row => row.status.tone === tone).length;
    const issues = total('attention'), working = total('active') + total('waiting');
    const first = rows[0].d;
    const names = new Map(data.students.map(student => [student.id, student.name]));
    const who = names.get(first.student_id) || first.computer_name || '1 computer';
    const pending = rows.filter(row => row.status.label === 'Update available').length;
    const current = rows[0].status;
    const single = who + ' · ' + current.label + (Number.isInteger(current.percent) ? ' ' + current.percent + '%' : '');
    count.textContent = issues === 1 ? single : issues ? issues + ' need attention' :
      working === 1 ? single : working ? working + ' updates to review' :
      pending ? pending + (pending === 1 ? ' update available' : ' updates available') :
      total('ok') === rows.length ? 'All up to date' : rows.length + (rows.length === 1 ? ' computer' : ' computers');
    const gameIssues = rows.reduce((total, {d}) => {
      const game = games.get(d.id);
      return total + (game?.studentId === d.student_id && connectionState(d, now()) === 'Connected' ? game.issues : 0);
    }, 0);
    if (gameIssues) {
      count.textContent = (total('ok') === rows.length ? '' : count.textContent + ' · ') +
        gameIssues + (gameIssues === 1 ? ' game needs attention' : ' games need attention');
    }
    details.dataset.tone = gameIssues ? 'attention' : rows[0].status.tone;
    const body = document.createDocumentFragment();
    let next = Infinity;
    for (const {d, status} of rows) {
      const name = names.get(d.student_id);
      const row = element('div','pc-update-row'), identity = element('div','pc-identity');
      identity.append(element('strong','',name || d.computer_name || 'Unassigned'));
      const versions = [status.running, status.target].filter(Boolean).join(' → ');
      const connection = connectionState(d, now());
      identity.append(element('span','',[name && d.computer_name, channels[channel(d)], versions,
        connection !== 'Connected' && connection].filter(Boolean).join(' · ')));
      const cmd = commands.get(d.id);
      if (cmd && cmd.until <= now()) {
        if (cmd.pending) {
          cmd.pending = false;
          cmd.text = 'No confirmation from the computer. Check its status before trying again.';
          cmd.until = now() + 20000;
        } else commands.delete(d.id);
      }
      if (commands.has(d.id)) next = Math.min(next, cmd.until);
      const game = games.get(d.id);
      if (game?.studentId === d.student_id && connection === 'Connected' && game.rows.length) {
        const panel = element('details','pc-games');
        const title = element('summary','',game.label);
        panel.open = expanded.has(d.id);
        panel.addEventListener('toggle', () => {
          if (panel.isConnected) panel.open ? expanded.add(d.id) : expanded.delete(d.id);
        });
        if (game.issues) title.dataset.warning = 'true';
        panel.append(title, ...game.rows.map(line => element('div','',line)));
        identity.append(panel);
      }
      row.append(identity, feedback(status, d, 'overview')); body.append(row);
      const event = events.get(d.id);
      const expires = d.connection ? Date.parse(d.connection.checkedAt) + 75000 : Date.parse(d.last_seen_at) + 90000;
      for (const deadline of [d.connection?.pendingUpdate?.expiresAt, event?.at + 600000, expires, Date.parse(d.updateIssue?.at) + 900000,
        Date.parse(d.updateIssue?.at) + 86400000]) if (deadline > now()) next = Math.min(next, deadline);
    }
    list.replaceChildren(body);
    if (Number.isFinite(next)) timer = setTimeout(changed, Math.max(100, next - now() + 100));
  }
  function sync() {
    const data = getSnapshot();
    if (!data) return;
    for (const [id, game] of games) {
      if (!data.devices.some(d => d.id === id && d.student_id === game.studentId)) {
        games.delete(id);
        expanded.delete(id);
      }
    }
    for (const [id, event] of events) {
      const device = data.devices.find(d => d.id === id && d.student_id === event.studentId);
      if (!device || newer(device.app_version, event.running)) { events.delete(id); commands.delete(id); }
    }
    for (const key of new Set(data.devices.filter(eligible).map(channel).filter(Boolean))) void loadRelease(key);
    render();
  }
  function receive(value) {
    // The existing push connection can open before the initial overview returns.
    // Only render after sync has matched both IDs against the parent snapshot.
    const data = getSnapshot();
    if (value.kind === 'pc-games') {
      if (!value.deviceId || !value.studentId || !Number.isSafeInteger(value.at) ||
          value.at < games.get(value.deviceId)?.at || (!data && games.size >= 64 && !games.has(value.deviceId))) return;
      if (data && !data.devices.some(d => d.id === value.deviceId && d.student_id === value.studentId)) return;
      const summary = gameSummary(value.items);
      if (!summary) return;
      games.set(value.deviceId, { ...summary, studentId:value.studentId, at:value.at });
      if (data) render();
      return;
    }
    if (!value.deviceId || !value.studentId || !version(value.running) || !Number.isSafeInteger(value.at) ||
        value.at < events.get(value.deviceId)?.at) return;
    if (data && !data.devices.some(d => d.id === value.deviceId && d.student_id === value.studentId)) return;
    if (!data && events.size >= 64 && !events.has(value.deviceId)) return;
    if (value.ended) games.delete(value.deviceId);
    const cmd = commands.get(value.deviceId);
    if (value.receipt) {
      if (!cmd || value.receipt.id !== cmd.id) return;
      cmd.pending = false;
      cmd.accepted = value.receipt.accepted === true;
      cmd.until = now() + 20000;
      cmd.text = cmd.action === 'reopen' ? (value.receipt.result === 'checking' ? 'Guardian is checking the frozen app.' :
        cmd.accepted ? 'Restart accepted. Watch for the computer to reconnect.' :
        'Restart paused. Save work, close open activities and return to the child dashboard. If it is still frozen, check the computer.') :
        !value.receipt.accepted ? 'The computer is busy or its update changed. Check the latest status.' :
        cmd.action === 'restart' ? 'Computer confirmed the restart request.' :
        cmd.action === 'retry' ? 'Computer accepted the retry. A short cooldown may apply.' : 'Computer accepted the update check.';
    } else events.set(value.deviceId, value);
    if (data) changed();
  }
  function disconnected() {
    if (!events.size && !games.size) return;
    games.clear();
    for (const event of events.values()) event.ended = true;
    changed();
  }
  details.addEventListener('toggle', () => { if (details.open) sync(); });
  return { receive, disconnected, sync, render, model, feedback };
}
