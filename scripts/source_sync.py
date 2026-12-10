#!/usr/bin/env python3
"""
Find where every catalog object and event lives in Microsoft's published source (github.com/microsoft/BCApps),
so the app can link to it.

  python3 -I scripts/source_sync.py            # uses the sparse clone in .cache/bcapps when present
  python3 -I scripts/source_sync.py --refresh  # update the clone to the latest commit on main

Links are pinned to the commit the clone is at, so line numbers stay right when Microsoft changes the code.

Outputs
  src/data/source.generated.json   bundled: {repo, commit, generated, objects: {key: {path, line}}, events: {ref: {path, line, raised?}}}
  public/source/<key>.json          lazy-loaded: {events: {name: line}} for every event the object declares

Exit code 1 if an object can't be found, its name doesn't match, or a referenced event isn't declared.
Only the standard library. The AL source is treated as data and read with regexes.
"""
import json
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLONE = ROOT / '.cache' / 'bcapps'
REPO = 'https://github.com/microsoft/BCApps'
# Searched in this order; the W1 (worldwide) Base Application rather than a country version.
FOLDERS = ['src/Layers/W1/BaseApp', 'src/Business Foundation', 'src/System Application/App']
OUT = ROOT / 'src' / 'data' / 'source.generated.json'
EVENTS_DIR = ROOT / 'public' / 'source'

HEADER = re.compile(r'^\s*(table|codeunit|page|report|query|xmlport|enum)\s+(\d+)\s+("(?:[^"]|"")+"|[\w.]+)', re.I | re.M)
EVENT_ATTR = re.compile(r'^\s*\[(IntegrationEvent|BusinessEvent|InternalEvent)\b', re.I)
PROC = re.compile(r'^\s*(?:local\s+|internal\s+|protected\s+)?procedure\s+("(?:[^"]|"")+"|\w+)\s*\(', re.I)


def git(*args: str, cwd: Path = CLONE) -> str:
    return subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True, check=True).stdout.strip()


def ensure_clone() -> str:
    if not CLONE.exists():
        CLONE.parent.mkdir(parents=True, exist_ok=True)
        print('Cloning the needed parts of microsoft/BCApps (shallow, sparse)…', file=sys.stderr)
        git('clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', REPO + '.git', str(CLONE), cwd=CLONE.parent)
        git('sparse-checkout', 'set', *FOLDERS)
    elif '--refresh' in sys.argv:
        print('Updating the clone to the latest main…', file=sys.stderr)
        git('fetch', '-q', '--depth', '1', 'origin', 'main')
        git('reset', '-q', '--hard', 'FETCH_HEAD')
        git('sparse-checkout', 'set', *FOLDERS)
    return git('rev-parse', 'HEAD')


def unquote(name: str) -> str:
    return name[1:-1].replace('""', '"') if name.startswith('"') else name


def index_source():
    """(kind, id) -> {path, line, name, events: {name: line}}"""
    found: dict[tuple[str, int], dict] = {}
    for folder in FOLDERS:
        for f in sorted((CLONE / folder).rglob('*.al')):
            text = f.read_text(encoding='utf-8-sig', errors='replace')
            m = HEADER.search(text)
            if not m:
                continue
            kind, oid = m.group(1).lower(), int(m.group(2))
            if (kind, oid) in found:
                continue  # first folder wins
            lines = text.splitlines()
            events = {}
            for i, line in enumerate(lines):
                if EVENT_ATTR.match(line):
                    for j in range(i + 1, min(i + 6, len(lines))):
                        pm = PROC.match(lines[j])
                        if pm:
                            events[unquote(pm.group(1))] = j + 1
                            break
            found[(kind, oid)] = {
                'path': f.relative_to(CLONE).as_posix(),
                'line': text[: m.start(1)].count('\n') + 1,
                'name': unquote(m.group(3)),
                'events': events,
                'text': lines,
            }
    return found


def raised_at(lines: list[str], event: str, declared: int) -> int | None:
    """First line that calls the event (not its declaration)."""
    call = re.compile(r'(?<![\w.])' + re.escape(event) + r'\s*\(')
    for i, line in enumerate(lines):
        if i + 1 != declared and call.search(line) and not PROC.match(line):
            return i + 1
    return None


def main():
    commit = ensure_clone()
    data = json.loads(subprocess.run(['npx', 'tsx', 'scripts/dump-data.ts'], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    src = index_source()
    print(f'Indexed {len(src)} objects at {commit[:7]}', file=sys.stderr)

    objects, object_events, problems = {}, {}, []
    by_name = {(k, v['name'].lower()): v for (k, _), v in src.items()}
    for o in data['catalog']:
        if not o['id']:
            continue
        s = src.get((o['kind'], o['id']))
        if not s:
            problems.append(f"{o['kind']} {o['id']} {o['name']} ({o['key']}): not found")
            continue
        if s['name'].lower() != o['name'].lower():
            alt = by_name.get((o['kind'], o['name'].lower()))
            hint = f" (a {o['kind']} named that is {alt['path']})" if alt else ''
            problems.append(f"{o['kind']} {o['id']} ({o['key']}): source calls it \"{s['name']}\", catalog says \"{o['name']}\"{hint}")
            continue
        objects[o['key']] = {'path': s['path'], 'line': s['line']}
        if s['events']:
            object_events[o['key']] = s['events']

    events = {}
    for e in {x['event'] for x in data['events']}:
        m = re.match(r'^(\w+) (\d+) "(.+?)": (\w+)$', e)
        if not m:
            problems.append(f'event "{e}": not in the form Codeunit 80 "Sales-Post": OnSomething')
            continue
        s = src.get((m.group(1).lower(), int(m.group(2))))
        line = s and s['events'].get(m.group(4))
        if not line:
            problems.append(f'event "{e}": not declared in the source')
            continue
        events[e] = {'path': s['path'], 'line': line}
        r = raised_at(s['text'], m.group(4), line)
        if r:
            events[e]['raised'] = r

    OUT.write_text(json.dumps({
        'repo': REPO,
        'commit': commit,
        'generated': date.today().isoformat(),
        'objects': dict(sorted(objects.items())),
        'events': dict(sorted(events.items())),
    }, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    EVENTS_DIR.mkdir(parents=True, exist_ok=True)
    for old in EVENTS_DIR.glob('*.json'):
        old.unlink()
    for key, evs in object_events.items():
        (EVENTS_DIR / f'{key}.json').write_text(json.dumps({'events': evs}, separators=(',', ':')) + '\n', encoding='utf-8')

    print(f'✓ {len(objects)} objects and {len(events)} events linked to {REPO}/tree/{commit[:7]}')
    for p in problems:
        print('✗', p)
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
