import { forwardRef, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { StageSection } from '../hand/bus';
import type { HoloLayout } from './layout';

type Props = {
  section: StageSection;
  layout: HoloLayout;
  /** Palm position in client px: the panel grows out of and collapses back into it. */
  origin: { x: number; y: number };
  closing: boolean;
  file: string;
  label: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Hologram frame: positions the panel, sets its transform-origin on the palm, and
 * carries the shared look (glow, scanlines, flicker, chromatic edge). Each section's
 * own build animation is keyed off `.holo--<section>` in holo.css.
 */
export const Hologram = forwardRef<HTMLDivElement, Props>(function Hologram(
  { section, layout, origin, closing, file, label, onClose, children },
  ref,
) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = `holo-title-${section}`;

  // move focus into the hologram once it starts projecting
  useEffect(() => {
    const t = window.setTimeout(() => bodyRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, []);

  const style = {
    left: layout.left,
    top: layout.top,
    width: layout.width,
    height: layout.height,
    '--ox': `${origin.x - layout.left}px`,
    '--oy': `${origin.y - layout.top}px`,
  } as CSSProperties;

  return (
    <div
      ref={ref}
      className={`holo holo--${section} ${layout.mobile ? 'holo--mobile' : ''} ${closing ? 'is-out' : 'is-in'}`}
      style={style}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-edge={layout.edge}
    >
      <div className="holo__frame" aria-hidden="true" />
      <header className="holo__bar">
        <span className="holo__file mono" aria-hidden="true">
          <i className="holo__dot" /> {file}
        </span>
        <h2 id={titleId} className="sr-only">
          {label}
        </h2>
        <button type="button" className="holo__close rbtn" onClick={onClose} aria-label={`Close ${label}`}>
          esc · close
        </button>
      </header>
      <div className="holo__body" ref={bodyRef} tabIndex={-1}>
        {children}
      </div>
      <div className="holo__scan" aria-hidden="true" />
    </div>
  );
});
