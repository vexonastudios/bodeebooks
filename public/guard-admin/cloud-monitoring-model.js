import {
  activityTotals,
  assignmentLookup,
  connectionState,
  connectionExpiresAt,
} from './cloud-workspace-model.js?v=20261227-overview';
import { cardColor, activityAccent } from './cloud-activity-colors.js';

export const mediaTypes = [
  ['music', 'Music', 'music'],
  ['video', 'Video', 'video'],
  ['audiobook', 'Audiobooks', 'headphones'],
];
const mediaByUrl = new Map([
  ['app://music', 'music'],
  ['app://videos', 'video'],
  ['app://audiobooks', 'audiobook'],
]);
const curriculumByUrl = new Map([
  ['app://spelling', 'spelling'],
  ['app://vocabulary', 'vocabulary'],
  ['app://poems', 'poems'],
]);
const defaultGameId = 'fcb07b39-9a02-4ef6-90a2-d09303b8e0a1';
const colors = ['#a78bfa', '#34d399', '#38bdf8', '#f472b6', '#fbbf24', '#818cf8'];
const compareNames = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const seconds = (value) => Math.max(0, Math.floor(Number(value) || 0));

const creativeStudioUrls = new Set(['app://coloring', 'app://coloring-studio']);
function hostedGame(goal) {
  try {
    const url = new URL(goal.url);
    return url.origin === 'https://games.bodeebooks.com' && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function quickUnlockChoices(goals) {
  const games = {
    id: 'family-games',
    familyGames: true,
    label: 'Family Game Room',
    icon: 'gamepad-2',
    color: '#facc15',
    accent: '#facc15',
    subjectIds: [],
  };
  const hosted = {
    id: 'hosted-games',
    hostedGames: true,
    label: 'BodeeBooks Games',
    icon: 'globe',
    color: '#38bdf8',
    accent: '#38bdf8',
    subjectIds: [],
  };
  goals = goals.filter((goal) => goal.url !== 'app://games' && !hostedGame(goal));
  const studio = goals.filter((goal) => creativeStudioUrls.has(goal.url));
  if (!studio.length) return [...goals.map((goal) => ({ ...goal, subjectIds: [goal.id] })), games, hosted];
  let shown = false;
  return [
    ...goals.flatMap((goal) => {
      if (!creativeStudioUrls.has(goal.url)) return [{ ...goal, subjectIds: [goal.id] }];
      if (shown) return [];
      shown = true;
      return [
        {
          ...goal,
          label: 'Art & Coloring Studio',
          icon: 'palette',
          subjectIds: studio.map((item) => item.id),
        },
      ];
    }),
    games,
    hosted,
  ];
}
// Saved grades are free text. Sort recognized school levels numerically;
// missing/custom levels follow them without changing the saved profiles.
function gradeOrder(grade) {
  const value = String(grade ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '');
  if (/^(k|k5|kindergarten)$/.test(value)) return 0;
  if (/^(pk|prek|prekindergarten|preschool|k4)$/.test(value)) return -1;
  if (value === 'k3') return -2;
  const number = /^(?:grade)?(\d{1,2})(?:st|nd|rd|th)?(?:grade)?$/.exec(value);
  return number && Number(number[1]) <= 12 ? Number(number[1]) : -3;
}

// Keep the first matching row, including when an older snapshot contains duplicates.
function remember(index, key, row) {
  if (index && !index.has(key)) index.set(key, row);
}

function childRecords(snapshot) {
  const children = new Map();
  for (const student of snapshot.students) {
    if (student.archived_at) continue;
    children.set(student.id, {
      student,
      color: colors[children.size % colors.length],
      grade: gradeOrder(student.grade),
      devices: [],
      goals: [],
      portals: [],
      claims: new Map(),
      requirements: new Map(),
      media: new Map(),
    });
  }
  const monitoring = snapshot.monitoring;
  for (const row of monitoring?.completions || []) {
    remember(children.get(row.student_id)?.claims, row.subject_id, row);
  }
  for (const row of monitoring?.media || []) {
    remember(children.get(row.studentId)?.media, row.kind, row);
  }
  if (monitoring?.date === snapshot.activityDate) {
    for (const row of monitoring?.games || []) {
      const child = children.get(row.studentId);
      if (child) child.game ??= row;
    }
    if (monitoring?.date) {
      for (const row of monitoring.requirements || []) {
        remember(children.get(row.student_id)?.requirements, row.module, row);
      }
    }
  }
  for (const row of snapshot.portalProgress || []) children.get(row.student_id)?.portals.push(row);
  for (const concern of snapshot.schoolCheckIn?.concerns || []) {
    const child = children.get(concern.studentId);
    if (child) child.checkIn ??= concern;
  }
  return children;
}

function groupDevices(devices, children, now) {
  const states = new Map();
  let online = 0;
  let nextExpiry = Infinity;
  for (const device of devices) {
    children.get(device.student_id)?.devices.push(device);
    // The header includes unassigned computers too.
    const state = connectionState(device, now);
    states.set(device, state);
    if (state !== 'Connected') continue;
    online++;
    nextExpiry = Math.min(nextExpiry, connectionExpiresAt(device));
  }
  return { states, online, nextExpiry };
}

function completed(subject, curriculumModule, requirement, claim, elapsed, goal) {
  if (curriculumModule) return requirement?.assigned === true && requirement.completed === true;
  if (subject.isSchoolPortal === true) {
    return !!claim?.completed && ['provider', 'parent', 'legacy-saved'].includes(claim.source);
  }
  return (
    (goal > 0 && elapsed >= goal * 60) ||
    (!!claim?.completed && (goal <= 0 || elapsed >= Math.ceil(goal * 48)))
  );
}

function requiredToday(subject, assignment, weekday, curriculumModule, requirement) {
  if (subject.isReward) return false;
  const plan = assignment.dailyPlan || subject.dailyPlan;
  const school = plan
    ? plan.placement === 'school' && (weekday === null || plan.days.includes(weekday))
    : (subject.accessTier || 'school') === 'school';
  return school && (!curriculumModule || (requirement?.assigned === true && requirement.required === true));
}

function assignGoals(snapshot, children, totals) {
  const weekday = snapshot.activityDate ? new Date(snapshot.activityDate + 'T00:00:00Z').getUTCDay() : null;
  const subjects = new Map();
  let gameId;
  for (const subject of snapshot.rules?.subjects || []) {
    remember(subjects, subject.id, subject);
    if (subject.kind === 'activity' && subject.url === 'app://games') gameId ??= subject.id;
    if (subject.active === false) continue;
    const assignmentFor = assignmentLookup(subject);
    const curriculum = subject.kind === 'activity' && curriculumByUrl.get(subject.url);
    const color = cardColor(subject),
      accent = activityAccent(subject);
    // Iterating in subject order also preserves the Quick Unlock display order.
    for (const [id, child] of children) {
      const assignment = assignmentFor(id);
      if (!assignment || assignment.active === false) continue;
      const elapsed = totals?.get(id)?.bySubject.get(subject.id) ?? 0;
      const requirement = child.requirements.get(curriculum);
      child.goals.push({
        id: subject.id,
        label: subject.title,
        icon: subject.icon || 'book-open',
        url: subject.url,
        color,
        accent,
        seconds: elapsed,
        complete: completed(
          subject,
          curriculum,
          requirement,
          child.claims.get(subject.id),
          elapsed,
          assignment.dailyGoalMinutes ?? 30,
        ),
        required: requiredToday(subject, assignment, weekday, curriculum, requirement),
      });
    }
  }
  return { subjects, gameId: gameId || defaultGameId };
}

function activityRows(goals, media, game) {
  const activity = [],
    shown = new Map();
  for (const goal of goals) {
    // Game receipts are authoritative. Time on the catalog isn't play time.
    if (goal.url === 'app://games' || !(goal.seconds > 0 || goal.complete)) continue;
    const copy = { ...goal };
    activity.push(copy);
    const kind = mediaByUrl.get(goal.url);
    if (kind) remember(shown, kind, copy);
  }
  const played = seconds(game?.seconds);
  if (played)
    activity.push({ label: 'Family Games', url: 'app://games', icon: 'gamepad-2', seconds: played });
  for (const [kind, label, icon] of mediaTypes) {
    const used = seconds(media[kind].seconds);
    if (!used) continue;
    const existing = shown.get(kind);
    if (existing) existing.seconds = Math.max(existing.seconds, used);
    else activity.push({ label, icon, seconds: used });
  }
  return activity.sort((a, b) => b.seconds - a.seconds);
}

function unlockState({ student, goals }, snapshot, gameId) {
  const quick = student.quick_unlock;
  if (!snapshot.activityDate || quick?.date !== snapshot.activityDate) {
    return { gamesUnlocked: false, hostedUnlocked: false };
  }
  const revision = snapshot.rules?.revision || 0;
  const ids = Array.isArray(quick.subjectIds) ? new Set(quick.subjectIds) : undefined;
  const gamesUnlocked =
    goals.some((g) => g.url === 'app://games' && ids?.has(g.id)) ||
    (quick.gamesPlanRevision === revision && ids?.has(gameId));
  const hostedUnlocked =
    quick.hostedGamesPlanRevision === revision || goals.some((g) => ids?.has(g.id) && hostedGame(g));
  return { gamesUnlocked, hostedUnlocked };
}

function childModel(child, context) {
  const { student, devices, goals, color, portals, checkIn } = child;
  const { snapshot, now, subjects, states, totals, gameId } = context;
  devices.sort((a, b) => (Date.parse(b.last_seen_at) || 0) - (Date.parse(a.last_seen_at) || 0));
  const device = devices.find((d) => states.get(d) === 'Connected') || devices[0];
  const connection = device ? states.get(device) : 'No computer connected';
  const online = connection === 'Connected';
  const current =
    online && now - Date.parse(device.last_seen_at) < 90000 ? subjects.get(device.current_subject) : null;
  const required = goals.filter((g) => g.required);
  const media = Object.fromEntries(
    mediaTypes.map(([kind]) => [kind, child.media.get(kind) || { seconds: 0, unlocked: false }]),
  );
  return {
    student,
    devices,
    device,
    online,
    connection,
    current,
    media,
    goals,
    color,
    checkIn,
    activity: activityRows(goals, media, child.game),
    ...unlockState(child, snapshot, gameId),
    total: totals ? (totals.get(student.id)?.total ?? 0) : null,
    currentSeconds: current ? goals.find((g) => g.id === current.id)?.seconds : null,
    done: required.filter((g) => g.complete).length,
    required: required.length,
    requiredGoals: required,
    portalChecks: portals.map((p) => p.checked_at).filter(Boolean),
    courses: portals.flatMap((p) => p.courses),
  };
}

// Per render only. Connection checks can expire without a change to the school data.
export function monitoringOverview(snapshot, now = Date.parse(snapshot.serverTime)) {
  const children = childRecords(snapshot);
  const totals = activityTotals(snapshot);
  const { states, online, nextExpiry } = groupDevices(snapshot.devices, children, now);
  const context = { snapshot, now, states, totals, ...assignGoals(snapshot, children, totals) };
  const sorted = [...children.values()].sort(
    (a, b) =>
      b.grade - a.grade ||
      compareNames.compare(a.student.name, b.student.name) ||
      a.student.id.localeCompare(b.student.id),
  );
  const models = sorted.map((child) => childModel(child, context));
  return { models, online, nextExpiry };
}

export function monitoringChildren(snapshot, now) {
  return monitoringOverview(snapshot, now).models;
}
