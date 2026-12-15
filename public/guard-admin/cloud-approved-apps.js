import { studentAvatar } from './cloud-student-profile.js';

// Start Menu shortcuts can point to Windows utilities, accessibility tools,
// repair helpers and uninstallers. This only organizes the parent's view.
// Approval and revocation always use the original per-device record.
const otherTools = new Set([
  'charmap', 'cleanmgr', 'dfrgui', 'iscsicpl', 'livecaptions', 'magnify', 'mdsched',
  'msconfig', 'msinfo32', 'mstsc', 'narrator', 'odbcad32', 'onedrive', 'osk', 'powershell_ise',
  'psr', 'recoverydrive', 'regedit', 'resmon', 'rstrui', 'taskmgr', 'voiceaccess',
  'componentservices', 'computerdefaults', 'eventvwr', 'mmc', 'optionalfeatures',
  'perfmon', 'printmanagement', 'quickassist', 'sdclt', 'systempropertiesadvanced',
  'windowsdefender', 'windowsterminal', 'workfolders', 'sebconfigtool', 'safeexambrowser.resetutility'
]);

function isTool(app) {
  const exe = app.executable.trim().toLowerCase().replace(/\.exe$/, '');
  return otherTools.has(exe) || /^(?:unins\d*|uninstall(?:er)?|setup|install(?:er)?|updater)(?:[ ._-].*)?$/.test(exe)
    || /^(?:uninstall|remove program|repair installation)\b/i.test(app.name.trim());
}

function publisherName(publisher) {
  const subject = (publisher || '').trim();
  if (!subject.includes('=')) return subject;
  // Show only the common name or organization. Never fall back to the full certificate.
  const fields = subject.matchAll(/(?:^|,\s*)([\w.]+)\s*=\s*(?:"((?:[^"]|"")*)"|((?:\\.|[^,\\])+))/g);
  let organization = '';
  for (const [, key, quoted, plain] of fields) {
    const value = (quoted ?? plain).replace(/\\,/g, ',').replace(/""/g, '"').trim();
    if (key.toUpperCase() === 'CN') return value;
    if (key.toUpperCase() === 'O') organization = value;
  }
  return organization;
}

// A shortcut can be "BodeeBuilder.exe" even if the parent types "Bodee Builder".
const searchText = value => value.normalize('NFKD').toLowerCase().replace(/[\p{M}\s._-]/gu, '');

const referenceIde = app => app.signature_valid === false && app.review_build === 'antigravity-ide-2.10.0-x64'
  && app.executable === 'Antigravity IDE.exe';

const reviewable = app => referenceIde(app) || (app.signature_valid === false && app.parent_reviewable === true);
const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const timeFormat = new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'});
function displayTime(value) {
  const [hour,minute] = value.split(':').map(Number);
  return timeFormat.format(Date.UTC(2000,0,1,hour,minute));
}
function scheduleText(schedule, computer) {
  const {days:allowed, start, end, afterSchool} = schedule || {};
  const when = !allowed || allowed.length === 7 ? 'Every day' : allowed.map(d => days[d]).join(', ');
  return [when, start ? displayTime(start) + '–' + displayTime(end) : !afterSchool && 'All day', afterSchool && 'After required schoolwork on school days',
    schedule && computer.time_zone].filter(Boolean).join(' · ');
}
function needsUpdate(computer,app,schedule) {
  const version = (computer.app_version || '').split('.').map(Number);
  const capable = version[0]>1 || (version[0]===1 && (version[1]>2 || (version[1]===2 && version[2]>=368)));
  return !capable && (schedule || app.parent_reviewable && !referenceIde(app));
}

