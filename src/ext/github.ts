// Load an extension's source straight from a GitHub repository, public or private, in the browser.
// Code goes from GitHub to this page only. A token, if given, is sent only to api.github.com and is
// kept for this browser tab (sessionStorage), never with the saved extension.

import type { RawFile } from './load';

/** Where a loaded extension came from, saved with it so it can be refreshed and linked to. */
export interface GitHubOrigin {
  owner: string;
  repo: string;
  /** The branch or tag asked for (refresh follows it). */
  ref: string;
  /** The commit actually read: links and line numbers are pinned to it. */
  commit: string;
  /** Folder of the app (where its app.json is) within the repo; '' at the root. */
  root: string;
  private: boolean;
}

export interface RepoTarget {
  owner: string;
  repo: string;
  /** Branch, tag or commit; the repo's default branch if not given. */
  ref?: string;
  /** Only read files under this folder. */
  path?: string;
}

const API = 'https://api.github.com';
const TOKEN_KEY = 'bcvc.ghToken';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY) ?? '';
export const setToken = (t: string) => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY));

/** Where to create a fine-grained token: the user picks the repo and gives it read-only Contents. */
export const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

/**
 * Accepts "owner/repo", "owner/repo@branch", or a github.com URL, including
 * ".../tree/<branch>/<folder>" (the branch is taken to be one path segment).
 */
export function parseRepo(input: string): RepoTarget | null {
  let s = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  if (!s) return null;
  s = s.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^git@github\.com:/i, '');
  let ref: string | undefined;
  const at = s.match(/^([^/@\s]+\/[^/@\s]+)@(.+)$/);
  if (at) {
    s = at[1];
    ref = at[2];
  }
  const parts = s.split('/');
  if (parts.length < 2 || !parts[0] || !parts[1] || /\s/.test(parts[0] + parts[1])) return null;
  const [owner, repo, kind, branch, ...rest] = parts;
  if ((kind === 'tree' || kind === 'blob') && branch) return { owner, repo, ref: branch, path: rest.join('/') || undefined };
  return { owner, repo, ref };
}

export const repoUrl = (o: Pick<GitHubOrigin, 'owner' | 'repo'>) => `https://github.com/${o.owner}/${o.repo}`;

/** Link to a line of a file (path relative to the app folder) at the commit that was read. */
export function fileUrl(o: GitHubOrigin, file: string, line?: number) {
  const path = (o.root ? `${o.root}/${file}` : file).split('/').map(encodeURIComponent).join('/');
  return `${repoUrl(o)}/blob/${o.commit}/${path}${line ? `#L${line}` : ''}`;
}

async function api<T>(path: string, token: string, accept = 'application/vnd.github+json'): Promise<T> {
  const headers: Record<string, string> = { Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { headers });
  if (r.ok) return (accept.includes('raw') ? r.text() : r.json()) as Promise<T>;
  if (r.status === 401) throw new Error('GitHub rejected the token. Check it has not expired and was copied in full.');
  if (r.status === 404)
    throw new Error(
      token
        ? 'Not found. Check the repository and branch, and that the token was given access to this repository.'
        : 'Not found. If the repository is private, add a token with read access to it.',
    );
  if (r.status === 403 || r.status === 429) {
    const left = r.headers.get('x-ratelimit-remaining');
    if (left === '0')
      throw new Error(token ? 'GitHub rate limit reached. Try again in a little while.' : 'GitHub rate limit reached for loads without a token. Add a token, or try again later.');
    throw new Error('GitHub refused access. The token may lack read access to this repository’s contents.');
  }
  throw new Error(`GitHub returned ${r.status}.`);
}

/** Run tasks with at most n at a time. */
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export interface GitHubLoad {
  files: RawFile[];
  owner: string;
  repo: string;
  ref: string;
  commit: string;
  private: boolean;
  /** Set when GitHub cut the file list short (a very large repository). */
  truncated: boolean;
}

/** Read app.json and the .al files of a repository (or a folder of it) at a branch, tag or commit. */
export async function loadFromGitHub(t: RepoTarget, token: string, onProgress?: (done: number, total: number) => void): Promise<GitHubLoad> {
  const base = `/repos/${encodeURIComponent(t.owner)}/${encodeURIComponent(t.repo)}`;
  const info = await api<{ default_branch: string; private: boolean; owner: { login: string }; name: string }>(base, token);
  const ref = t.ref || info.default_branch;
  const commit = await api<{ sha: string }>(`${base}/commits/${encodeURIComponent(ref)}`, token);
  const tree = await api<{ tree: { path: string; type: string; sha: string; size?: number }[]; truncated: boolean }>(
    `${base}/git/trees/${commit.sha}?recursive=1`,
    token,
  );
  const prefix = t.path ? t.path.replace(/^\/+|\/+$/g, '') + '/' : '';
  const wanted = tree.tree.filter((e) => e.type === 'blob' && (!prefix || e.path.startsWith(prefix)) && /(^|\/)app\.json$|\.al$/i.test(e.path));
  if (!wanted.some((e) => /\.al$/i.test(e.path)))
    throw new Error(`No .al files found in ${info.owner.login}/${info.name}${prefix ? `/${prefix.slice(0, -1)}` : ''} at ${ref}.`);

  // Public repositories: raw.githubusercontent.com, which doesn't count against the API's hourly limit.
  // Private ones: the API, with the token.
  const raw = (path: string) =>
    `https://raw.githubusercontent.com/${encodeURIComponent(info.owner.login)}/${encodeURIComponent(info.name)}/${commit.sha}/${path.split('/').map(encodeURIComponent).join('/')}`;
  let done = 0;
  onProgress?.(0, wanted.length);
  const files = await pool(wanted, 8, async (e) => {
    let text: string;
    if (info.private) text = await api<string>(`${base}/git/blobs/${e.sha}`, token, 'application/vnd.github.raw+json');
    else {
      const r = await fetch(raw(e.path));
      if (!r.ok) throw new Error(`Couldn’t read ${e.path} from GitHub (${r.status}).`);
      text = await r.text();
    }
    onProgress?.(++done, wanted.length);
    return { path: e.path, text };
  });
  return { files, owner: info.owner.login, repo: info.name, ref, commit: commit.sha, private: info.private, truncated: tree.truncated };
}
