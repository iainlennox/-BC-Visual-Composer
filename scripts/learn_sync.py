#!/usr/bin/env python3
"""
Verify the object catalog and every event reference against Microsoft Learn's
Business Central application reference, and pull official metadata into the app.

  python3 scripts/learn_sync.py            # uses cached pages in .cache/learn when present
  python3 scripts/learn_sync.py --refresh  # re-download everything

Outputs
  src/data/learn.generated.json     small index bundled with the app (id/name/app/namespace/url/description/permissions)
  public/learn/<key>.json           per-object event list (name, description, AL signature), lazy-loaded by the UI
  docs/learn-verification.md        human-readable verification report

Exit code 1 if any ID/name mismatch, unresolved object, or unknown event is found.
Only standard library; HTML from Learn is treated as data and parsed with regexes.
"""
import difflib
import html
import json
import re
import subprocess
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache' / 'learn'
BASE = 'https://learn.microsoft.com/en-us/dynamics365/business-central/application/'
APPS = ['base-application', 'business-foundation']  # search order
REFRESH = '--refresh' in sys.argv
UA = 'Mozilla/5.0 (compatible; bc-visual-composer-docs-sync)'


def fetch(url: str, dest: Path) -> str:
    if dest.exists() and not REFRESH:
        return dest.read_text(encoding='utf-8')
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                text = r.read().decode('utf-8')
            dest.write_text(text, encoding='utf-8')
            time.sleep(0.3)  # be polite
            return text
        except Exception as e:  # noqa: BLE001
            if attempt == 2:
                raise RuntimeError(f'failed to fetch {url}: {e}') from e
            time.sleep(2)
    raise AssertionError


