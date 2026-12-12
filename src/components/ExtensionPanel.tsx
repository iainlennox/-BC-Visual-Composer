import { useEffect, useRef, useState } from 'react';
import type { BuildResult } from '../ext/build';
import { readFileList, type RawFile } from '../ext/load';
import { NEW_TOKEN_URL, getToken, parseRepo, repoUrl, setToken, type GitHubOrigin, type RepoTarget } from '../ext/github';

interface Props {
  summaries: BuildResult['summaries'];
  persisted: boolean;
  overlays: boolean;
  onOverlays: (on: boolean) => void;
  error: string | null;
  onLoad: (read: () => Promise<RawFile[]>) => Promise<boolean>;
  onLoadGitHub: (target: RepoTarget, token: string, onProgress: (done: number, total: number) => void) => Promise<boolean>;
  onRemove: (slug: string) => void;
  /**
   * In VS Code: when the workspace was last read (null until it has been). The workspace is the source
   * there, so the panel shows that instead of the load buttons.
   */
  workspaceAt?: Date | null;
}

/** Short form of a GitHub origin for the extension list, e.g. "owner/repo · main @ 1a2b3c4". */
const originLabel = (g: GitHubOrigin) => `${g.owner}/${g.repo}${g.root ? `/${g.root}` : ''} · ${g.ref} @ ${g.commit.slice(0, 7)}`;

