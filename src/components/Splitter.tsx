import { useRef } from 'react';

interface Props {
  /** 'col' = a vertical bar that changes a width; 'row' = a horizontal bar that changes a height. */
  dir: 'col' | 'row';
  value: number;
  min: number;
  max: number;
  /** +1 if dragging right/down makes the panel bigger, -1 if it makes it smaller. */
  sign: 1 | -1;
  onChange: (v: number) => void;
  /** Collapse / expand. Also on double-click and Enter. */
  onToggle?: () => void;
  collapsed?: boolean;
  /** What the bar resizes, for tooltips and screen readers. */
  label: string;
  /** Arrow on the collapse button, pointing the way the panel will go. */
  icon?: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));

/** Drag to resize, double-click or press the button to collapse. Keyboard: arrows resize, Enter toggles. */
export function Splitter({ dir, value, min, max, sign, onChange, onToggle, collapsed, label, icon }: Props) {
  const drag = useRef<{ pos: number; v: number } | null>(null);
  const pos = (e: { clientX: number; clientY: number }) => (dir === 'col' ? e.clientX : e.clientY);
  const end = () => {
    drag.current = null;
    document.body.classList.remove('resizing', `resizing-${dir}`);
  };

  return (
    <div
      className={`splitter splitter-${dir} ${collapsed ? 'is-collapsed' : ''}`}
      role="separator"
      aria-orientation={dir === 'col' ? 'vertical' : 'horizontal'}
      aria-label={`Resize ${label}`}
      aria-valuenow={collapsed ? 0 : value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={`Drag to resize ${label}${onToggle ? ' · double-click to ' + (collapsed ? 'show' : 'hide') : ''}`}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
        if (collapsed) {
          onToggle?.();
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { pos: pos(e), v: value };
        document.body.classList.add('resizing', `resizing-${dir}`);
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(clamp(drag.current.v + sign * (pos(e) - drag.current.pos), min, max));
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onToggle?.()}
      onKeyDown={(e) => {
        const grow = dir === 'col' ? { ArrowRight: sign, ArrowLeft: -sign } : { ArrowDown: sign, ArrowUp: -sign };
        const d = grow[e.key as keyof typeof grow];
        if (d && !collapsed) {
          e.preventDefault();
          e.stopPropagation();
          onChange(clamp(value + d * 24, min, max));
        } else if (e.key === 'Enter' && onToggle) {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      {onToggle && (
        <button className="splitter-btn" onClick={onToggle} title={collapsed ? `Show ${label}` : `Hide ${label}`} aria-label={collapsed ? `Show ${label}` : `Hide ${label}`}>
          {icon}
        </button>
      )}
    </div>
  );
}
