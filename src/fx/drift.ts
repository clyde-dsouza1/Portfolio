import { isFrozen, prefersReducedMotion } from '../lib/motion';
import { DRIFT_RAMP, fbm, hash2, MONO_STACK } from './noise';

/*
 * Ambient ASCII drift: slow noise blobs drawn as sparse glyphs ( . : ; i ) into
 * small canvases behind sections. ONE shared rAF for every canvas, stepped to
 * 12fps, and only canvases on screen are drawn. Reduced motion = one static frame.
 */

const CELL = 18;
const FPS = 12;
const DPR_CAP = 1;

type Item = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  seed: number;
  visible: boolean;
  color: string;
  cols: number;
  rows: number;
  ro: ResizeObserver;
  io: IntersectionObserver;
};

const items = new Set<Item>();
let raf = 0;
let last = 0;

function draw(it: Item, t: number) {
  const { ctx, cols, rows, seed } = it;
  ctx.clearRect(0, 0, it.canvas.width, it.canvas.height);
  ctx.fillStyle = it.color;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // Sparse lattice: skip ~half the cells so blobs read as dust, not text.
      if (hash2(x, y, seed) < 0.45) continue;
      const v = fbm(x * 0.07 + t * 0.06, y * 0.09 - t * 0.04, seed);
      if (v < 0.6) continue;
      const k = Math.min(DRIFT_RAMP.length - 1, Math.floor(((v - 0.6) / 0.3) * DRIFT_RAMP.length));
      ctx.fillText(DRIFT_RAMP[k], x * CELL, y * CELL);
    }
  }
}

function loop(now: number) {
  raf = requestAnimationFrame(loop);
  if (now - last < 1000 / FPS) return;
  last = now;
  if (document.hidden || isFrozen()) return;
  const t = now / 1000;
  items.forEach((it) => it.visible && draw(it, t));
}

function resize(it: Item) {
  const r = it.canvas.getBoundingClientRect();
  const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  it.canvas.width = Math.max(1, Math.round(r.width * dpr));
  it.canvas.height = Math.max(1, Math.round(r.height * dpr));
  it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  it.ctx.font = `13px ${MONO_STACK}`;
  it.ctx.textBaseline = 'top';
  it.color = getComputedStyle(it.canvas).color;
  it.cols = Math.ceil(r.width / CELL);
  it.rows = Math.ceil(r.height / CELL);
  draw(it, performance.now() / 1000);
}

export function registerDrift(canvas: HTMLCanvasElement, seed: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const it = { canvas, ctx, seed, visible: false, color: '#666', cols: 0, rows: 0 } as Item;
  it.ro = new ResizeObserver(() => resize(it));
  it.io = new IntersectionObserver(([e]) => {
    it.visible = e.isIntersecting;
  });
  it.ro.observe(canvas);
  it.io.observe(canvas);
  items.add(it);
  if (!raf && !prefersReducedMotion()) raf = requestAnimationFrame(loop);
  return () => {
    it.ro.disconnect();
    it.io.disconnect();
    items.delete(it);
    if (!items.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
