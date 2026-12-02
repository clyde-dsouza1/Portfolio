import { useSyncExternalStore } from 'react';

/* ---------- timing ---------- */

/** One film frame at 24fps. Flash cards and impact frames are counted in these. */
export const FRAME = 1000 / 24;
/** Things inside the page animate "on twos": 12 drawings per second. */
export const TWOS_FPS = 12;

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const nextPaint = () =>
  new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/* ---------- eases ---------- */

/** Overshoot curve from the brief: cubic-bezier(.2,1.8,.4,1), sampled for GSAP. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (sx(t) - x) / d;
    }
    return sy(Math.min(1, Math.max(0, t)));
  };
}

export const snap = cubicBezier(0.2, 1.8, 0.4, 1);
export const SNAP_CSS = 'cubic-bezier(.2,1.8,.4,1)';

/**
 * Wraps an ease so it only changes value on whole drawings: animation "on twos".
 * `drawings` = how many distinct poses over the whole tween.
 */
export const onTwos =
  (ease: (t: number) => number, drawings: number) =>
  (t: number) =>
    t >= 1 ? 1 : ease(Math.floor(t * drawings) / drawings);

/** Number of drawings for a tween of `seconds` at 12fps. */
export const drawingsFor = (seconds: number) => Math.max(2, Math.round(seconds * TWOS_FPS));

/* ---------- reduced motion ---------- */

const RM_QUERY = '(prefers-reduced-motion: reduce)';
const mql = typeof window !== 'undefined' ? window.matchMedia(RM_QUERY) : null;

export const prefersReducedMotion = () => !!mql?.matches;

const subscribe = (cb: () => void) => {
  mql?.addEventListener('change', cb);
  return () => mql?.removeEventListener('change', cb);
};

export const useReducedMotion = () => useSyncExternalStore(subscribe, prefersReducedMotion, () => false);

/* ---------- flash limiter (seizure safety) ---------- */

/**
 * Every full-screen flash, impact frame or text card asks here first.
 * Hard cap: at most 3 flashes inside any rolling 1000ms window.
 */
const flashLog: number[] = [];
const MAX_FLASHES = 3;
const WINDOW_MS = 1000;

export function requestFlash(): boolean {
  if (prefersReducedMotion()) return false;
  const now = performance.now();
  while (flashLog.length && now - flashLog[0] > WINDOW_MS) flashLog.shift();
  if (flashLog.length >= MAX_FLASHES) return false;
  flashLog.push(now);
  return true;
}

/* ---------- global freeze (hit-stop) ---------- */

let frozen = false;
export const isFrozen = () => frozen;
export function setFrozen(v: boolean) {
  frozen = v;
  document.documentElement.classList.toggle('is-frozen', v);
}
