import { useEffect, useRef } from 'react';
import { EDGE_RAMP, fbm, hash2, MONO_STACK } from './noise';
import './fx.css';

const CW = 8;
const CH = 12;
const ROWS = 9;

/**
 * Glyph-dithered silhouette edge between a light and a dark section. Sits outside the
 * edge of its (light) section and is drawn in CSS `color` (the light field colour):
 * solid next to the section, breaking into @%#*+=-:. and stray dots outward. Static.
 */
export function RaggedEdge({ side, seed = 3 }: { side: 'top' | 'bottom'; seed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const paint = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.round(ROWS * CH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, ROWS * CH);
      ctx.fillStyle = getComputedStyle(canvas).color;
      ctx.font = `${CH}px ${MONO_STACK}`;
      ctx.textBaseline = 'top';
      const cols = Math.ceil(r.width / CW);
      for (let c = 0; c < cols; c++) {
        // Height of the silhouette in this column, in rows (big slow lobes + small chatter).
        const n = Math.min(1, Math.max(0, (fbm(c * 0.035, 0.5, seed) - 0.28) / 0.44));
        const e = 1 + n * n * (ROWS - 2) + (hash2(c, 9, seed) - 0.5) * 0.9;
        for (let k = 0; k < ROWS; k++) {
          // k = distance in rows from the section edge.
          const y = side === 'top' ? (ROWS - 1 - k) * CH : k * CH;
          const d = e - k;
          if (d > 1.2) {
            ctx.fillRect(c * CW, y, CW + 0.5, CH + 0.5);
          } else if (d > -0.6) {
            const i = Math.min(EDGE_RAMP.length - 1, Math.floor(((1.2 - d) / 1.8) * EDGE_RAMP.length));
            ctx.fillText(EDGE_RAMP[i], c * CW, y);
          } else if (hash2(c, k, seed + 1) < 0.08 / (1 - d)) {
            ctx.fillText('.', c * CW, y);
          }
        }
      }
    };
    const ro = new ResizeObserver(paint);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [side, seed]);

  return <canvas ref={ref} className={`ragged ragged--${side}`} aria-hidden="true" />;
}
