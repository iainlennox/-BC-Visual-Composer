import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** What the tour needs from the app to set the scene and run the demo. */
export interface TourApi {
  /** Open the sidebar and step panel and show the demo process at a step (-1 = overview). */
  show: (step: number) => void;
  /** Start playing the demo process from the overview. */
  run: () => void;
  togglePlay: () => void;
  playing: boolean;
  step: number;
  stepCount: number;
  stepTitle: string;
  processName: string;
}

interface Stop {
  /** Element to spotlight; none = a centred card. */
  target?: string;
  title: string;
  body: ReactNode;
  /** Set the scene before this stop is shown. */
  before?: (api: TourApi) => void;
}

const STOPS: Stop[] = [
  {
    title: 'A quick tour',
    body: (
      <>
        In about a minute you&apos;ll see the main parts of BC Visual Composer, then watch a sales order post from start to finish. Use{' '}
        <kbd>→</kbd> / <kbd>←</kbd> or the buttons to move through the tour, and <kbd>Esc</kbd> to leave it.
      </>
    ),
    before: (api) => api.show(-1),
  },
  {
    target: '.process-list',
    title: 'Pick a process',
    body: 'Each item is a standard Business Central process, grouped by area. Type in the filter to find one, and click an area name to fold it away.',
  },
  {
    target: '.canvas',
    title: 'The diagram',
    body: 'Every box is a BC object: a table, codeunit or page, with its ID. The colour says what kind of data it holds, and the small letters say what the process does to it: Read, Insert, Modify, Delete or C for a codeunit that runs. Drag to pan and scroll to zoom.',
  },
  {
    target: '.legend-btn',
    title: 'What the colours mean',
    body: 'The legend explains every colour, letter and line style. It is always here in the corner of the diagram.',
  },
  {
    target: '.focus-toggle',
    title: 'Focus on the current step',
    body: 'Hide, fade or show the boxes that the current step doesn’t touch. With Follow step on, the diagram zooms to each step as you go.',
  },
  {
    target: '.step-list',
    title: 'The steps',
    body: 'A posting broken into the stages BC goes through. Click one to jump to it. A ◆ marks a step that only happens in some setups.',
  },
  {
    target: '.step-body',
    title: 'What happens in a step',
    body: 'A plain-English explanation, then a chip for every object involved. Amber ◆ text marks a condition. Click a chip, or a box on the diagram, for details and links to Microsoft Learn.',
    before: (api) => api.show(2),
  },
  {
    target: '.step-toolbar',
    title: 'Step through it',
    body: (
      <>
        Prev and Next move one step at a time (or press <kbd>←</kbd> <kbd>→</kbd>). Play walks through the whole posting on its own, at the speed you pick.
      </>
    ),
  },
  {
    target: '.gsearch',
    title: 'Where is it used?',
    body: (
      <>
        Search for a table, codeunit or integration event by name or ID (try “37” or “Cust. Ledger”) to see every process and step that uses it. Press{' '}
        <kbd>/</kbd> to jump here.
      </>
    ),
  },
  {
    target: '.ext-panel',
    title: 'Your own extensions',
    body: 'Load an AL extension’s source folder to see where it hooks into the standard processes and step through its own code. It is read in your browser; nothing is uploaded.',
  },
  {
    target: '.keys-btn',
    title: 'Shortcuts and starting over',
    body: 'Press ? for every keyboard shortcut. Reset clears everything this browser remembers. Click the logo to see the welcome screen, and this tour, again.',
  },
  {
    title: 'Now watch it run',
    body: 'Next, Post Sales Order (Ship & Invoice) plays from start to finish: from the sales order to the posted shipment and invoice and the item, customer, VAT and G/L entries. Pause any time to look around.',
    before: (api) => api.show(-1),
  },
];

const CARD_W = 340;
const GAP = 14;
const PAD = 6;

type Rect = { top: number; left: number; width: number; height: number };

function place(r: Rect | null, cardH: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  if (!r) return { top: (vh - cardH) / 2, left: (vw - CARD_W) / 2 };
  const midY = clamp(r.top + r.height / 2 - cardH / 2, 12, vh - cardH - 12);
  const midX = clamp(r.left + r.width / 2 - CARD_W / 2, 12, vw - CARD_W - 12);
  if (r.left + r.width + GAP + CARD_W < vw - 8) return { top: midY, left: r.left + r.width + GAP };
  if (r.left - GAP - CARD_W > 8) return { top: midY, left: r.left - GAP - CARD_W };
  if (r.top + r.height + GAP + cardH < vh - 8) return { top: r.top + r.height + GAP, left: midX };
  if (r.top - GAP - cardH > 8) return { top: r.top - GAP - cardH, left: midX };
  // Target fills the screen: sit inside it, top right.
  return { top: r.top + 16, left: clamp(r.left + r.width - CARD_W - 16, 12, vw - CARD_W - 12) };
}

