import { useWalkFrom } from '../walk';
import type { Process } from '../model';
import { obj, objectTitle } from '../data/catalog';
import { stepsTouching } from '../state';
import { OpBadge } from './OpBadge';
import { LearnPanel } from './LearnPanel';
import { extSourceReq, objectSourceReq, sourceFile, sourceUrl } from '../data/source';
import { useOpenSource } from './SourceViewer';
import { isConditional } from './StepPanel';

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
  custom: 'Extension table',
  other: 'Standard table (not modelled)',
};

export function NodeDetail({ process, objKey, onClose, onJump, focusEvent }: Props) {
  const o = obj(objKey);
  const openSource = useOpenSource();
  const walkFrom = useWalkFrom();
  const uses = stepsTouching(process, objKey);
  const extTitle = objectTitle(o);
  return (
    <aside className="node-detail">
      <div className="nd-head">
        <div>
          <div className={`nd-cat cat-${o.category}`}>{CAT_LABEL[o.category]}</div>
          <h3>{o.name}</h3>
          <div className="muted">
            {o.ext ? o.ext.alKind[0].toUpperCase() + o.ext.alKind.slice(1) : o.kind[0].toUpperCase() + o.kind.slice(1)} {o.id || ''}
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
                <OpBadge op={t.op} long />{' '}
                {t.detail && <span className={isConditional(t.detail) ? 'cond' : ''}>{isConditional(t.detail) && '◆ '}{t.detail}</span>}
              </span>
            ))}
          </span>
        </button>
      ))}

      {o.ext ? (
        <>
          <div className="sub-title">From extension</div>
          <div className="ext-src">
            <span className="ext-tag">EXT</span> {o.ext.extension}
          </div>
          <div className="src-row">
            <button
              className="src-btn"
              onClick={() => openSource(extSourceReq(o.ext!, extTitle))}
              title="Read this object's AL source here. It comes from the files you loaded and stays in this browser."
            >
              <span className="src-icon">{'</>'}</span>
              <span>
                View source
                <span className="src-file">{o.ext.file}</span>
              </span>
            </button>
          </div>
          {o.ext.procedures.length > 0 && (
            <>
              <div className="sub-title">Procedures &amp; triggers</div>
              <div className="ext-procs">
                {o.ext.procedures.map((p) => (
                  <div key={`${p.name}-${p.line}`} className="ext-proc">
                    <button
                      className="ext-proc-link"
                      onClick={() => openSource(extSourceReq(o.ext!, `${p.name} · ${extTitle}`, { line: p.line, label: p.access === 'trigger' ? 'trigger' : 'procedure' }))}
                      title={`Show ${p.name} in the source (line ${p.line})`}
                    >
                      <code>{p.name}</code>
                    </button>{' '}
                    <span className="muted">{p.access}</span>
                    {walkFrom && (
                      <button
                        className="ext-walk"
                        onClick={() => walkFrom(o.ext!.slug, o.ext!.file, p.line)}
                        title={`Step through what ${p.name} does: the procedures it calls, in order, and the tables they touch`}
                      >
                        ▶ walk through
                      </button>
                    )}
                    {p.subscribes && <div className="ext-sub">subscribes to {p.subscribes}</div>}
                    {p.publishes && <div className="ext-sub">publishes an event</div>}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      ) : o.unmodelled ? (
        <p className="muted">A loaded extension uses this object. BC Visual Composer doesn&apos;t model it yet, so there is no verified Microsoft Learn data for it here.</p>
      ) : (
        <>
          {sourceUrl(objKey) && (
            <div className="src-row">
              <button
                className="src-btn"
                onClick={() => {
                  const r = objectSourceReq(objKey, objectTitle(o));
                  if (r) openSource(r);
                }}
                title="Read Microsoft's AL source for this object here, without leaving the page"
              >
                <span className="src-icon">{'</>'}</span>
                <span>
                  View source
                  <span className="src-file">{sourceFile(objKey)}</span>
                </span>
              </button>
              <a className="src-gh-small" href={sourceUrl(objKey)} target="_blank" rel="noreferrer" title="Open on github.com (microsoft/BCApps)">
                GitHub ↗
              </a>
            </div>
          )}
          <div className="sub-title">Microsoft Learn</div>
          <LearnPanel objKey={objKey} focusEvent={focusEvent} />
        </>
      )}
    </aside>
  );
}
