import type { ReactNode } from 'react';
import './ui.css';

type Props = {
  children: ReactNode;
  /** Title-bar text, e.g. "lacrimis.mp4". Omit for a bare double-line frame. */
  title?: string;
  /** Right side of the title bar. */
  meta?: string;
  className?: string;
};

/** DOS window: ╔═╗ double-line frame with an inverted title bar. */
export function DecoFrame({ children, title, meta, className = '' }: Props) {
  return (
    <div className={`win deco ${className}`}>
      {title && (
        <div className="win__bar">
          <span>{title}</span>
          {meta && <span aria-hidden="true">{meta}</span>}
        </div>
      )}
      <div className="deco__body">{children}</div>
    </div>
  );
}
