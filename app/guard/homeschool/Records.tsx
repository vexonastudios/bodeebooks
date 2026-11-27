'use client';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { loadReport, removeEntry, saveEntry } from './actions';
import { displayDate, guideAt, score, states } from './model';
import type { Child, Entry, Period, Report } from './model';
import s from './guide.module.css';
import QuarterlyWorksheet from './QuarterlyWorksheet';

function EntryForm({
  initial,
  onDone,
  onCancel,
}: {
  initial: Entry;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  function set(key: keyof Entry, value: string | number | null) {
    setDraft((v) => ({ ...v, [key]: value }));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await saveEntry(draft);
      if (r.ok) onDone();
      else setError(r.message);
    } catch {
      setError('Your entry is still here. Try saving again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={s.card} onSubmit={submit}>
      <h2>{initial.revision ? 'Edit entry' : 'Add a learning entry'}</h2>
      <div className={s.grid}>
        <label>
          Instruction date
          <input type="date" required value={draft.day} onChange={(e) => set('day', e.target.value)} />
        </label>
        <label>
          Subject
          <input
            required
            maxLength={100}
            value={draft.subject}
            placeholder="e.g., Language arts"
            onChange={(e) => set('subject', e.target.value)}
          />
        </label>
      </div>
      <label>
        What did your child do?
        <textarea
          required
          maxLength={2000}
          value={draft.activity}
          onChange={(e) => set('activity', e.target.value)}
        />
      </label>
      <label>
        Reading title (optional)
        <input
          maxLength={250}
          value={draft.reading_title}
          onChange={(e) => set('reading_title', e.target.value)}
        />
      </label>
      <label>
        Work sample or where you keep it (optional)
        <textarea
          maxLength={4000}
          value={draft.work_sample}
          onChange={(e) => set('work_sample', e.target.value)}
        />
      </label>
      <label>
        Instructional minutes (optional)
        <input
          type="number"
          min={1}
          max={1440}
          value={draft.minutes ?? ''}
          onChange={(e) => set('minutes', e.target.value ? Number(e.target.value) : null)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className={s.buttons}>
        <button disabled={busy}>Save entry</button>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

type Range = { child: string; from: string; to: string };
function Portfolio({
  child,
  range,
  periods,
  report,
}: {
  child: Child;
  range: Range;
  periods: Period[];
  report: Report;
}) {
  const minutes = report.entries.reduce((sum, row) => sum + (row.minutes || 0), 0);
  const days = new Set(report.entries.map((e) => e.day));
  function stateFor(day: string) {
    const period = guideAt(periods, child.id, day);
    return period && states[period.state_code]?.name;
  }
  return (
    <article className={s.print}>
      <h1>Homeschool learning record</h1>
      <h2>{child.name}</h2>
      <p>
        {displayDate(range.from)} – {displayDate(range.to)}
      </p>
      <p>
        {days.size} {days.size === 1 ? 'day' : 'days'} with a parent entry · {minutes} parent-recorded
        instructional minutes
      </p>
      <h2>Parent activity log</h2>
      {!report.entries.length && <p>No parent entries in this period.</p>}
      {report.entries.map((row) => (
        <section key={row.id} className={s.paperRow}>
          <h3>
            {displayDate(row.day)} · {row.subject}
          </h3>
          <small>
            {[stateFor(row.day), row.minutes && row.minutes + ' min'].filter(Boolean).join(' · ')}
          </small>
          <p className={s.preserve}>{row.activity}</p>
          {row.reading_title && <p>Reading: {row.reading_title}</p>}
          {row.work_sample && <p className={s.preserve}>Work sample or location: {row.work_sample}</p>}
        </section>
      ))}
      <h2>Completed BodeeGuard tests</h2>
      <p>
        Classroom results from the spelling and vocabulary modules. Instructional time comes from parent
        entries.
      </p>
      {!report.evidence.length && <p>No completed tests in this period.</p>}
      {report.evidence.map((row) => (
        <section key={row.subject + row.id} className={s.paperRow}>
          <strong>
            {displayDate(row.day)} · {row.subject}
          </strong>
          <p>
            {row.title || 'BodeeGuard test'} · {score(row)}
          </p>
        </section>
      ))}
    </article>
  );
}

function ReportView({ range, child, periods }: { range: Range; child: Child; periods: Period[] }) {
  const [epoch, setEpoch] = useState(0),
    [report, setReport] = useState<Report | null>(null),
    [editing, setEditing] = useState<Entry | null>(null);
  const program = guideAt(periods, child.id, range.to);
  const [error, setError] = useState(''),
    [deleting, setDeleting] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    loadReport(range.child, range.from, range.to)
      .then((r) => {
        if (active) {
          if (r.ok) setReport(r.value);
          else setError(r.message);
        }
      })
      .catch(() => {
        if (active) setError('Could not load these records. Please try again.');
      });
    return () => {
      active = false;
    };
  }, [epoch, range.child, range.from, range.to]);
  function refresh() {
    setReport(null);
    setError('');
    setEpoch((n) => n + 1);
  }
  function add() {
    setEditing({
      id: crypto.randomUUID(),
      student_id: child.id,
      day: range.to,
      subject: '',
      activity: '',
      reading_title: '',
      work_sample: '',
      minutes: null,
      revision: 0,
    });
  }
  async function drop(row: Entry) {
    setBusy(true);
    try {
      const r = await removeEntry(row);
      if (r.ok) {
        setDeleting('');
        setNotice('Entry removed.');
        refresh();
      } else setError(r.message);
    } catch {
      setError('Could not confirm removal. Reload the records to check.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className={s.screen}>
        <h2>{child.name}’s records</h2>
        <p>
          {displayDate(range.from)} – {displayDate(range.to)}
        </p>
        <p role="status">{notice}</p>
        {error && (
          <p role="alert">
            {error} <button onClick={refresh}>Reload records</button>
          </p>
        )}
        {editing ? (
          <EntryForm
            key={editing.id}
            initial={editing}
            onDone={() => {
              setEditing(null);
              setNotice('Entry saved.');
              refresh();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <div className={s.buttons}>
            <button onClick={add}>Add learning entry</button>
            {report && (
              <button className={s.printPortfolioButton} onClick={() => window.print()}>
                Print or save as PDF
              </button>
            )}
          </div>
        )}
        {!report && !error && <p role="status">Loading records…</p>}
        {report && (
          <>
            <section className={s.card}>
              <h2>Parent activity log</h2>
              {!report.entries.length && (
                <p>Add a lesson, reading assignment or work sample from home or an outside curriculum.</p>
              )}
              {report.entries.map((row) => (
                <article key={row.id} className={s.item}>
                  <h3>
                    {displayDate(row.day)} · {row.subject}
                  </h3>
                  <p className={s.preserve}>{row.activity}</p>
                  {row.reading_title && <p>Reading: {row.reading_title}</p>}
                  {row.work_sample && <p className={s.preserve}>Work sample: {row.work_sample}</p>}
                  {row.minutes && <small>{row.minutes} minutes</small>}
                  {!editing && (
                    <div className={s.buttons}>
                      {deleting === row.id ? (
                        <>
                          <span>Remove this entry?</span>
                          <button disabled={busy} onClick={() => drop(row)}>
                            Remove entry
                          </button>
                          <button disabled={busy} onClick={() => setDeleting('')}>
                            Keep entry
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => setEditing(row)}>Edit</button>
                          <button onClick={() => setDeleting(row.id)}>Remove</button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </section>
            <section className={s.card}>
              <h2>Completed BodeeGuard tests</h2>
              {report.evidence.length ? (
                report.evidence.map((row) => (
                  <div key={row.subject + row.id} className={s.item}>
                    <strong>
                      {row.subject} · {row.title || 'BodeeGuard test'}
                    </strong>
                    <p>
                      {displayDate(row.day)} · {score(row)}
                    </p>
                  </div>
                ))
              ) : (
                <p>No completed spelling or vocabulary tests in this period.</p>
              )}
            </section>
          </>
        )}
      </div>
      {report && (
        <>
          <Portfolio range={range} child={child} periods={periods} report={report} />
          {program?.state_code === 'NY' && program.pathway === 'listed' && (
            <QuarterlyWorksheet child={child} from={range.from} to={range.to} report={report} />
          )}
        </>
      )}
    </>
  );
}

export default function Records({
  childrenList,
  periods,
  today,
  initialChild,
}: {
  childrenList: Child[];
  periods: Period[];
  today: string;
  initialChild?: string;
}) {
  const [draft, setDraft] = useState<Range>({
    child: initialChild || childrenList[0]?.id || '',
    from: today.slice(0, 7) + '-01',
    to: today,
  });
  const [range, setRange] = useState(draft);
  const child = childrenList.find((c) => c.id === range.child);
  if (!child)
    return (
      <section className={s.card}>
        <h2>Learning records</h2>
        <p>Add a child in family setup to start a learning record.</p>
      </section>
    );
  return (
    <>
      <form
        className={s.card + ' ' + s.screen}
        onSubmit={(e) => {
          e.preventDefault();
          setRange({ ...draft });
        }}
      >
        <div className={s.grid}>
          <label>
            Child
            <select
              aria-label="Child"
              value={draft.child}
              onChange={(e) => setDraft({ ...draft, child: e.target.value })}
            >
              {childrenList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.archived ? ' (archived)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              required
              type="date"
              value={draft.from}
              max={draft.to}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </label>
          <label>
            Through
            <input
              required
              type="date"
              min={draft.from}
              value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            />
          </label>
        </div>
        <button>Show records</button>
      </form>
      <ReportView
        key={[range.child, range.from, range.to].join('/')}
        range={range}
        child={child}
        periods={periods}
      />
    </>
  );
}
