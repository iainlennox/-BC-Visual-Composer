import { useEffect, useRef, useState } from 'react';

const CATEGORIES = [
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

/** What the colours, badges and line styles mean. A small button in the diagram corner. */
export function Legend({ raised }: { raised?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className={`legend-pop ${raised ? 'raised' : ''}`} ref={ref}>
      {open && (
        <div className="legend-card" role="dialog" aria-label="Legend">
          <div className="legend-cols">
            <div>
              <div className="sub-title">Boxes</div>
              {CATEGORIES.map(([c, l]) => (
                <div key={c} className="legend-row">
                  <span className={`swatch cat-${c}`} /> {l}
                </div>
              ))}
              <div className="legend-row">
                <span className="swatch ext-swatch" /> From a loaded extension
              </div>
            </div>
            <div>
              <div className="sub-title">What happens</div>
              {(
                [
                  ['C', 'Run (codeunit called)'],
                  ['R', 'Read'],
                  ['I', 'Insert'],
                  ['M', 'Modify'],
                  ['D', 'Delete'],
                ] as const
              ).map(([o, l]) => (
                <div key={o} className="legend-row">
                  <span className={`op op-${o}`}>{o}</span> {l}
                </div>
              ))}
              <div className="sub-title">Lines</div>
              <div className="legend-row">
                <span className="line-sample active" /> Happening in this step
              </div>
              <div className="legend-row">
                <span className="line-sample cond" /> Only in some setups ◆
              </div>
              <div className="legend-row">
                <span className="line-sample done" /> Already happened
              </div>
            </div>
          </div>
        </div>
      )}
      <button className={`legend-btn ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} title="What the colours and letters mean">
        Legend
      </button>
    </div>
  );
}
