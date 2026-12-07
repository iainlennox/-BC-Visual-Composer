import type { Process } from '../model';
import { CATALOG } from './catalog';

/**
 * Consistency checks for process data. Returns human-readable problems; empty means OK.
 * Run with `npm run check`, also runs in the browser console during `npm run dev`.
 */
export function validateProcesses(processes: Process[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();

  for (const p of processes) {
    const at = (m: string) => problems.push(`[${p.id}] ${m}`);
    if (ids.has(p.id)) at('duplicate process id');
    ids.add(p.id);

    const inLayout = new Set<string>();
    for (const n of p.layout) {
      if (!CATALOG[n.obj]) at(`layout: unknown object "${n.obj}"`);
      if (inLayout.has(n.obj)) at(`layout: "${n.obj}" listed twice`);
      inLayout.add(n.obj);
      if (n.lane >= p.lanes.length) at(`layout: "${n.obj}" is in lane ${n.lane} but only ${p.lanes.length} lanes exist`);
    }
    // Overlapping boxes in the same lane (rows closer than 0.9 apart).
    for (const a of p.layout)
      for (const b of p.layout)
        if (a !== b && a.obj < b.obj && a.lane === b.lane && Math.abs(a.row - b.row) < 0.9)
          at(`layout: "${a.obj}" and "${b.obj}" overlap in lane ${a.lane}`);

    const touched = new Set<string>();
    p.steps.forEach((s, i) => {
      const st = (m: string) => at(`step ${i + 1} "${s.title}": ${m}`);
      for (const t of s.touches) {
        touched.add(t.obj);
        if (!CATALOG[t.obj]) st(`unknown object "${t.obj}"`);
        else if (!inLayout.has(t.obj)) st(`touches "${t.obj}" which is not in the layout`);
      }
      for (const f of s.flows ?? [])
        for (const end of [f.from, f.to]) if (!inLayout.has(end)) st(`flow endpoint "${end}" not in layout`);
      for (const r of s.records ?? []) {
        if (!CATALOG[r.obj]) st(`records for unknown object "${r.obj}"`);
        if (!s.touches.some((t) => t.obj === r.obj)) st(`records for "${r.obj}" but the step doesn't touch it`);
      }
    });
    for (const n of p.layout) if (!touched.has(n.obj)) at(`layout: "${n.obj}" is never touched by any step`);

    // Sample G/L entries inserted across the process must balance to zero.
    let balance = 0;
    for (const s of p.steps)
      for (const r of s.records ?? [])
        if (r.obj === 'GLEntry' && r.op === 'I')
          for (const row of r.rows) balance += Number(row.Amount ?? 0);
    if (Math.abs(balance) > 0.001) at(`sample G/L entries do not balance (sum = ${balance})`);
  }
  return problems;
}
