#!/usr/bin/env python3
"""
Look up Business Central objects on Microsoft Learn (Base Application + Business Foundation).

  python3 scripts/learn_lookup.py codeunit "Sales Post Invoice"
  python3 scripts/learn_lookup.py codeunit 815          # by ID (fetches candidate pages; slower)
  python3 scripts/learn_lookup.py search "post invoice"  # fuzzy name search in the TOC
  add --events to list event names
"""
import sys
from learn_sync import APPS, BASE, CACHE, fetch, load_toc, parse_page


def show(href):
    page = parse_page(fetch(BASE + href, CACHE / (href.replace('/', '__') + '.html')))
    print(f"{page['title']}  ID {page['id']}  [{href.split('/')[0]}]  {page['namespace']}")
    print(f"  {BASE + href}")
    if page['description']:
        print(f"  {page['description']}")
    if page['permissions']:
        print('  Permissions: ' + ', '.join(f"{p['table']}={p['perms']}" for p in page['permissions']))
    print(f"  {len(page['events'])} events")
    if '--events' in sys.argv:
        for e in page['events']:
            print(f"    {e['name']}: {e['description']}")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    toc = load_toc()
    if args[0] == 'search':
        q = args[1].lower()
        for (app, kind, name), href in sorted(toc.items()):
            if app in APPS and q in name.lower():
                print(f'{kind:10} {name:45} {href}')
        return
    kind, name = args[0], args[1]
    if name.isdigit():
        print('Lookup by ID: scanning is not supported offline; search by name instead.')
        return
    for app in APPS:
        if (app, kind, name) in toc:
            show(toc[(app, kind, name)])
            return
    print('not found')


if __name__ == '__main__':
    main()
