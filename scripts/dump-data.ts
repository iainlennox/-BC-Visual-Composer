// Prints the catalog and every event reference used by processes as JSON (consumed by scripts/learn_sync.py).
import { CATALOG } from '../src/data/catalog';
import { PROCESSES } from '../src/data/processes';

const events = PROCESSES.flatMap((p) =>
  p.steps.flatMap((s, i) => (s.events ?? []).map((e) => ({ process: p.id, step: i + 1, event: e }))),
);
console.log(JSON.stringify({ catalog: Object.values(CATALOG), events }, null, 1));
