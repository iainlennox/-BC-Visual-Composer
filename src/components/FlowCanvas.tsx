import { lightTheme } from '../host';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Background, Controls, MarkerType, ReactFlow, useReactFlow, useStore } from '@xyflow/react';
import { FlowEdge, type FlowEdgeType } from './FlowEdge';
import type { Process } from '../model';
import { obj } from '../data/catalog';
import { deriveView } from '../state';
import { BCNode, LaneNode, type BCFlowNode, type LaneFlowNode } from './BCNode';

const LANE_W = 320;
const ROW_H = 60;
const nodeTypes = { bc: BCNode, lane: LaneNode };
const edgeTypes = { flow: FlowEdge };

// CSS variables, so a VS Code theme can change them (styles.css).
const EDGE_COLOR = { active: 'var(--edge-active)', done: 'var(--edge-done)', idle: 'var(--edge-idle)', future: 'var(--edge-future)' } as const;

/** How strongly to push back elements that are not on the path being followed. */
export type FocusMode = 'off' | 'fade' | 'hide';
/** focus = on the current path; context = used earlier; dim/hidden = not relevant right now. */
export type Emphasis = 'normal' | 'focus' | 'context' | 'dim' | 'hidden';

const FOCUS_OPTIONS: { mode: FocusMode; label: string; title: string }[] = [
  { mode: 'hide', label: 'Hide', title: 'Hide objects not on the path being followed' },
  { mode: 'fade', label: 'Fade', title: 'Fade objects not on the path being followed (hover to peek)' },
  { mode: 'off', label: 'All', title: 'Show every object at full strength' },
];

/** The Focus buttons (Hide / Fade / All), plus anything a view adds after them. */
export function FocusToggle({ focus, onFocusChange, children }: { focus: FocusMode; onFocusChange: (m: FocusMode) => void; children?: React.ReactNode }) {
  return (
    <div className="focus-toggle" role="group" aria-label="Focus mode">
      <span className="focus-label">Focus</span>
      {FOCUS_OPTIONS.map((o) => (
        <button key={o.mode} className={focus === o.mode ? 'on' : ''} title={`${o.title} (F to cycle)`} onClick={() => onFocusChange(o.mode)}>
          {o.label}
        </button>
      ))}
      {children}
    </div>
  );
}

/**
 * How strongly to show each object and flow at this step: the current path stands out, what was used
 * earlier stays as context, and the rest fades or hides (per the focus mode). Shared by the 2D and 3D views.
 */
export function useEmphasis(process: Process, step: number, selected: string | null, focus: FocusMode) {
  const view = useMemo(() => deriveView(process, step), [process, step]);
  const overview = step < 0;
  const irrelevant: Emphasis = focus === 'hide' ? 'hidden' : 'dim';

  // Objects at either end of a flow that is happening right now belong to the current path,
  // even if the step doesn't list them as touched.
  const onPath = useMemo(() => {
    const s = new Set<string>();
    for (const e of view.edges) if (e.state === 'active') s.add(e.from).add(e.to);
    return s;
  }, [view]);

  // In the overview, objects no step touches or connects are not part of the process path.
  const used = useMemo(() => {
    const s = new Set<string>();
    for (const [k, v] of view.nodes) if (v.ops.length) s.add(k);
    for (const e of view.edges) s.add(e.from).add(e.to);
    return s;
  }, [view]);

  const nodeEmphasis = (key: string): Emphasis => {
    if (focus === 'off') return 'normal';
    if (key === selected) return overview ? 'normal' : 'focus';
    if (overview) return used.has(key) ? 'normal' : irrelevant;
    const st = view.nodes.get(key)!.state;
    if (st === 'active' || onPath.has(key)) return 'focus';
    if (st === 'done') return 'context';
    return irrelevant;
  };

  const edgeEmphasis = (state: string, from: string, to: string): Emphasis => {
    if (focus === 'off') return 'normal';
    if (overview) return used.has(from) && used.has(to) ? 'normal' : irrelevant;
    if (state === 'active') return 'focus';
    if (state === 'done') return 'context';
    return irrelevant;
  };

  return { view, overview, onPath, used, nodeEmphasis, edgeEmphasis };
}

const FOLLOW_KEY = 'bcvc.follow';

/**
 * Keeps the boxes of the current step in view: pans and zooms to them on each step, and back out to
 * the whole process on the overview. Refits (without animating) when the canvas is resized.
 */
