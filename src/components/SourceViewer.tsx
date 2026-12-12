import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SOURCE_COMMIT, fetchSource, githubUrl, isLocalPath, localInfo, type SourceRequest } from '../data/source';
import { inVSCode, openInEditor } from '../host';
import { fileUrl, repoUrl } from '../ext/github';

/** Opens the in-app source viewer. Provided by App. */
export const SourceContext = createContext<(req: SourceRequest) => void>(() => {});
export const useOpenSource = () => useContext(SourceContext);

const ROW = 19;
const OVERSCAN = 30;

// ---------- A small AL highlighter (one line at a time) ----------

const KEYWORDS = new Set(
  (
    'and begin case codeunit const do downto else end enum exit false for foreach if in internal interface local ' +
    'not of or page procedure protected query record repeat report table tableextension pageextension then to trigger ' +
    'true until var while with xor div mod event temporary label namespace using extends implements asserterror'
  ).split(' '),
);
const TYPES = new Set(
  'boolean code integer decimal text date time datetime guid option biginteger dateformula duration recordid recordref fieldref blob media list dictionary jsonobject jsonarray jsontoken'.split(
    ' ',
  ),
);
const TOKEN = /(\/\/.*$)|('(?:[^']|'')*'?)|("(?:[^"]|"")*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;

function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  const attr = /^\s*\[/.test(line);
  let m: RegExpExecArray | null;
  let i = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    const [t, comment, str, quoted, num, word] = m;
    let cls = '';
    if (comment) cls = 'al-c';
    else if (str) cls = 'al-s';
    else if (quoted) cls = 'al-q';
    else if (num) cls = 'al-n';
    else if (word) {
      const w = word.toLowerCase();
      cls = attr ? 'al-a' : KEYWORDS.has(w) ? 'al-k' : TYPES.has(w) ? 'al-t' : '';
    }
    out.push(cls ? <span key={i++} className={cls}>{t}</span> : t);
  }
  return out;
}

// ---------- The viewer ----------

interface Props {
  req: SourceRequest;
  /** true = a panel beside the diagram; false = a pop-up over everything. */
  docked: boolean;
  /** False on a narrow screen, where there is no room to dock beside the diagram. */
  canDock?: boolean;
  onDock: (docked: boolean) => void;
  onClose: () => void;
}

