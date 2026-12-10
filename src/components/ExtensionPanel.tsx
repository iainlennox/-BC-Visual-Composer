import { useEffect, useRef, useState } from 'react';
import type { BuildResult } from '../ext/build';
import { readFileList, type RawFile } from '../ext/load';

interface Props {
  summaries: BuildResult['summaries'];
  persisted: boolean;
  overlays: boolean;
  onOverlays: (on: boolean) => void;
  error: string | null;
  onLoad: (read: () => Promise<RawFile[]>) => Promise<void>;
  onRemove: (slug: string) => void;
}

export function ExtensionPanel({ summaries, persisted, overlays, onOverlays, error, onLoad, onRemove }: Props) {
  const folderRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  // Folded to one line until the user opens it or loads something: most visitors never will.
  const [open, setOpen] = useState(() => summaries.length > 0 || localStorage.getItem('bcvc.extOpen') === '1');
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
          <span className={`chev ${open ? 'open' : ''}`}>›</span> Your extensions
          {summaries.length > 0 && <span className="area-count">{summaries.length}</span>}
        </button>
        {open && (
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
          and kept only here, in local storage. Nothing is uploaded. You can also drag a folder onto the page.
        </p>
      )}

      {summaries.map((s) => (
        <div key={s.slug} className="ext-item">
          <div className="ext-name">
            <span className="ext-tag">EXT</span> {s.name}
            <button className="ext-remove" title={`Remove ${s.name} from this browser`} onClick={() => onRemove(s.slug)}>
              ×
            </button>
          </div>
          <div className="ext-meta">
            {s.objects} objects · {s.entries} entry point{s.entries === 1 ? '' : 's'} · {s.hooks} hook{s.hooks === 1 ? '' : 's'} in standard processes
          </div>
          {s.warnings.length > 0 && <div className="ext-warn" title={s.warnings.join('\n')}>{s.warnings.length} file(s) not understood</div>}
        </div>
      ))}

      <div className="ext-actions">
        <button onClick={() => folderRef.current?.click()} disabled={busy}>
          {busy ? 'Reading…' : 'Load folder…'}
        </button>
        <button onClick={() => fileRef.current?.click()} disabled={busy} title="A .zip of the source, .al files, or an .app built with source included">
          Zip / files…
        </button>
      </div>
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