def strip(s: str) -> str:
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def load_app_data():
    out = subprocess.run(['npx', 'tsx', 'scripts/dump-data.ts'], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def load_toc():
    toc = json.loads(fetch(BASE + 'toc.json', CACHE / 'toc.json'))
    index = {}  # (app, kind, name) -> href

    def walk(node):
        for c in node.get('items') or node.get('children') or []:
            href, name = c.get('href'), c.get('toc_title') or ''
            if href and '/' in href:
                parts = href.split('/')
                if len(parts) >= 3:
                    index.setdefault((parts[0], parts[1], name), href)
            walk(c)

    walk(toc)
    return index


def parse_page(text: str):
    info = {}
    m = re.search(r'<h1[^>]*>(.*?)</h1>', text, re.S)
    info['title'] = strip(m.group(1)) if m else ''
    m = re.search(r'>\s*ID\s+(\d+)\s*<', text)
    info['id'] = int(m.group(1)) if m else None
    m = re.search(r'Namespace:\s*(?:<[^>]+>\s*)*([A-Za-z0-9_.]+)', text)
    info['namespace'] = m.group(1) if m else ''
    # Description: first paragraph after the namespace line.
    m = re.search(r'Namespace:.*?<p>(.*?)</p>', text, re.S)
    info['description'] = strip(m.group(1)) if m else ''
    if info['description'] in ('Table', 'Codeunit', 'Page', 'Report', 'Enum', 'Interface'):
        info['description'] = ''
    # Permissions property (codeunits): TableData "X" = rimd
    info['permissions'] = [
        {'table': t, 'perms': p}
        for t, p in re.findall(r'TableData\s+(?:&quot;|")(.+?)(?:&quot;|")\s*=\s*([rimdRIMD]+)', text)
    ]
    # Events section.
    events = []
    a = text.find('id="events"')
    if a >= 0:
        b = text.find('id="see-also"', a)
        sec = text[a: b if b > 0 else len(text)]
        blocks = re.split(r'<h3 class="memberNameHolder"', sec)[1:]
        for blk in blocks:
            name = strip(re.search(r'>(.*?)</h3>', blk, re.S).group(1))
            d = re.search(r'<div class="memberInfo">\s*<p>(.*?)</p>', blk, re.S)
            code = re.search(r'<code class="lang-al"[^>]*>(.*?)</code>', blk, re.S)
            sig = html.unescape(re.sub(r'<[^>]+>', '', code.group(1))).strip() if code else ''
            kind = 'Business' if 'BusinessEvent' in sig else 'Integration' if 'IntegrationEvent' in sig else 'Other'
            events.append({'name': name, 'description': strip(d.group(1)) if d else '', 'signature': sig, 'type': kind})
    info['events'] = events
    return info


def main():
    data = load_app_data()
    toc = load_toc()
    index, problems, rows = {}, [], []
    events_by_id = {}

    for o in data['catalog']:
        href = next((toc[(app, o['kind'], o['name'])] for app in APPS if (app, o['kind'], o['name']) in toc), None)
        if not href:
            problems.append(f"Unresolved on Learn: {o['kind']} {o['id']} \"{o['name']}\" ({o['key']})")
            rows.append((o, None, 'not found'))
            continue
        url = BASE + href
        page = parse_page(fetch(url, CACHE / (href.replace('/', '__') + '.html')))
        status = []
        if page['id'] != o['id']:
            status.append(f"ID mismatch: app={o['id']} learn={page['id']}")
        title_name = re.sub(r'^\w+\s+"?(.*?)"?$', r'\1', page['title'])
        if title_name != o['name']:
            status.append(f"name mismatch: learn=\"{title_name}\"")
        for s in status:
            problems.append(f"{o['key']}: {s}")
        rows.append((o, url, '; '.join(status) or 'ok'))
        index[o['key']] = {
            'app': href.split('/')[0],
            'url': url,
            'id': page['id'],
            'name': title_name,
            'namespace': page['namespace'],
            'description': page['description'],
            'permissions': page['permissions'],
            'eventCount': len(page['events']),
        }
        if o['kind'] == 'codeunit':
            events_by_id[o['id']] = {e['name'] for e in page['events']}
        out = ROOT / 'public' / 'learn' / f"{o['key']}.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps({'key': o['key'], 'url': url, 'events': page['events']}, ensure_ascii=False))

    # Verify every event reference: 'Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'
    ev_rows = []
    for ref in data['events']:
        m = re.match(r'Codeunit (\d+) "(.+?)": (\w+)$', ref['event'])
        if not m:
            problems.append(f"Unparseable event reference in {ref['process']} step {ref['step']}: {ref['event']}")
            ev_rows.append((ref, 'unparseable', ''))
            continue
        cu, ev = int(m.group(1)), m.group(3)
        known = events_by_id.get(cu)
        if known is None:
            status, hint = 'codeunit not in catalog/Learn', ''
        elif ev in known:
            status, hint = 'ok', ''
        else:
            status = 'NOT FOUND'
            hint = ', '.join(difflib.get_close_matches(ev, known, n=3, cutoff=0.6))
        if status != 'ok':
            problems.append(f"{ref['process']} step {ref['step']}: {ref['event']} → {status}{' (did you mean: ' + hint + ')' if hint else ''}")
        ev_rows.append((ref, status, hint))

    (ROOT / 'src' / 'data' / 'learn.generated.json').write_text(
        json.dumps({'source': BASE, 'generated': date.today().isoformat(), 'objects': index}, indent=1, ensure_ascii=False)
    )

    md = [f'# Microsoft Learn verification\n', f'Generated {date.today().isoformat()} from <{BASE}> by `scripts/learn_sync.py`.\n',
          f'**{len(rows)} objects, {len(ev_rows)} event references, {len(problems)} problems.**\n', '## Objects\n',
          '| Key | Kind | ID | Name | App | Result |', '|---|---|---|---|---|---|']
    for o, url, st in rows:
        name = f"[{o['name']}]({url})" if url else o['name']
        app = index.get(o['key'], {}).get('app', '')
        md.append(f"| {o['key']} | {o['kind']} | {o['id']} | {name} | {app} | {'✅' if st == 'ok' else '❌ ' + st} |")
    md += ['\n## Event references\n', '| Process | Step | Event | Result |', '|---|---|---|---|']
    for ref, st, hint in ev_rows:
        md.append(f"| {ref['process']} | {ref['step']} | `{ref['event']}` | {'✅' if st == 'ok' else '❌ ' + st + (' — closest: ' + hint if hint else '')} |")
    if problems:
        md += ['\n## Problems\n'] + [f'- {p}' for p in problems]
    (ROOT / 'docs').mkdir(exist_ok=True)
    (ROOT / 'docs' / 'learn-verification.md').write_text('\n'.join(md) + '\n')

    print(f'{len(rows)} objects, {len(ev_rows)} event refs checked against Microsoft Learn')
    for p in problems:
        print('  ✗', p)
    if not problems:
        print('  ✓ everything verified')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
