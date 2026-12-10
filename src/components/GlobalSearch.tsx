import { forwardRef, useMemo, useState } from 'react';
import type { BCObject, Op, Process } from '../model';
import { CATALOG } from '../data/catalog';
import { OpBadge } from './OpBadge';

interface Use {
  processId: string;
  processName: string;
  step: number;
  stepTitle: string;
  ops: Op[];
}

interface Props {
  processes: Process[];
  /** Go to a step, optionally selecting an object. */
  onGo: (processId: string, step: number, objKey?: string) => void;
}

const SHORT: Record<BCObject['kind'], string> = { table: 'T', codeunit: 'CU', page: 'P', report: 'R' };
const OP_ORDER: Op[] = ['C', 'R', 'I', 'M', 'D'];
const MAX_OBJECTS = 8;
const MAX_EVENTS = 5;

/** Group uses by process so each process is one row with a chip per step. */
function byProcess(uses: Use[]) {
  const m = new Map<string, { name: string; uses: Use[] }>();
  for (const u of uses) {
    if (!m.has(u.processId)) m.set(u.processId, { name: u.processName, uses: [] });
    m.get(u.processId)!.uses.push(u);
  }
  return [...m.entries()];
}

/**
 * "Where is X used?" across every process: tables, codeunits and pages by name or ID (37, T37, CU 80),
 * and integration events by name. Each result links straight to the step.
 */
export const GlobalSearch = forwardRef<HTMLInputElement, Props>(function GlobalSearch({ processes, onGo }, ref) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  const index = useMemo(() => {
    const objects = new Map<string, Use[]>();
    const events = new Map<string, Use[]>();
    for (const p of processes)
      p.steps.forEach((s, i) => {
        const ops = new Map<string, Set<Op>>();
        for (const t of s.touches) {
          if (!ops.has(t.obj)) ops.set(t.obj, new Set());
          ops.get(t.obj)!.add(t.op);
        }
        for (const [k, set] of ops) {
          if (!objects.has(k)) objects.set(k, []);
          objects.get(k)!.push({ processId: p.id, processName: p.name, step: i, stepTitle: s.title, ops: OP_ORDER.filter((o) => set.has(o)) });
        }
        for (const e of s.events ?? []) {
          if (!events.has(e)) events.set(e, []);
          events.get(e)!.push({ processId: p.id, processName: p.name, step: i, stepTitle: s.title, ops: [] });
        }
      });
    return { objects, events };
  }, [processes]);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (query.length < 2 && !/^\d+$/.test(query)) return null;
    const idMatch = query.match(/^(t|tab|table|cu|codeunit|p|pag|page|r|rep|report)?\s*(\d+)$/);
    const kindOf: Record<string, BCObject['kind']> = { t: 'table', tab: 'table', table: 'table', cu: 'codeunit', codeunit: 'codeunit', p: 'page', pag: 'page', page: 'page', r: 'report', rep: 'report', report: 'report' };
    const words = query.split(/\s+/);
    const objs = [...index.objects.keys()]
      .map((k) => CATALOG[k])
      .filter((o): o is BCObject => !!o)
      .filter((o) =>
        idMatch ? o.id === Number(idMatch[2]) && (!idMatch[1] || o.kind === kindOf[idMatch[1]]) : words.every((w) => o.name.toLowerCase().includes(w)),
      )
      .map((o) => {
        const name = o.name.toLowerCase();
        const score = name === query ? 0 : name.startsWith(query) ? 1 : 2;
        return { o, score, uses: index.objects.get(o.key)! };
      })
      .sort((a, b) => a.score - b.score || b.uses.length - a.uses.length)
      .slice(0, MAX_OBJECTS);
    const evs = idMatch
      ? []
      : [...index.events.entries()].filter(([e]) => words.every((w) => e.toLowerCase().includes(w))).slice(0, MAX_EVENTS);
    return { objs, evs };
  }, [q, index]);

  const go = (processId: string, step: number, objKey?: string) => {
    onGo(processId, step, objKey);
    setOpen(false);
  };

  return (
    <div className="gsearch" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}>
      <input
        ref={ref}
        type="search"
        value={q}
        placeholder="Where is… a table, codeunit or event (press /)"
        aria-label="Search objects and events across all processes"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false);
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Enter' && results) {
            const first = results.objs[0];
            if (first) go(first.uses[0].processId, first.uses[0].step, first.o.key);
            else if (results.evs[0]) go(results.evs[0][1][0].processId, results.evs[0][1][0].step);
          }
        }}
      />
      {open && results && (
        <div className="gsearch-results" role="listbox">
          {results.objs.length === 0 && results.evs.length === 0 && <div className="gsearch-empty">Nothing in any process matches “{q}”.</div>}
          {results.objs.map(({ o, uses }) => (
            <div key={o.key} className="gsearch-obj">
              <div className="gsearch-head">
                <span className={`swatch cat-${o.category}`} />
                <strong>{o.name}</strong>
                <span className="muted">
                  {SHORT[o.kind]}
                  {o.id || ''}
                </span>
                {o.ext && <span className="ext-tag">EXT</span>}
                <span className="muted gsearch-count">
                  {new Set(uses.map((u) => u.processId)).size} process{new Set(uses.map((u) => u.processId)).size === 1 ? '' : 'es'}
                </span>
              </div>
              {byProcess(uses).map(([pid, { name, uses: us }]) => (
                <div key={pid} className="gsearch-proc">
                  <span className="gsearch-pname">{name}</span>
                  {us.map((u) => (
                    <button key={u.step} className="gsearch-step" onClick={() => go(pid, u.step, o.key)} title={`Step ${u.step + 1}: ${u.stepTitle}`}>
                      {u.step + 1}
                      {u.ops.map((op) => (
                        <OpBadge key={op} op={op} />
                      ))}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
          {results.evs.length > 0 && <div className="sub-title gsearch-sub">Integration events</div>}
          {results.evs.map(([ev, uses]) => (
            <div key={ev} className="gsearch-obj">
              <div className="gsearch-head">
                <code>{ev}</code>
              </div>
              {byProcess(uses).map(([pid, { name, uses: us }]) => (
                <div key={pid} className="gsearch-proc">
                  <span className="gsearch-pname">{name}</span>
                  {us.map((u) => (
                    <button key={u.step} className="gsearch-step" onClick={() => go(pid, u.step)} title={`Step ${u.step + 1}: ${u.stepTitle}`}>
                      {u.step + 1}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
