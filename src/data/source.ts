import generated from './source.generated.json';
import type { BCObject, ExtObjectInfo } from '../model';
import type { GitHubOrigin } from '../ext/github';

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

// ---------- In-app viewer ----------

/** What the source viewer should show: a file, the line to scroll to, and lines to mark. */
export interface SourceRequest {
  path: string;
  /** Line to scroll to and highlight. */
  line: number;
  /** Other lines to mark, with a label (e.g. "raised here"). */
  marks?: { line: number; label: string }[];
  /** Shown in the viewer header, e.g. 'Codeunit 81 "Sales-Post (Yes/No)"' or an event name. */
  title: string;
}

export const githubUrl = (path: string, line?: number) => blob(path, line);
const rawUrl = (path: string) =>
  `https://raw.githubusercontent.com/microsoft/BCApps/${generated.commit}/${path.split('/').map(encodeURIComponent).join('/')}`;

export function objectSourceReq(key: string, title: string): SourceRequest | undefined {
  const o = OBJECTS[key];
  return o && { path: o.path, line: o.line, title };
}

/** An event: scroll to where it's declared, and mark where it's raised (or the reverse with at = 'raised'). */
export function eventSourceReq(ref: string, at: 'declared' | 'raised' = 'declared'): SourceRequest | undefined {
  const e = EVENTS[ref];
  if (!e) return undefined;
  const marks = [{ line: e.line, label: 'declared' }, ...(e.raised ? [{ line: e.raised, label: 'raised here' }] : [])];
  return { path: e.path, line: at === 'raised' && e.raised ? e.raised : e.line, marks, title: ref.replace(/^.*?: /, '') + ' · ' + ref.replace(/: .*$/, '') };
}

export function lineSourceReq(key: string, line: number, title: string): SourceRequest | undefined {
  const o = OBJECTS[key];
  return o && { path: o.path, line, marks: [{ line, label: 'declared' }], title };
}

// ---------- Loaded extensions' own source ----------

// Extension files are kept in this browser (see ext/store) and read from memory: never fetched or sent anywhere.
// Their viewer paths look like "ext:<slug>/<file path>".
const LOCAL = 'ext:';
const localFiles = new Map<string, string>();
const localNames = new Map<string, string>();
const localOrigins = new Map<string, GitHubOrigin>();
const localWorkspace = new Map<string, string>();

/** Called whenever the loaded extensions change. */
export function setLocalSources(
  exts: { slug: string; parsed: { manifest: { name: string } }; files: { path: string; text: string }[]; github?: GitHubOrigin; workspace?: string }[],
) {
  localFiles.clear();
  localNames.clear();
  localOrigins.clear();
  localWorkspace.clear();
  for (const e of exts) {
    localNames.set(e.slug, e.parsed.manifest.name);
    if (e.github) localOrigins.set(e.slug, e.github);
    if (e.workspace !== undefined) localWorkspace.set(e.slug, e.workspace);
    for (const f of e.files) localFiles.set(`${LOCAL}${e.slug}/${f.path}`, f.text);
  }
}

export const isLocalPath = (path: string) => path.startsWith(LOCAL);
/**
 * For a local path: the extension's name, the file's own path, the GitHub repo it was read from (if any),
 * and, for one read from the VS Code workspace, the path the extension host knows the file by.
 */
export function localInfo(path: string): { extension: string; file: string; github?: GitHubOrigin; workspacePath?: string } {
  const rest = path.slice(LOCAL.length);
  const slug = rest.slice(0, rest.indexOf('/'));
  const file = rest.slice(slug.length + 1);
  const root = localWorkspace.get(slug);
  const workspacePath = root === undefined ? undefined : root ? `${root}/${file}` : file;
  return { extension: localNames.get(slug) ?? slug, file, github: localOrigins.get(slug), workspacePath };
}

/** An extension object's source, at its declaration (or at a line, e.g. a procedure, marked with a label). */
export function extSourceReq(ext: ExtObjectInfo, title: string, at?: { line: number; label: string }): SourceRequest {
  return { path: `${LOCAL}${ext.slug}/${ext.file}`, line: at?.line ?? ext.line, marks: at ? [at] : undefined, title };
}

/** The source to show for any object: Microsoft's from GitHub, or a loaded extension's from this browser. */
export function sourceReqFor(o: BCObject, title: string): SourceRequest | undefined {
  return o.ext ? extSourceReq(o.ext, title) : objectSourceReq(o.key, title);
}

const files = new Map<string, Promise<string[]>>();

/** Fetch an .al file from raw.githubusercontent.com (CORS-enabled), pinned to the synced commit. Kept for the session. */
export function fetchSource(path: string): Promise<string[]> {
  if (isLocalPath(path)) {
    const text = localFiles.get(path);
    return text === undefined
      ? Promise.reject(new Error('this extension is no longer loaded'))
      : Promise.resolve(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'));
  }
  if (!files.has(path)) {
    const p = fetch(rawUrl(path)).then((r) => {
      if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
      return r.text().then((t) => t.replace(/\r\n?/g, '\n').split('\n'));
    });
    p.catch(() => files.delete(path)); // let a later attempt retry
    files.set(path, p);
  }
  return files.get(path)!;
}
