import { connectionState, connectionExpiresAt, deliveryState } from './cloud-workspace-model.js';

const choices = [
  ['time', 'School time', 'clock-3'],
  ['computer', 'Computer status', 'monitor-check'],
  ['assessment', 'Abeka tests', 'clipboard-check'],
  ['reading', 'Reading', 'book-open'],
  ['daily', 'Daily questions', 'lightbulb'],
  ['practice', 'Logic & words', 'brain'],
  ['geography', 'Geography', 'globe'],
  ['spanish', 'Spanish', 'languages']
];

function icon(name) {
  const mark = document.createElement('i');
  mark.dataset.lucide = name;
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

export function setupCloudReports({ records, learning, getSnapshot, connectionNow, node, button, abekaAssessments, updateProgress }) {
  const menu = document.querySelector('#tab-reports .report-menu');
  const picker = document.getElementById('cloud-report-picker');
  const devices = document.getElementById('cloud-report-devices');
  const assessment = document.querySelector('#cloud-assessment-reports #cloud-abeka-assessments');
  const panels = new Map();
  let selected = 'time', tab = 'overview', expiry;

  for (const [key, label, glyph] of choices) {
    const panel = document.getElementById('cloud-' + key + '-reports');
    if (!panel) continue;
    const entry = button(label, () => choose(key), 'report-choice');
    entry.prepend(icon(glyph));
    entry.dataset.report = key;
    entry.setAttribute('aria-controls', panel.id);
    const option = new Option(label, key);
    picker.add(option);
    menu.append(entry);
    panels.set(key, { entry, panel, option });
  }
  picker.onchange = () => choose(picker.value);

  // Reuse the dashboard snapshot. The only timer ages a previously checked
  // connection out of view and never reads the network or diagnoses a hang.
  function updateComputers() {
    clearTimeout(expiry);
    if (tab !== 'reports' || selected !== 'computer') return;
    const snapshot = getSnapshot();
    if (!snapshot) { devices.textContent = 'Waiting for the dashboard…'; return; }
    const now = connectionNow();
    const zone = snapshot.rules.schedule.timeZone;
    const date = new Intl.DateTimeFormat(undefined, { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    const names = new Map(snapshot.students.map(child => [child.id, child.name]));
    const list = document.createDocumentFragment();
    let next = Infinity;
    for (const device of snapshot.devices) {
      const last = Date.parse(device.last_seen_at);
      const state = connectionState(device, now);
      const deadline = connectionExpiresAt(device);
      if (deadline > now) next = Math.min(next, deadline);
      const card = node('article', 'report-device');
      const title = node('div', 'report-device-title');
      title.append(node('h3', '', names.get(device.student_id) || 'Unassigned'), node('span', '', device.computer_name || 'Computer'));
      const badge = node('span', 'report-connection', state);
      badge.dataset.connected = String(state === 'Connected');
      const update = updateProgress?.model(device);
      const info = node('dl');
      for (const [label, text] of [
        ['Last check-in', Number.isFinite(last) ? date.format(last) : 'No check-in yet'],
        ['App version', update?.target ? update.running + ' → ' + update.target : update?.running || device.app_version || 'Unknown'],
        ['School controls', !device.student_id ? 'No child assigned' : deliveryState(device) === 'School available' ? 'No pause set' : deliveryState(device)]
      ]) {
        const item = node('div');
        item.append(node('dt', '', label), node('dd', '', text));
        info.append(item);
      }
      card.append(title, badge, info);
      if (update) card.append(updateProgress.feedback(update, device));
      list.append(card);
    }
    if (!list.childNodes.length) list.append(node('p', 'report-note', 'No computers have been paired yet.'));
    devices.replaceChildren(list);
    if (Number.isFinite(next)) expiry = setTimeout(updateComputers, next - now + 50);
  }

  function updateAssessments() {
    if (!assessment) return;
    const active = tab === 'reports' && selected === 'assessment';
    abekaAssessments.update(tab === 'reports' && !active ? '' : tab);
    const { entry, option } = panels.get('assessment');
    entry.hidden = option.hidden = option.disabled = assessment.hidden;
    if (active && assessment.hidden) choose('time');
  }

  function activate(previous) {
    learning[previous]?.setActive(false);
    for (const [key, { panel, entry }] of panels) {
      panel.hidden = key !== selected;
      entry.setAttribute('aria-pressed', String(key === selected));
    }
    picker.value = selected;
    records.setActive(tab === 'reports' && selected !== 'time' ? '' : tab);
    updateComputers();
    updateAssessments();
    if (tab !== 'reports') return;
    learning[selected]?.setActive(true);
    if (selected === 'assessment') assessment.querySelector('details').open = true;
  }

  function choose(key) {
    if (key === selected || !panels.has(key)) return;
    const previous = selected;
    selected = key;
    activate(previous);
  }

  function update() {
    records.update();
    updateAssessments();
    if (tab === 'reports') learning[selected]?.update();
    updateComputers();
  }

  return { update, updateComputers, setActive(id, requested) {
    const previous = tab === 'reports' ? selected : '';
    tab = id;
    if (panels.has(requested)) selected = requested;
    activate(previous);
  } };
}

function duration(value) {
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(value / 60) % 60;
  const seconds = value % 60;
  return [hours && hours + 'h', minutes && minutes + 'm', seconds && seconds + 's'].filter(Boolean).join(' ') || '0m';
}

const formatDate = (value, year = false) => new Date(value + 'T00:00:00Z').toLocaleDateString(undefined, {
  month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC'
});

export function answerSummary(answer, activity) {
  const row = document.createElement('summary');
  row.className = 'report-answer';
  const name = document.createElement('strong');
  name.textContent = answer.name;
  const meta = document.createElement('span');
  meta.textContent = activity + ' · ' + formatDate(answer.practice_date, true);
  const result = document.createElement('span');
  result.dataset.correct = String(answer.correct);
  result.textContent = answer.correct ? 'Correct' : 'Practice';
  const reward = document.createElement('span');
  reward.textContent = answer.coins + (Number(answer.coins) === 1 ? ' coin' : ' coins');
  row.append(name, meta, result, reward);
  return row;
}

export function renderSchoolTime(report, node, table) {
  const result = document.getElementById('cloud-reports-results');
  const status = document.getElementById('cloud-reports-status');
  const range = report.start === report.end ? formatDate(report.end, true)
    : formatDate(report.start, report.start.slice(0, 4) !== report.end.slice(0, 4)) + ' – ' + formatDate(report.end, true);
  status.textContent = range + ' · ' + report.timeZone;
  document.getElementById('cloud-report-export').disabled = report.truncated || !report.rows.length;
  if (!report.rows.length) {
    result.replaceChildren(node('p', 'report-empty', 'No school time recorded for these filters. Try another date range or child.'));
    return;
  }

  const children = new Map(), days = new Set();
  let total = 0;
  for (const row of report.rows) {
    const seconds = Number(row.seconds);
    const key = row.student_id;
    if (!children.has(key)) children.set(key, { name: row.student_name, seconds: 0, days: new Set(), rows: [] });
    const child = children.get(key);
    child.rows.push([formatDate(row.date, true), row.subject_name, duration(seconds)]);
    child.days.add(row.date);
    child.seconds += seconds;
    days.add(row.date);
    total += seconds;
  }
  const summary = node('dl', 'report-stats');
  for (const [label, value] of [['Recorded time', duration(total)], ['Days with activity', days.size], ['Children active', children.size]]) {
    const stat = node('div');
    stat.append(node('dt', '', label), node('dd', '', String(value)));
    summary.append(stat);
  }
  result.replaceChildren(summary);
  if (report.truncated) {
    result.prepend(node('p', 'report-partial', 'Partial totals only. Showing the first 1,000 records. Narrow the filters to see complete totals and download a CSV.'));
  }
  if (report.rows.some(row => row.includes_lan_history)) {
    result.append(node('p', 'report-note', 'Includes imported school time, counted once per subject and day.'));
  }
  for (const child of children.values()) {
    const group = node('details', 'report-child');
    const head = node('summary');
    const count = child.days.size;
    head.append(node('strong', '', child.name), node('span', '', count + (count === 1 ? ' day' : ' days')),
      node('b', '', duration(child.seconds)), icon('chevron-down'));
    group.append(head, table(['Date', 'Subject', 'Time'], child.rows));
    group.open = children.size === 1;
    result.append(group);
  }
  window.lucide?.createIcons({ root: result });
}