export function setupApprovedApps({endpoint, students = () => [], manageGame}) {
  const root = document.getElementById('tab-apps');
  if (!root) return { setActive() {}, updateIdentity() {}, scanSignal() {} };
  function node(tag, text = '', cls = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    return el;
  }
  function icon(name) {
    const mark = node('i');
    mark.dataset.lucide = name;
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  }
  function button(text, name) {
    const el = node('button', '', 'btn btn-secondary');
    el.type = 'button';
    el.append(icon(name), node('span', text));
    return el;
  }
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/guard-admin/cloud-approved-apps.css?v=20261215-access1';
  document.head.append(style);
  const header = node('div', '', 'tab-header');
  const refresh = button('Refresh', 'refresh-cw');
  refresh.classList.add('cloud-apps-refresh');
  header.append(node('h1', 'App Launcher'), refresh);
  const scanStatus = node('div', '', 'cloud-apps-scan-status');
  scanStatus.setAttribute('role','status');
  scanStatus.hidden = true;

  const toolbar = node('div', '', 'cloud-apps-toolbar');
  const label = node('label', 'Child’s computer');
  const select = node('select', '', 'admin-select');
  select.setAttribute('aria-label', 'Child’s computer');
  const identity = node('div', '', 'cloud-apps-identity');
  const portrait = node('span', '', 'cloud-apps-portrait');
  const picker = node('div', '', 'cloud-apps-picker');
  const hint = node('span', '', 'cloud-apps-picked');
  picker.append(select, hint);
  identity.append(portrait, picker);
  label.append(identity);
  let portraitKey = '';
  function updateIdentity() {
    const computer = data.computers.find(item => item.id === select.value);
    identity.hidden = !data.computers.length;
    portrait.hidden = !computer;
    if (!computer) { hint.textContent = ''; return; }
    const student = students().find(person => person.id === computer.student_id) || {id: computer.student_id, name: computer.student_name};
    const key = [student.id, student.name, student.photo_version].join('|');
    if (key !== portraitKey) {
      portrait.replaceChildren(studentAvatar(student));
      portraitKey = key;
    }
  }
  const searchLabel = node('label', 'Search apps');
  const search = node('input', '', 'cloud-apps-search');
  search.type = 'search';
  search.autocomplete = 'off';
  search.placeholder = 'App name, file or publisher';
  const searchBox = node('span', '', 'cloud-apps-search-box');
  searchBox.append(icon('search'), search);
  searchLabel.append(searchBox);
  toolbar.append(label, searchLabel);

  const help = node('details', '', 'cloud-apps-help');
  const prompt = node('summary', 'Missing an app?');
  const steps = node('ol');
  for (const line of [
    'Choose a computer to check for apps automatically. Keep BodeeGuard open, online and unlocked on that PC.',
    'You can also open Apps → Find installed apps on the PC, then choose Refresh here.',
    'Still missing? On the PC, use “Parent: choose an EXE” to select the installed program. Then refresh the list here.',
    'Approve the app here, then choose Refresh approvals on the child’s PC.'
  ]) steps.append(node('li', line));
  help.append(prompt, steps);
  const warning = node('p', 'Only approve apps you trust. They can access files, run scripts and use the internet outside school web filters.', 'cloud-apps-notice');
  const status = node('p', '', 'cloud-note cloud-apps-status');
  status.setAttribute('role', 'status');
  const list = node('div', '', 'cloud-apps-list');
  root.replaceChildren(header, toolbar, scanStatus, help, warning, status, list);

  let data = { computers: [], apps: [] }, busy = false, toolsOpen = false;
  let active = false, checkAfterSave = false, expiryTimer, lastExpiryCheck;
  let autoTimer, autoAfterSave = false, reloadOnOpen = false, scanError = '', listLoadedAt = 0;
  const selected = () => data.computers.find(item => item.id === select.value);
  const waiting = computer => computer?.scan?.status === 'pending';
  const canScan = computer => computer?.scanSupported && !computer.locked && !waiting(computer);
  function recentlyRequested(computer) {
    // The service coalesces pending scans and rate-limits new ones for 15 seconds.
    const result = computer.scan;
    const age = Date.now() - Date.parse(result?.status === 'complete' ? result.finishedAt : result?.requestedAt);
    return age >= 0 && age < 15000;
  }
  function showScan() {
    clearTimeout(expiryTimer);
    const computer = selected(), result = computer?.scan;
    let text = '', tone = '';
    if (scanError) {
      text = scanError;
      tone = 'failed';
    } else if (computer && !computer.scanSupported) {
      const version = computer.app_version ? ' Last reported version ' + computer.app_version + '.' : '';
      text = 'Showing saved apps.' + version + ' Automatic checks need BodeeGuard 1.2.365 or later. On the PC, choose Apps → Find installed apps, then Refresh here.';
    } else if (computer?.locked) {
      text = 'Showing saved apps. Unlock this computer, then choose Refresh.';
    } else if (waiting(computer)) {
      text = 'Waiting for ' + computer.computer_name + ' to send its apps. You can search the saved list meanwhile.';
      tone = 'pending';
      // One final read if the completion push was missed. No periodic polling.
      if (active && result.id !== lastExpiryCheck) {
        const remaining = Date.parse(result.expiresAt) - Date.now();
        expiryTimer = setTimeout(() => {
          lastExpiryCheck = result.id;
          scanSignal();
        }, Math.min(300000, Math.max(0, remaining)) + 1500);
      }
    } else if (result?.status === 'failed' || result?.status === 'expired') {
      text = 'Couldn’t update the saved list. Keep BodeeGuard online and unlocked, then choose Refresh.';
      tone = 'failed';
    } else if (result?.status === 'complete') {
      text = 'Last scan · ' + result.count + (result.count === 1 ? ' app' : ' apps') + ' · ' +
        new Date(result.finishedAt).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'});
      tone = 'complete';
    }
    scanStatus.textContent = text;
    scanStatus.dataset.tone = tone;
    scanStatus.hidden = !text;
    refresh.querySelector('span').textContent = waiting(computer) ? 'Check status' : 'Refresh';
  }
  function scanSignal(studentId) {
    const computer = selected();
    if (!active || (studentId && studentId !== computer?.student_id)) return;
    if (busy) { checkAfterSave = true; return; }
    if (computer?.scan?.status === 'pending') void load();
  }
  // Only entering the tab or choosing a PC initiates an automatic scan.
  // Search, approvals, push replies and inventory reads never start another.
  function scheduleScan(revisit = false) {
    clearTimeout(autoTimer);
    const computer = selected();
    if (!active || !computer) return;
    autoTimer = setTimeout(() => {
      if (!active || selected() !== computer) return;
      if (busy) { autoAfterSave = true; return; }
      // A different PC may have replied, updated or unlocked while off screen.
      if (!canScan(computer)) {
        if (revisit && (waiting(computer) || Date.now() - listLoadedAt > 15000)) void load(!waiting(computer));
        return;
      }
      if (!recentlyRequested(computer)) void requestScan(computer);
    }, 500);
  }
  async function requestScan(computer) {
    scanError = '';
    setBusy(true);
    try {
      const result = await call({operation:'scan', deviceId:computer.id, studentId:computer.student_id});
      computer.scan = result.scan;
    } catch (error) {
      scanError = 'Couldn’t check for new apps. ' + error.message;
    } finally { setBusy(false); }
  }
  async function call(input) {
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({action: 'approved-apps', ...input}), signal: AbortSignal.timeout(30000)
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'App Launcher is unavailable.');
    return result;
  }

  function setBusy(value) {
    busy = value;
    refresh.disabled = select.disabled = value;
    for (const action of list.querySelectorAll('button')) action.disabled = value;
    list.setAttribute('aria-busy', String(value));
    showScan();
    if (value) return;
    if (reloadOnOpen) { reloadOnOpen = false; void load(true); }
    else if (autoAfterSave) { autoAfterSave = false; scheduleScan(); }
    if (checkAfterSave) { checkAfterSave = false; scanSignal(); }
  }

  function review(app, computer) {
    if (busy || !active || (!app.signature_valid && !reviewable(app))) return;
    if (data.accessVersion !== 1) {
      status.textContent = 'Refresh the dashboard to load access settings before approving.';
      status.scrollIntoView({block:'nearest'});
      return;
    }
    const dialog = node('dialog', '', 'cloud-app-review');
    dialog.setAttribute('aria-labelledby', 'cloud-app-review-title');
    const title = node('h2', referenceIde(app) ? 'Antigravity IDE 2.10.0' : app.name);
    title.id = 'cloud-app-review-title';
    dialog.append(title, node('strong', computer.student_name + ' · ' + computer.computer_name));
    if (!app.signature_valid) {
      const warning = node('div', '', 'cloud-app-trust');
      warning.append(node('b', 'Unverified publisher · ' + app.executable),
        node('div', 'This app can run code, read files and go online outside school filters. Approve only if you trust it. Updates need review.'));
      dialog.append(warning);
    }
    const saved = app.access_schedule;
    const picker = node('fieldset', '', 'cloud-app-days');
    picker.append(node('legend', 'Allowed days'));
    const checks = days.map((day,i) => {
      const label = node('label'), check = node('input');
      check.type = 'checkbox';
      check.checked = !saved || saved.days.includes(i);
      label.append(check, node('span',day));
      picker.append(label);
      return check;
    });
    function option(label,checked) {
      const row = node('label','','cloud-app-option'), check = node('input');
      check.type = 'checkbox';
      check.checked = !!checked;
      row.append(check,node('span',label));
      dialog.append(row);
      return check;
    }
    dialog.append(picker);
    const restricted = option('Set start and end times',saved?.start);
    const hours = node('div','','cloud-app-hours');
    function clock(label,value) {
      const row = node('label',label), field = node('input');
      field.type='time';
      field.value=value;
      row.append(field);
      hours.append(row);
      return field;
    }
    const start = clock('From',saved?.start || '15:00'), end = clock('Until',saved?.end || '18:00');
    dialog.append(hours);
    const school = option('Finish required schoolwork first',saved?.afterSchool);
    const summary = node('div','','cloud-app-when');
    summary.setAttribute('role','status');
    const cancel = button('Cancel','x'), confirm = button(app.approved ? 'Save access' : 'Approve this version','check');
    cancel.autofocus = true;
    confirm.className = 'btn btn-primary';
    const actions = node('div','','cloud-app-review-actions');
    actions.append(cancel,confirm);
    dialog.append(summary,node('p','On the PC, choose Apps → Open. If Apps is already open, choose Refresh approvals first. Parent locks still apply.'),actions);
    let schedule;
    function update() {
      hours.hidden = !restricted.checked;
      const allowed = checks.flatMap((check,i) => check.checked ? [i] : []);
      const error = !allowed.length ? 'Choose at least one day.' :
        restricted.checked && (!start.value || !end.value || start.value >= end.value) ? 'Choose an end time later on the same day.' : '';
      confirm.disabled = !!error;
      schedule = allowed.length === 7 && !restricted.checked && !school.checked ? null :
        {days:allowed,start:restricted.checked ? start.value : null,end:restricted.checked ? end.value : null,afterSchool:school.checked};
      summary.textContent = error || scheduleText(schedule,computer) +
        (needsUpdate(computer,app,schedule) ? ' · Needs BodeeGuard 1.2.368 or later on this PC.' : '');
    }
    dialog.oninput = update;
    update();
    cancel.onclick = () => dialog.close();
    confirm.onclick = () => {
      update();
      if (confirm.disabled) return;
      dialog.close();
      const pc = selected();
      const latest = data.apps.find(row => row.device_id === computer.id && row.student_id === computer.student_id && row.id === app.id);
      if (!active || busy || pc?.id !== computer.id || pc.student_id !== computer.student_id ||
          !latest || latest.revision !== app.revision || latest.sha256 !== app.sha256 || pc.time_zone !== computer.time_zone) {
        status.textContent = 'The app list changed. Review the latest scan before approving.';
        return;
      }
      void saveAccess(latest,pc,true,schedule);
    };
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    root.append(dialog);
    window.lucide?.createIcons({root:dialog});
    dialog.showModal();
  }

  async function saveAccess(app, computer, approve, schedule) {
    if (busy || !active || selected() !== computer || (approve && !app.signature_valid && !reviewable(app))) return;
    const reviewBuild = referenceIde(app) ? app.review_build : app.parent_reviewable ? 'parent-exe-v1' : '';
    setBusy(true);
    try {
      const result = await call({
        operation: 'approve', id: app.id, deviceId: computer.id, studentId: computer.student_id,
        sha256: app.sha256, revision: app.revision, approved: approve,
        ...(approve ? {accessSchedule:schedule} : {}),
        ...(reviewBuild && approve ? {reviewBuild} : {})
      });
      app.approved = result.approved;
      if (approve) app.access_schedule = result.access_schedule;
      app.revision = result.revision;
      if (result.updated_at) app.updated_at = result.updated_at;
      render();
      status.textContent = app.approved
        ? app.name + ' approved for ' + computer.student_name + ' · ' + scheduleText(app.access_schedule,computer) +
          (needsUpdate(computer,app,app.access_schedule) ? '. Update BodeeGuard on this computer first.' : '') +
          ' On ' + computer.computer_name + ', choose Apps → Open. If Apps is already open, refresh approvals first.'
        : 'Removed approval for ' + app.name + ' on ' + computer.computer_name + '.';
      status.focus({preventScroll: true});
      status.scrollIntoView({block: 'nearest'});
    } catch (error) {
      status.textContent = error.message;
      status.scrollIntoView({block: 'nearest'});
    } finally {
      setBusy(false);
    }
  }

  function appCard(app, computer) {
    const approved = app.approved;
    const ready = app.signature_valid === true;
    const needsReview = reviewable(app);
    const game = !approved && app.family_game;
    const kind = approved ? 'approved' : game ? 'game' : needsReview ? 'review' : ready ? 'available' : 'unsigned';
    const card = node('article', '', 'cloud-panel cloud-app-card ' + kind);
    if (kind !== 'available') {
      const badge = node('span', '', 'cloud-app-badge');
      badge.append(icon(approved ? 'circle-check' : game ? 'gamepad-2' : 'circle-alert'),
        document.createTextNode(approved ? 'Approved' : game ? 'Game time applies' : needsReview ? 'Unverified publisher' : 'Restricted tool'));
      card.append(badge);
    }
    card.append(node('h2', referenceIde(app) ? 'Antigravity IDE 2.10.0' : app.name));
    if (game) {
      const action = button('Manage in Family Games', 'arrow-right');
      action.disabled = busy;
      action.setAttribute('aria-label', action.textContent + ' · ' + app.name);
      action.onclick = () => { if (active && !busy && selected() === computer) manageGame(computer.student_id, game); };
      card.append(action);
      return card;
    }
    if (app.executable.replace(/\.exe$/i, '').toLowerCase() !== app.name.toLowerCase()) {
      card.append(node('p', app.executable, 'cloud-app-file'));
    }
    if (ready) {
      const publisher = node('p', '', 'cloud-app-publisher');
      publisher.append(icon('shield-check'), document.createTextNode(publisherName(app.publisher) || 'Verified Windows signature'));
      card.append(publisher);
    }
    if (approved) {
      if (needsReview) card.append(node('p','Unverified publisher · This version only','cloud-app-publisher'));
      card.append(node('p',scheduleText(app.access_schedule,computer),'cloud-app-when'));
      if (needsUpdate(computer,app,app.access_schedule)) card.append(node('p','Update this PC to BodeeGuard 1.2.368 or later.'));
      if ((ready || needsReview) && !app.family_game && data.accessVersion === 1) {
        const edit = button('Edit access','calendar-clock');
        edit.setAttribute('aria-label','Edit access · ' + app.name);
        edit.onclick = () => review(app,computer);
        card.append(edit);
      }
    }
    if (approved || ready || needsReview) {
      const action = button(approved ? 'Remove approval' : needsReview ? 'Review & approve' : 'Approve for this computer',
        approved ? 'circle-minus' : needsReview ? 'shield-alert' : 'plus');
      action.disabled = busy;
      action.setAttribute('aria-label', action.textContent + ' · ' + app.name);
      action.classList.toggle('cloud-app-remove', approved);
      action.onclick = () => approved ? void saveAccess(app,computer,false) : review(app,computer);
      card.append(action);
    }
    return card;
  }

  function render() {
    list.replaceChildren();
    updateIdentity();
    const computer = data.computers.find(item => item.id === select.value);
    search.disabled = !computer;
    if (!computer) {
      status.textContent = data.computers.length ? 'Choose a computer to check for apps automatically.' : 'Connect a child’s Windows computer first.';
      return;
    }
    const apps = data.apps.filter(app => app.device_id === computer.id && app.student_id === computer.student_id);
    hint.textContent = 'Choose days and hours for each app. On this PC, look under Apps.';
    const query = searchText(search.value);
    const groups = {approved: [], available: [], review: [], games: [], unsigned: [], tools: []};
    for (const app of apps) {
      if (query && ![app.name, app.executable, app.signature_valid && publisherName(app.publisher)]
        .some(value => value && searchText(value).includes(query))) continue;
      // Already approved tools must remain visible so parents can revoke them.
      const group = app.approved ? 'approved' : app.family_game ? 'games' : isTool(app) ? 'tools' : reviewable(app) ? 'review' : app.signature_valid ? 'available' : 'unsigned';
      groups[group].push(app);
    }
    const total = Object.values(groups).reduce((n, rows) => n + rows.length, 0);
    if (!total) {
      status.textContent = apps.length ? 'No matches in the saved list.' : 'No apps reported yet.';
      if (query) {
        const clear = button('Clear search', 'x');
        clear.onclick = () => { search.value = ''; render(); search.focus(); };
        list.append(clear);
      }
      window.lucide?.createIcons({root: list});
      return;
    }
    status.textContent = query ? total + (total === 1 ? ' match' : ' matches') + ' for ' + computer.student_name
      : (groups.approved.length ? groups.approved.length + ' approved' : 'No apps approved yet') + ' · ' + total + (total === 1 ? ' app' : ' apps') + ' on file';
    for (const [key, title] of Object.entries({
      review: 'Parent review', games: 'Family Games',
      approved: 'Approved on this computer', available: 'Ready to approve',
      unsigned: 'Unavailable for approval', tools: 'System tools and uninstallers'
    })) {
      const rows = groups[key];
      if (!rows.length) continue;
      const tools = key === 'tools';
      const section = node(tools ? 'details' : 'section', '', 'cloud-apps-group');
      section.dataset.group = key;
      const heading = node(tools ? 'summary' : 'h2', title);
      heading.append(node('span', String(rows.length), 'cloud-apps-count'));
      section.append(heading);
      if (tools) {
        section.open = !!query || toolsOpen;
        section.ontoggle = () => { if (section.isConnected && !query) toolsOpen = section.open; };
        section.append(node('p', 'These shortcuts came from the Windows Start Menu. Most families can leave them alone.', 'cloud-note'));
      }
      if (key === 'games') {
        section.append(node('p', 'Choose which games ' + computer.student_name + ' can play. School rules and game time limits still apply.', 'cloud-note'));
      } else if (key === 'review') {
        section.append(node('p', 'Approve this version for ' + computer.student_name + ' only if you trust the installation.', 'cloud-apps-reason'));
      } else if ((tools || key === 'unsigned') && rows.some(row => !row.signature_valid)) {
        section.append(node('p', 'Some Windows utilities and installers can’t be approved here.', 'cloud-apps-reason'));
      }
      const grid = node('div', '', 'cloud-apps-grid');
      for (const app of rows.sort((a,b) => a.name.localeCompare(b.name))) grid.append(appCard(app, computer));
      section.append(grid);
      list.append(section);
    }
    window.lucide?.createIcons({root: list});
  }

  async function load(autoScan = false) {
    if (busy) return;
    setBusy(true);
    status.textContent = 'Loading apps…';
    try {
      const previous = data.computers.find(item => item.id === select.value);
      data = await call({operation: 'list'});
      listLoadedAt = Date.now();
      scanError = '';
      select.replaceChildren(...data.computers.map(item => new Option(item.student_name + ' · ' + item.computer_name, item.id)));
      // Never send a request to the first sibling just because they sort first.
      if (data.computers.length > 1) select.prepend(new Option('Choose a computer', ''));
      if (previous && data.computers.some(item => item.id === previous.id && item.student_id === previous.student_id)) {
        select.value = previous.id;
      } else {
        select.value = data.computers.length === 1 ? data.computers[0].id : '';
        search.value = '';
        toolsOpen = false;
        if (previous) autoScan = false;
      }
      render();
      if (autoScan && canScan(selected())) scheduleScan();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      setBusy(false);
    }
  }
  status.tabIndex = -1;
  select.onchange = () => {
    search.value = ''; toolsOpen = false; scanError = '';
    render(); showScan(); scheduleScan(true);
  };
  search.oninput = render;
  refresh.onclick = () => { clearTimeout(autoTimer); void load(!waiting(selected())); };
  window.lucide?.createIcons({root});
  return {updateIdentity, scanSignal, setActive(value) {
    if (active === value) return;
    active = value;
    if (!active) {
      root.querySelector('.cloud-app-review[open]')?.close();
      clearTimeout(expiryTimer);
      clearTimeout(autoTimer);
      autoAfterSave = reloadOnOpen = checkAfterSave = false;
    } else if (busy) reloadOnOpen = true;
    else void load(true);
  }};
}
