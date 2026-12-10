import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Process, PlannedProcess } from '../model';

const AREAS: Process['area'][] = ['Extensions', 'Sales', 'Purchase', 'Finance', 'Inventory'];
const FOLDED_KEY = 'bcvc.foldedAreas';

interface Props {
  processes: Process[];
  planned: PlannedProcess[];
  activeId: string;
  onPick: (id: string) => void;
  /** The "Your extensions" loader, shown at the top. */
  extensions?: ReactNode;
}

type Entry = { kind: 'live'; p: Process } | { kind: 'planned'; p: PlannedProcess };

const hasExt = (p: Process) => p.lanes.includes('Extensions');

export function ProcessList({ processes, planned, activeId, onPick, extensions }: Props) {
  const [query, setQuery] = useState('');
  const [folded, setFolded] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]'));
    } catch {
      return new Set();
    }
  });
  useEffect(() => localStorage.setItem(FOLDED_KEY, JSON.stringify([...folded])), [folded]);
  const toggle = (area: string) =>
    setFolded((f) => {
      const n = new Set(f);
      if (n.has(area)) n.delete(area);
      else n.add(area);
      return n;
    });

  // Every word must appear somewhere in the name, group or area ("sales credit", "byoma post").
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (p: { name: string; group: string; area: string }) => {
    const hay = `${p.name} ${p.group} ${p.area}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  };
  const filtering = words.length > 0;

  const areas = useMemo(
    () =>
      AREAS.map((area) => {
        const entries: Entry[] = [
          ...processes.filter((p) => p.area === area && matches(p)).map((p) => ({ kind: 'live' as const, p })),
          ...(filtering ? [] : planned.filter((p) => p.area === area).map((p) => ({ kind: 'planned' as const, p }))),
        ];
        return { area, entries, live: processes.filter((p) => p.area === area).length };
      }).filter((a) => a.entries.length),
    [processes, planned, query], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const total = areas.reduce((n, a) => n + a.entries.filter((e) => e.kind === 'live').length, 0);

  return (
    <nav className="process-list">
      {extensions}
      <div className="panel-title">Processes</div>
      <div className="proc-filter">
        <input
          type="search"
          placeholder="Filter processes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQuery('');
            if (e.key === 'Enter') {
              const first = areas.flatMap((a) => a.entries).find((x) => x.kind === 'live');
              if (first) onPick((first.p as Process).id);
            }
          }}
          aria-label="Filter processes"
        />
      </div>
      {filtering && total === 0 && <div className="proc-empty">No process matches “{query}”.</div>}
      {areas.map(({ area, entries, live }) => {
        const open = filtering || !folded.has(area);
        const groups = [...new Set(entries.map((e) => e.p.group))];
        const extCount = entries.filter((e) => e.kind === 'live' && hasExt(e.p as Process)).length;
        return (
          <div key={area} className="area">
            <button className="area-name" onClick={() => toggle(area)} aria-expanded={open} disabled={filtering}>
              <span className={`chev ${open ? 'open' : ''}`}>›</span>
              {area}
              <span className="area-count">{filtering ? entries.length : live}</span>
              {!open && extCount > 0 && <span className="ext-dot" title="Loaded extensions hook into processes here">EXT</span>}
            </button>
            {open &&
              groups.map((g) => (
                <div key={g}>
                  <div className="group-name">{g}</div>
                  {entries
                    .filter((e) => e.p.group === g)
                    .map((e) =>
                      e.kind === 'live' ? (
                        <button
                          key={e.p.id}
                          className={`proc ${e.p.id === activeId ? 'active' : ''} ${hasExt(e.p) ? 'has-ext' : ''}`}
                          title={hasExt(e.p) ? 'A loaded extension hooks into this process' : undefined}
                          onClick={() => onPick(e.p.id)}
                        >
                          {e.p.name}
                          {hasExt(e.p) && <span className="ext-dot">EXT</span>}
                        </button>
                      ) : (
                        <div key={e.p.name} className="proc planned" title="Not modelled yet">
                          {e.p.name} <span className="soon">soon</span>
                        </div>
                      ),
                    )}
                </div>
              ))}
          </div>
        );
      })}
    </nav>
  );
}
