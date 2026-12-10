import { useEffect, useRef, useState, type ReactNode } from 'react';
import { eventSource, eventSourceReq } from '../data/source';
import { useOpenSource } from './SourceViewer';
import type { Fact, Process, RecordSample, StepNote } from '../model';
import { obj } from '../data/catalog';
import { OpBadge } from './OpBadge';
import { parseEventRef } from '../data/learn';

/** What Prev / Next / the counter do: move one step, or (in the sequence view) one call. */
export interface Nav {
  canPrev: boolean;
  canNext: boolean;
  prev: () => void;
  next: () => void;
  label: string;
  unit: 'step' | 'call';
}

const SPEEDS: [number, string][] = [
  [0.5, 'Slow'],
  [1, 'Normal'],
  [2, 'Fast'],
];

interface Props {
  process: Process;
  step: number;
  playing: boolean;
  onStep: (i: number) => void;
  /** Show the one-time "how to use this" bubble next to Play. */
  hint: boolean;
  onDismissHint: () => void;
  /** Only the toolbar is shown. */
  collapsed: boolean;
  listOpen: boolean;
  onToggleList: () => void;
  /** Drag bar between the step list and the step detail. */
  listSplitter: ReactNode;
  nav: Nav;
  speed: number;
  onSpeed: (s: number) => void;
  onTogglePlay: () => void;
  onSelectObj: (key: string) => void;
  onOpenEvent: (key: string, event: string) => void;
  onOpenProcess: (id: string, step?: number) => void;
}

