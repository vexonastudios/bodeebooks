import { createStudentAssignment, createAssignmentConfirmation } from './cloud-student-assignment.js';
import { studentAvatar, editStudentProfile, profileIcon, confirmStudentDeletion } from './cloud-student-profile.js?v=20261007-avatar1';
import { connectionState, deliveryState } from './cloud-workspace-model.js?v=20261227-overview';

export function createFamilyRoster({
  byId, node, button, getSnapshot, canEdit, updateProgress, selectTab, connectionNow,
  setControls, mutate, showRecovery, refresh, field, editor,
}) {
  const computerRows = new Map();
  const assignmentConfirmation = createAssignmentConfirmation({ refresh, hasPending: () => [...computerRows.values()].some(item => item.assignment.hasPending()) });

  function renderComputers() {
    const snapshot = getSnapshot();
    const setup = byId('cloud-computer-settings');
    const clients = byId('clients-panel');
    clients.replaceChildren();
    let created = false;
    const deviceIds = new Set(snapshot.devices.map(device => device.id));
    const byStudent = new Map(snapshot.students.map(student => [student.id, student]));
    const now = connectionNow();
    for (const [id, item] of computerRows) {
      if (deviceIds.has(id)) continue;
      item.row.remove();
      computerRows.delete(id);
    }
    setup.querySelector('.cloud-computers-empty')?.remove();
    if (!snapshot.devices.length) {
      setup.append(node('p', 'cloud-note cloud-computers-empty', 'No child computers paired yet. Approve a computer to assign it to a child.'));
      clients.append(node('p', 'clients-empty', 'No cloud computers yet'));
    }
    for (const device of snapshot.devices) {
      const student = byStudent.get(device.student_id);
      const connected = connectionState(device, now);
      let item = computerRows.get(device.id);
      if (!item) {
        created = true;
        const row = node('div', 'cloud-computer-setting'), info = node('div'), title = node('strong'), status = node('p'), recoveryStatus = node('p');
        info.append(title, status, recoveryStatus);
        const assignment = createStudentAssignment({ device, students: snapshot.students, mutate: (action, data) => mutate(action, data, { notify: false }),
          canEdit, setControls, onSaved: () => assignmentConfirmation.start() });
        const actions = node('div', 'cloud-actions');
        const recovery = button('Offline recovery', () => showRecovery(computerRows.get(device.id).device)); recovery.dataset.cloudMutation = 'true';
        const pause = button('', () => { const current = computerRows.get(device.id).device; void mutate('set-school-pause', { deviceId: current.id, locked: !current.locked }).catch(() => {}); });
        pause.dataset.cloudMutation = 'true'; actions.append(pause, recovery);
        const controls = node('div', 'cloud-computer-controls'); controls.append(assignment.element, actions);
        row.append(info, controls); setup.append(row);
        item = { row, title, status, recoveryStatus, assignment, pause, device }; computerRows.set(device.id, item);
      }
      item.device = device; item.title.textContent = device.computer_name;
      item.status.textContent = `${connected} · ${updateProgress.model(device)?.running || device.app_version || 'Version unavailable'} · ${deliveryState(device)}`;
      item.recoveryStatus.textContent = device.recovery_configured ? 'Recovery code configured' : 'Recovery code required before study';
      item.pause.textContent = device.locked ? 'Resume cloud school' : 'Pause cloud school';
      item.assignment.update(device, snapshot.students);
      clients.append(button(`${student?.name || device.computer_name} · ${connected}`, () => {
        selectTab('overview');
        const card = student && [...byId('overview-grid').children].find(element => element.dataset.studentId === student.id);
        if (!card) setup.closest('details').open = true;
        (card || item.row).scrollIntoView({ block: 'nearest' });
      }, 'nav-item'));
    }
    if (created) window.lucide?.createIcons({ root: setup });
    if (created) queueMicrotask(() => assignmentConfirmation.start());
  }

  function renderStudents() {
    const snapshot = getSnapshot();
    const list = byId('students-list');
    list.replaceChildren();
    for (const student of snapshot.students) {
      const row = button('', () => editStudent(student), 'student-row');
      row.dataset.cloudMutation = 'true';
      row.setAttribute('aria-label', `Edit ${student.name}`);
      const info = node('div', 'student-row-info');
      info.append(node('div', 'student-row-name', `${student.name}${student.archived_at ? ' · Archived' : ''}`), node('div', 'student-row-pin', student.grade ? `Grade ${student.grade}` : 'Grade not specified'));
      const editLabel = node('span', 'cloud-student-edit-label', 'Edit profile'); editLabel.prepend(profileIcon('pencil'));
      row.append(studentAvatar(student, 'student-row-avatar'), info, editLabel);
      const wrapper = node('article', 'cloud-student-management'); wrapper.dataset.archived = String(!!student.archived_at);
      const archive = button(student.archived_at ? 'Restore student' : 'Archive student', async () => {
        const archived = !student.archived_at;
        if (!confirm(archived ? `Archive ${student.name}? Their records and subject settings stay saved. Connected cloud computers will be unassigned when they reconnect. Offline computers may use their cached rules until reconnection or expiry.` : `Restore ${student.name}? Reassign their cloud computer in Controls when ready.`)) return;
        try { await mutate('archive-student', { studentId: student.id, archived }); } catch (_) { /* Existing feedback retains the error. */ }
      }); archive.dataset.cloudMutation = 'true'; archive.classList.add('cloud-student-archive'); archive.prepend(profileIcon(student.archived_at ? 'archive-restore' : 'archive')); archive.setAttribute('aria-label', `${student.archived_at ? 'Restore' : 'Archive'} ${student.name}`);
      const footer = node('div', 'cloud-student-card-footer'), state = node('span', 'cloud-student-state', student.archived_at ? 'Archived' : 'Active student'); state.prepend(profileIcon(student.archived_at ? 'archive' : 'user-round-check'));
      const remove = button('Delete student', () => confirmStudentDeletion({ student, remove: data => mutate('delete-student', data) }), 'btn cloud-student-delete');
      remove.dataset.cloudMutation = 'true'; remove.setAttribute('aria-label', `Delete ${student.name}`); remove.prepend(profileIcon('trash-2'));
      const actions = node('div', 'cloud-student-card-actions'); actions.append(archive, remove);
      footer.append(state, actions); wrapper.append(row, footer); list.append(wrapper);
    }
    window.lucide?.createIcons({ root: list });
    if (!snapshot.students.length) list.append(node('p', 'cloud-panel', 'Add your first student to set up their profile and school.'));
  }
  function editStudent(student) {
    editStudentProfile({ student, editor, field, mutate });
  }

  return { renderComputers, renderStudents };
}
