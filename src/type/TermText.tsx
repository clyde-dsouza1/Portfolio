import type { ElementType } from 'react';
import './type.css';

type Props = {
  text: string;
  as?: ElementType;
  /** Blinking block caret after the text. */
  caret?: boolean;
  /** Faint offset ghost (CRT misconvergence). */
  ghost?: boolean;
  className?: string;
};

/** Terminal line: phosphor text with an optional misconverged ghost and a blinking caret. */
export function TermText({ text, as: Tag = 'span', caret = false, ghost = true, className = '' }: Props) {
  return (
    <Tag className={`term ${ghost ? 'term--ghost' : ''} ${className}`} data-ghost={text}>
      {text}
      {caret && <span className="caret" aria-hidden="true" />}
    </Tag>
  );
}
