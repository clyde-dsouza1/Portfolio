import { useEffect, useRef } from 'react';
import { isFrozen, useReducedMotion } from '../lib/motion';

/**
 * Shared SVG filters for "line boil": outlines wobble at ~8fps by swapping the
 * turbulence seed. One interval drives every boiling element on the page.
 */
export function BoilFilter() {
  const a = useRef<SVGFETurbulenceElement>(null);
  const b = useRef<SVGFETurbulenceElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    let k = 0;
    const id = window.setInterval(() => {
      if (document.hidden || isFrozen()) return;
      k = (k + 1) % 3;
      a.current?.setAttribute('seed', String(k + 1));
      b.current?.setAttribute('seed', String(k + 7));
    }, 125);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter id="boil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence ref={a} type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="1" />
        <feDisplacementMap in="SourceGraphic" scale="3.5" />
      </filter>
      <filter id="boil-strong" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence ref={b} type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale="7" />
      </filter>
    </svg>
  );
}
