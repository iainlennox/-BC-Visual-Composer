// Load an extension's AL source from disk exactly as the browser would, then validate what gets generated.
// Usage: npm run ext-check -- <path to extension folder> [--verbose]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { PROCESSES } from '../src/data/processes';
import { validateProcesses } from '../src/data/validate';
import { groupByApp } from '../src/ext/load';
import { toLoaded } from '../src/ext/store';
import { buildExtensions } from '../src/ext/build';

const root = process.argv[2];
const verbose = process.argv.includes('--verbose');
if (!root) {
  console.error('Usage: npm run ext-check -- <extension folder> [--verbose]');
  process.exit(2);
}
const skip = /^(\.alpackages|\.snapshots|\.git|node_modules|\.vscode)$/;
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? (skip.test(n) ? [] : walk(p)) : [p];
  });
const raw = walk(root)
  .filter((f) => /\.al$/i.test(f) || /app\.json$/i.test(f))
  .map((f) => ({ path: relative(root, f), text: readFileSync(f, 'utf8') }));

const groups = groupByApp(raw);
const result = buildExtensions(PROCESSES, toLoaded(groups.map((g) => ({ name: g.name, manifest: g.manifest, files: g.files }))), true);
for (const s of result.summaries)
  console.log(`${s.name}: ${s.objects} objects, ${s.entries} entry points, hooks into ${s.hooks} standard process step(s)`);

const ext = result.processes.filter((p) => p.area === 'Extensions');
const overlaid = result.processes.filter((p) => p.area !== 'Extensions' && p.lanes.includes('Extensions'));
for (const p of ext) {
  console.log(`\n▸ ${p.name}  (${p.steps.length} steps, ${p.layout.length} objects)  #${p.id}`);
  if (verbose) p.steps.forEach((s, i) => console.log(`   ${i + 1}. ${s.title}${s.condition ? '  ◆' : ''}\n      ${s.narrative}`));
}
console.log('\nStandard processes with extension hooks:');
for (const p of overlaid)
  p.steps.forEach((s, i) => s.notes?.forEach((n) => console.log(`  ${p.name}, step ${i + 1} "${s.title}": ${n.title}`)));

const problems = [...validateProcesses(result.processes), ...result.summaries.flatMap((s) => s.warnings)];
if (problems.length) {
  console.error('\n' + problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log(`\n✓ ${ext.length} generated processes and ${overlaid.length} overlaid standard processes pass all checks`);
