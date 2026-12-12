import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLANNED, PROCESSES } from './data/processes';
import type { Process } from './model';
import { ExtensionPanel } from './components/ExtensionPanel';
import { SequenceView, hasSequence, sequenceFor } from './components/SequenceView';
import type { Nav } from './components/StepPanel';
import { Splitter } from './components/Splitter';
import { Legend } from './components/Legend';
import { GlobalSearch } from './components/GlobalSearch';
import { ShortcutHelp } from './components/ShortcutHelp';
import { Logo, WELCOME_KEY, Welcome } from './components/Welcome';
import { VERSION, VSIX_URL, resetApp } from './version';
import { Tour, type TourApi } from './components/Tour';
import { SourceContext, SourceViewer } from './components/SourceViewer';
import { isLocalPath, localInfo, sourceReqFor, type SourceRequest } from './data/source';
import { inVSCode, onHostMessage, openInEditor, postToHost } from './host';

/** The process the welcome tour plays. */
const TOUR_PROCESS = 'sales-order-post';
import type { CSSProperties } from 'react';
import { buildExtensions, procedureAt, walkProcessId, type WalkRequest } from './ext/build';
import { WalkContext } from './walk';
import { addSources, loadOverlayPref, loadStored, save, saveOverlayPref, toLoaded } from './ext/store';
import { loadFromGitHub, type GitHubLoad, type GitHubOrigin, type RepoTarget } from './ext/github';
import { groupByApp, readDataTransfer, type ExtensionSource, type RawFile } from './ext/load';
import { validateProcesses } from './data/validate';
import { FlowCanvas, type FocusMode } from './components/FlowCanvas';
import { ProcessList } from './components/ProcessList';
import { StepPanel } from './components/StepPanel';
import { NodeDetail } from './components/NodeDetail';
import { LEARN_GENERATED } from './data/learn';
import { CATALOG, objectTitle } from './data/catalog';

// three.js is large: load the 3D view only when someone opens it.
const Graph3D = lazy(() => import('./components/Graph3D'));

const PLAY_MS = 3000;
/** Below this width the layout goes compact (see `compact` in App). */
const COMPACT_W = 1100;
const FOCUS_KEY = 'bcvc.focus';
const FOCUS_CYCLE: FocusMode[] = ['hide', 'fade', 'off'];
const ROW_MS = 1400;
const SPEED_KEY = 'bcvc.speed';
const SPEEDS = [0.5, 1, 2];
const readSpeed = () => {
  const v = Number(localStorage.getItem(SPEED_KEY));
  return SPEEDS.includes(v) ? v : 1;
};
// Panel sizes (px) and which panels are open. Remembered between visits.
const LAYOUT_KEY = 'bcvc.layout';
interface PanelLayout {
  side: number;
  sideOpen: boolean;
  /** null = automatic: about a third of the window height. */
  steps: number | null;
  stepsOpen: boolean;
  list: number;
  listOpen: boolean;
  detail: number;
  /** Source viewer docked beside the diagram instead of a pop-up. */
  sourceDocked: boolean;
  /** Docked source width; null = automatic: half the window. */
  source: number | null;
  /** Height of the details panel when it sits under the docked source; null = automatic. */
  dockDetail: number | null;
}
const DEFAULT_LAYOUT: PanelLayout = { side: 250, sideOpen: true, steps: null, stepsOpen: true, list: 290, listOpen: true, detail: 380, sourceDocked: false, source: null, dockDetail: null };
/** Step panel height when the user hasn't set one: 35% of the window, 200–330 px, so laptops keep a usable diagram. */
const autoSteps = (winH: number) => Math.round(Math.min(330, Math.max(200, winH * 0.35)));
const readLayout = (): PanelLayout => {
  try {
    const saved = { ...DEFAULT_LAYOUT, ...JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}') };
    // 330 was the old fixed default, saved without the user choosing it: treat it as automatic.
    if (saved.steps === 330) saved.steps = null;
    return saved;
  } catch {
    return DEFAULT_LAYOUT;
  }
};
// The view is remembered separately for extension walkthroughs (which have a sequence diagram,
// and open in it by default) and for standard processes (diagram by default).
type View = 'diagram' | 'sequence' | '3d';
type ViewKind = 'ext' | 'std';
const VIEW_KEY: Record<ViewKind, string> = { ext: 'bcvc.view.ext', std: 'bcvc.view.std' };
const readView = (kind: ViewKind): View => {
  // Before the split there was one setting, 'bcvc.view': it carries over to both.
  const v = localStorage.getItem(VIEW_KEY[kind]) ?? localStorage.getItem('bcvc.view');
  if (kind === 'ext') return v === 'diagram' || v === '3d' ? v : 'sequence';
  return v === '3d' ? '3d' : 'diagram';
};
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