export function StepPanel({ process, step, playing, onStep, hint, onDismissHint, collapsed, listOpen, onToggleList, listSplitter, nav, speed, onSpeed, onTogglePlay, onSelectObj, onOpenEvent, onOpenProcess }: Props) {
  const openSource = useOpenSource();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('.step-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [step]);

  const cur = step >= 0 ? process.steps[step] : null;

  return (
    <section className={`step-panel ${collapsed ? 'is-collapsed' : ''}`}>
      {listOpen && !collapsed && (
      <>
      <div className="step-list" ref={listRef}>
        <div className="panel-title">Steps</div>
        <button className={`step-item ${step === -1 ? 'active' : ''}`} onClick={() => onStep(-1)}>
          <span className="step-no">◎</span>
          <span>Overview: everything touched</span>
        </button>
        {process.steps.map((s, i) => (
          <button key={i} className={`step-item ${i === step ? 'active' : ''} ${i < step ? 'past' : ''}`} onClick={() => onStep(i)}>
            <span className="step-no">{i + 1}</span>
            <span>
              {s.title}
              {s.condition && <span className="cond-dot" title={s.condition}> ◆</span>}
              {s.notes?.some((n) => n.title.endsWith('hooks in here')) && <span className="ext-dot" title="A loaded extension hooks in at this step">EXT</span>}
            </span>
          </button>
        ))}
      </div>
      {listSplitter}
      </>
      )}

      <div className="step-detail">
        <div className="step-toolbar">
          {!collapsed && (
            <button
              className={`list-toggle ${listOpen ? 'on' : ''}`}
              onClick={onToggleList}
              title={listOpen ? 'Hide the step list' : 'Show the step list'}
              aria-pressed={listOpen}
            >
              ☰
            </button>
          )}
          <button onClick={nav.prev} disabled={!nav.canPrev} title={nav.unit === 'call' ? 'Previous call' : 'Previous step'}>◀ Prev</button>
          {hint && (
            <div className="hint-bubble" role="note">
              <strong>New here?</strong> Press <b>Play</b> or <kbd>→</kbd> to walk through the posting one step at a time. Click any box for details,
              and press <kbd>?</kbd> for shortcuts.
              <button onClick={onDismissHint}>Got it</button>
            </div>
          )}
          <button className="primary" onClick={onTogglePlay}>{playing ? '❚❚ Pause' : '▶ Play'}</button>
          <button onClick={nav.next} disabled={!nav.canNext} title={nav.unit === 'call' ? 'Next call' : 'Next step'}>Next ▶</button>
          <span className="step-counter">{nav.label}</span>
          <span className="speed" role="group" aria-label="Play speed">
            {SPEEDS.map(([v, l]) => (
              <button key={v} className={v === speed ? 'on' : ''} onClick={() => onSpeed(v)} title={`Play speed: ${l.toLowerCase()}`}>
                {l}
              </button>
            ))}
          </span>
          <span className="kbd-hint">
            {nav.unit === 'call' ? '← → or ↑ ↓ one call at a time' : '← → to step'} · Space to play · <kbd>?</kbd> all shortcuts
          </span>
        </div>

        {!cur ? (
          <div className="step-body">
            <h2>{process.name}</h2>
            <p>{process.summary}</p>
            <p className="scenario"><strong>Scenario:</strong> {process.scenario}</p>
            <p className="muted">Press <b>Next</b> or <b>Play</b> to walk through the posting. Click any box on the diagram to see what it is and where it's used.</p>
            {process.steps.some((s) => s.notes?.some((n) => n.title.endsWith('hooks in here'))) && (
              <div className="notes">
                <div className="sub-title">Loaded extensions hook into this process</div>
                {process.steps.map((s, i) =>
                  (s.notes ?? [])
                    .filter((n) => n.title.endsWith('hooks in here'))
                    .map((n, j) => (
                      <button key={`${i}-${j}`} className="use" onClick={() => onStep(i)}>
                        <span className="step-no">{i + 1}</span>
                        <span className="use-body">
                          <span>{s.title}</span>
                          <span className="muted">{n.text.split('. ')[0]}.</span>
                        </span>
                      </button>
                    )),
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="step-body" key={`${process.id}-${step}`}>
            <h2>
              <span className="step-no big">{step + 1}</span> {cur.title}
            </h2>
            {cur.condition && <div className="condition">◆ {cur.condition}</div>}
            <p>{cur.narrative}</p>
            {cur.facts && cur.facts.length > 0 && <Facts facts={cur.facts} />}
            {cur.notes?.map((n, i) => <Note key={i} note={n} onOpenProcess={onOpenProcess} />)}

            <div className="touch-grid">
              {cur.touches.map((t, i) => {
                const o = obj(t.obj);
                return (
                  <button key={i} className={`touch cat-${o.category}`} onClick={() => onSelectObj(t.obj)}>
                    <OpBadge op={t.op} long />
                    <span className="touch-name">{o.name}</span>
                    <span className="touch-id">
                      {o.ext && <span className="ext-dot">EXT</span>}
                      {{ table: 'T', codeunit: 'CU', report: 'R', page: 'P' }[o.kind]}
                      {o.id || ''}
                    </span>
                    {t.detail && (
                      <span className={`touch-detail ${isConditional(t.detail) ? 'cond' : ''}`} title={isConditional(t.detail) ? 'Only happens in some setups' : undefined}>
                        {isConditional(t.detail) && '◆ '}
                        {t.detail}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {cur.events && cur.events.length > 0 && (
              <div className="events">
                <div className="sub-title">Integration events (extension points)</div>
                {cur.events.map((e) => {
                  const ref = parseEventRef(e);
                  const src = eventSource(e);
                  return (
                    <div key={e} className="ev-row">
                      {ref ? (
                        <button className="ev-ref" title="Verified on Microsoft Learn: click for signature and subscriber stub" onClick={() => onOpenEvent(ref.key, ref.event)}>
                          <span className="verified-dot">✓</span> <code>{e}</code>
                        </button>
                      ) : (
                        <code>{e}</code>
                      )}
                      {src?.raised && (
                        <button className="src-link" onClick={() => openSource(eventSourceReq(e, 'raised')!)} title="Show the line in Microsoft's source where this event is raised">
                          {'</>'} raised here
                        </button>
                      )}
                      {src && (
                        <button className="src-link" onClick={() => openSource(eventSourceReq(e, 'declared')!)} title="Show where the event is declared, with its parameters">
                          {'</>'} declared
                        </button>
                      )}
                      {src && (
                        <a className="src-link muted-link" href={src.raised ?? src.declared} target="_blank" rel="noreferrer" title="Open on github.com">
                          GitHub ↗
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {cur.records?.map((r, i) => <RecordTable key={i} sample={r} />)}
          </div>
        )}
      </div>
    </section>
  );
}

/** "only if Status = Open", "if Calc. Inv. Discount is enabled"… things that don't always happen. */
export const isConditional = (detail: string) => /\b(only (if|when)|if|when|unless)\b/i.test(detail);

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="facts">
      {facts.map((f, i) => (
        <div key={i} className={`fact ${f.tone ? `tone-${f.tone}` : ''}`}>
          <dt>{f.label}</dt>
          <dd>{f.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function Note({ note, onOpenProcess }: { note: StepNote; onOpenProcess: (id: string, step?: number) => void }) {
  const [more, setMore] = useState(false);
  return (
    <div className="ext-note">
      <div className="ext-note-title">
        <span className="ext-tag">EXT</span> {note.title}
      </div>
      <p>
        {note.text}
        {note.facts && note.facts.length > 0 && (
          <button className="more" onClick={() => setMore(!more)} aria-expanded={more}>
            {more ? 'Less' : 'More'}
          </button>
        )}
      </p>
      {more && note.facts && <Facts facts={note.facts} />}
      {note.links && (
        <div className="ext-note-links">
          {note.links.map((l, i) => (
            <button key={i} onClick={() => onOpenProcess(l.processId, l.step)}>
              {l.label} →
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Columns that hold money and get thousands separators; IDs and entry numbers don't. */
const AMOUNT_COL = /amount|base|cost|price|balance/i;

function RecordTable({ sample }: { sample: RecordSample }) {
  const o = obj(sample.obj);
  const cols = [...new Set(sample.rows.flatMap((r) => Object.keys(r)))];
  return (
    <div className="records">
      <div className="sub-title">
        <OpBadge op={sample.op} /> {o.name} <span className="muted">(table {o.id}) · sample data</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {sample.rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => {
                  const v = r[c];
                  const num = typeof v === 'number';
                  return (
                    <td key={c} className={num ? `num ${v < 0 ? 'neg' : ''}` : ''}>
                      {num && AMOUNT_COL.test(c) ? v.toLocaleString() : v ?? ''}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
