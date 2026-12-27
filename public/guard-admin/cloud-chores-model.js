// A family snapshot feeds the dashboard even when the Chores tab is closed.
// Overview badges only count work through today. Review includes every submission.
function dueThroughToday(row, today) {
  return row.date && row.date <= today;
}

export function choreOverview({ students, items, date }) {
  const byChild = new Map(
    students.map(({ id, name }) => [id, { name, remaining: 0, dueWaiting: 0, waiting: 0 }]),
  );
  let waiting = 0;
  let blocking = 0;
  for (const row of items) {
    const submitted = row.status === 'submitted';
    if (submitted) waiting++;
    if (row.blocking) blocking++;

    const child = byChild.get(row.studentId);
    if (!child) continue;
    if (submitted) child.waiting++;
    if (!dueThroughToday(row, date)) continue;
    child.remaining++;
    if (submitted) child.dueWaiting++;
  }
  return { byChild, waiting, blocking };
}

export function choreRows({ items, history, date }, view, studentId) {
  const rows = view === 'history' ? history : items;
  const visible = rows.filter((row) => {
    if (studentId && row.studentId !== studentId) return false;
    switch (view) {
      case 'today':
        return dueThroughToday(row, date);
      case 'pending':
        return row.status === 'submitted';
      case 'schedule':
        return !row.repeat;
      case 'history':
        return row.status === 'approved' || row.status === 'excused';
      default:
        return false;
    }
  });
  // Keep the server's order for the other tabs and for chores on the same day.
  if (view === 'today') visible.sort((a, b) => b.date.localeCompare(a.date));
  return visible;
}

// Calendar dates already use the family's time zone, even on a travelling parent's phone.
const dateOptions = { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' };
const shortDate = new Intl.DateTimeFormat('en-US', dateOptions);
const weekdayDate = new Intl.DateTimeFormat('en-US', { ...dateOptions, weekday: 'short' });

export function dayLabel(date, weekday = false) {
  const value = new Date(date + 'T12:00:00Z');
  return (weekday ? weekdayDate : shortDate).format(value);
}

// Preview only. The service evaluates the schedule and all deductions under the household lock.
export function nextDateThrough(row, today) {
  const def = row.nextDefinition || row.definition;
  const next = new Date(row.date + 'T12:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  const first = new Date(def.startDate + 'T12:00:00Z');
  if (first > next) next.setTime(first.getTime());
  for (let i = 0; i < 7; i++) {
    const day = next.toISOString().slice(0, 10);
    if (day > today || (def.endDate && day > def.endDate)) return null;
    if (def.days.length ? def.days.includes(next.getUTCDay()) : day === def.startDate) return day;
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return null;
}

export const targets = [
  ['videos', 'Videos'],
  ['games', 'Games & reward websites'],
  ['music', 'Music'],
  ['audiobooks', 'Audiobooks'],
];
export const coinLabel = (count) => `${count} coin${Number(count) === 1 ? '' : 's'}`;
export function prettyNote(note) {
  return note?.replace(
    /^Excused through (\d{4}-\d{2}-\d{2})\.$/,
    (_, date) => `Excused through ${dayLabel(date)}.`,
  );
}
