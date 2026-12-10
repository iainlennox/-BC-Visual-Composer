import { useCallback, useEffect, useMemo, useState } from 'react';
import { PLANNED, PROCESSES } from './data/processes';
import type { Process } from './model';
import { ExtensionPanel } from './components/ExtensionPanel';
import { SequenceView, hasSequence } from './components/SequenceView';
import { buildExtensions } from './ext/build';
import { addSources, loadOverlayPref, loadStored, save, saveOverlayPref, toLoaded } from './ext/store';
import { groupByApp, readDataTransfer, type RawFile } from './ext/load';
import { validateProcesses } from './data/validate';
import { FlowCanvas, type FocusMode } from './components/FlowCanvas';
import { ProcessList } from './components/ProcessList';
import { StepPanel } from './components/StepPanel';
import { NodeDetail } from './components/NodeDetail';
import { LEARN_GENERATED } from './data/learn';
import { CATALOG } from './data/catalog';

const PLAY_MS = 3000;
const FOCUS_KEY = 'bcvc.focus';
const FOCUS_CYCLE: FocusMode[] = ['hide', 'fade', 'off'];
const VIEW_KEY = 'bcvc.view';
type View = 'diagram' | 'sequence';
const readView = (): View => (localStorage.getItem(VIEW_KEY) === 'diagram' ? 'diagram' : 'sequence');
const readFocus = (): FocusMode => {
  const v = localStorage.getItem(FOCUS_KEY) as FocusMode | null;
  return v && FOCUS_CYCLE.includes(v) ? v : 'hide';
};

function readHash(processes: Process[]) {
  const [id, n, objKey, event] = location.hash.slice(1).split('/');
  const p = processes.find((x) => x.id === id) ?? processes[0];
  const step = Math.min(Math.max(Number(n) || 0, 0), p.steps.length) - 1;
  return { procId: p.id, step, objKey: objKey && CATALOG[objKey] ? objKey : null, event: event || null };
}

