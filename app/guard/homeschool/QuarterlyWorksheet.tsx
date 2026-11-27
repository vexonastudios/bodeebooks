'use client';
import { useState } from 'react';
import { displayDate, score } from './model';
import type { Child, Report } from './model';
import s from './guide.module.css';

export default function QuarterlyWorksheet({
  child,
  from,
  to,
  report,
}: {
  child: Child;
  from: string;
  to: string;
  report: Report;
}) {
  const [open, setOpen] = useState(false),
    [quarter, setQuarter] = useState('1'),
    [hours, setHours] = useState(''),
    [explanation, setExplanation] = useState('');
  const [name, setName] = useState(child.name),
    [subjects, setSubjects] = useState('');
  function prepare() {
    const grouped = new Map<string, string[]>();
    function add(subject: string, line: string) {
      grouped.set(subject, [...(grouped.get(subject) || []), line]);
    }
    for (const row of report.entries)
      add(row.subject, row.activity + (row.reading_title ? ' Reading: ' + row.reading_title + '.' : ''));
    for (const row of report.evidence)
      add(row.subject, (row.title || 'BodeeGuard test') + ' · ' + score(row));
    setSubjects(
      [...grouped]
        .map(([subject, rows]) => subject + '\n' + rows.join('\n') + '\nGrade or written evaluation: ')
        .join('\n\n')
    );
    setOpen(true);
  }
  return (
    <>
      <section className={s.screen + ' ' + s.card}>
        <h2>New York quarterly worksheet</h2>
        <p>
          Use your child’s Individualized Home Instruction Plan to review every subject. Check the
          district’s form before filing.
        </p>
        {open ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              window.print();
            }}
          >
            <div className={s.grid}>
              <label>
                Student name
                <input required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Quarter
                <select value={quarter} onChange={(e) => setQuarter(e.target.value)}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Total instructional hours
                <input
                  required
                  type="number"
                  min="0"
                  step="any"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </label>
            </div>
            <label>
              Material covered and grade or written evaluation for each IHIP subject
              <textarea required rows={9} value={subjects} onChange={(e) => setSubjects(e.target.value)} />
            </label>
            <label>
              Explain any subject with less than 80% of its planned material covered (if applicable)
              <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} />
            </label>
            <div className={s.buttons}>
              <button>Print quarterly worksheet</button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setHours('');
                  setExplanation('');
                  setName(child.name);
                }}
              >
                Close worksheet
              </button>
            </div>
          </form>
        ) : (
          <button onClick={prepare}>Prepare quarterly worksheet</button>
        )}
      </section>
      {open && (
        <article className={s.print + ' ' + s.quarterPrint}>
          <h1>Home instruction quarterly worksheet</h1>
          <p>
            {name} · Quarter {quarter} · {displayDate(from)} – {displayDate(to)}
          </p>
          <p>Total instructional hours: {hours}</p>
          <h2>Instruction and progress by subject</h2>
          <p className={s.preserve}>{subjects}</p>
          {explanation && (
            <>
              <h2>Curriculum coverage notes</h2>
              <p className={s.preserve}>{explanation}</p>
            </>
          )}
          <small>
            Parent-prepared worksheet for review with your school district. New York home instruction, 8
            NYCRR § 100.10(g).
          </small>
        </article>
      )}
    </>
  );
}
