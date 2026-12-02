import type { ReactNode } from 'react';
import './ui.css';

/** Art-deco corner ornaments as frame details only (stepped brackets + diamond). */
function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg className={`deco__corner deco__corner--${pos}`} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M2 46V2h44" fill="none" strokeWidth="3" />
      <path d="M9 46V9h37" fill="none" strokeWidth="1.5" />
      <path d="M16 46V16h30" fill="none" strokeWidth="1.5" />
      <path d="M24 20l4 4-4 4-4-4z" strokeWidth="0" />
    </svg>
  );
}

export function DecoFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`deco ${className}`}>
      {children}
      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />
    </div>
  );
}
