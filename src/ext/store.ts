// Loaded extensions live only in this browser (localStorage). They are never sent anywhere.

import { parseExtension, parseManifest } from './parseAL';
import { slugify, type LoadedExtension } from './build';
import type { ExtensionSource } from './load';
import type { GitHubOrigin } from './github';
import { setLocalSources } from '../data/source';

const KEY = 'bcvc.extensions';
const OVERLAY_KEY = 'bcvc.extOverlays';

interface Stored {
  name: string;
  manifest?: string;
  files: { path: string; text: string }[];
  /** Set when loaded from GitHub: the repo, branch and commit read (never a token). */
  github?: GitHubOrigin;
  /** Read from the open VS Code workspace (see ExtensionSource.workspace). */
  workspace?: string;
}

export interface StoreState {
  sources: Stored[];
  /** False when the browser refused to save (too large); the extensions still work until reload. */
  persisted: boolean;
}

export function toLoaded(sources: Stored[]): LoadedExtension[] {
  const used = new Set<string>();
  const loaded = sources.map((s) => {
    const manifest = s.manifest ? parseManifest(s.manifest, s.name) : { name: s.name };
    let slug = slugify(manifest.name);
    for (let n = 2; used.has(slug); n++) slug = `${slugify(manifest.name)}-${n}`;
    used.add(slug);
    return { slug, parsed: parseExtension(manifest, s.files), files: s.files, github: s.github, workspace: s.workspace };
  });
  // The source viewer reads extension files from here; they never leave the browser.
  setLocalSources(loaded);
  return loaded;
}

export function loadStored(): StoreState {
  try {
    const raw = localStorage.getItem(KEY);
    return { sources: raw ? (JSON.parse(raw) as Stored[]) : [], persisted: true };
  } catch {
    return { sources: [], persisted: true };
  }
}

export function save(all: Stored[]): boolean {
  // The workspace's own extensions are read again each time VS Code opens the view.
  const sources = all.filter((s) => s.workspace === undefined);
  try {
    if (sources.length) localStorage.setItem(KEY, JSON.stringify(sources));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

/** Adding an extension with the same app name (or app id) replaces the old copy. */
export function addSources(current: Stored[], incoming: ExtensionSource[]): Stored[] {
  const idOf = (s: Stored) => (s.manifest ? parseManifest(s.manifest, s.name) : { name: s.name, id: undefined });
  const next = [...current];
  for (const g of incoming) {
    // Keep only what is stored (not the grouping's root folder, which github already records).
    const src: Stored = {
      name: g.name,
      manifest: g.manifest,
      files: g.files,
      ...(g.github ? { github: g.github } : {}),
      ...(g.workspace !== undefined ? { workspace: g.workspace } : {}),
    };
    const m = idOf(src);
    const i = next.findIndex((c) => {
      const cm = idOf(c);
      return (m.id && cm.id === m.id) || cm.name === m.name;
    });
    if (i >= 0) next[i] = src;
    else next.push(src);
  }
  return next;
}

export const loadOverlayPref = () => localStorage.getItem(OVERLAY_KEY) !== 'off';
export const saveOverlayPref = (on: boolean) => localStorage.setItem(OVERLAY_KEY, on ? 'on' : 'off');
