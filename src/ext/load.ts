// Reads extension source chosen by the user (folder, files, .zip or .app) entirely in the browser.

import type { SourceFile } from './parseAL';
import type { GitHubOrigin } from './github';

const MAX_FILES = 5000;
const MAX_BYTES = 40 * 1024 * 1024;
const SKIP_DIR = /(^|\/)(\.alpackages|\.snapshots|\.git|node_modules|\.vscode|\.output)(\/|$)/i;

export interface RawFile {
  path: string;
  text: string;
}

const wanted = (path: string) => !SKIP_DIR.test(path) && (/\.al$/i.test(path) || /(^|\/)app\.json$/i.test(path));
const decoder = new TextDecoder('utf-8');
const text = (buf: ArrayBuffer | Uint8Array) => decoder.decode(buf).replace(/^﻿/, '');

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Minimal ZIP reader (stored + deflate). Also handles .app packages, which are a ZIP behind a header:
 * offsets are worked out from the end-of-central-directory record, so leading bytes are fine.
 */
export async function readZip(buf: ArrayBuffer, prefix = ''): Promise<RawFile[]> {
  const b = new Uint8Array(buf);
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a valid zip file');
  const count = v.getUint16(eocd + 10, true);
  const cdSize = v.getUint32(eocd + 12, true);
  const cdOffset = v.getUint32(eocd + 16, true);
  const base = eocd - cdSize - cdOffset; // > 0 when data precedes the zip (e.g. .app header)
  const out: RawFile[] = [];
  let p = base + cdOffset;
  for (let n = 0; n < count && n < MAX_FILES; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const compSize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = base + v.getUint32(p + 42, true);
    const name = decodeURIComponent(escape(String.fromCharCode(...b.subarray(p + 46, p + 46 + nameLen)))).replace(/\\/g, '/');
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/') || !wanted(name)) continue;
    const dataStart = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = b.subarray(dataStart, dataStart + compSize);
    if (method === 0) out.push({ path: prefix + name, text: text(data) });
    else if (method === 8) out.push({ path: prefix + name, text: text(await inflate(data)) });
  }
  return out;
}

async function fromFile(f: File, path: string): Promise<RawFile[]> {
  if (/\.(zip|app)$/i.test(f.name) && !wanted(path)) {
    if (f.size > MAX_BYTES) throw new Error(`${f.name} is too large to read here.`);
    return readZip(await f.arrayBuffer(), `${f.name}/`);
  }
  if (wanted(path)) return [{ path, text: await f.text() }];
  return [];
}

function checkSize(files: File[]) {
  const total = files.reduce((n, f) => n + f.size, 0);
  if (files.length > MAX_FILES || total > MAX_BYTES) throw new Error('That is too much to load at once. Pick the extension folder itself, not a parent folder.');
}

/** From an <input type=file> (multiple, or webkitdirectory). */
export async function readFileList(list: FileList): Promise<RawFile[]> {
  const files = [...list].filter((f) => {
    const path = f.webkitRelativePath || f.name;
    if (SKIP_DIR.test(path)) return false; // e.g. .alpackages holds large compiled dependency .app files
    // Inside a picked folder only source counts; a .zip/.app is only read when chosen directly.
    return wanted(path) || (!f.webkitRelativePath && /\.(zip|app)$/i.test(f.name));
  });
  checkSize(files);
  const out: RawFile[] = [];
  for (const f of files) out.push(...(await fromFile(f, f.webkitRelativePath || f.name)));
  return out;
}

/** From a drag-and-drop, including dropped folders. */
export async function readDataTransfer(dt: DataTransfer): Promise<RawFile[]> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
  if (!entries.length) return readFileList(dt.files);
  const files: { f: File; path: string }[] = [];
  const walk = async (e: FileSystemEntry, path: string): Promise<void> => {
    if (files.length > MAX_FILES) return;
    if (e.isFile) {
      const f = await new Promise<File>((res, rej) => (e as FileSystemFileEntry).file(res, rej));
      if (SKIP_DIR.test(path)) return;
      // Archives count only when dropped directly, not when found inside a dropped folder.
      if (wanted(path) || (!path.includes('/') && /\.(zip|app)$/i.test(f.name))) files.push({ f, path });
    } else if (e.isDirectory && !SKIP_DIR.test(path + '/')) {
      const reader = (e as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const c of batch) await walk(c, `${path}/${c.name}`);
      }
    }
  };
  for (const e of entries) await walk(e, e.name);
  checkSize(files.map((x) => x.f));
  const out: RawFile[] = [];
  for (const { f, path } of files) out.push(...(await fromFile(f, path)));
  return out;
}

export interface ExtensionSource {
  name: string;
  manifest?: string;
  files: SourceFile[];
  /** Folder of the app (its app.json) within what was loaded; file paths are relative to it. */
  root?: string;
  /** Set when loaded from a GitHub repository. */
  github?: GitHubOrigin;
  /**
   * Set when read from the open VS Code workspace: the app's folder in the paths the extension host
   * sent ('' at the top), so a file can be opened in the editor again. Never saved to local storage.
   */
  workspace?: string;
}

/** Split loaded files into extensions: one per app.json (files belong to the nearest app.json above them). */
export function groupByApp(files: RawFile[]): ExtensionSource[] {
  const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
  const apps = files.filter((f) => /(^|\/)app\.json$/i.test(f.path)).map((f) => ({ dir: dirOf(f.path), manifest: f.text }));
  apps.sort((a, b) => b.dir.length - a.dir.length);
  const groups = new Map<string, ExtensionSource>();
  for (const f of files) {
    if (!/\.al$/i.test(f.path)) continue;
    const app = apps.find((a) => a.dir === '' || f.path.startsWith(a.dir + '/'));
    const dir = app?.dir ?? '';
    if (!groups.has(dir)) {
      const top = (dir || f.path).split('/')[0].replace(/\.(zip|app)$/i, '');
      groups.set(dir, { name: top || 'Extension', manifest: app?.manifest, files: [], root: dir });
    }
    groups.get(dir)!.files.push({ path: dir ? f.path.slice(dir.length + 1) : f.path, text: f.text });
  }
  return [...groups.values()];
}
