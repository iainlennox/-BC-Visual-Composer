import { useEffect, useRef, useState } from 'react';
import type { Process, SeqMessage, Sequence } from '../model';
import { obj } from '../data/catalog';

const MIN_COL = 100;
const MAX_COL = 200;
const ROW = 30;
const GUTTER = 44;
const MARKER_ROOM = 40;

/** Words every extension column starts with (e.g. "BYOMA "), dropped from headers to save room. */
function commonPrefix(names: string[]): string {
  if (names.length < 2) return '';
  const words = names.map((n) => n.split(' '));
  let i = 0;
  while (words.every((w) => w.length > i + 1 && w[i] === words[0][i])) i++;
  return i ? words[0].slice(0, i).join(' ') + ' ' : '';
}
const KIND_SHORT = { table: 'TAB', codeunit: 'CU', report: 'REP', page: 'PAG' } as const;

interface Props {
  process: Process;
  step: number;
  /** Current row (call), or -1 when none is selected yet. */
  row: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
  onRow: (i: number) => void;
}

type RowState = 'normal' | 'current' | 'past' | 'future';

const VERB: Record<string, string> = { R: 'reads', I: 'inserts into', M: 'modifies', D: 'deletes from' };

/** One row in plain words, for the caption under the diagram. */
function describe(m: SeqMessage, name: (k: string) => string): string {
  // Names like "Cycle Mgt." already end in a full stop.
  return describeRaw(m, name).replace(/\.\.(\s|$)/g, '.$1');
}

function describeRaw(m: SeqMessage, name: (k: string) => string): string {
  const from = name(m.from);
  const to = m.to ? name(m.to) : '';
  switch (m.kind) {
    case 'event':
      return `${from} raises ${m.label}. ${to} subscribes to it, so its code runs now.`;
    case 'call':
      return m.to === m.from
        ? `${from} calls its own procedure ${m.label}.${m.repeat ? ' It already ran earlier, so it is not expanded again.' : ''}`
        : `${from} calls ${m.label} in ${to}.${m.repeat ? ' It already ran earlier, so it is not expanded again.' : ''}`;
    case 'std':
      return `${from} calls ${m.label} in ${to} (standard code, not part of the extension).`;
    case 'record':
      return `${from} ${VERB[m.op!]} ${to} (${m.label}).`;
    case 'guard':
      return `${from} stops here and returns early if ${m.label.replace(/^exits if /, '')}. Otherwise it carries on.`;
    case 'error':
      return `${from} raises an error. The transaction stops and is rolled back: \u201c${m.label}\u201d`;
    case 'message':
      return `${from} shows a message to the user: \u201c${m.label}\u201d`;
  }
}

/** The sequence to draw: the process's own, or (on the extension map) the current step's. */
export function sequenceFor(p: Process, step: number): { seq: Sequence; scoped: boolean } | null {
  if (p.sequence) return { seq: p.sequence, scoped: false };
  const s = step >= 0 ? p.steps[step]?.sequence : undefined;
  return s ? { seq: s, scoped: true } : null;
}

export const hasSequence = (p: Process) => !!p.sequence || p.steps.some((s) => s.sequence);

const ICON: Partial<Record<SeqMessage['kind'], string>> = { guard: '↩', error: '✖', message: '\u{1f4ac}' };

