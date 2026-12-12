import { useEffect, useRef } from 'react';
import { VERSION, VSIX_URL } from '../version';
import { inVSCode } from '../host';

export const WELCOME_KEY = 'bcvc.welcomed';
const FEEDBACK = 'iain@lennoxfamily.net';

/** The app's mark: a posting flowing from a document box through a codeunit into two ledgers. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d4ed8" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#lg-bg)" />
      <path d="M17 32 H27 M37 32 C42 32 41 21 47 21 M37 32 C42 32 41 43 47 43" stroke="#e0e7ff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <rect x="9" y="26" width="10" height="12" rx="2.5" fill="#60a5fa" />
      <path d="M32 24 L40 32 L32 40 L24 32 Z" fill="#f5f3ff" />
      <rect x="45" y="15" width="10" height="12" rx="2.5" fill="#34d399" />
      <rect x="45" y="37" width="10" height="12" rx="2.5" fill="#fbbf24" />
    </svg>
  );
}

export function Welcome({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);

  return (
    <div className="modal-backdrop welcome-backdrop" onMouseDown={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onMouseDown={(e) => e.stopPropagation()}>
        <div className="welcome-hero">
          <Logo size={72} />
          <div>
            <h1 id="welcome-title">
              BC Visual Composer <span className="version-pill">v{VERSION}</span>
            </h1>
            <p className="welcome-tag">See what really happens when Business Central posts.</p>
          </div>
        </div>

        <p>
          Pick a standard process, such as posting a sales order, a purchase invoice or a cash receipt, and step through it one stage at a time. At each
          step you see which tables are read and written, which codeunits run, and which integration events fire, all on a diagram of the objects involved.
        </p>
        <ul className="welcome-points">
          <li>
            <b>Step through a posting</b> with Play or the arrow keys, and click any box for details and links to Microsoft Learn.
          </li>
          <li>
            <b>Search</b> for a table, codeunit or event to see every process and step that uses it.
          </li>
          <li>
            <b>Load your own extension</b>&apos;s AL source to see where it hooks into standard BC. It is read in your browser and nothing is uploaded.
          </li>
        </ul>

        {!inVSCode && (
          <div className="welcome-feedback">
            <b>Use it in VS Code.</b> <a href={VSIX_URL} download>Download the extension</a>, then in VS Code open Extensions, choose{' '}
            <b>…</b> &gt; <b>Install from VSIX…</b> and pick the file. Run <b>BC Visual Composer: Open</b> to see the AL in your open workspace beside
            your code, or right-click a procedure and choose <b>Walk Through from Here</b>.
          </div>
        )}

        <div className="welcome-about">
          <div className="sub-title">About me</div>
          <p>
            I&apos;m <b>Iain Lennox</b>, a Principal Microsoft Architect and AI engineer, and co-founder of Cirrotech. I&apos;ve worked with Business
            Central since its Microsoft NAV days, and I build business systems on Azure, Business Central and Microsoft 365. I built this to make it easier
            to understand, and explain, how BC posts.
          </p>
          <p className="welcome-links">
            <a href="https://notes.lennoxfamily.net" target="_blank" rel="noopener noreferrer">
              notes.lennoxfamily.net
            </a>
            <a href="https://www.linkedin.com/in/iainlennox/" target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            <a href="https://github.com/IainLennox" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </p>
        </div>

        <div className="welcome-feedback">
          <b>Found a bug or have an idea?</b> Please email{' '}
          <a href={`mailto:${FEEDBACK}?subject=${encodeURIComponent('BC Visual Composer feedback')}`}>{FEEDBACK}</a>. Feedback on processes that look
          wrong, or that you would like added, is especially welcome.
        </div>

        <div className="welcome-actions">
          <span className="muted">Open this again from the logo, top left.</span>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Start exploring
          </button>
          <button ref={start} className="primary" onClick={onTour}>
            Take the tour
          </button>
        </div>
      </div>
    </div>
  );
}
