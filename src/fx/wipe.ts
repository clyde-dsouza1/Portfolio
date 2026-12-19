import { isFrozen, sleep } from '../lib/motion';
import { EDGE_RAMP, fbm, MONO_STACK } from './noise';

/*
 * ASCII silhouette wipe. A noise-driven threshold field over a character grid:
 * cells under the threshold are solid, the fringe is drawn as glyphs @%#*+=-:.
 * The blob floods in from one side, holds while the page changes underneath,
 * then drains away toward another side. Stepped at 24fps for a choppy ASCII feel.
 */

const CW = 10;
const CH = 16;
const FPS = 24;
const BAND = 0.07; // threshold width of the glyph fringe
const FLOOD_FRAMES = 6; // 250ms
const DRAIN_FRAMES = 7; // ~290ms

type Dir = [number, number];
const DIRS: Dir[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];

type Grid = { cols: number; rows: number; w: number; h: number };

/** Field in 0..1: a directional ramp warped by fbm so the front is an organic blob. */
function makeField({ cols, rows }: Grid, [dx, dy]: Dir, seed: number) {
  const f = new Float32Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = x / cols - 0.5;
      const v = (y / rows - 0.5) * (rows * CH) / (cols * CW);
      const ramp = u * dx + v * dy;
      const val = ramp + (fbm(x * 0.06, y * 0.1, seed) - 0.5) * 0.55;
      f[y * cols + x] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const span = max - min || 1;
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - min) / span;
  return f;
}

/**
 * Draw cells with field value below `t` as solid (fringe = glyphs).
 * `keepAbove` flips it: cells ABOVE t stay covered (used for the drain).
 */
function drawMask(ctx: CanvasRenderingContext2D, g: Grid, f: Float32Array, t: number, keepAbove: boolean) {
  ctx.clearRect(0, 0, g.w, g.h);
  for (let y = 0; y < g.rows; y++) {
    let runStart = -1;
    for (let x = 0; x <= g.cols; x++) {
      let d = -1;
      if (x < g.cols) {
        const v = f[y * g.cols + x];
        d = keepAbove ? v - t : t - v;
      }
      if (d > BAND) {
        if (runStart < 0) runStart = x;
        continue;
      }
      if (runStart >= 0) {
        ctx.fillRect(runStart * CW, y * CH, (x - runStart) * CW + 0.5, CH + 0.5);
        runStart = -1;
      }
      if (x < g.cols && d > -BAND * 0.4) {
        const k = Math.min(EDGE_RAMP.length - 1, Math.floor(((BAND - d) / (BAND * 1.4)) * EDGE_RAMP.length));
        ctx.fillText(EDGE_RAMP[k], x * CW, y * CH);
      }
    }
  }
}

const frame = () => sleep(1000 / FPS);
async function steppedFrame() {
  await frame();
  while (isFrozen()) await frame();
}

export async function runWipe(
  canvas: HTMLCanvasElement,
  opts: { title: string; chapter: string; holdFrames: number; during?: () => void | Promise<void> },
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    await opts.during?.();
    return;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.textBaseline = 'top';
  const css = getComputedStyle(document.documentElement);
  const light = css.getPropertyValue('--light').trim() || '#d9d9d9';
  const dark = css.getPropertyValue('--black').trim() || '#0b0b0b';

  const g: Grid = { cols: Math.ceil(w / CW), rows: Math.ceil(h / CH), w, h };
  const seed = (Math.random() * 1000) | 0;
  const inDir = DIRS[(Math.random() * DIRS.length) | 0];
  let outDir = DIRS[(Math.random() * DIRS.length) | 0];
  if (outDir === inDir) outDir = [-inDir[1], inDir[0]];
  const fIn = makeField(g, inDir, seed);
  const fOut = makeField(g, outDir, seed + 31);

  canvas.classList.add('is-on');
  try {
    ctx.font = `${CH}px ${MONO_STACK}`;
    ctx.fillStyle = light;
    // Flood: threshold sweeps up until every cell is solid.
    for (let i = 1; i <= FLOOD_FRAMES; i++) {
      drawMask(ctx, g, fIn, -BAND + (i / FLOOD_FRAMES) * (1 + 2 * BAND), false);
      await steppedFrame();
    }

    // Covered: title card in the middle, page changes underneath.
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = dark;
    const big = Math.min(220, Math.max(56, w * 0.13));
    ctx.font = `${Math.round(big * 0.22)}px VT323, ${MONO_STACK}`;
    ctx.fillText(opts.chapter, w * 0.07, h * 0.5 - big * 0.75);
    ctx.font = `${Math.round(big)}px VT323, ${MONO_STACK}`;
    ctx.fillText(opts.title.toUpperCase(), w * 0.07, h * 0.5 - big * 0.4, w * 0.86);
    await opts.during?.();
    for (let i = 0; i < Math.max(1, opts.holdFrames); i++) await steppedFrame();

    // Drain: the silhouette recedes toward a different side.
    ctx.font = `${CH}px ${MONO_STACK}`;
    ctx.fillStyle = light;
    for (let i = 1; i <= DRAIN_FRAMES; i++) {
      drawMask(ctx, g, fOut, -BAND + (i / DRAIN_FRAMES) * (1 + 2 * BAND), true);
      await steppedFrame();
    }
  } finally {
    ctx.clearRect(0, 0, w, h);
    canvas.classList.remove('is-on');
  }
}
