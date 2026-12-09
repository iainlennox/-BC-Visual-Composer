import { useCallback, useEffect, useState } from 'react';
import { PLANNED, PROCESSES } from './data/processes';
import { FlowCanvas, type FocusMode } from './components/FlowCanvas';
import { ProcessList } from './components/ProcessList';
import { StepPanel } from './components/StepPanel';
import { NodeDetail } from './components/NodeDetail';
import { LEARN_GENERATED } from './data/learn';
import { CATALOG } from './data/catalog';

const PLAY_MS = 3000;
const FOCUS_KEY = 'bcvc.focus';
const FOCUS_CYCLE: FocusMode[] = ['hide', 'fade', 'off'];
const readFocus = (): FocusMode => {
  const v = localStorage.getItem(FOCUS_KEY) as FocusMode | null;
  return v && FOCUS_CYCLE.includes(v) ? v : 'hide';
};

function readHash() {
  const [id, n, objKey, event] = location.hash.slice(1).split('/');
  const p = PROCESSES.find((x) => x.id === id) ?? PROCESSES[0];
  const step = Math.min(Math.max(Number(n) || 0, 0), p.steps.length) - 1;
  return { procId: p.id, step, objKey: objKey && CATALOG[objKey] ? objKey : null, event: event || null };
}

export default function App() {
  const initial = readHash();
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

  const process = PROCESSES.find((p) => p.id === procId)!;
  const last = process.steps.length - 1;

  const pick = (id: string) => {
    setProcId(id);
    setStep(-1);
    setSelected(null);
    setPlaying(false);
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
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">◇</span> BC Visual Composer
        </div>
        <div className="crumb">
          {process.area} / <strong>{process.name}</strong>
        </div>
      </header>

      <div className="body">
        <ProcessList processes={PROCESSES} planned={PLANNED} activeId={procId} onPick={pick} />

        <main className="main">
          <div className="canvas">
            <FlowCanvas process={process} step={step} selected={selected} onSelect={select} focus={focus} onFocusChange={setFocus} />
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
