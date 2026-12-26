import { referenceIde, reviewable, days, scheduleText, needsUpdate } from './cloud-approved-app-model.js';

// Scan results can change while a parent is reading the review. Recheck them on save.
export function createAppReview({ root, node, button, status, selected, getData, canReview, saveAccess }) {
  function review(app, computer) {
    if (!canReview() || (!app.signature_valid && !reviewable(app))) return;
    if (getData().accessVersion !== 1) {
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
      const latest = getData().apps.find(row => row.device_id === computer.id && row.student_id === computer.student_id && row.id === app.id);
      if (!canReview() || pc?.id !== computer.id || pc.student_id !== computer.student_id ||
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

  return review;
}