export function Tour({ api, onClose }: { api: TourApi; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'tour' | 'run'>('tour');
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(200);
  const card = useRef<HTMLDivElement>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const stop = STOPS[i];
  const last = i === STOPS.length - 1;

  useEffect(() => stop.before?.(apiRef.current), [i]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the target as panels settle, animate and resize.
  useEffect(() => {
    if (phase !== 'tour') return;
    const read = () => {
      const el = stop.target ? document.querySelector(stop.target) : null;
      const b = el?.getBoundingClientRect();
      setRect((old) => {
        if (!b) return null;
        const n = { top: b.top - PAD, left: b.left - PAD, width: b.width + PAD * 2, height: b.height + PAD * 2 };
        return old && Math.abs(old.top - n.top) + Math.abs(old.left - n.left) + Math.abs(old.width - n.width) + Math.abs(old.height - n.height) < 1 ? old : n;
      });
    };
    read();
    const t = setInterval(read, 120);
    return () => clearInterval(t);
  }, [i, phase, stop.target]);

  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight);
  });

  const next = () => {
    if (last) {
      setPhase('run');
      apiRef.current.run();
    } else setI(i + 1);
  };
  const prev = () => i > 0 && setI(i - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if (phase === 'tour' && (e.key === 'ArrowRight' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        next();
      } else if (phase === 'tour' && e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        prev();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => card.current?.querySelector<HTMLButtonElement>('.tour-next')?.focus(), [i, phase]);

  if (phase === 'run') {
    const done = !api.playing && api.step === api.stepCount - 1;
    // Sit at the bottom of the diagram, clear of the boxes Follow step zooms to.
    const c = document.querySelector('.canvas')?.getBoundingClientRect();
    const style = c ? { left: c.left + c.width / 2, top: c.bottom - 12 } : undefined;
    return (
      <div className="tour-run" role="status" aria-live="polite" ref={card} style={style}>
        <div className="tour-run-head">
          <span className="tour-badge">Tour</span>
          {done ? (
            <strong>That’s a whole posting.</strong>
          ) : (
            <span>
              Watching <strong>{api.processName}</strong>
            </span>
          )}
        </div>
        <div className="tour-run-step">
          {done
            ? 'Click any step to look at it again, pick another process, or load your own extension. Enjoy exploring!'
            : api.step < 0
              ? 'Starting…'
              : `Step ${api.step + 1} of ${api.stepCount}: ${api.stepTitle}`}
        </div>
        <div className="tour-progress">
          <div style={{ width: `${((api.step + 1) / api.stepCount) * 100}%` }} />
        </div>
        <div className="tour-actions">
          {!done && <button onClick={api.togglePlay}>{api.playing ? '❚❚ Pause' : '▶ Resume'}</button>}
          <button className="primary tour-next" onClick={onClose}>
            {done ? 'Finish tour' : 'End tour'}
          </button>
        </div>
      </div>
    );
  }

  const pos = place(rect, cardH);
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Clicks outside the card are swallowed so the tour stays in control of the page. */}
      <div className="tour-block" />
      {rect ? (
        <div className="tour-hole" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-card" ref={card} style={{ top: pos.top, left: pos.left, width: CARD_W }} key={i}>
        <div className="tour-count">
          {i + 1} of {STOPS.length}
        </div>
        <h3 id="tour-title">{stop.title}</h3>
        <p>{stop.body}</p>
        <div className="tour-dots" aria-hidden="true">
          {STOPS.map((_, k) => (
            <span key={k} className={k === i ? 'on' : k < i ? 'done' : ''} />
          ))}
        </div>
        <div className="tour-actions">
          <button className="link tour-skip" onClick={onClose}>
            Skip tour
          </button>
          <span className="spacer" />
          {i > 0 && <button onClick={prev}>Back</button>}
          <button className="primary tour-next" onClick={next}>
            {i === 0 ? 'Start' : last ? '▶ Run it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