export function SequenceView({ process, step, row, selected, onSelect, onRow }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const found = sequenceFor(process, step);
  const [avail, setAvail] = useState(1200);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [found !== null]);

  useEffect(() => {
    const el = scroller.current?.querySelector<SVGElement>('.seq-row.current');
    if (!el || !scroller.current) return;
    const top = el.getBoundingClientRect().top - scroller.current.getBoundingClientRect().top + scroller.current.scrollTop;
    scroller.current.scrollTo({ top: Math.max(0, top - scroller.current.clientHeight / 3), behavior: 'smooth' });
  }, [step, row, process.id]);

  if (!found) {
    return (
      <div className="seq-empty">
        <p>Pick a step to see its calls in order.</p>
        <p className="muted">Each step on the extension map is one entry point. The sequence shows what it calls, top to bottom, in the order the code runs.</p>
      </div>
    );
  }

  const { seq, scoped } = found;
  const COL = Math.max(MIN_COL, Math.min(MAX_COL, Math.floor((avail - GUTTER - MARKER_ROOM) / seq.participants.length)));
  const prefix = commonPrefix(seq.participants.map((k) => obj(k)).filter((o) => o.ext).map((o) => o.name));
  const x = (k: string) => GUTTER + seq.participants.indexOf(k) * COL + COL / 2;
  const width = GUTTER + seq.participants.length * COL + MARKER_ROOM;
  const height = seq.messages.length * ROW + 16;
  const state = (m: SeqMessage, i: number): RowState => {
    if (row >= 0) return i === row ? 'current' : i < row ? 'past' : 'future';
    return scoped || step < 0 ? 'normal' : m.step === step ? 'current' : m.step < step ? 'past' : 'future';
  };
  // Without the prefix the extension's objects share, unless that would read like another column
  // (e.g. "BYO Sales Header", a table extension, next to the standard "Sales Header").
  const fullNames = new Set(seq.participants.map((k) => obj(k).name.toLowerCase()));
  const shortName = (k: string) => {
    const o = obj(k);
    if (!o.ext || !prefix || !o.name.startsWith(prefix)) return o.name;
    const short = o.name.slice(prefix.length);
    return fullNames.has(short.toLowerCase()) ? o.name : short;
  };
  const cur = row >= 0 ? seq.messages[row] : undefined;

  return (
    <>
    <div className="seq has-caption" ref={scroller}>
      <div className="seq-head" style={{ width }}>
        {seq.participants.map((k, i) => {
          const o = obj(k);
          return (
            <button
              key={k}
              className={`seq-actor cat-${o.category} ${o.ext ? 'is-ext' : ''} ${o.unmodelled ? 'is-unmodelled' : ''} ${selected === k ? 'is-selected' : ''}`}
              style={{ left: GUTTER + i * COL + 8, width: COL - 16 }}
              title={`${o.name}${o.id ? ` (${o.kind} ${o.id})` : ''}`}
              onClick={() => onSelect(selected === k ? null : k)}
            >
              <span className="seq-actor-kind">
                {o.ext?.alKind.endsWith('extension') ? `${KIND_SHORT[o.kind]}EXT` : KIND_SHORT[o.kind]} {o.id || ''}
              </span>
              <span className="seq-actor-name">{shortName(k)}</span>
            </button>
          );
        })}
      </div>
      <svg className="seq-svg" width={width} height={height}>
        <defs>
          {['call', 'event', 'std', 'R', 'I', 'M', 'D', 'repeat'].map((c) => (
            <marker key={c} id={`seq-arrow-${c}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className={`seq-head-${c}`} />
            </marker>
          ))}
        </defs>
        {seq.participants.map((k) => (
          <line key={k} className="seq-life" x1={x(k)} x2={x(k)} y1={0} y2={height} />
        ))}
        {seq.messages.map((m, i) => {
          const y = i * ROW + ROW / 2 + 4;
          const st = state(m, i);
          const sameStep = row >= 0 && !scoped && i !== row && m.step === step;
          const x1 = x(m.from);
          const colour = m.kind === 'record' ? m.op! : m.repeat ? 'repeat' : m.kind;
          return (
            <g key={i} className={`seq-row ${st} k-${m.kind} ${m.repeat ? 'repeat' : ''} ${sameStep ? 'same-step' : ''}`} onClick={() => onRow(i)}>
              <rect className="seq-band" x={0} y={y - ROW / 2} width={width} height={ROW} />
              <text className="seq-no" x={GUTTER - 12} y={y + 4} textAnchor="end">
                {i + 1}
              </text>
              {m.to === undefined ? (
                <text className="seq-marker" x={x1 + 8} y={y + 4}>
                  <title>{m.label}</title>
                  {ICON[m.kind]} {m.kind === 'error' ? 'Error: ' : m.kind === 'message' ? 'Message: ' : ''}
                  {m.label.length > 80 ? m.label.slice(0, 79) + '…' : m.label}
                </text>
              ) : m.to === m.from ? (
                <>
                  <path className={`seq-line c-${colour}`} d={`M${x1},${y - 7} h28 v12 h-26`} markerEnd={`url(#seq-arrow-${colour})`} />
                  <text className="seq-label" x={x1 + 34} y={y + 4}>
                    {m.label}
                    {m.repeat ? ' (again)' : ''}
                  </text>
                </>
              ) : (
                <Arrow x1={x1} x2={x(m.to)} y={y} colour={colour} label={`${m.label}${m.repeat ? ' (again)' : ''}`} op={m.op} current={st === 'current' && row >= 0} />
              )}
            </g>
          );
        })}
      </svg>
    </div>
    <div className={`seq-caption ${cur ? `k-${cur.kind}` : ''}`}>
      {cur ? (
        <span className="seq-caption-body" key={`${process.id}-${row}`}>
          <span className="seq-caption-no">{row + 1}</span>
          <span>{describe(cur, shortName)}</span>
        </span>
      ) : (
        <span className="muted">
          Press <b>Next</b> (or → / ↓) to go through the calls one at a time, at your own pace. Click any row to jump to it.
        </span>
      )}
    </div>
    </>
  );
}

function Arrow({ x1, x2, y, colour, label, op, current }: { x1: number; x2: number; y: number; colour: string; label: string; op?: string; current: boolean }) {
  const dir = x2 > x1 ? 1 : -1;
  const mid = (x1 + x2) / 2;
  return (
    <>
      {/* pathLength=1 lets CSS "draw" the current arrow from caller to target. */}
      <line
        className={`seq-line c-${colour}`}
        x1={x1 + dir * 3}
        x2={x2 - dir * 4}
        y1={y}
        y2={y}
        markerEnd={`url(#seq-arrow-${colour})`}
        pathLength={current ? 1 : undefined}
      />
      {current && <circle className={`seq-token c-${colour}`} cx={x1} cy={y} r={4} style={{ ['--dx' as string]: `${x2 - x1}px` }} />}
      <text className="seq-label" x={mid} y={y - 5} textAnchor="middle">
        {op && <tspan className={`seq-op op-${op}`}>{op} </tspan>}
        {label}
      </text>
    </>
  );
}
