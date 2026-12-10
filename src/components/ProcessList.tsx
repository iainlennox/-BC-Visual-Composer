import type { ReactNode } from 'react';
import type { Process, PlannedProcess } from '../model';

const AREAS: Process['area'][] = ['Extensions', 'Sales', 'Purchase', 'Finance', 'Inventory'];

const LEGEND = [
  ['ui', 'Page'],
  ['setup', 'Setup'],
  ['master', 'Master data'],
  ['document', 'Open document'],
  ['journal', 'Journal / buffer'],
  ['logic', 'Codeunit'],
  ['posted', 'Posted document'],
  ['ledger', 'Ledger entry'],
  ['register', 'Register'],
  ['custom', 'Extension table'],
  ['other', 'Not modelled yet'],
] as const;

interface Props {
  processes: Process[];
  planned: PlannedProcess[];
  activeId: string;
  onPick: (id: string) => void;
  /** The "Your extensions" loader, shown at the top. */
  extensions?: ReactNode;
}

type Entry = { kind: 'live'; p: Process } | { kind: 'planned'; p: PlannedProcess };

export function ProcessList({ processes, planned, activeId, onPick, extensions }: Props) {
  return (
    <nav className="process-list">
      {extensions}
      <div className="panel-title">Processes</div>
      {AREAS.map((area) => {
        const entries: Entry[] = [
          ...processes.filter((p) => p.area === area).map((p) => ({ kind: 'live' as const, p })),
          ...planned.filter((p) => p.area === area).map((p) => ({ kind: 'planned' as const, p })),
        ];
        if (!entries.length) return null;
        const groups = [...new Set(entries.map((e) => e.p.group))];
        return (
          <div key={area} className="area">
            <div className="area-name">{area}</div>
            {groups.map((g) => (
              <div key={g}>
                <div className="group-name">{g}</div>
                {entries
                  .filter((e) => e.p.group === g)
                  .map((e) =>
                    e.kind === 'live' ? (
                      <button
                        key={e.p.id}
                        className={`proc ${e.p.id === activeId ? 'active' : ''} ${e.p.lanes.includes('Extensions') ? 'has-ext' : ''}`}
                        title={e.p.lanes.includes('Extensions') ? 'A loaded extension hooks into this process' : undefined}
                        onClick={() => onPick(e.p.id)}
                      >
                        {e.p.name}
                        {e.p.lanes.includes('Extensions') && <span className="ext-dot">EXT</span>}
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
      <div className="legend">
        <div className="panel-title">Legend</div>
        {LEGEND.map(([c, l]) => (
          <div key={c} className="legend-row">
            <span className={`swatch cat-${c}`} /> {l}
          </div>
        ))}
        <div className="legend-row">
          <span className="swatch ext-swatch" /> From a loaded extension
        </div>
        <div className="legend-ops">
          <span className="op op-C">C</span> Run <span className="op op-R">R</span> Read <span className="op op-I">I</span> Insert{' '}
          <span className="op op-M">M</span> Modify <span className="op op-D">D</span> Delete
        </div>
      </div>
    </nav>
  );
}
