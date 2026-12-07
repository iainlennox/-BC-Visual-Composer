import { useMemo } from 'react';
import { Background, Controls, MarkerType, ReactFlow, type Edge } from '@xyflow/react';
import type { Process } from '../model';
import { obj } from '../data/catalog';
import { deriveView } from '../state';
import { BCNode, LaneNode, type BCFlowNode, type LaneFlowNode } from './BCNode';

const LANE_W = 320;
const ROW_H = 60;
const nodeTypes = { bc: BCNode, lane: LaneNode };

const EDGE_COLOR = { active: '#38bdf8', done: '#64748b', idle: '#475569', future: '#2a3446' } as const;

interface Props {
  process: Process;
  step: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
}

export function FlowCanvas({ process, step, selected, onSelect }: Props) {
  const view = useMemo(() => deriveView(process, step), [process, step]);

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
        data: { obj: obj(n.obj), state: v.state, ops: v.ops, activeOps: v.activeOps, selected: selected === n.obj, conditional: view.conditional },
      };
    });
    return [...lanes, ...bc];
  }, [process, view, selected]);

  const edges: Edge[] = useMemo(
    () =>
      view.edges.map((e) => ({
        id: e.id,
        source: e.from,
        target: e.to,
        label: e.state === 'active' || e.state === 'idle' ? e.label : undefined,
        animated: e.state === 'active',
        type: 'smoothstep',
        className: `edge-${e.state}`,
        style: {
          stroke: e.state === 'active' && view.conditional ? '#f59e0b' : EDGE_COLOR[e.state],
          strokeWidth: e.state === 'active' ? 2.2 : 1.3,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_COLOR[e.state], width: 16, height: 16 },
        zIndex: e.state === 'active' ? 10 : 0,
      })),
    [view],
  );

  return (
    <ReactFlow
      key={process.id}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.08 }}
      minZoom={0.2}
      nodesConnectable={false}
      onNodeClick={(_, n) => n.type === 'bc' && onSelect(n.id === selected ? null : n.id)}
      onPaneClick={() => onSelect(null)}
      proOptions={{ hideAttribution: true }}
      colorMode="dark"
    >
      <Background color="#1e293b" gap={24} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
