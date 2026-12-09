import { useEffect, useRef } from 'react';
import type { Process, RecordSample } from '../model';
import { obj } from '../data/catalog';
import { OpBadge } from './OpBadge';
import { parseEventRef } from '../data/learn';

interface Props {
  process: Process;
  step: number;
  playing: boolean;
  onStep: (i: number) => void;
  onTogglePlay: () => void;
  onSelectObj: (key: string) => void;
  onOpenEvent: (key: string, event: string) => void;
}

export function StepPanel({ process, step, playing, onStep, onTogglePlay, onSelectObj, onOpenEvent }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('.step-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [step]);

  const cur = step >= 0 ? process.steps[step] : null;
  const last = process.steps.length - 1;

  return (
    <section className="step-panel">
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
            </span>
          </button>
        ))}
      </div>

      <div className="step-detail">
        <div className="step-toolbar">
          <button onClick={() => onStep(Math.max(-1, step - 1))} disabled={step <= -1}>◀ Prev</button>
          <button className="primary" onClick={onTogglePlay}>{playing ? '❚❚ Pause' : '▶ Play'}</button>
          <button onClick={() => onStep(Math.min(last, step + 1))} disabled={step >= last}>Next ▶</button>
          <span className="step-counter">{step < 0 ? 'Overview' : `Step ${step + 1} / ${last + 1}`}</span>
          <span className="kbd-hint">← → to step · Space to play · F to change focus</span>
        </div>

        {!cur ? (
          <div className="step-body">
            <h2>{process.name}</h2>
            <p>{process.summary}</p>
            <p className="scenario"><strong>Scenario:</strong> {process.scenario}</p>
            <p className="muted">Press <b>Next</b> or <b>Play</b> to walk through the posting. Click any box on the diagram to see what it is and where it's used.</p>
          </div>
        ) : (
          <div className="step-body">
            <h2>
              <span className="step-no big">{step + 1}</span> {cur.title}
            </h2>
            {cur.condition && <div className="condition">◆ {cur.condition}</div>}
            <p>{cur.narrative}</p>

            <div className="touch-grid">
              {cur.touches.map((t, i) => {
                const o = obj(t.obj);
                return (
                  <button key={i} className={`touch cat-${o.category}`} onClick={() => onSelectObj(t.obj)}>
                    <OpBadge op={t.op} long />
                    <span className="touch-name">{o.name}</span>
                    <span className="touch-id">{{ table: 'T', codeunit: 'CU', report: 'R', page: 'P' }[o.kind]}{o.id}</span>
                    {t.detail && <span className="touch-detail">{t.detail}</span>}
                  </button>
                );
              })}
            </div>

            {cur.events && cur.events.length > 0 && (
              <div className="events">
                <div className="sub-title">Integration events (extension points)</div>
                {cur.events.map((e) => {
                  const ref = parseEventRef(e);
                  return ref ? (
                    <button key={e} className="ev-ref" title="Verified on Microsoft Learn: click for signature and subscriber stub" onClick={() => onOpenEvent(ref.key, ref.event)}>
                      <span className="verified-dot">✓</span> <code>{e}</code>
                    </button>
                  ) : (
                    <code key={e}>{e}</code>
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
