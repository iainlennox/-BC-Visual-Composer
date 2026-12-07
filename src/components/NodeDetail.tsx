import type { Process } from '../model';
import { obj } from '../data/catalog';
import { stepsTouching } from '../state';
import { OpBadge } from './OpBadge';
import { LearnPanel } from './LearnPanel';

interface Props {
  process: Process;
  objKey: string;
  onClose: () => void;
  onJump: (step: number) => void;
  focusEvent?: string | null;
}

const CAT_LABEL: Record<string, string> = {
  ui: 'Page',
  setup: 'Setup table',
  master: 'Master data',
  document: 'Open document',
  journal: 'Journal / buffer',
  logic: 'Codeunit',
  posted: 'Posted document',
  ledger: 'Ledger entries',
  register: 'Register',
};

export function NodeDetail({ process, objKey, onClose, onJump, focusEvent }: Props) {
  const o = obj(objKey);
  const uses = stepsTouching(process, objKey);
  return (
    <aside className="node-detail">
      <div className="nd-head">
        <div>
          <div className={`nd-cat cat-${o.category}`}>{CAT_LABEL[o.category]}</div>
          <h3>{o.name}</h3>
          <div className="muted">
            {o.kind[0].toUpperCase() + o.kind.slice(1)} {o.id}
          </div>
        </div>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <p>{o.description}</p>

      {o.keyFields && (
        <>
          <div className="sub-title">Key fields</div>
          <div className="chips">
            {o.keyFields.map((f) => (
              <span key={f} className="chip">{f}</span>
            ))}
          </div>
        </>
      )}

      <div className="sub-title">In this process</div>
      {uses.length === 0 && <div className="muted">Not touched in any step.</div>}
      {uses.map((u) => (
        <button key={u.i} className="use" onClick={() => onJump(u.i)}>
          <span className="step-no">{u.i + 1}</span>
          <span className="use-body">
            <span>{u.title}</span>
            {u.touches.map((t, j) => (
              <span key={j} className="use-touch">
                <OpBadge op={t.op} long /> {t.detail}
              </span>
            ))}
          </span>
        </button>
      ))}

      <div className="sub-title">Microsoft Learn</div>
      <LearnPanel objKey={objKey} focusEvent={focusEvent} />
    </aside>
  );
}
