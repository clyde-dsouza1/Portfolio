import { useEffect, useRef } from 'react';
import { registerDrift } from './drift';
import './fx.css';

/** Section background: slow, low-contrast ASCII silhouettes. Colour comes from CSS `color`. */
export function AsciiDrift({ seed = 1, className = '' }: { seed?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return registerDrift(ref.current, seed);
  }, [seed]);
  return <canvas ref={ref} className={`drift ${className}`} aria-hidden="true" />;
}
