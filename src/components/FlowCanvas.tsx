import { useMemo } from 'react';
import { Background, Controls, MarkerType, ReactFlow } from '@xyflow/react';
import { FlowEdge, type FlowEdgeType } from './FlowEdge';
import type { Process } from '../model';
import { obj } from '../data/catalog';
import { deriveView } from '../state';
import { BCNode, LaneNode, type BCFlowNode, type LaneFlowNode } from './BCNode';

const LANE_W = 320;
const ROW_H = 60;
const nodeTypes = { bc: BCNode, lane: LaneNode };
const edgeTypes = { flow: FlowEdge };

const EDGE_COLOR = { active: '#38bdf8', done: '#64748b', idle: '#475569', future: '#2a3446' } as const;

/** How strongly to push back elements that are not on the path being followed. */
export type FocusMode = 'off' | 'fade' | 'hide';
/** focus = on the current path; context = used earlier; dim/hidden = not relevant right now. */
export type Emphasis = 'normal' | 'focus' | 'context' | 'dim' | 'hidden';

const FOCUS_OPTIONS: { mode: FocusMode; label: string; title: string }[] = [
  { mode: 'hide', label: 'Hide', title: 'Hide objects not on the path being followed' },
  { mode: 'fade', label: 'Fade', title: 'Fade objects not on the path being followed (hover to peek)' },
  { mode: 'off', label: 'All', title: 'Show every object at full strength' },
];

interface Props {
  process: Process;
  step: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
  focus: FocusMode;
  onFocusChange: (mode: FocusMode) => void;
}

export function FlowCanvas({ process, step, selected, onSelect, focus, onFocusChange }: Props) {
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
    <div className="focus-toggle" role="group" aria-label="Focus mode">
      <span className="focus-label">Focus</span>
      {FOCUS_OPTIONS.map((o) => (
        <button key={o.mode} className={focus === o.mode ? 'on' : ''} title={`${o.title} (F to cycle)`} onClick={() => onFocusChange(o.mode)}>
          {o.label}
        </button>
      ))}
    </div>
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
      colorMode="dark"
    >
      <Background color="#1e293b" gap={24} />
      <Controls showInteractive={false} />
    </ReactFlow>
    </>
  );
}
