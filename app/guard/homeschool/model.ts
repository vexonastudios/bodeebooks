import jurisdictions from './jurisdictions.json';
import guides from './guides.json';

type Jurisdiction = { name: string; source: string };
export const states: Record<string, Jurisdiction> = jurisdictions;
export type GuideItem = {
  group: string;
  title: string;
  detail: string;
  source: string;
  grades?: number[];
  afterStart?: number;
  classroomTip?: string;
};
export type Guide = { program: string; reviewed: string; items: GuideItem[] };
export const programs: Record<string, Guide> = guides;
export type Pathway = 'listed' | 'other' | 'unsure' | 'inherit';
export type Period = {
  scope: string;
  effective_on: string;
  state_code: string;
  pathway: Pathway;
  program_start: string | null;
  revision: number;
};
export type Child = { id: string; name: string; grade: string; archived: boolean };
export type Overview = { children: Child[]; periods: Period[] };
export type Entry = {
  id: string;
  student_id: string;
  day: string;
  subject: string;
  activity: string;
  reading_title: string;
  work_sample: string;
  minutes: number | null;
  revision: number;
  created_at?: string;
};
export type Evidence = {
  id: string;
  day: string;
  subject: string;
  title: string | null;
  correct: string | null;
  total: string | null;
};
export type Report = { entries: Entry[]; evidence: Evidence[] };
export function scopedPeriod(periods: Period[], scope: string, day: string) {
  return periods
    .filter((p) => p.scope === scope && p.effective_on <= day)
    .sort((a, b) => b.effective_on.localeCompare(a.effective_on))[0];
}
export function guideAt(periods: Period[], scope: string, day: string) {
  const own = scopedPeriod(periods, scope, day);
  return own && own.pathway !== 'inherit' ? own : scopedPeriod(periods, 'family', day);
}
export function gradeNumber(grade: string) {
  const match = /^(?:grade\s*)?(\d{1,2})(?:st|nd|rd|th)?(?:\s+grade)?$/i.exec(grade.trim());
  return /^(k|kindergarten)$/i.test(grade.trim()) ? 0 : match ? Number(match[1]) : null;
}
export function plusDays(value: string, days: number) {
  const d = new Date(value + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function displayDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value + 'T12:00:00Z'));
}
export function localToday() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function applicable(item: GuideItem, grade: string) {
  const n = gradeNumber(grade);
  return !item.grades || n === null || item.grades.includes(n);
}
export function score(row: Evidence) {
  return row.correct !== null && row.total !== null && Number(row.total) > 0
    ? row.correct +
        ' of ' +
        row.total +
        (row.subject === 'Spelling' ? ' correct on the first try' : ' correct')
    : 'Completed';
}
