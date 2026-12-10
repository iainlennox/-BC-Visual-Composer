#!/usr/bin/env python3
"""
The weekly Microsoft docs check, run by .github/workflows/docs-check.yml (or by hand).

  python3 -I scripts/weekly_check.py

1. Re-reads Microsoft Learn (npm run learn -- --refresh) and Microsoft's source (npm run source -- --refresh).
2. If both pass, runs npm run check on the refreshed data.
3. Writes a Markdown report to .cache/weekly-report.md and, under GitHub Actions, sets the output `status`:
     ok     everything still matches: the refreshed data can be committed
     drift  something changed at Microsoft (an object renamed, an event removed…): needs a person
     error  a check couldn't run (network, a crash): try again later
Exit code is always 0 so the workflow can act on the status.
"""
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPORT = ROOT / '.cache' / 'weekly-report.md'


def run(name: str, cmd: list[str]) -> dict:
    print(f'▶ {name}: {" ".join(cmd)}', flush=True)
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    out = (p.stdout + p.stderr).strip()
    print(out, flush=True)
    problems = [line.strip()[1:].strip() for line in out.splitlines() if line.strip().startswith('✗')]
    return {'name': name, 'ok': p.returncode == 0, 'problems': problems, 'tail': '\n'.join(out.splitlines()[-25:])}


def changed_files() -> list[str]:
    out = subprocess.run(['git', 'status', '--porcelain', '--', 'src/data', 'public/learn', 'public/source', 'docs'], cwd=ROOT, capture_output=True, text=True).stdout
    return [line[3:] for line in out.splitlines()]


def main():
    results = [
        run('Microsoft Learn', ['python3', '-I', 'scripts/learn_sync.py', '--refresh']),
        run('Microsoft source (BCApps)', ['python3', '-I', 'scripts/source_sync.py', '--refresh']),
    ]
    if all(r['ok'] for r in results):
        results.append(run('App data checks', ['npm', 'run', '--silent', 'check']))

    drift = [r for r in results if r['problems']]
    crashed = [r for r in results if not r['ok'] and not r['problems']]
    status = 'ok' if all(r['ok'] for r in results) else 'drift' if drift else 'error'

    run_url = ''
    if os.environ.get('GITHUB_RUN_ID'):
        run_url = f"{os.environ['GITHUB_SERVER_URL']}/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ['GITHUB_RUN_ID']}"

    md = [f'## Weekly Microsoft docs check, {date.today().isoformat()}', '']
    if status == 'ok':
        files = changed_files()
        md += ['✅ Everything still matches Microsoft Learn and the BCApps source.', '']
        md += [f'Refreshed {len(files)} file(s) (dates, descriptions, event lists, source line numbers).' if files else 'Nothing changed.']
    elif status == 'drift':
        md += ['⚠️ Microsoft has changed something the app depends on. Nothing was committed; the site still shows the last verified data.', '']
        for r in drift:
            md += [f'### {r["name"]}', ''] + [f'- [ ] {p}' for p in r['problems']] + ['']
        md += ['**To fix:** update the catalog (`src/data/catalog.ts`) or the step events in `src/data/processes/`, then run',
               '`npm run learn && npm run source && npm run check` and push. The next weekly run closes this issue when everything matches.']
    else:
        md += ["❌ The check couldn't run, so nothing was verified or committed. This is usually a network problem; the next run will try again.", '']
        for r in crashed:
            md += [f'### {r["name"]}', '', '```', r['tail'], '```', '']
    if run_url:
        md += ['', f'[Workflow run log]({run_url})']

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text('\n'.join(md) + '\n', encoding='utf-8')
    print(f'\nStatus: {status}. Report: {REPORT.relative_to(ROOT)}')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write(f'status={status}\n')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f:
            f.write('\n'.join(md) + '\n')
    sys.exit(0)


if __name__ == '__main__':
    main()
