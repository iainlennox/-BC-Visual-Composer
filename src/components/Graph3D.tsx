import { useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph3D, { type ForceGraphMethods, type LinkObject, type NodeObject } from 'react-force-graph-3d';
import SpriteText from 'three-spritetext';
import { forceCollide, forceY, forceZ } from 'd3-force-3d';
import { makeCard } from './card3d';
import type { Category, Process } from '../model';
import { obj } from '../data/catalog';
import { FocusToggle, useEmphasis, type Emphasis, type FocusMode } from './FlowCanvas';

// Lanes run left to right, as on the diagram; the connections pull objects together in depth.
const LANE_GAP = 125;
const ROW_GAP = 22;

const CAT_COLOR: Record<Category, string> = {
  ui: '#ec4899',
  setup: '#64748b',
  master: '#14b8a6',
  document: '#3b82f6',
  journal: '#06b6d4',
  logic: '#a855f7',
  posted: '#22c55e',
  ledger: '#f59e0b',
  register: '#eab308',
  custom: '#f472b6',
  other: '#475569',
};

/** How much of an object or flow shows at each emphasis. */
const ALPHA: Record<Emphasis, number> = { normal: 0.95, focus: 1, context: 0.55, dim: 0.14, hidden: 0 };

interface GNode {
  id: string;
  name: string;
  /** e.g. "Codeunit 80" */
  sub: string;
  category: Category;
  /** Lane headings are text only, pinned above their lane. */
  lane?: boolean;
  x?: number;
  y?: number;
  z?: number;
  fx?: number;
  fy?: number;
  fz?: number;
}
interface GLink {
  id: string;
  source: string | GNode;
  target: string | GNode;
  label?: string;
  state: string;
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
const endId = (e: string | GNode) => (typeof e === 'string' ? e : e.id);
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Props {
  process: Process;
  step: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
  focus: FocusMode;
  onFocusChange: (mode: FocusMode) => void;
}

/** The process as a 3D graph you can turn, zoom and fly around: drag to rotate, scroll to zoom, right-drag to pan. */
export default function Graph3D({ process, step, selected, onSelect, focus, onFocusChange }: Props) {
  const { view, nodeEmphasis, edgeEmphasis } = useEmphasis(process, step, selected, focus);
  const fg = useRef<ForceGraphMethods<NodeObject<GNode>, LinkObject<GNode, GLink>> | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const fitted = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The graph itself only changes with the process, so the layout doesn't restart on every step.
  const data = useMemo(() => {
    const mid = (process.lanes.length - 1) / 2;
    const rows = Math.max(...process.layout.map((n) => n.row), 0);
    const laneX = (lane: number) => (lane - mid) * LANE_GAP;
    const nodes: GNode[] = process.layout.map((n) => {
      const o = obj(n.obj);
      return {
        id: n.obj,
        name: o.name,
        sub: `${o.kind[0].toUpperCase() + o.kind.slice(1)}${o.id ? ' ' + o.id : ''}`,
        category: o.category,
        fx: laneX(n.lane),
        // Start from the diagram's rows, spread a little in depth so the forces can use it.
        y: (rows / 2 - n.row) * ROW_GAP,
        z: (((n.row * 7 + n.lane * 13) % 11) - 5) * 7,
      };
    });
    const top = (rows / 2 + 2.5) * ROW_GAP;
    process.lanes.forEach((label, i) =>
      nodes.push({ id: `lane-${i}`, name: label, sub: '', category: 'other', lane: true, fx: laneX(i), fy: top, fz: 0 }),
    );
    const ids = new Set(process.layout.map((n) => n.obj));
    const links: GLink[] = [];
    const seen = new Set<string>();
    for (const s of process.steps)
      for (const f of s.flows ?? []) {
        const id = `${f.from}>${f.to}`;
        if (seen.has(id) || !ids.has(f.from) || !ids.has(f.to)) continue;
        seen.add(id);
        links.push({ id, source: f.from, target: f.to, label: f.label, state: 'idle' });
      }
    return { nodes, links };
  }, [process]);

  // Per-step state for the links (the objects in the graph data stay the same).
  const edgeState = useMemo(() => new Map(view.edges.map((e) => [e.id, e.state])), [view]);

  useEffect(() => {
    fitted.current = false;
    const g = fg.current;
    if (!g) return;
    g.d3Force('link')?.distance(62);
    g.d3Force('charge')?.strength(-60);
    // Keep the cards from overlapping each other.
    g.d3Force('collide', forceCollide(27));
    // A gentle pull to the middle keeps objects with no connections (setup tables) from drifting off.
    g.d3Force('y', forceY(0).strength(0.04));
    g.d3Force('z', forceZ(0).strength(0.04));
    g.d3ReheatSimulation();
    // The graph mounts once its size is known, so set the forces up then too.
  }, [data, size.w > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const emph = (n: GNode): Emphasis => (n.lane ? 'normal' : nodeEmphasis(n.id));
  const linkEmph = (l: GLink): Emphasis => edgeEmphasis(edgeState.get(l.id) ?? 'idle', endId(l.source), endId(l.target));
  const linkActive = (l: GLink) => edgeState.get(l.id) === 'active';

  // Each object is a card like the diagram's boxes; lane headings are floating text.
  const nodeObject = (n: GNode) => {
    if (n.lane) {
      const t = new SpriteText(n.name.toUpperCase(), 6, 'rgba(148, 163, 184, .85)');
      t.fontWeight = '600';
      return t;
    }
    const v = view.nodes.get(n.id)!;
    const e = emph(n);
    const sel = n.id === selected;
    // As on the diagram, objects a later step uses stay faint even with Focus set to All.
    const opacity = sel ? 1 : e === 'normal' && v.state === 'future' ? 0.3 : ALPHA[e];
    return makeCard(
      { obj: obj(n.id), colour: CAT_COLOR[n.category], state: v.state, ops: v.state === 'active' ? v.activeOps : v.ops, selected: sel, conditional: view.conditional },
      opacity,
    );
  };

  // The cards always turn to face the camera, so they stay readable from any angle.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const cam = fg.current?.camera();
      if (cam) for (const n of data.nodes) (n as GNode & { __threeObj?: { quaternion: { copy: (q: unknown) => void } } }).__threeObj?.quaternion.copy(cam.quaternion);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data]);

  const flyTo = (n: GNode) => {
    const g = fg.current;
    if (!g || n.x === undefined) return;
    const dist = 130;
    const len = Math.hypot(n.x, n.y ?? 0, n.z ?? 0) || 1;
    const r = 1 + dist / len;
    g.cameraPosition({ x: n.x * r, y: (n.y ?? 0) * r, z: (n.z ?? 0) * r + 40 }, { x: n.x, y: n.y ?? 0, z: n.z ?? 0 }, 900);
  };

  const fitAll = (ms = 700) => fg.current?.zoomToFit(ms, 16);

  return (
    <div className="graph3d" ref={box}>
      <FocusToggle focus={focus} onFocusChange={onFocusChange}>
        <span className="focus-sep" />
        <button onClick={() => fitAll()} title="Show the whole process">
          Fit
        </button>
      </FocusToggle>
      <div className="graph3d-help">Drag to turn · scroll to zoom · right-drag to pan · click an object for details</div>
      {size.w > 0 && (
        <ForceGraph3D<GNode, GLink>
          ref={fg}
          width={size.w}
          height={size.h}
          graphData={data}
          backgroundColor="#0d1628"
          showNavInfo={false}
          nodeId="id"
          // Sets where arrows and particles stop: about the edge of a card.
          nodeVal={(n) => (n.lane ? 0.001 : 90)}
          nodeVisibility={(n) => n.lane || emph(n) !== 'hidden'}
          nodeLabel={(n) => (n.lane ? '' : `<div class="g3-tip"><b>${esc(n.name)}</b><span>${esc(n.sub)}</span></div>`)}
          nodeThreeObject={nodeObject}
          nodeThreeObjectExtend={false}
          linkVisibility={(l) => linkEmph(l) !== 'hidden'}
          linkColor={(l) => {
            const a = ALPHA[linkEmph(l)];
            if (linkActive(l)) return view.conditional ? rgba('#f59e0b', a) : rgba('#38bdf8', a);
            return rgba(edgeState.get(l.id) === 'done' ? '#94a3b8' : '#64748b', a * 0.8);
          }}
          linkOpacity={1}
          linkWidth={(l) => (linkActive(l) ? 1.4 : 0.35)}
          linkLabel={(l) => (l.label ? `<div class="g3-tip">${esc(l.label)}</div>` : '')}
          linkDirectionalArrowLength={(l) => (linkActive(l) ? 5 : 3.2)}
          linkDirectionalArrowRelPos={0.92}
          linkDirectionalArrowColor={(l) => {
            const a = ALPHA[linkEmph(l)];
            return linkActive(l) ? rgba(view.conditional ? '#f59e0b' : '#38bdf8', a) : rgba('#94a3b8', a * 0.8);
          }}
          linkDirectionalParticles={(l) => (linkActive(l) ? 3 : 0)}
          linkDirectionalParticleWidth={2.2}
          linkDirectionalParticleSpeed={0.008}
          linkDirectionalParticleColor={() => (view.conditional ? '#fbbf24' : '#7dd3fc')}
          enableNodeDrag
          onNodeDragEnd={(n) => {
            // Keep a dragged object where it was put (its lane stays fixed).
            n.fy = n.y;
            n.fz = n.z;
          }}
          onNodeClick={(n) => {
            if (n.lane || emph(n) === 'hidden') return;
            onSelect(n.id === selected ? null : n.id);
            if (n.id !== selected) flyTo(n);
          }}
          onBackgroundClick={() => onSelect(null)}
          cooldownTicks={160}
          onEngineStop={() => {
            if (!fitted.current) {
              fitted.current = true;
              // Open at an angle, so it reads as 3D straight away, then frame the whole process.
              fg.current?.cameraPosition({ x: 260, y: 160, z: 520 }, { x: 0, y: 0, z: 0 }, 0);
              fitAll(700);
            }
          }}
        />
      )}
    </div>
  );
}
