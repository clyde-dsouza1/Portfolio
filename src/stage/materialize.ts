import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';

/* ------------------------------------------------------------------
   Glyph materialiser: text resolves out of ASCII noise, character by
   character, in a chosen order. Writes straight into an element's
   textContent (no React re-render per frame).
   ------------------------------------------------------------------ */

export type RevealOrder = 'rtl' | 'ltr' | 'ttb' | 'btt' | 'rain' | 'random' | 'center';

export type MaterializeOptions = {
  order?: RevealOrder;
  /** Total time for the reveal front to cross the text, ms. */
  duration?: number;
  delay?: number;
  /** Width of the "noise" band ahead of the solved text, 0..1. */
  band?: number;
  /** Glyphs used for the noise band. */
  noise?: string;
  onDone?: () => void;
};

const NOISE = '.:°o0O@*+=~-';

/** Cheap stable hash → 0..1 */
const h01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function revealTimes(lines: string[], order: RevealOrder): number[][] {
  const H = Math.max(1, lines.length - 1);
  const W = Math.max(1, ...lines.map((l) => l.length - 1));
  return lines.map((line, r) =>
    [...line].map((_, c) => {
      const j = h01(r * 977 + c * 131) * 0.12;
      switch (order) {
        case 'rtl':
          return (1 - c / W) * 0.88 + j;
        case 'ltr':
          return (c / W) * 0.88 + j;
        case 'ttb':
          return (r / H) * 0.7 + h01(c * 17) * 0.18 + j * 0.5;
        case 'btt':
          return (1 - r / H) * 0.7 + h01(c * 17) * 0.18 + j * 0.5;
        case 'rain':
          return h01(c * 53 + 7) * 0.55 + (r / H) * 0.33 + j * 0.5;
        case 'center':
          return (Math.abs(c - W / 2) / (W / 2)) * 0.85 + j;
        default:
          return h01(r * 31 + c * 7 + 3) * 0.95;
      }
    }),
  );
}

/** Starts a reveal on `el`. Returns a cancel function (which snaps to the final text). */
export function materialize(el: HTMLElement, text: string, opts: MaterializeOptions = {}): () => void {
  const { order = 'ltr', duration = 900, delay = 0, band = 0.16, noise = NOISE, onDone } = opts;
  if (prefersReducedMotion()) {
    el.textContent = text;
    onDone?.();
    return () => {};
  }
  const lines = text.split('\n');
  const times = revealTimes(lines, order);
  let raf = 0;
  let start = 0;
  let lastPaint = 0;
  el.textContent = lines.map((l) => ' '.repeat(l.length)).join('\n');

  const paint = (p: number) => {
    let out = '';
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      const tr = times[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        const t = tr[c];
        if (ch === ' ') out += ' ';
        else if (p >= t) out += ch;
        else if (p >= t - band) out += noise[(Math.random() * noise.length) | 0];
        else out += ' ';
      }
      if (r < lines.length - 1) out += '\n';
    }
    el.textContent = out;
  };

  const tick = (now: number) => {
    if (!start) start = now + delay;
    const p = (now - start) / duration;
    if (p < 0) {
      raf = requestAnimationFrame(tick);
      return;
    }
    // noise updates on ~30fps steps so it reads as flicker, not soup
    if (now - lastPaint > 33 || p >= 1 + band) {
      lastPaint = now;
      paint(Math.min(p, 1 + band));
    }
    if (p >= 1 + band) {
      el.textContent = text;
      raf = 0;
      onDone?.();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    el.textContent = text;
  };
}

/** Hook form: materialises `text` into the returned ref when `play` turns true. */
export function useMaterialize<T extends HTMLElement>(text: string, opts: MaterializeOptions & { play?: boolean } = {}) {
  const ref = useRef<T>(null);
  const { play = true, order, duration, delay, band, noise } = opts;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!play) {
      el.textContent = text.replace(/[^\n]/g, ' ');
      return;
    }
    return materialize(el, text, { order, duration, delay, band, noise });
  }, [text, play, order, duration, delay, band, noise]);
  return ref;
}
