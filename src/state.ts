import type { Op, Process } from './model';

export type NodeState = 'idle' | 'future' | 'active' | 'done';

export interface NodeView {
  state: NodeState;
  /** Ops performed in the current step (for the active highlight). */
  activeOps: Op[];
  /** Ops performed in all steps up to and including the current one (or all steps in overview). */
  ops: Op[];
}

export interface EdgeView {
  id: string;
  from: string;
  to: string;
  label?: string;
  state: NodeState;
}

const OP_ORDER: Op[] = ['C', 'R', 'I', 'M', 'D'];
const sortOps = (s: Set<Op>) => OP_ORDER.filter((o) => s.has(o));

/** step = -1 means overview: show everything the process touches. */
export function deriveView(p: Process, step: number) {
  const overview = step < 0;
  const upto = overview ? p.steps.length - 1 : step;

  const nodes = new Map<string, NodeView>();
  for (const n of p.layout) nodes.set(n.obj, { state: overview ? 'idle' : 'future', activeOps: [], ops: [] });

  const accumulated = new Map<string, Set<Op>>();
  p.steps.forEach((s, i) => {
    if (i > upto) return;
    for (const t of s.touches) {
      if (!accumulated.has(t.obj)) accumulated.set(t.obj, new Set());
      accumulated.get(t.obj)!.add(t.op);
    }
  });

  for (const [key, ops] of accumulated) {
    const v = nodes.get(key);
    if (!v) continue;
    v.ops = sortOps(ops);
    if (!overview) v.state = 'done';
  }

  if (!overview) {
    const cur = p.steps[step];
    const curOps = new Map<string, Set<Op>>();
    for (const t of cur.touches) {
      if (!curOps.has(t.obj)) curOps.set(t.obj, new Set());
      curOps.get(t.obj)!.add(t.op);
    }
    for (const [key, ops] of curOps) {
      const v = nodes.get(key);
      if (!v) continue;
      v.state = 'active';
      v.activeOps = sortOps(ops);
    }
  }

  // Edges: union of all flows across all steps.
  const edges = new Map<string, EdgeView>();
  p.steps.forEach((s, i) => {
    for (const f of s.flows ?? []) {
      const id = `${f.from}>${f.to}`;
      let state: NodeState = 'idle';
      if (!overview) state = i === step ? 'active' : i < step ? 'done' : 'future';
      const existing = edges.get(id);
      if (!existing) {
        edges.set(id, { id, from: f.from, to: f.to, label: f.label, state });
      } else {
        // Same edge used in several steps: active wins, then done, then future.
        const rank = { active: 3, done: 2, idle: 1, future: 0 } as const;
        if (rank[state] > rank[existing.state]) existing.state = state;
        if (!existing.label && f.label) existing.label = f.label;
      }
    }
  });

  const conditional = !overview && !!p.steps[step].condition;
  return { nodes, edges: [...edges.values()], conditional };
}

/** Steps (index + ops) that touch a given object. */
export function stepsTouching(p: Process, key: string) {
  return p.steps
    .map((s, i) => ({ i, title: s.title, touches: s.touches.filter((t) => t.obj === key) }))
    .filter((x) => x.touches.length > 0);
}