function FollowStep({ ids, enabled, stepKey, reserveBottom }: { ids: string[]; enabled: boolean; stepKey: string; reserveBottom: number }) {
  const rf = useReactFlow();
  const width = useStore((s) => s.width);
  const height = useStore((s) => s.height);
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !width || !height) return;
    const first = last.current === null;
    const changed = !first && last.current !== stepKey;
    last.current = stepKey;
    const duration = changed && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 550 : 0;
    // On first show, give React Flow a moment to measure the boxes before fitting to them.
    const t = setTimeout(() => {
      if (reserveBottom) {
        // Something covers the bottom of the canvas (the tour caption): fit the boxes into the space above it.
        // Done by hand: fitView with per-side padding gives up at maxZoom and falls back to the whole diagram.
        const b = rf.getNodesBounds(ids.length ? ids : rf.getNodes());
        const padX = width * (ids.length ? 0.12 : 0.04);
        const top = height * (ids.length ? 0.12 : 0.04) + 16;
        const w = width - padX * 2;
        const h = height - top - reserveBottom - 16;
        const zoom = Math.max(0.1, Math.min(w / b.width, h / b.height, ids.length ? 1.15 : 1.1));
        rf.setViewport({ x: padX + (w - b.width * zoom) / 2 - b.x * zoom, y: top + (h - b.height * zoom) / 2 - b.y * zoom, zoom }, { duration });
      } else if (ids.length) rf.fitView({ nodes: ids.map((id) => ({ id })), duration, padding: 0.35, maxZoom: 1.15 });
      else rf.fitView({ duration, padding: 0.08, maxZoom: 1.1 });
    }, first ? 80 : 0);
    return () => clearTimeout(t);
  }, [stepKey, enabled, width, height, reserveBottom]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

interface Props {
  process: Process;
  step: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
  focus: FocusMode;
  onFocusChange: (mode: FocusMode) => void;
  /** Pixels at the bottom of the canvas to keep boxes out of when following the step. */
  reserveBottom?: number;
}

export function FlowCanvas({ process, step, selected, onSelect, focus, onFocusChange, reserveBottom = 0 }: Props) {
  const { view, onPath, used, nodeEmphasis, edgeEmphasis } = useEmphasis(process, step, selected, focus);
  const [follow, setFollow] = useState(() => localStorage.getItem(FOLLOW_KEY) !== 'off');
  useEffect(() => localStorage.setItem(FOLLOW_KEY, follow ? 'on' : 'off'), [follow]);

  // What to zoom to: the boxes this step touches plus both ends of the flows happening now.
  const followIds = useMemo(() => {
    if (step < 0) return [];
    const s = new Set(onPath);
    for (const [k, v] of view.nodes) if (v.state === 'active') s.add(k);
    return [...s];
  }, [view, onPath, step]);

  const nodes = useMemo(() => {
    const lanes: LaneFlowNode[] = process.lanes.map((label, i) => ({
      id: `lane-${i}`,
      type: 'lane',
      position: { x: i * LANE_W, y: -50 },
      data: { label },
      draggable: false,
      selectable: false,
    }));
    const bc: BCFlowNode[] = process.layout.map((n) => {
      const v = view.nodes.get(n.obj)!;
      return {
        id: n.obj,
        type: 'bc',
        position: { x: n.lane * LANE_W, y: n.row * ROW_H },
        data: { obj: obj(n.obj), state: v.state, ops: v.ops, activeOps: v.activeOps, selected: selected === n.obj, conditional: view.conditional, emphasis: nodeEmphasis(n.obj) },
        selectable: nodeEmphasis(n.obj) !== 'hidden',
        // Boxes sit above every edge (active edges use zIndex 10), so lines never cross their text.
        zIndex: 20,
      };
    });
    return [...lanes, ...bc];
  }, [process, view, selected, focus, onPath, used]);

  const edges: FlowEdgeType[] = useMemo(
    () =>
      view.edges.map((e) => ({
        id: e.id,
        source: e.from,
        target: e.to,
        label: e.state === 'active' || e.state === 'idle' ? e.label : undefined,
        animated: e.state === 'active',
        type: 'flow' as const,
        data: {
          travel: e.state === 'active' && edgeEmphasis(e.state, e.from, e.to) !== 'hidden',
          colour: view.conditional ? '#fbbf24' : '#7dd3fc',
        },
        className: `edge-${e.state} fx-${edgeEmphasis(e.state, e.from, e.to)}`,
        style: {
          stroke: e.state === 'active' && view.conditional ? '#f59e0b' : EDGE_COLOR[e.state],
          strokeWidth: e.state === 'active' ? 2.2 : 1.3,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_COLOR[e.state], width: 16, height: 16 },
        zIndex: e.state === 'active' ? 10 : 0,
      })),
    [view, focus, used],
  );

  return (
    <>
    <FocusToggle focus={focus} onFocusChange={onFocusChange}>
      <span className="focus-sep" />
      <button
        className={follow ? 'on' : ''}
        aria-pressed={follow}
        title={follow ? 'Zooming to each step. Click to keep the view where you put it.' : 'Click to zoom to each step as you go'}
        onClick={() => setFollow(!follow)}
      >
        Follow step
      </button>
    </FocusToggle>
    <ReactFlow
      key={process.id}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      fitView
      fitViewOptions={{ padding: 0.08, maxZoom: 1.1 }}
      minZoom={0.2}
      nodesConnectable={false}
      onNodeClick={(_, n) => n.type === 'bc' && n.selectable !== false && onSelect(n.id === selected ? null : n.id)}
      onPaneClick={() => onSelect(null)}
      proOptions={{ hideAttribution: true }}
      colorMode={lightTheme() ? 'light' : 'dark'}
    >
      <FollowStep ids={followIds} enabled={follow} stepKey={`${process.id}/${step}`} reserveBottom={reserveBottom} />
      <Background gap={24} />
      <Controls showInteractive={false} />
    </ReactFlow>
    </>
  );
}
