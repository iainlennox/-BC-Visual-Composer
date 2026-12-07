import { PROCESSES } from '../src/data/processes';
import { validateProcesses } from '../src/data/validate';

const problems = validateProcesses(PROCESSES);
if (problems.length) {
  console.error(problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log(`✓ ${PROCESSES.length} processes, ${PROCESSES.reduce((n, p) => n + p.steps.length, 0)} steps, all checks passed`);
