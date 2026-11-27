'use client';
import { useState, useSyncExternalStore } from 'react';
import type { FormEvent } from 'react';
import { savePeriod } from './actions';
import {
  states,
  programs,
  guideAt,
  scopedPeriod,
  applicable,
  displayDate,
  localToday,
  plusDays,
} from './model';
import type { Overview, Period, Pathway } from './model';
import Records from './Records';
import FloridaNotice from './FloridaNotice';
import s from './guide.module.css';

function PeriodEditor({
  scope,
  day,
  periods,
  onSave,
}: {
  scope: string;
  day: string;
  periods: Period[];
  onSave: (p: Period) => void;
}) {
  const own = scopedPeriod(periods, scope, day);
  const [state, setState] = useState(own?.state_code || '');
  const [path, setPath] = useState<Pathway | ''>(own?.pathway || (scope === 'family' ? '' : 'inherit'));
  const [effective, setEffective] = useState(day);
  const [start, setStart] = useState(own?.program_start || '');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const guide = programs[state];
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const inherit = path === 'inherit';
    const original = periods.find((p) => p.scope === scope && p.effective_on === effective);
    try {
      const result = await savePeriod({
        scope,
        effective_on: effective,
        state_code: inherit ? '' : state,
        pathway: path as Pathway,
        program_start:
          !inherit && path === 'listed' && guide?.items.some((i) => i.afterStart) && start ? start : null,
        revision: original?.revision || 0,
      });
      if (result.ok) onSave(result.value);
      else setError(result.message);
    } catch {
      setError('Could not confirm the save. Your choices are still here.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className={s.card}>
      <h2>{scope === 'family' ? 'Family location and program' : 'Guide for this child'}</h2>
      {scope !== 'family' && (
        <label className={s.check}>
          <input
            type="checkbox"
            checked={path === 'inherit'}
            onChange={(e) => {
              setPath(e.target.checked ? 'inherit' : '');
              setState('');
              setStart('');
            }}
          />
          Use the family guide
        </label>
      )}
      {path !== 'inherit' && (
        <div className={s.grid}>
          <label>
            Where do you homeschool?
            <select
              required
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setPath(programs[e.target.value] ? '' : 'unsure');
                setStart('');
              }}
            >
              <option value="">Choose a state or territory</option>
              {Object.entries(states).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          {guide && (
            <label>
              How is your child enrolled?
              <select
                required
                value={path}
                onChange={(e) => {
                  setPath(e.target.value as Pathway);
                  setStart('');
                }}
              >
                <option value="">Choose your program</option>
                <option value="listed">{guide.program}</option>
                <option value="other">Another program or school</option>
                <option value="unsure">I’m unsure</option>
              </select>
              <small>
                Using a curriculum such as Abeka? Choose how you are enrolled, even if the lessons come from
                the same publisher.
              </small>
            </label>
          )}
        </div>
      )}
      <div className={s.grid}>
        <label>
          Use this guide from
          <input
            type="date"
            value={effective}
            required
            min="1900-01-01"
            max="2199-12-31"
            onChange={(e) => setEffective(e.target.value)}
          />
          <small>Use the date this location or program began to apply.</small>
        </label>
        {path === 'listed' && guide?.items.some((i) => i.afterStart) && (
          <label>
            Date you began this homeschool program (optional)
            <input
              type="date"
              value={start}
              min="1900-01-01"
              max="2199-12-31"
              onChange={(e) => setStart(e.target.value)}
            />
            <small>If your children began on different dates, set this for each child.</small>
          </label>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Saving…' : 'Save guide'}</button>
    </form>
  );
}

const subscribeToLocalDay = () => () => {};
export default function HomeschoolGuide({ initial }: { initial: Overview }) {
  const [periods, setPeriods] = useState(initial.periods),
    [scope, setScope] = useState('family');
  const today = useSyncExternalStore(subscribeToLocalDay, localToday, () => '');
  const [selectedDay, setDay] = useState(''),
    [edit, setEdit] = useState(false),
    [tab, setTab] = useState('guide'),
    [message, setMessage] = useState('');
  const day = selectedDay || today;
  const current = day ? guideAt(periods, scope, day) : undefined;
  const state = !edit && current ? states[current.state_code] : undefined;
  const guide = !edit && current?.pathway === 'listed' ? programs[current.state_code] : undefined;
  const child = initial.children.find((c) => c.id === scope);
  function saved(p: Period) {
    setPeriods((old) => [
      p,
      ...old.filter((x) => x.scope !== p.scope || x.effective_on !== p.effective_on),
    ]);
    setDay(p.effective_on);
    setEdit(false);
    setMessage('Guide saved.');
  }
  return (
    <main className={s.page}>
      <div className={s.screen}>
        <a href="/guard/dashboard/">← Parent dashboard</a>
        <h1>Homeschool guide</h1>
        <nav aria-label="Homeschool guide">
          <button type="button" aria-pressed={tab === 'guide'} onClick={() => setTab('guide')}>
            State guide
          </button>
          <button type="button" aria-pressed={tab === 'records'} onClick={() => setTab('records')}>
            Learning records
          </button>
        </nav>
      </div>
      {day && tab === 'guide' && (
        <>
          <div className={s.screen}>
            <div className={s.grid}>
              <label>
                Show guidance for
                <select
                  value={scope}
                  onChange={(e) => {
                    setScope(e.target.value);
                    setEdit(false);
                    setMessage('');
                  }}
                >
                  <option value="family">Whole family</option>
                  {initial.children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.archived ? ' (archived)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {periods.length > 0 && (
                <details>
                  <summary>View an earlier location or program</summary>
                  <label>
                    As of
                    <input
                      type="date"
                      value={day}
                      min="1900-01-01"
                      max="2199-12-31"
                      onChange={(e) => {
                        if (e.target.value) {
                          setDay(e.target.value);
                          setEdit(false);
                          setMessage('');
                        }
                      }}
                    />
                  </label>
                </details>
              )}
            </div>
            <p role="status">{message}</p>
            {edit || !current ? (
              <>
                <PeriodEditor key={scope + day} scope={scope} day={day} periods={periods} onSave={saved} />
                {current && <button onClick={() => setEdit(false)}>Cancel edits</button>}
              </>
            ) : (
              <section className={s.card}>
                <h2>{state?.name}</h2>
                <p>
                  {guide?.program ||
                    (current.pathway === 'other' ? 'Another program or school' : 'Program guidance')}
                  {child && current.scope === 'family' ? ' · Using the family guide' : ''}
                </p>
                <button onClick={() => setEdit(true)}>Edit location or program</button>
              </section>
            )}
            {guide && (
              <section className={s.card}>
                <h2>Homeschooling in {state?.name}</h2>
                <p>
                  Selected guidance for this program. Sources checked {displayDate(guide.reviewed)}. Check
                  the official guidance for other requirements.
                </p>
                {day !== today && (
                  <p>The date selects your saved location. The guidance reflects the source review date.</p>
                )}
                {guide.items
                  .filter((i) => applicable(i, day === today ? child?.grade || '' : ''))
                  .map((i) => (
                    <article key={i.title} className={s.item}>
                      <small>{i.group}</small>
                      <h3>{i.title}</h3>
                      <p>{i.detail}</p>
                      {i.classroomTip && (
                        <div>
                          <p>{i.classroomTip}</p>
                          <button onClick={() => setTab('records')}>View learning records</button>
                        </div>
                      )}
                      {i.afterStart && current?.program_start && (
                        <p>
                          <strong>
                            Initial notice due {displayDate(plusDays(current.program_start, i.afterStart))}
                          </strong>{' '}
                          · Program began {displayDate(current.program_start)}.
                        </p>
                      )}
                      <a
                        href={i.source}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={'Official source for ' + i.title}
                      >
                        Official source ↗
                      </a>
                    </article>
                  ))}
              </section>
            )}

            {state && (
              <section className={s.card}>
                <h2>{guide ? 'Official resources' : 'Find guidance for your program'}</h2>
                {!guide && (
                  <p>
                    {current?.state_code === 'OUT'
                      ? 'Use the education authority where your family lives.'
                      : programs[current?.state_code || '']
                        ? 'The available checklist covers a different enrollment choice. Check with your school or state office.'
                        : 'A detailed BodeeGuard checklist for this location is pending.'}
                  </p>
                )}
                {state.source && (
                  <a href={state.source} target="_blank" rel="noreferrer">
                    Open official guidance ↗
                  </a>
                )}
              </section>
            )}
            {guide && (
              <button className={s.printGuideButton} onClick={() => window.print()}>
                Print state guide
              </button>
            )}
          </div>
          {guide && (
            <article className={s.print + ' ' + s.guidePrint}>
              <h1>{state?.name} homeschool guide</h1>
              <p>
                {child?.name || 'Family guide'} · {guide.program}
              </p>
              <p>
                Selected guidance, reviewed {displayDate(guide.reviewed)}. Use the linked sources to check
                other requirements.
              </p>
              {guide.items
                .filter((item) => applicable(item, day === today ? child?.grade || '' : ''))
                .map((item) => (
                  <section className={s.paperRow} key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                    {item.afterStart && current?.program_start && (
                      <p>
                        Initial notice due {displayDate(plusDays(current.program_start, item.afterStart))}.
                      </p>
                    )}
                    <small>
                      <a href={item.source}>{item.source}</a>
                    </small>
                  </section>
                ))}
            </article>
          )}
          {current?.state_code === 'FL' && guide && <FloridaNotice key={scope + day} />}
        </>
      )}
      {day && tab === 'records' && (
        <Records childrenList={initial.children} periods={periods} today={today} initialChild={child?.id} />
      )}
    </main>
  );
}
