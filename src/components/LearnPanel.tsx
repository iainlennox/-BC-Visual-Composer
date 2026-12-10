import { useEffect, useMemo, useRef, useState } from 'react';
import { obj } from '../data/catalog';
import { appLabel, learnInfo, loadEvents, permWords, subscriberStub, type LearnEvent } from '../data/learn';
import { lineSourceReq, lineUrl, loadEventLines } from '../data/source';
import { useOpenSource } from './SourceViewer';

interface Props {
  objKey: string;
  /** Event to expand and scroll to (e.g. clicked from the step panel). */
  focusEvent?: string | null;
}

export function LearnPanel({ objKey, focusEvent }: Props) {
  const o = obj(objKey);
  const info = learnInfo(objKey);
  const [events, setEvents] = useState<LearnEvent[] | null>(null);
  const [lines, setLines] = useState<Record<string, number>>({});
  const openSource = useOpenSource();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEvents(null);
    setQuery('');
    setOpen(null);
    if (info?.eventCount) loadEvents(objKey).then(setEvents);
    loadEventLines(objKey).then(setLines);
  }, [objKey, info?.eventCount]);

  useEffect(() => {
    if (!focusEvent || !events) return;
    setQuery(focusEvent);
    setOpen(focusEvent);
  }, [focusEvent, events]);

  useEffect(() => {
    if (open) listRef.current?.querySelector('.ev.open')?.scrollIntoView({ block: 'nearest' });
  }, [open, events]);

  const filtered = useMemo(() => {
    if (!events) return [];
    const q = query.trim().toLowerCase();
    return q ? events.filter((e) => e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)) : events;
  }, [events, query]);

  if (!info) {
    return <div className="learn missing">Not found on Microsoft Learn. Run <code>npm run learn</code>.</div>;
  }

  const copy = async (ev: LearnEvent) => {
    await navigator.clipboard.writeText(subscriberStub(o, ev));
    setCopied(ev.name);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="learn">
      <div className="learn-head">
        <span className="verified" title={`ID ${info.id} and name match Microsoft Learn`}>✓ Verified on Microsoft Learn</span>
        <a href={info.url} target="_blank" rel="noreferrer">Open ↗</a>
      </div>
      <div className="learn-meta">
        {appLabel(info.app)} · <code>{info.namespace}</code>
      </div>
      {info.description && <p className="learn-desc">“{info.description}”</p>}

      {info.permissions.length > 0 && (
        <>
          <div className="sub-title">Declared table permissions</div>
          <div className="perms">
            {info.permissions.map((p) => (
              <div key={p.table} className="perm" title={permWords(p.perms)}>
                <span>{p.table}</span>
                <span className="perm-flags">
                  {['r', 'i', 'm', 'd'].map((f) => (
                    <i key={f} className={p.perms.toLowerCase().includes(f) ? `on f-${f}` : ''}>{f.toUpperCase()}</i>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {info.eventCount > 0 && (
        <>
          <div className="sub-title">
            Events published <span className="muted">({info.eventCount})</span>
          </div>
          <input className="ev-search" placeholder="Filter events…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="ev-list" ref={listRef}>
            {!events && <div className="muted">Loading…</div>}
            {filtered.slice(0, 200).map((e) => (
              <div key={e.name} className={`ev ${open === e.name ? 'open' : ''}`}>
                <button className="ev-name" onClick={() => setOpen(open === e.name ? null : e.name)}>
                  <span className={`ev-type t-${e.type}`}>{e.type[0]}</span>
                  {e.name}
                </button>
                {open === e.name && (
                  <div className="ev-body">
                    {e.description && <p>{e.description}</p>}
                    <pre>{e.signature}</pre>
                    <div className="ev-actions">
                      <button className="copy" onClick={() => copy(e)}>
                        {copied === e.name ? '✓ Copied' : 'Copy subscriber'}
                      </button>
                      {lines[e.name] && (
                        <>
                          <button className="src-link" onClick={() => openSource(lineSourceReq(objKey, lines[e.name], e.name)!)} title="Show where the event is declared in Microsoft's source">
                            {'</>'} Source, line {lines[e.name]}
                          </button>
                          <a className="src-link muted-link" href={lineUrl(objKey, lines[e.name])} target="_blank" rel="noreferrer" title="Open on github.com">
                            GitHub ↗
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {events && filtered.length > 200 && <div className="muted">…{filtered.length - 200} more, so narrow the filter</div>}
            {events && filtered.length === 0 && <div className="muted">No matching events.</div>}
          </div>
        </>
      )}
    </div>
  );
}
