import generated from './source.generated.json';

// Where each object and event lives in Microsoft's published source (github.com/microsoft/BCApps),
// found by scripts/source_sync.py. Links are pinned to one commit, so line numbers stay right.

interface Loc {
  path: string;
  line: number;
  raised?: number;
}

export const SOURCE_COMMIT: string = generated.commit;
export const SOURCE_GENERATED: string = generated.generated;
const OBJECTS = generated.objects as Record<string, Loc>;
const EVENTS = generated.events as Record<string, Loc>;

const blob = (path: string, line?: number) =>
  `${generated.repo}/blob/${generated.commit}/${path.split('/').map(encodeURIComponent).join('/')}${line ? `#L${line}` : ''}`;

/** The object's .al file, at its declaration. */
export function sourceUrl(key: string): string | undefined {
  const o = OBJECTS[key];
  return o && blob(o.path, o.line);
}

/** The file name shown next to the link, e.g. "SalesPostYesNo.Codeunit.al". */
export const sourceFile = (key: string) => OBJECTS[key]?.path.split('/').pop();

/** For an event reference like 'Codeunit 80 "Sales-Post": OnBeforePostSalesDoc': where it's declared and first raised. */
export function eventSource(ref: string): { declared: string; raised?: string } | undefined {
  const e = EVENTS[ref];
  return e && { declared: blob(e.path, e.line), raised: e.raised ? blob(e.path, e.raised) : undefined };
}

const cache = new Map<string, Promise<Record<string, number>>>();

/** Line of every event an object declares, loaded on demand from public/source. */
export function loadEventLines(key: string): Promise<Record<string, number>> {
  if (!OBJECTS[key]) return Promise.resolve({});
  if (!cache.has(key))
    cache.set(
      key,
      fetch(`${import.meta.env.BASE_URL}source/${key}.json`)
        .then((r) => (r.ok ? r.json() : { events: {} }))
        .then((d) => d.events as Record<string, number>)
        .catch(() => ({})),
    );
  return cache.get(key)!;
}

/** Link to a line in the object's file. */
export const lineUrl = (key: string, line: number) => (OBJECTS[key] ? blob(OBJECTS[key].path, line) : undefined);
