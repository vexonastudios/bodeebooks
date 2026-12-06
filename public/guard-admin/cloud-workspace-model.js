// Pure presentation mappings shared by browser tests. Never infer Wi-Fi failure
// from a missing cloud heartbeat or school completion from elapsed time.
export function connectionState(device, now) {
  if (device.connection) {
    const checked = Date.parse(device.connection.checkedAt);
    if (!Number.isFinite(checked) || now < checked - 5000 || now - checked >= 75000) return 'Connection not checked';
    return ({ connected: 'Connected', disconnected: 'Not connected' })[device.connection.state] || 'Connection not checked';
  }
  const last = Date.parse(device.last_seen_at);
  return Number.isFinite(last) && now >= last - 5000 && now - last < 90000 ? 'Connected' : 'Not connected';
}
export function connectionExpiresAt(device) {
  return device.connection ? Date.parse(device.connection.checkedAt) + 75000 : Date.parse(device.last_seen_at) + 90000;
}
export function applyConnectionStatus(snapshot, value) {
  if (!snapshot || !Array.isArray(value?.devices) || !Number.isFinite(Date.parse(value.checkedAt))) return snapshot;
  if (Date.parse(value.checkedAt) < Date.parse(snapshot.connectionCheckedAt || snapshot.serverTime)) return snapshot;
  return { ...snapshot, connectionCheckedAt: value.checkedAt, screenshotAvailability: value.screenshotAvailability,
    devices: snapshot.devices.map(device => {
      const row = value.devices.find(item => item.id === device.id && item.studentId === device.student_id);
      // A receipt may confirm only the same assignment and visible settings.
      const confirmed = ['ipados','chromeos'].includes(device.platform) && Number.isSafeInteger(row?.receipt)
        && row.receipt > 0 && row.receipt === Number(device.revision);
      return { ...device, ...(confirmed ? {acknowledged_revision: row.receipt} : {}), connection: row?.connection || { state: 'unknown', checkedAt: value.checkedAt } };
    }) };
}
export function receivedTime(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return 'Not available';
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(value / 60)}m ${value % 60}s`;
}
export function deliveryState(device) {
  if (['ipados','chromeos'].includes(device.platform)) return Number(device.revision) !== Number(device.acknowledged_revision)
    ? 'Waiting for '+(device.platform==='chromeos'?'Chromebook':'iPad') : device.locked ? 'BodeeGuard paused' : 'Settings received';
  return Number(device.revision) > Number(device.acknowledged_revision || 0)
    ? 'Waiting for computer confirmation'
    : device.locked ? 'School paused' : 'School available';
}
function activityScope(snapshot) {
  if (Array.isArray(snapshot.activityBySchoolDate) && snapshot.activityDate && snapshot.activityTimeZone) {
    return { rows: snapshot.activityBySchoolDate, date: snapshot.activityDate, dateField: 'date_local', timeZone: snapshot.activityTimeZone };
  }
  // Older deployed APIs explicitly label their existing totals as UTC. Never
  // relabel them as school-local dates or pretend missing rows were migrated.
  if (Array.isArray(snapshot.activity) && snapshot.serverTime) {
    return { rows: snapshot.activity, date: snapshot.serverTime.slice(0, 10), dateField: 'date_utc', timeZone: 'UTC' };
  }
  return null;
}
export function activityDayLabel(snapshot) {
  const scope = activityScope(snapshot);
  return scope ? `Received today (${scope.timeZone})` : 'Received time unavailable';
}
export function todaySeconds(snapshot, studentId) {
  const scope = activityScope(snapshot);
  if (!scope || !studentId) return null;
  return scope.rows.filter(item => item.student_id === studentId && item[scope.dateField] === scope.date)
    .reduce((total, item) => total + (Number(item.seconds) || 0), 0);
}
export function editSubjects(snapshot, subjectId, title, url, remove = false, assignments, subjectSchedule) {
  // Copy the revision captured when the editor opens. A later poll must not
  // silently replace it and overwrite another parent's intervening change.
  const subjects = snapshot.rules.subjects.map(subject => ({ ...subject }));
  const index = subjects.findIndex(subject => subject.id === subjectId);
  if (remove) {
    if (index < 0) throw new Error('That subject no longer exists. Refresh the dashboard.');
    subjects.splice(index, 1);
  } else if (index >= 0) subjects[index] = { ...subjects[index], title, url,
    ...(assignments === undefined ? {} : { assignments }), ...(subjectSchedule === undefined ? {} : subjectSchedule) };
  else subjects.push({ id: subjectId, title, url,
    ...(assignments === undefined ? {} : { assignments }), ...(subjectSchedule === undefined ? {} : subjectSchedule) });
  return { revision: snapshot.rules.revision, subjects, schedule: snapshot.rules.schedule };
}

export function editSchedule(snapshot, schedule) {
  return { revision: snapshot.rules.revision, subjects: snapshot.rules.subjects.map(subject => ({ ...subject })), schedule };
}

export function assignmentFor(subject, studentId) {
  if (!studentId) return null;
  if (!Array.isArray(subject?.assignments)) return { studentId, dailyGoalMinutes: 30, legacy: true };
  return subject.assignments.find(item => item.studentId === studentId) || null;
}

export function subjectProgress(snapshot, studentId, subjectId, date) {
  const subject = snapshot.rules.subjects.find(item => item.id === subjectId);
  const assignment = assignmentFor(subject, studentId);
  if (!assignment || assignment.active === false || subject.active === false) return null;
  const scope = activityScope(snapshot);
  if (!scope) return { seconds: null, goalMinutes: assignment.dailyGoalMinutes, percent: null };
  const seconds = scope.rows.filter(item => item.student_id === studentId && item.subject_id === subjectId && item[scope.dateField] === (date || scope.date))
    .reduce((total, item) => total + Math.max(0, Number(item.seconds) || 0), 0);
  const goalSeconds = assignment.dailyGoalMinutes * 60;
  return { seconds, goalMinutes: assignment.dailyGoalMinutes, percent: goalSeconds > 0 ? Math.min(100, Math.floor(seconds * 100 / goalSeconds)) : null };
}

// Keep grade and lesson number distinct. Old snapshots can contain several
// lessons: show all reported numbers until the updated child selects its day.
function abekaLessonTokens(course) {
  return [...new Set([...String(course.lessonLabel || '').matchAll(/(?:^| · )Lesson\s+([A-Za-z0-9-]+)\s*\(/gi)].map(match => match[1]))];
}
export function abekaCourseLabel(course) {
  const lessons = abekaLessonTokens(course);
  return String(course.courseName || '') + (lessons.length ? ` · ${lessons.length === 1 ? 'Lesson' : 'Lessons'} ${lessons.join(', ')}` : '');
}

// Older reports combine different lesson days into one boolean. A false value
// cannot tell us whether the earlier lesson is done; wait for a fresh child scan.
export function abekaCourseStatus(course) {
  if (course.completed === true) return 'complete';
  if (course.upcoming === true) return 'upcoming';
  const days = new Set(abekaLessonTokens(course).filter(token => /^\d+$/.test(token)).map(Number));
  return days.size > 1 ? 'refresh-needed' : 'incomplete';
}

export const abekaRefreshMessage = 'Waiting for an Abeka lesson refresh. Open My Lessons Today in the updated child app to refresh these classes.';