export function ExtensionPanel({ summaries, persisted, overlays, onOverlays, error, onLoad, onLoadGitHub, onRemove, workspaceAt }: Props) {
  const workspace = workspaceAt !== undefined;
  const folderRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  // Load from GitHub: the form, and progress while reading.
  const [gh, setGh] = useState<{ repo: string; ref: string; token: string; note?: string } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);

  const runGitHub = async (target: RepoTarget, token: string) => {
    setBusy(true);
    setProgress('Contacting GitHub…');
    try {
      return await onLoadGitHub(target, token, (done, total) => setProgress(`Reading ${done} of ${total} files…`));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const submitGitHub = async () => {
    if (!gh) return;
    const target = parseRepo(gh.repo);
    if (!target) {
      setGh({ ...gh, note: 'Enter the repository as owner/name, or paste its github.com address.' });
      return;
    }
    if (gh.ref.trim()) target.ref = gh.ref.trim();
    const token = gh.token.trim();
    setToken(token);
    if (await runGitHub(target, token)) setGh(null);
  };

  /** Read the latest commit of the branch or tag an extension was loaded from. */
  const refresh = async (slug: string, g: GitHubOrigin) => {
    const token = getToken();
    if (g.private && !token) {
      setGh({ repo: `${g.owner}/${g.repo}${g.root ? `/tree/${g.ref}/${g.root}` : ''}`, ref: g.root ? '' : g.ref, token: '', note: 'Add your token again to refresh this private repository. It is kept only for this browser tab.' });
      return;
    }
    setRefreshing(slug);
    await runGitHub({ owner: g.owner, repo: g.repo, ref: g.ref, path: g.root || undefined }, token);
    setRefreshing(null);
  };
  // Folded to one line until the user opens it or loads something: most visitors never will.
  const [open, setOpen] = useState(() => workspace || summaries.length > 0 || localStorage.getItem('bcvc.extOpen') === '1');
  useEffect(() => localStorage.setItem('bcvc.extOpen', open ? '1' : '0'), [open]);
  useEffect(() => {
    if (summaries.length || error) setOpen(true);
  }, [summaries.length, error]);

  // React has no typed prop for folder pickers.
  useEffect(() => {
    folderRef.current?.setAttribute('webkitdirectory', '');
    folderRef.current?.setAttribute('directory', '');
  }, []);

  const pick = (input: HTMLInputElement) => {
    const files = input.files;
    if (!files?.length) return;
    setBusy(true);
    onLoad(() => readFileList(files)).finally(() => {
      setBusy(false);
      input.value = '';
    });
  };

  return (
    <div className="ext-panel">
      <div className="panel-title ext-title">
        <button className="ext-fold" onClick={() => setOpen(!open)} aria-expanded={open} title={open ? 'Fold' : 'Load your own extension to see how it hooks into BC'}>
          <span className={`chev ${open ? 'open' : ''}`}>›</span> {workspace ? 'This workspace' : 'Your extensions'}
          {summaries.length > 0 && <span className="area-count">{summaries.length}</span>}
        </button>
        {open && !workspace && (
          <button className="link" onClick={() => setHelp(!help)} aria-expanded={help}>
            {help ? 'hide help' : 'how?'}
          </button>
        )}
      </div>
      {open && (
      <>
      {help && (
        <p className="ext-help">
          Load an extension&apos;s AL source to see where it hooks into standard BC and to step through its code. It is read in your browser
          and kept only here, in local storage. Nothing is uploaded. You can also drag a folder onto the page, or read it from a GitHub
          repository: GitHub sends the code straight to this page.
        </p>
      )}

      {summaries.map((s) => (
        <div key={s.slug} className="ext-item">
          <div className="ext-name">
            <span className="ext-tag">EXT</span> {s.name}
            {s.github && (
              <button
                className="ext-refresh"
                title={`Read the latest ${s.github.ref} from GitHub`}
                aria-label={`Refresh ${s.name} from GitHub`}
                disabled={busy}
                onClick={() => refresh(s.slug, s.github!)}
              >
                {refreshing === s.slug ? '…' : '↻'}
              </button>
            )}
            {s.workspace === undefined && (
              <button className="ext-remove" title={`Remove ${s.name} from this browser`} onClick={() => onRemove(s.slug)}>
                ×
              </button>
            )}
          </div>
          {s.workspace !== undefined && (
            <div className="ext-origin" title="Read from the open workspace. It updates when you save.">
              In this workspace{s.workspace ? ` · ${s.workspace}` : ''}
            </div>
          )}
          {s.github && (
            <a className="ext-origin" href={repoUrl(s.github)} target="_blank" rel="noreferrer" title={`Read from GitHub at commit ${s.github.commit}`}>
              {s.github.private ? '🔒 ' : ''}
              {originLabel(s.github)}
            </a>
          )}
          <div className="ext-meta">
            {s.objects} objects · {s.entries} entry point{s.entries === 1 ? '' : 's'} · {s.hooks} hook{s.hooks === 1 ? '' : 's'} in standard processes
          </div>
          {s.warnings.length > 0 && <div className="ext-warn" title={s.warnings.join('\n')}>{s.warnings.length} file(s) not understood</div>}
        </div>
      ))}

      {workspace && (
        <div className="ext-status" title="Read from the open folders. It updates when you save a .al file or app.json.">
          {workspaceAt
            ? summaries.length
              ? `Updated ${workspaceAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · updates on save`
              : 'No AL extension found in this workspace (no .al files).'
            : 'Reading the workspace…'}
        </div>
      )}
      {!workspace && (
      <div className="ext-actions">
        <button onClick={() => folderRef.current?.click()} disabled={busy} title="Load the extension's folder (with app.json and its .al files)">
          {busy ? 'Reading…' : 'Folder…'}
        </button>
        <button onClick={() => fileRef.current?.click()} disabled={busy} title="A .zip of the source, .al files, or an .app built with source included">
          Zip / files…
        </button>
        <button
          onClick={() => setGh(gh ? null : { repo: '', ref: '', token: getToken() })}
          disabled={busy}
          aria-expanded={!!gh}
          title="Read an extension from a GitHub repository, public or private"
        >
          GitHub…
        </button>
      </div>
      )}
      {gh && (
        <form
          className="gh-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitGitHub();
          }}
        >
          <label>
            <span>Repository</span>
            <input
              autoFocus
              value={gh.repo}
              onChange={(e) => setGh({ ...gh, repo: e.target.value, note: undefined })}
              placeholder="owner/name or github.com link"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <label>
            <span>
              Branch or tag <span className="muted">(optional)</span>
            </span>
            <input value={gh.ref} onChange={(e) => setGh({ ...gh, ref: e.target.value })} placeholder="the default branch" spellCheck={false} autoComplete="off" />
          </label>
          <label>
            <span>
              Token <span className="muted">(private repositories)</span>
            </span>
            <input
              type="password"
              value={gh.token}
              onChange={(e) => setGh({ ...gh, token: e.target.value })}
              placeholder="github_pat_…"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <p className="gh-hint">
            Use a{' '}
            <a href={NEW_TOKEN_URL} target="_blank" rel="noreferrer">
              fine-grained token ↗
            </a>{' '}
            with access to just this repository and <b>Contents: Read-only</b>. It is sent only to GitHub, kept for this browser tab, and
            never saved with the extension.
          </p>
          {gh.note && <div className="ext-warn">{gh.note}</div>}
          <div className="gh-buttons">
            <button type="submit" className="primary" disabled={busy || !gh.repo.trim()}>
              {busy ? 'Reading…' : 'Load'}
            </button>
            <button type="button" onClick={() => setGh(null)} disabled={busy}>
              Cancel
            </button>
            {getToken() && (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setToken('');
                  setGh({ ...gh, token: '' });
                }}
                title="Forget the token for this tab"
              >
                Forget token
              </button>
            )}
          </div>
        </form>
      )}
      {progress && <div className="ext-progress">{progress}</div>}
      {summaries.length > 0 && (
        <label className="ext-toggle">
          <input type="checkbox" checked={overlays} onChange={(e) => onOverlays(e.target.checked)} /> Show hooks on standard processes
        </label>
      )}
      {!persisted && <div className="ext-warn">Too large to remember in this browser. It will be gone after a reload.</div>}
      {error && <div className="ext-error">{error}</div>}
      </>
      )}
      <input ref={folderRef} type="file" hidden onChange={(e) => pick(e.currentTarget)} />
      <input ref={fileRef} type="file" hidden multiple accept=".al,.json,.zip,.app" onChange={(e) => pick(e.currentTarget)} />
    </div>
  );
}