/** The app's name from its app.json, or the folder's when that can't be read (e.g. half-typed in the editor). */
function manifestName(g: ExtensionSource): string {
  try {
    return (g.manifest && JSON.parse(g.manifest).name) || g.name;
  } catch {
    return g.name;
  }
}

export default function App() {
  // Extensions the user loaded into this browser. Built into extra processes + overlays on the standard ones.
  const [store, setStore] = useState(loadStored);
  const [overlays, setOverlays] = useState(loadOverlayPref);
  const [extError, setExtError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // In VS Code: the extensions in the open workspace, read by the extension host (never saved here).
  const [workspace, setWorkspace] = useState<ExtensionSource[]>([]);
  // A workspace extension replaces a saved copy of the same app.
  const sources = useMemo(() => (workspace.length ? addSources(store.sources, workspace) : store.sources), [store, workspace]);
  const loaded = useMemo(() => toLoaded(sources), [sources]);
  // Walkthroughs started from a procedure ("Walk through from here"), kept until the page reloads.
  const [walks, setWalks] = useState<WalkRequest[]>([]);
  const built = useMemo(() => {
    const r = buildExtensions(PROCESSES, loaded, overlays, walks);
    if (import.meta.env.DEV && sources.length) {
      const problems = validateProcesses(r.processes);
      if (problems.length) console.error('Extension process problems:\n' + problems.join('\n'));
    }
    return r;
  }, [loaded, overlays, walks]);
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
  const [views, setViews] = useState<Record<ViewKind, View>>(() => ({ ext: readView('ext'), std: readView('std') }));
  const [panels, setPanels] = useState(readLayout);
  useEffect(() => localStorage.setItem(LAYOUT_KEY, JSON.stringify(panels)), [panels]);
  const setPanel = <K extends keyof PanelLayout>(k: K, v: PanelLayout[K]) => setPanels((p) => ({ ...p, [k]: v }));
  // Keep room for the diagram (and the step text) whatever the other panels are set to.
  const [winW, setWinW] = useState(window.innerWidth);
  const [winH, setWinH] = useState(window.innerHeight);
  useEffect(() => {
    const onResize = () => {
      setWinW(window.innerWidth);
      setWinH(window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const MIN_MAIN = 420;
  // Narrow (a VS Code panel beside the code, a laptop, a tablet): the sidebar and the details slide over the
  // diagram instead of taking columns of their own, so the diagram keeps the width.
  const compact = winW < COMPACT_W;
  const [sideOverlay, setSideOverlay] = useState(false);
  useEffect(() => {
    if (!compact) setSideOverlay(false);
  }, [compact]);
  // When the extension host last sent the workspace (shown in VS Code instead of the load buttons).
  const [workspaceAt, setWorkspaceAt] = useState<Date | null>(null);
  const [speed, setSpeed] = useState(readSpeed);
  useEffect(() => localStorage.setItem(SPEED_KEY, String(speed)), [speed]);
  /** In the sequence view: the current row (one call), or -1 before the first. */
  const [row, setRow] = useState(-1);

  const process = processes.find((p) => p.id === procId) ?? processes[0];
  const viewKind: ViewKind = hasSequence(process) ? 'ext' : 'std';
  const view = views[viewKind];
  const setView = (v: View) => {
    setViews((cur) => ({ ...cur, [viewKind]: v }));
    localStorage.setItem(VIEW_KEY[viewKind], v);
  };
  const last = process.steps.length - 1;
  useEffect(() => {
    if (process.id !== procId) setProcId(process.id);
    if (step > last) setStep(last);
    if (selected && !process.layout.some((n) => n.obj === selected)) setSelected(null);
  }, [process, procId, step, last, selected]);

  // First-visit hint next to Play: gone once dismissed or once the user starts stepping.
  const [hint, setHint] = useState(() => localStorage.getItem('bcvc.hintDone') !== '1');
  const dismissHint = () => {
    setHint(false);
    localStorage.setItem('bcvc.hintDone', '1');
  };
  const firstStep = useRef(`${procId}/${step}`);
  useEffect(() => {
    if (hint && `${procId}/${step}` !== firstStep.current) dismissHint();
  }, [procId, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showKeys, setShowKeys] = useState(false);
  // Splash on the first visit; reopened from the logo.
  // Not in VS Code: the panel opens on the user's own code, and the splash would cover it.
  const [welcome, setWelcome] = useState(() => !inVSCode && localStorage.getItem(WELCOME_KEY) !== '1');
  const closeWelcome = () => {
    setWelcome(false);
    localStorage.setItem(WELCOME_KEY, '1');
  };
  const [touring, setTouring] = useState(false);
  const [sourceReq, setSourceReq] = useState<SourceRequest | null>(null);
  /** Show source: in VS Code a workspace file opens in the editor, everything else in the in-app viewer. */
  const openSource = useCallback((req: SourceRequest) => {
    const ws = inVSCode && isLocalPath(req.path) ? localInfo(req.path).workspacePath : undefined;
    if (ws !== undefined) openInEditor(ws, req.line);
    else setSourceReq(req);
  }, []);
  const sourceOpenRef = useRef(false);
  // Docked, the viewer sits beside the diagram, so the app's shortcuts keep working.
  sourceOpenRef.current = sourceReq !== null && !(panels.sourceDocked && winW >= COMPACT_W);
  // Docked, the code follows the diagram: picking another box shows that object's source.
  const sourceDockedRef = useRef(false);
  sourceDockedRef.current = panels.sourceDocked;
  useEffect(() => {
    const o = selected ? CATALOG[selected] : undefined;
    if (!o || !sourceDockedRef.current) return;
    const r = sourceReqFor(o, objectTitle(o));
    if (r) setSourceReq((cur) => (cur && cur.path !== r.path ? r : cur));
  }, [selected]);
  // The tour's demo run: its caption sits at the bottom of the diagram.
  const [tourRunning, setTourRunning] = useState(false);
  const startTour = () => {
    closeWelcome();
    dismissHint();
    setSelected(null);
    setTouring(true);
  };
  const welcomeRef = useRef(welcome);
  welcomeRef.current = welcome;
  const searchRef = useRef<HTMLInputElement>(null);

  const pick = (id: string, at = -1) => {
    setProcId(id);
    setStep(at);
    setSelected(null);
    setPlaying(false);
  };

  /** Returns true once something was loaded; problems are shown in the extension panel. */
  const loadFiles = async (read: () => Promise<RawFile[]>, origin?: (g: ExtensionSource) => GitHubOrigin): Promise<boolean> => {
    setExtError(null);
    try {
      let groups = groupByApp(await read());
      if (!groups.length) {
        setExtError('No AL source found. Pick the extension folder (with app.json and .al files) or a zip of it. A compiled .app only works if it was built with source included.');
        return false;
      }
      if (origin) groups = groups.map((g) => ({ ...g, github: origin(g) }));
      const stored = addSources(store.sources, groups);
      const persisted = save(stored);
      setStore({ sources: stored, persisted });
      const next = buildExtensions(PROCESSES, toLoaded(workspace.length ? addSources(stored, workspace) : stored), overlays);
      const name = manifestName(groups[0]);
      const map = next.processes.find((p) => p.area === 'Extensions' && p.group === name && p.id.endsWith('-map'));
      if (map) pick(map.id);
      else setExtError(`Loaded ${name}, but found no event subscribers or triggers with code in it, so there is nothing to walk through.`);
      return true;
    } catch (e) {
      setExtError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  /** Read an extension from a GitHub repository (public, or private with a token) into this browser. */
  const loadGitHub = (target: RepoTarget, token: string, onProgress: (done: number, total: number) => void) => {
    let got: GitHubLoad | null = null;
    return loadFiles(
      async () => {
        got = await loadFromGitHub(target, token, onProgress);
        return got.files;
      },
      (g) => ({ owner: got!.owner, repo: got!.repo, ref: got!.ref, commit: got!.commit, root: g.root ?? '', private: got!.private }),
    );
  };

  /** Open a walkthrough from the procedure at a line of an extension's file. Returns why not, if it can't. */
  const walkFrom = (slug: string, file: string, line: number): string | null => {
    const ext = loaded.find((l) => l.slug === slug);
    const at = ext && procedureAt(ext.parsed, file, line);
    if (!ext || !at) return 'Put the cursor inside a procedure or trigger.';
    if (!/^(table|tableextension|codeunit|page|pageextension|report|reportextension)$/.test(at.o.kind))
      return `${at.o.name} is ${/^[aeiou]/i.test(at.o.kind) ? 'an' : 'a'} ${at.o.kind}: only tables, codeunits, pages and reports can be walked through.`;
    const id = walkProcessId(slug, at.o, at.p);
    // Keyed by the declaration's line, so asking again from elsewhere in the procedure adds nothing.
    setWalks((w) => (w.some((x) => x.slug === slug && x.file === file && x.line === at.p.line) ? w : [...w, { slug, file, line: at.p.line }]));
    pick(id);
    return null;
  };

  const removeExtension = (slug: string) => {
    const i = loaded.findIndex((l) => l.slug === slug);
    const gone = sources[i];
    if (!gone || gone.workspace !== undefined) return; // the workspace's own extensions come and go with it
    const stored = store.sources.filter((s) => s !== gone);
    setStore({ sources: stored, persisted: save(stored) });
  };

  // In VS Code: "Walk through from here" in the editor. The path is as the extension host sent it.
  const walkRef = useRef((path: string, line: number) => {});
  const pendingWalk = useRef<{ path: string; line: number } | null>(null);
  walkRef.current = (path, line) => {
    // Opening the panel from the command sends the files and this together: wait until they're built.
    if (!loaded.some((l) => l.workspace !== undefined)) {
      pendingWalk.current = { path, line };
      return;
    }
    pendingWalk.current = null;
    // The workspace extension whose folder holds the file (the deepest one, for nested apps).
    const ext = loaded
      .filter((l) => l.workspace !== undefined && (l.workspace === '' || path.startsWith(`${l.workspace}/`)))
      .sort((a, b) => b.workspace!.length - a.workspace!.length)[0];
    const why = ext ? walkFrom(ext.slug, ext.workspace ? path.slice(ext.workspace.length + 1) : path, line) : 'This file isn’t part of an extension in the workspace (no app.json above it).';
    if (why) postToHost({ type: 'notice', text: why });
  };

  useEffect(() => {
    const w = pendingWalk.current;
    if (w) walkRef.current(w.path, w.line);
  }, [loaded]);

  // In VS Code: take the workspace's AL from the extension host, now and whenever it changes.
  const shownWorkspace = useRef(false);
  useEffect(() => {
    const off = onHostMessage((msg) => {
      if (msg.type === 'showProcedure') {
        // From the editor: show the calls in order, with the steps under them.
        setViews((v) => ({ ...v, ext: 'sequence' }));
        setPanels((p) => ({ ...p, stepsOpen: true }));
        setSideOverlay(false);
        select(null);
        walkRef.current(msg.path, msg.line);
        return;
      }
      const groups = groupByApp(msg.files).map((g) => ({ ...g, workspace: g.root ?? '' }));
      setWorkspace(groups);
      setWorkspaceAt(new Date());
      if (shownWorkspace.current || !groups.length) return;
      // The first time, open the workspace extension's map, as loading one by hand does.
      shownWorkspace.current = true;
      const next = buildExtensions(PROCESSES, toLoaded(addSources(store.sources, groups)), overlays);
      const name = manifestName(groups[0]);
      const map = next.processes.find((p) => p.area === 'Extensions' && p.group === name && p.id.endsWith('-map'));
      if (map) pick(map.id);
    });
    postToHost({ type: 'ready' });
    return off;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Navigation. In the sequence view, Prev/Next/Play move one call (row) at a time and the step follows
  // the procedure that row belongs to; otherwise they move one step at a time.
  const seqMode = view === 'sequence' && hasSequence(process);
  const found = seqMode ? sequenceFor(process, step) : null;
  const rows = found?.seq.messages ?? [];
  const walkRows = seqMode && !!process.sequence; // whole-process sequence (walkthrough)
  useEffect(() => setRow(-1), [process.id, seqMode]);

  const goStep = (i: number) => {
    setStep(i);
    setRow(walkRows && i >= 0 ? process.sequence!.messages.findIndex((m) => m.step === i) : -1);
  };
  const goRow = (r: number) => {
    setRow(r);
    if (walkRows) setStep(r < 0 ? -1 : rows[r].step);
  };

  const stepLabel = step < 0 ? 'Overview' : `Step ${step + 1} / ${last + 1}`;
  const nav: Nav = walkRows
    ? {
        canPrev: row > -1,
        canNext: row < rows.length - 1,
        prev: () => goRow(row - 1),
        next: () => goRow(row + 1),
        label: row < 0 ? 'Overview' : `Call ${row + 1} / ${rows.length} · ${stepLabel}`,
        unit: 'call',
      }
    : seqMode
      ? {
          // Extension map: walk the calls inside each step, then move on to the next step.
          canPrev: row > -1 || step > -1,
          canNext: row < rows.length - 1 || step < last,
          prev: () => (row > -1 ? setRow(row - 1) : goStep(step - 1)),
          next: () => (row < rows.length - 1 ? setRow(row + 1) : goStep(step + 1)),
          label: row < 0 ? stepLabel : `${stepLabel} · Call ${row + 1} / ${rows.length}`,
          unit: 'call',
        }
      : {
          canPrev: step > -1,
          canNext: step < last,
          prev: () => goStep(step - 1),
          next: () => goStep(step + 1),
          label: stepLabel,
          unit: 'step',
        };
  const navRef = useRef(nav);
  navRef.current = nav;
  const showKeysRef = useRef(false);
  showKeysRef.current = showKeys;

  const togglePlay = useCallback(() => {
    setPlaying((p) => {
      if (!p && !navRef.current.canNext) {
        setStep(-1);
        setRow(-1);
      }
      return !p;
    });
  }, []);

  // Keep #process/step in the URL so a step can be linked to directly.
  useEffect(() => {
    const extra = selected ? `/${selected}${focusEvent ? `/${focusEvent}` : ''}` : '';
    // A full URL, not just '#…': in VS Code a <base> points relative URLs at another origin.
    history.replaceState(null, '', `${location.href.split('#')[0]}#${procId}/${step + 1}${extra}`);
  }, [procId, step, selected, focusEvent]);

  // Auto-advance while playing, at the chosen speed.
  useEffect(() => {
    if (!playing) return;
    if (!navRef.current.canNext) {
      setPlaying(false);
      return;
    }
    const base = navRef.current.unit === 'call' ? ROW_MS : PLAY_MS;
    const t = setTimeout(() => navRef.current.next(), step < 0 && row < 0 ? 600 : base / speed);
    return () => clearTimeout(t);
  }, [playing, step, row, speed, process.id, seqMode]);

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (welcomeRef.current || sourceOpenRef.current || (e.target as HTMLElement).closest('input, textarea, .splitter, .src-viewer')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (e.key === 'ArrowDown' && navRef.current.unit !== 'call') return;
        e.preventDefault();
        setPlaying(false);
        if (navRef.current.canNext) navRef.current.next();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (e.key === 'ArrowUp' && navRef.current.unit !== 'call') return;
        e.preventDefault();
        setPlaying(false);
        if (navRef.current.canPrev) navRef.current.prev();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'Escape') {
        if (showKeysRef.current) setShowKeys(false);
        else setSelected(null);
      } else if (e.key === '?') {
        setShowKeys((v) => !v);
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey)
        setFocus((f) => FOCUS_CYCLE[(FOCUS_CYCLE.indexOf(f) + 1) % FOCUS_CYCLE.length]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  // The docked source panel: half the window unless resized, always leaving the diagram some room.
  const docked = sourceReq !== null && panels.sourceDocked && !compact;
  // The middle column must fit the step list (it shrinks to 180px) beside the step text (300px).
  const mainNeed = Math.max(MIN_MAIN, (panels.listOpen ? 180 : 40) + 300) + 20;
  const SOURCE_MIN = 320;
  // Docked, the details panel moves under the source, so only the sidebar may need to give way (on screen only, not saved).
  let sideW = panels.side;
  const detailW = panels.detail;
  if (docked) {
    const short = SOURCE_MIN + mainNeed + (panels.sideOpen ? sideW : 26) - winW;
    if (short > 0 && panels.sideOpen) sideW -= Math.min(short, sideW - 180);
  }
  const sourceMax = Math.max(SOURCE_MIN, winW - (panels.sideOpen ? sideW : 26) - (docked ? 0 : selected ? detailW : 0) - mainNeed);
  const sourceW = Math.min(sourceMax, Math.max(SOURCE_MIN, panels.source ?? Math.round(winW / 2)));
  // Under the docked source: the details panel's height (the body is the window less the top and status bars).
  const bodyH = winH - 74;
  const dockDetailMax = Math.max(160, bodyH - 200);
  const dockDetailH = Math.min(dockDetailMax, Math.max(160, panels.dockDetail ?? Math.round(bodyH * 0.45)));
  const sideContent = (
    <ProcessList
      processes={processes}
      planned={PLANNED}
      activeId={process.id}
      onPick={(id: string) => {
        pick(id);
        setSideOverlay(false);
      }}
      extensions={
        <ExtensionPanel
          summaries={built.summaries}
          persisted={store.persisted}
          overlays={overlays}
          onOverlays={setOverlays}
          error={extError}
          onLoad={loadFiles}
          onLoadGitHub={loadGitHub}
          onRemove={removeExtension}
          workspaceAt={inVSCode ? workspaceAt : undefined}
        />
      }
    />
  );
  const nodeDetail = selected && (
    <NodeDetail
      process={process}
      objKey={selected}
      onClose={() => select(null)}
      focusEvent={focusEvent}
      onJump={(i) => {
        setPlaying(false);
        goStep(i);
      }}
    />
  );

  return (
    <SourceContext.Provider value={openSource}>
    <WalkContext.Provider value={walkFrom}>
    <div
      className={`app${compact ? ' is-compact' : ''}${inVSCode ? ' in-vscode' : ''}`}
      style={
        {
          '--side-w': `${sideW}px`,
          '--steps-h': `${panels.steps ?? autoSteps(winH)}px`,
          '--list-w': `${panels.list}px`,
          '--detail-w': `${detailW}px`,
          '--source-w': `${sourceW}px`,
          '--dock-detail-h': `${dockDetailH}px`,
        } as CSSProperties
      }
      onDragOver={(e) => {
        // In VS Code the workspace is the source: nothing to drop.
        if (inVSCode || ![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget || !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        if (inVSCode || ![...e.dataTransfer.types].includes('Files')) return;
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
        <button className="brand" onClick={() => setWelcome(true)} title="About BC Visual Composer">
          <Logo size={22} /> <span className="brand-name">BC Visual Composer</span>
        </button>
        <div className="crumb">
          <span className="crumb-area">{process.area} / </span>
          <strong>{process.name}</strong>
        </div>
        <GlobalSearch
          ref={searchRef}
          processes={processes}
          onGo={(id, at, objKey) => {
            pick(id, at);
            if (objKey) setSelected(objKey);
          }}
        />
        {!inVSCode && (
        <button
          className="reset-btn"
          title="Forget everything this browser remembers and start fresh"
          onClick={() => {
            const n = store.sources.length;
            const ext = n ? `\n\nThis also removes the ${n} extension${n === 1 ? '' : 's'} you loaded.` : '';
            if (confirm(`Start fresh? Panel sizes, settings and where you were are cleared, and the welcome screen shows again.${ext}`)) resetApp();
          }}
        >
          ↺ Reset
        </button>
        )}
        <button className="keys-btn" onClick={() => setShowKeys(true)} title="Keyboard shortcuts (?)">
          ?
        </button>
      </header>
      {showKeys && <ShortcutHelp onClose={() => setShowKeys(false)} />}
      {welcome && <Welcome onClose={closeWelcome} onTour={startTour} />}
      {touring && (
        <Tour
          onClose={() => {
            setTouring(false);
            setTourRunning(false);
          }}
          api={{
            show: (at) => {
              setPanels((p) => ({ ...p, sideOpen: true, stepsOpen: true, listOpen: true }));
              if (procId !== TOUR_PROCESS || step !== at) pick(TOUR_PROCESS, at);
            },
            run: () => {
              setTourRunning(true);
              pick(TOUR_PROCESS, -1);
              setPlaying(true);
            },
            togglePlay,
            playing,
            step,
            stepCount: process.steps.length,
            stepTitle: process.steps[step]?.title ?? '',
            processName: process.name,
          } satisfies TourApi}
        />
      )}

      <div className="body">
        {compact ? (
          <>
            <button className="side-rail" onClick={() => setSideOverlay(true)} title="Show the processes and your extensions">
              <span>›</span>
              <span className="side-rail-label">Processes</span>
            </button>
            {sideOverlay && (
              <>
                <div className="overlay-backdrop" onClick={() => setSideOverlay(false)} />
                <div className="side side-overlay">{sideContent}</div>
              </>
            )}
          </>
        ) : panels.sideOpen ? (
        <>
        <div className="side">{sideContent}</div>
        <Splitter
          dir="col"
          label="the sidebar"
          value={sideW}
          min={180}
          max={Math.max(180, Math.min(520, winW - (selected ? detailW : 0) - (docked ? sourceW : 0) - MIN_MAIN))}
          sign={1}
          onChange={(v) => setPanel('side', v)}
          onToggle={() => setPanel('sideOpen', false)}
          icon="‹"
        />
        </>
        ) : (
          <button className="side-rail" onClick={() => setPanel('sideOpen', true)} title="Show the sidebar (processes and your extensions)">
            <span>›</span>
            <span className="side-rail-label">Processes</span>
          </button>
        )}

        <main className="main">
          <div className="canvas">
            <div className="view-toggle" role="group" aria-label="View">
              {hasSequence(process) && (
                <button className={view === 'sequence' ? 'on' : ''} onClick={() => setView('sequence')} title="Calls in the order they happen, top to bottom">
                  Sequence
                </button>
              )}
              <button
                className={view === 'diagram' ? 'on' : ''}
                onClick={() => setView('diagram')}
                title="Which objects are involved and how they connect"
              >
                Diagram
              </button>
              <button className={view === '3d' ? 'on' : ''} onClick={() => setView('3d')} title="The same objects and connections in 3D: turn, zoom and fly around them">
                3D
              </button>
            </div>
            {view === '3d' ? (
              <Suspense fallback={<div className="graph3d-loading">Loading the 3D view…</div>}>
                <Graph3D process={process} step={step} selected={selected} onSelect={select} focus={focus} onFocusChange={setFocus} />
              </Suspense>
            ) : hasSequence(process) && view === 'sequence' ? (
              <SequenceView
                process={process}
                step={step}
                row={row}
                selected={selected}
                onSelect={select}
                onRow={(i) => {
                  setPlaying(false);
                  goRow(i);
                }}
              />
            ) : (
              <FlowCanvas process={process} step={step} selected={selected} onSelect={select} focus={focus} onFocusChange={setFocus} reserveBottom={tourRunning ? 140 : 0} />
            )}
            <Legend raised={hasSequence(process) && view === 'sequence'} />
          </div>
          <Splitter
            dir="row"
            label="the step panel"
            value={panels.steps ?? autoSteps(winH)}
            min={140}
            max={Math.max(200, winH - 260)}
            sign={-1}
            collapsed={!panels.stepsOpen}
            onChange={(v) => setPanel('steps', v)}
            onToggle={() => setPanel('stepsOpen', !panels.stepsOpen)}
            icon={panels.stepsOpen ? '▾' : '▴'}
          />
          <StepPanel
            hint={hint && !welcome && !touring}
            onDismissHint={dismissHint}
            collapsed={!panels.stepsOpen}
            listOpen={panels.listOpen}
            onToggleList={() => setPanel('listOpen', !panels.listOpen)}
            listSplitter={
              <Splitter
                dir="col"
                label="the step list"
                value={panels.list}
                min={180}
                max={Math.max(180, Math.min(560, winW - (panels.sideOpen ? sideW : 26) - (selected ? detailW : 0) - (docked ? sourceW : 0) - 380))}
                sign={1}
                onChange={(v) => setPanel('list', v)}
                onToggle={() => setPanel('listOpen', false)}
                icon="‹"
              />
            }
            process={process}
            step={step}
            playing={playing}
            onStep={(i) => {
              setPlaying(false);
              goStep(i);
            }}
            nav={nav}
            speed={speed}
            onSpeed={setSpeed}
            onTogglePlay={togglePlay}
            onSelectObj={select}
            onOpenEvent={(key, ev) => {
              setSelected(key);
              setFocusEvent(ev);
            }}
            onOpenProcess={pick}
          />
        </main>

        {compact && selected && <div className="detail-overlay">{nodeDetail}</div>}
        {!compact && selected && !docked && (
          <Splitter
            dir="col"
            label="the details panel"
            value={detailW}
            min={280}
            max={Math.max(280, Math.min(760, winW - (panels.sideOpen ? sideW : 26) - MIN_MAIN))}
            sign={-1}
            onChange={(v) => setPanel('detail', v)}
            onToggle={() => select(null)}
            icon="›"
          />
        )}
        {!compact && !docked && nodeDetail}
        {docked && (
          <Splitter
            dir="col"
            label="the source panel"
            value={sourceW}
            min={SOURCE_MIN}
            max={sourceMax}
            sign={-1}
            onChange={(v) => setPanel('source', v)}
            onToggle={() => setSourceReq(null)}
            icon="›"
          />
        )}
        {/* Docked: one column, the source on top and the details under it. The wrapper stays put when
            undocked (display: contents) so the viewer keeps its place in the file. */}
        <div className={docked ? 'dock-col' : 'dock-none'}>
          {sourceReq && (
            <SourceViewer
              req={sourceReq}
              docked={docked}
              canDock={!compact}
              onDock={(d) => setPanel('sourceDocked', d)}
              onClose={() => setSourceReq(null)}
            />
          )}
          {docked && selected && (
            <Splitter
              dir="row"
              label="the details panel"
              value={dockDetailH}
              min={160}
              max={dockDetailMax}
              sign={-1}
              onChange={(v) => setPanel('dockDetail', v)}
              onToggle={() => select(null)}
              icon="▾"
            />
          )}
          {docked && nodeDetail}
        </div>
      </div>

      {!inVSCode && (
      <footer className="statusbar">
        <span className="version">v{VERSION}</span>
        <span><span className="dot" /> Static model</span>
        {store.sources.length > 0 && (
          <span title="Loaded from your files. Kept only in this browser; nothing is uploaded.">
            {store.sources.length} extension{store.sources.length === 1 ? '' : 's'} loaded locally
          </span>
        )}
        <span>Objects &amp; events verified against Microsoft Learn ({LEARN_GENERATED})</span>
        <span className="right">{process.steps.length} steps · {process.layout.length} objects</span>
        <span>
          <a href={VSIX_URL} download title="The BC Visual Composer extension for VS Code (.vsix). Install it from the Extensions view: … > Install from VSIX…">Get it for VS Code</a>
        </span>
        <span className="credit">
          Created by Iain Lennox ·{' '}
          <a href="https://notes.lennoxfamily.net" target="_blank" rel="noopener noreferrer">notes.lennoxfamily.net</a>
        </span>
      </footer>
      )}
    </div>
    </WalkContext.Provider>
    </SourceContext.Provider>
  );
}