export default function App() {
  // Extensions the user loaded into this browser. Built into extra processes + overlays on the standard ones.
  const [store, setStore] = useState(loadStored);
  const [overlays, setOverlays] = useState(loadOverlayPref);
  const [extError, setExtError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const built = useMemo(() => {
    const r = buildExtensions(PROCESSES, toLoaded(store.sources), overlays);
    if (import.meta.env.DEV && store.sources.length) {
      const problems = validateProcesses(r.processes);
      if (problems.length) console.error('Extension process problems:\n' + problems.join('\n'));
    }
    return r;
  }, [store, overlays]);
  const processes = built.processes;
  useEffect(() => saveOverlayPref(overlays), [overlays]);

  const initial = useMemo(() => readHash(processes), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [procId, setProcId] = useState(initial.procId);
  const [step, setStep] = useState(initial.step);
  const [selected, setSelected] = useState<string | null>(initial.objKey);
  const [focusEvent, setFocusEvent] = useState<string | null>(initial.event);
  const select = (key: string | null) => {
    setSelected(key);
    setFocusEvent(null);
  };
  const [playing, setPlaying] = useState(false);
  const [focus, setFocus] = useState<FocusMode>(readFocus);
  useEffect(() => localStorage.setItem(FOCUS_KEY, focus), [focus]);
  // Extension walkthroughs can also be shown as a sequence diagram (calls in order, top to bottom).
  const [view, setView] = useState<View>(readView);
  useEffect(() => localStorage.setItem(VIEW_KEY, view), [view]);

  const process = processes.find((p) => p.id === procId) ?? processes[0];
  const last = process.steps.length - 1;
  useEffect(() => {
    if (process.id !== procId) setProcId(process.id);
    if (step > last) setStep(last);
    if (selected && !process.layout.some((n) => n.obj === selected)) setSelected(null);
  }, [process, procId, step, last, selected]);

  const pick = (id: string, at = -1) => {
    setProcId(id);
    setStep(at);
    setSelected(null);
    setPlaying(false);
  };

  const loadFiles = async (read: () => Promise<RawFile[]>) => {
    setExtError(null);
    try {
      const groups = groupByApp(await read());
      if (!groups.length) {
        setExtError('No AL source found. Pick the extension folder (with app.json and .al files) or a zip of it. A compiled .app only works if it was built with source included.');
        return;
      }
      const sources = addSources(store.sources, groups);
      const persisted = save(sources);
      setStore({ sources, persisted });
      const next = buildExtensions(PROCESSES, toLoaded(sources), overlays);
      const name = groups[0].manifest ? JSON.parse(groups[0].manifest).name ?? groups[0].name : groups[0].name;
      const map = next.processes.find((p) => p.area === 'Extensions' && p.group === name && p.id.endsWith('-map'));
      if (map) pick(map.id);
      else setExtError(`Loaded ${name}, but found no event subscribers or triggers with code in it, so there is nothing to walk through.`);
    } catch (e) {
      setExtError(e instanceof Error ? e.message : String(e));
    }
  };

  const removeExtension = (slug: string) => {
    const loaded = toLoaded(store.sources);
    const i = loaded.findIndex((l) => l.slug === slug);
    if (i < 0) return;
    const sources = store.sources.filter((_, j) => j !== i);
    setStore({ sources, persisted: save(sources) });
  };

  const togglePlay = useCallback(() => {
    setPlaying((p) => {
      if (!p && step >= last) setStep(-1);
      return !p;
    });
  }, [step, last]);

  // Keep #process/step in the URL so a step can be linked to directly.
  useEffect(() => {
    const extra = selected ? `/${selected}${focusEvent ? `/${focusEvent}` : ''}` : '';
    history.replaceState(null, '', `#${procId}/${step + 1}${extra}`);
  }, [procId, step, selected, focusEvent]);

  // Auto-advance while playing.
  useEffect(() => {
    if (!playing) return;
    if (step >= last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), step < 0 ? 600 : PLAY_MS);
    return () => clearTimeout(t);
  }, [playing, step, last]);

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowRight') setStep((s) => Math.min(last, s + 1));
      else if (e.key === 'ArrowLeft') setStep((s) => Math.max(-1, s - 1));
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'Escape') setSelected(null);
      else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey)
        setFocus((f) => FOCUS_CYCLE[(FOCUS_CYCLE.indexOf(f) + 1) % FOCUS_CYCLE.length]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last, togglePlay]);

  return (
    <div
      className="app"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget || !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setDragging(false);
        const dt = e.dataTransfer;
        const items = readDataTransfer(dt); // must start reading before the event ends
        loadFiles(() => items);
      }}
    >
      {dragging && (
        <div className="drop-overlay">
          <div>
            <strong>Drop your extension here</strong>
            <span>A folder with app.json and .al files, or a .zip of it. It stays in this browser.</span>
          </div>
        </div>
      )}
      <header className="topbar">
        <div className="brand">
          <span className="logo">◇</span> BC Visual Composer
        </div>
        <div className="crumb">
          {process.area} / <strong>{process.name}</strong>
        </div>
      </header>

      <div className="body">
        <ProcessList
          processes={processes}
          planned={PLANNED}
          activeId={process.id}
          onPick={pick}
          extensions={
            <ExtensionPanel
              summaries={built.summaries}
              persisted={store.persisted}
              overlays={overlays}
              onOverlays={setOverlays}
              error={extError}
              onLoad={loadFiles}
              onRemove={removeExtension}
            />
          }
        />

        <main className="main">
          <div className="canvas">
            {hasSequence(process) && (
              <div className="view-toggle" role="group" aria-label="View">
                <button className={view === 'sequence' ? 'on' : ''} onClick={() => setView('sequence')} title="Calls in the order they happen, top to bottom">
                  Sequence
                </button>
                <button className={view === 'diagram' ? 'on' : ''} onClick={() => setView('diagram')} title="Which objects are involved and how they connect">
                  Diagram
                </button>
              </div>
            )}
            {hasSequence(process) && view === 'sequence' ? (
              <SequenceView
                process={process}
                step={step}
                selected={selected}
                onSelect={select}
                onStep={(i) => {
                  setPlaying(false);
                  setStep(i);
                }}
              />
            ) : (
              <FlowCanvas process={process} step={step} selected={selected} onSelect={select} focus={focus} onFocusChange={setFocus} />
            )}
          </div>
          <StepPanel
            process={process}
            step={step}
            playing={playing}
            onStep={(i) => {
              setPlaying(false);
              setStep(i);
            }}
            onTogglePlay={togglePlay}
            onSelectObj={select}
            onOpenEvent={(key, ev) => {
              setSelected(key);
              setFocusEvent(ev);
            }}
            onOpenProcess={pick}
          />
        </main>

        {selected && (
          <NodeDetail
            process={process}
            objKey={selected}
            onClose={() => select(null)}
            focusEvent={focusEvent}
            onJump={(i) => {
              setPlaying(false);
              setStep(i);
            }}
          />
        )}
      </div>

      <footer className="statusbar">
        <span><span className="dot" /> Static model</span>
        {store.sources.length > 0 && (
          <span title="Loaded from your files. Kept only in this browser; nothing is uploaded.">
            {store.sources.length} extension{store.sources.length === 1 ? '' : 's'} loaded locally
          </span>
        )}
        <span>Objects &amp; events verified against Microsoft Learn ({LEARN_GENERATED})</span>
        <span className="right">{process.steps.length} steps · {process.layout.length} objects</span>
        <span className="credit">
          Created by Iain Lennox ·{' '}
          <a href="https://notes.lennoxfamily.net" target="_blank" rel="noopener noreferrer">notes.lennoxfamily.net</a>
        </span>
      </footer>
    </div>
  );
}