export function SourceViewer({ req, docked, canDock = true, onDock, onClose }: Props) {
  const [lines, setLines] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState(req.line);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);
  const [query, setQuery] = useState('');
  const [hit, setHit] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  // A loaded extension's file is read from this browser; Microsoft's come from GitHub.
  const local = isLocalPath(req.path) ? localInfo(req.path) : null;
  // Microsoft's file on GitHub, or the extension's own repository at the commit that was read (if it came from GitHub).
  const linkTo = (line: number) => (local ? (local.github ? fileUrl(local.github, local.file, line) : undefined) : githubUrl(req.path, line));
  const shownPath = local ? local.file : req.path;
  const file = shownPath.split('/').pop()!;
  const folder = shownPath.slice(0, -file.length - 1);

  useEffect(() => {
    let live = true;
    setLines(null);
    setError(null);
    fetchSource(req.path)
      .then((l) => live && setLines(l))
      .catch((e) => live && setError(String(e.message ?? e)));
    return () => {
      live = false;
    };
  }, [req.path]);

  const jump = (line: number) => {
    setFocus(line);
    const el = scroller.current;
    if (el) el.scrollTop = Math.max(0, (line - 1) * ROW - el.clientHeight / 2 + ROW / 2);
  };

  // Once loaded, centre the requested line.
  useLayoutEffect(() => {
    if (!lines || !scroller.current) return;
    setViewH(scroller.current.clientHeight);
    jump(req.line);
  }, [lines, req]); // eslint-disable-line react-hooks/exhaustive-deps

  // Switching between pop-up and docked builds a new scroller: keep the focused line in view.
  useLayoutEffect(() => {
    if (lines) jump(focus);
  }, [docked]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the visible-row count right as the panel or window changes size.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [docked, lines === null]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!lines || q.length < 2) return [];
    const out: number[] = [];
    lines.forEach((l, i) => l.toLowerCase().includes(q) && out.push(i + 1));
    return out;
  }, [lines, query]);

  const go = (dir: 1 | -1) => {
    if (!matches.length) return;
    // From the current position: the next match after (or before) the focused line.
    let n = dir === 1 ? matches.findIndex((l) => l > focus) : matches.length - 1 - [...matches].reverse().findIndex((l) => l < focus);
    if (dir === -1 && n === matches.length) n = -1;
    if (n < 0) n = dir === 1 ? 0 : matches.length - 1;
    setHit(n);
    jump(matches[n]);
  };

  const marks = new Map((req.marks ?? []).map((m) => [m.line, m.label]));
  const matchSet = new Set(matches);
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN);
  const last = lines ? Math.min(lines.length, Math.ceil((scrollTop + viewH) / ROW) + OVERSCAN) : 0;
  const gutter = lines ? String(lines.length).length : 4;

  const viewer = (
      <div
        className={`src-viewer ${docked ? 'src-docked' : ''}`}
        role={docked ? 'complementary' : 'dialog'}
        aria-modal={docked ? undefined : true}
        aria-label={`Source: ${file}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="src-head">
          <div className="src-title">
            <span className="src-icon">{'</>'}</span>
            <div>
              <strong>
                {local && <span className="ext-tag" title={`From your extension ${local.extension}`}>EXT</span>} {req.title}
              </strong>
              <div className="src-path" title={shownPath}>
                {folder && `${folder}/`}
                <b>{file}</b>
              </div>
            </div>
          </div>
          <div className="src-tools">
            {req.marks && req.marks.length > 0 && (
              <div className="src-marks">
                {req.marks.map((m) => (
                  <button key={m.line} className={focus === m.line ? 'on' : ''} onClick={() => jump(m.line)} title={`Go to line ${m.line}`}>
                    {m.label} <span>L{m.line}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="src-find">
              <input
                type="search"
                placeholder="Find in file…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHit(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') go(e.shiftKey ? -1 : 1);
                }}
                aria-label="Find in file"
              />
              {query.trim().length >= 2 && <span className="muted">{matches.length ? `${hit + 1} / ${matches.length}` : 'none'}</span>}
            </div>
            {inVSCode && local?.workspacePath !== undefined && (
              <button className="src-gh" onClick={() => openInEditor(local.workspacePath!, focus)} title="Open this file at this line in the editor">
                Open in editor
              </button>
            )}
            {linkTo(focus) && (
              <a
                className="src-gh"
                href={linkTo(focus)}
                target="_blank"
                rel="noreferrer"
                title={local?.github?.private ? 'Open this file at this line in your repository (needs access to it)' : 'Open this file at this line on github.com'}
              >
                Open on GitHub ↗
              </a>
            )}
            {canDock && (
            <button
              className="src-dock"
              onClick={() => onDock(!docked)}
              title={docked ? 'Pop the source out over the page' : 'Dock the source beside the diagram, so you can see both'}
              aria-label={docked ? 'Pop out' : 'Dock beside the diagram'}
            >
              {docked ? '⧉ Pop out' : '◨ Dock to side'}
            </button>
            )}
            <button className="close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        </div>

        <div className="src-body" ref={scroller} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)} tabIndex={0}>
          {!lines && !error && <div className="src-msg">Loading {file}{local ? '' : ' from GitHub'}…</div>}
          {error && (
            <div className="src-msg">
              Couldn&apos;t load the file ({error}).{' '}
              {linkTo(req.line) && (
                <a href={linkTo(req.line)} target="_blank" rel="noreferrer">
                  Open it on GitHub instead ↗
                </a>
              )}
            </div>
          )}
          {lines && (
            <div className="src-lines" style={{ height: lines.length * ROW, ['--gutter' as string]: `${gutter + 2}ch` }}>
              {lines.slice(first, last).map((text, k) => {
                const n = first + k + 1;
                const cls = [n === focus && 'focus', marks.has(n) && 'mark', matchSet.has(n) && 'hit'].filter(Boolean).join(' ');
                return (
                  <div key={n} className={`src-line ${cls}`} style={{ top: (n - 1) * ROW }}>
                    <button className="src-ln" onClick={() => setFocus(n)} title={linkTo(n) ? 'Select this line (Open on GitHub goes here)' : 'Select this line'}>
                      {n}
                    </button>
                    <code>{highlight(text)}</code>
                    {marks.has(n) && <span className="src-mark-label">{marks.get(n)}</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="src-foot">
          {local ? (
            <span title="Read from the files you loaded. They stay in this browser and are never uploaded.">
              Your extension: <b>{local.extension}</b>
              {local.github ? (
                <>
                  {' '}
                  · from{' '}
                  <a href={repoUrl(local.github)} target="_blank" rel="noreferrer">
                    {local.github.owner}/{local.github.repo}
                  </a>{' '}
                  at <code>{local.github.commit.slice(0, 7)}</code>
                </>
              ) : (
                ' · kept only in this browser'
              )}
            </span>
          ) : (
            <span>
              <a href="https://github.com/microsoft/BCApps" target="_blank" rel="noreferrer">
                microsoft/BCApps
              </a>{' '}
              at <code>{SOURCE_COMMIT.slice(0, 7)}</code> · MIT licence
            </span>
          )}
          <span>{lines ? `${lines.length.toLocaleString()} lines · line ${focus}` : ''}</span>
        </div>
      </div>
  );

  if (docked) return viewer;
  return (
    <div className="modal-backdrop src-backdrop" onMouseDown={onClose}>
      {viewer}
    </div>
  );
}
