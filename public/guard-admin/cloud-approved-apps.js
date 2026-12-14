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

export function setupApprovedApps({endpoint, students = () => []}) {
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
  style.href = '/guard-admin/cloud-approved-apps.css?v=20261214-apps1';
  document.head.append(style);
  const header = node('div', '', 'tab-header');
  const refresh = button('Refresh list', 'refresh-cw');
  const scan = button('Scan computer', 'scan-line');
  scan.classList.add('cloud-apps-scan');
  scan.disabled = true;
  const actions = node('div', '', 'cloud-apps-actions');
  actions.append(scan, refresh);
  header.append(node('h1', 'App Launcher'), actions);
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
    identity.hidden = !computer;
    if (!computer) return;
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
    'Select the child’s computer and choose Scan computer. Keep BodeeGuard open and unlocked on that PC.',
    'You can also open Apps → Find installed apps on the PC, then choose Refresh list here.',
    'Still missing? On the PC, use “Parent: choose an EXE” to select the installed program. Then refresh the list here.',
    'Approve the app here, then choose Refresh approvals on the child’s PC.'
  ]) steps.append(node('li', line));
  help.append(prompt, steps);
  const warning = node('p', 'Only approve apps you trust. They can access files, run scripts and use the internet outside school web filters.', 'cloud-apps-notice');
  const status = node('p', '', 'cloud-note cloud-apps-status');
  status.setAttribute('role', 'status');
  const list = node('div', '', 'cloud-apps-list');
  root.replaceChildren(header, toolbar, scanStatus, help, warning, status, list);

  let data = { computers: [], apps: [] }, loaded = false, busy = false, toolsOpen = false;
  let active = false, checkAfterSave = false, expiryTimer, lastExpiryCheck;
  const selected = () => data.computers.find(item => item.id === select.value);
  function showScan() {
    clearTimeout(expiryTimer);
    const computer = selected(), result = computer?.scan;
    const pending = result?.status === 'pending';
    let text = '', tone = '';
    if (computer && !computer.scanSupported) {
      text = 'Scan computer needs BodeeGuard 1.2.365 or later. Until then, use Apps → Find installed apps on the PC, then Refresh list here.';
    } else if (computer?.locked) {
      text = 'Unlock this computer before scanning for apps.';
    } else if (pending) {
      text = 'Scan requested. Keep BodeeGuard open on ' + computer.computer_name + '. This list will update when the scan finishes.';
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
      text = 'Scan didn’t finish. Check that BodeeGuard is online and unlocked, then try again. The saved list is unchanged.';
      tone = 'failed';
    } else if (result?.status === 'complete') {
      text = 'Scan complete · ' + result.count + (result.count === 1 ? ' app' : ' apps') + ' · ' +
        new Date(result.finishedAt).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'});
      tone = 'complete';
    }
    scanStatus.textContent = text;
    scanStatus.dataset.tone = tone;
    scanStatus.hidden = !text;
    scan.disabled = busy || !computer?.scanSupported || computer.locked || pending;
    scan.querySelector('span').textContent = pending ? 'Scan requested' : 'Scan computer';
  }
  function scanSignal(studentId) {
    const computer = selected();
    if (!active || (studentId && studentId !== computer?.student_id)) return;
    if (busy) { checkAfterSave = true; return; }
    if (computer?.scan?.status === 'pending') void load();
  }
  scan.onclick = async () => {
    const computer = selected();
    if (busy || scan.disabled || !computer) return;
    setBusy(true);
    try {
      const result = await call({operation:'scan', deviceId:computer.id, studentId:computer.student_id});
      computer.scan = result.scan;
      render();
    } catch (error) {
      status.textContent = error.message;
    } finally { setBusy(false); }
  };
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
    refresh.disabled = select.disabled = search.disabled = value;
    for (const action of list.querySelectorAll('button')) action.disabled = value;
    list.setAttribute('aria-busy', String(value));
    showScan();
    if (!value && checkAfterSave) { checkAfterSave = false; scanSignal(); }
  }

  async function toggle(app, computer) {
    if (busy || (!app.approved && !app.signature_valid)) return;
    setBusy(true);
    try {
      const result = await call({
        operation: 'approve', id: app.id, deviceId: computer.id, studentId: computer.student_id,
        sha256: app.sha256, revision: app.revision, approved: !app.approved
      });
      app.approved = result.approved;
      app.revision = result.revision;
      if (result.updated_at) app.updated_at = result.updated_at;
      render();
      status.textContent = (app.approved ? 'Approved ' : 'Removed approval for ') + app.name + ' on ' + computer.computer_name + '. Refresh approvals on that computer.';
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
    const card = node('article', '', 'cloud-panel cloud-app-card ' + (approved ? 'approved' : ready ? 'available' : 'unsigned'));
    if (approved || !ready) {
      const badge = node('span', '', 'cloud-app-badge');
      badge.append(icon(approved ? 'circle-check' : 'circle-alert'),
        document.createTextNode(approved ? 'Approved' : 'Signature required'));
      card.append(badge);
    }
    card.append(node('h2', app.name));
    if (app.executable.replace(/\.exe$/i, '').toLowerCase() !== app.name.toLowerCase()) {
      card.append(node('p', app.executable, 'cloud-app-file'));
    }
    if (ready) {
      const publisher = node('p', '', 'cloud-app-publisher');
      publisher.append(icon('shield-check'), document.createTextNode(publisherName(app.publisher) || 'Verified Windows signature'));
      card.append(publisher);
    }
    if (approved || ready) {
      const action = button(approved ? 'Remove approval' : 'Approve for this computer', approved ? 'circle-minus' : 'plus');
      action.setAttribute('aria-label', action.textContent + ' · ' + app.name);
      action.onclick = () => void toggle(app, computer);
      card.append(action);
    }
    return card;
  }

  function render() {
    list.replaceChildren();
    updateIdentity();
    const computer = data.computers.find(item => item.id === select.value);
    if (!computer) {
      status.textContent = 'Connect a child’s Windows computer first.';
      return;
    }
    const apps = data.apps.filter(app => app.device_id === computer.id && app.student_id === computer.student_id);
    const lastUpdate = Math.max(0, ...apps.map(app => Date.parse(app.updated_at) || 0));
    hint.textContent = lastUpdate
      ? 'List updated ' + new Date(lastUpdate).toLocaleString(undefined, {dateStyle: 'medium', timeStyle: 'short'})
      : 'Approvals apply only to this child and computer.';
    hint.title = lastUpdate ? 'Most recent scan or approval change for this child and computer' : '';
    const query = searchText(search.value);
    const groups = {approved: [], available: [], unsigned: [], tools: []};
    for (const app of apps) {
      if (query && ![app.name, app.executable, app.signature_valid && publisherName(app.publisher)]
        .some(value => value && searchText(value).includes(query))) continue;
      // Already approved tools must remain visible so parents can revoke them.
      const group = app.approved ? 'approved' : isTool(app) ? 'tools' : app.signature_valid ? 'available' : 'unsigned';
      groups[group].push(app);
    }
    const total = Object.values(groups).reduce((n, rows) => n + rows.length, 0);
    if (!total) {
      status.textContent = (apps.length ? 'No matches in the saved list. ' : 'No apps reported yet. ') +
        (computer.scan?.status === 'pending' ? 'Waiting for the scan.' : computer.scanSupported
          ? 'Choose Scan computer to check for new apps on ' + computer.computer_name + '.'
          : 'On ' + computer.computer_name + ', open Apps → Find installed apps, then choose Refresh list here.');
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
      if (rows.some(row => !row.signature_valid)) {
        section.append(node('p', 'Windows couldn’t verify the publisher. Install a signed copy on the child’s PC, then run Find installed apps again.', 'cloud-apps-reason'));
      }
      const grid = node('div', '', 'cloud-apps-grid');
      for (const app of rows.sort((a,b) => a.name.localeCompare(b.name))) grid.append(appCard(app, computer));
      section.append(grid);
      list.append(section);
    }
    window.lucide?.createIcons({root: list});
  }

  async function load() {
    if (busy) return;
    setBusy(true);
    status.textContent = 'Loading apps…';
    try {
      const previous = data.computers.find(item => item.id === select.value);
      data = await call({operation: 'list'});
      loaded = true;
      select.replaceChildren(...data.computers.map(item => new Option(item.student_name + ' · ' + item.computer_name, item.id)));
      if (previous && data.computers.some(item => item.id === previous.id && item.student_id === previous.student_id)) {
        select.value = previous.id;
      } else {
        search.value = '';
        toolsOpen = false;
      }
      render();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      setBusy(false);
    }
  }
  status.tabIndex = -1;
  select.onchange = () => { search.value = ''; toolsOpen = false; render(); showScan(); };
  search.oninput = render;
  refresh.onclick = () => void load();
  window.lucide?.createIcons({root});
  return {updateIdentity, scanSignal, setActive(value) {
    active = value;
    if (!active) clearTimeout(expiryTimer);
    else if (!loaded || selected()?.scan?.status === 'pending') void load();
  }};
}
