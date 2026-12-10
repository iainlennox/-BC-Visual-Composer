import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { BCObject, Op } from '../model';
import type { NodeState } from '../state';
import type { Emphasis } from './FlowCanvas';
import { OpBadge } from './OpBadge';

const KIND_SHORT = { table: 'TAB', codeunit: 'CU', report: 'REP', page: 'PAG' } as const;

export type BCNodeData = {
  obj: BCObject;
  state: NodeState;
  ops: Op[];
  activeOps: Op[];
  selected: boolean;
  conditional: boolean;
  emphasis: Emphasis;
};

export type BCFlowNode = Node<BCNodeData, 'bc'>;

export function BCNode({ data }: NodeProps<BCFlowNode>) {
  const { obj, state, ops, activeOps, selected, conditional, emphasis } = data;
  const shown = state === 'active' ? activeOps : ops;
  return (
    <div className={`bc-node cat-${obj.category} st-${state} fx-${emphasis} ${selected ? 'is-selected' : ''} ${conditional && state === 'active' ? 'is-conditional' : ''} ${obj.ext ? 'is-ext' : ''} ${obj.unmodelled ? 'is-unmodelled' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className="bc-node-top">
        <span className="bc-node-kind">
          {obj.ext && <span className="ext-tag">EXT</span>} {KIND_SHORT[obj.kind]} {obj.id || ''}
        </span>
        <span className="bc-node-ops">
          {shown.map((o) => (
            <OpBadge key={o} op={o} />
          ))}
        </span>
      </div>
      <div className="bc-node-name">{obj.name}</div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export type LaneFlowNode = Node<{ label: string }, 'lane'>;

export function LaneNode({ data }: NodeProps<LaneFlowNode>) {
  return <div className="lane-label">{data.label}</div>;
}
