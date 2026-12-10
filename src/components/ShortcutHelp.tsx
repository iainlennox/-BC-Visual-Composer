const KEYS: [string[], string][] = [
  [['→', '←'], 'Next / previous step (one call at a time in the Sequence view)'],
  [['↓', '↑'], 'Next / previous call (Sequence view)'],
  [['Space'], 'Play / pause'],
  [['F'], 'Change focus: hide, fade or show everything off the current path'],
  [['/'], 'Search tables, codeunits and events across all processes'],
  [['Esc'], 'Close the details panel, search or this list'],
  [['?'], 'Show this list'],
];

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Keyboard shortcuts</h3>
          <button className="close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <table className="keys">
          <tbody>
            {KEYS.map(([keys, what]) => (
              <tr key={what}>
                <td>
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </td>
                <td>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">Also: drag a panel&apos;s edge to resize it, double-click the edge to hide it.</p>
      </div>
    </div>
  );
}
