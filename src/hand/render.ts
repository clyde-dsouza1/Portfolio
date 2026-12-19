/* ------------------------------------------------------------------
   ASCII raymarcher. Orthographic camera looking down -z.
   Each character cell gets two square-ish samples (top/bottom half) so
   silhouettes can use half-cell glyphs ( ' ` vs . , ) like the reference.
   ------------------------------------------------------------------ */
import { BOX_STRIDE, CAP_STRIDE, type Scene } from './skeleton';

/** Brightness ramp, sparse -> dense (tuned to the DOS reference). */
export const RAMP = " .`':,;-~ri!?7jJ4dSIX$";

export type RenderOpts = {
  /** Cell height / cell width. ~2 for typical monospace with line-height 1. */
  cellAspect?: number;
  /** World units visible vertically. */
  viewHeight?: number;
  /** Minimum world units visible horizontally (view grows if the grid is narrow). */
  minViewWidth?: number;
  /** World y at the centre of the view. */
  centerY?: number;
  centerX?: number;
  /** Smooth-union radius. BASE_BLEND normally; ramp it up (~0.3) to melt the hand into a blob. */
  blend?: number;
  /** Figure/ground inversion: the hand is carved out of a filled glyph field. */
  invert?: boolean;
  /** 'silhouette' (default): dense two-tone fill with a thin sparse rim. 'shaded': full lambert ramp. */
  look?: 'silhouette' | 'shaded';
};

/** Default smooth-union radius: small, so joints blend like flesh but fingers stay separate. */
export const BASE_BLEND = 0.032;
let K = BASE_BLEND; // smooth-union radius for the current frame (raised during morphs)
let INV4K = 1 / (4 * K);
const MAX_STEPS = 28;
const HIT_EPS = 0.0025;
let PAD = K + 0.01;
const PILLOW = 0.05;
const GAMMA = 0.8;

/* light */
const LX = 0.62, LY = 0.55, LZ = 0.5;
const LN = 1 / Math.hypot(LX, LY, LZ);
const lx = LX * LN, ly = LY * LN, lz = LZ * LN;

/* ---- persistent buffers (grown on demand) ---- */
let primN = 0;
let bb = new Float32Array(6 * 40); // xmin xmax ymin ymax zmin zmax per prim
let rowCand = new Int32Array(40);
let cand = new Int32Array(40);
let nc = 0;
let caps: Float32Array = new Float32Array(0);
let box: Float32Array = new Float32Array(BOX_STRIDE);
let boxIdx = -1;

let sCap = 0; // samples capacity
let sHit = new Uint8Array(0);
let sB = new Float32Array(0); // brightness
let sZ = new Float32Array(0); // hit depth (z)
let sNx = new Float32Array(0);
let sNy = new Float32Array(0);
let sNz = new Float32Array(0);
let rowChars = new Uint16Array(0);

function ensure(n: number, cols: number) {
  if (n > sCap) {
    sCap = n;
    sHit = new Uint8Array(n);
    sB = new Float32Array(n);
    sZ = new Float32Array(n);
    sNx = new Float32Array(n);
    sNy = new Float32Array(n);
    sNz = new Float32Array(n);
  }
  if (rowChars.length < cols) rowChars = new Uint16Array(cols);
}

/** Scene SDF over the current candidate list. */
function sdf(px: number, py: number, pz: number): number {
  let d = 1e9;
  const c = caps;
  for (let i = 0; i < nc; i++) {
    const j = cand[i];
    let di: number;
    if (j === boxIdx) {
      const b = box;
      const qx0 = px - b[0], qy0 = py - b[1], qz0 = pz - b[2];
      const lx_ = Math.abs(qx0 * b[3] + qy0 * b[4] + qz0 * b[5]) - b[12];
      const ly_ = Math.abs(qx0 * b[6] + qy0 * b[7] + qz0 * b[8]) - b[13];
      const lz_ = Math.abs(qx0 * b[9] + qy0 * b[10] + qz0 * b[11]) - b[14];
      const mx = lx_ > 0 ? lx_ : 0, my = ly_ > 0 ? ly_ : 0, mz = lz_ > 0 ? lz_ : 0;
      let inner = lx_ > ly_ ? lx_ : ly_;
      if (lz_ > inner) inner = lz_;
      if (inner > 0) inner = 0;
      // "pillow" inflation so the palm faces are gently domed, not flat
      const ux = (lx_ + b[12]) / b[12], uy = (ly_ + b[13]) / b[13];
      let infl = 0;
      if (ux < 1 && uy < 1) infl = PILLOW * (1 - ux * ux) * (1 - uy * uy);
      di = Math.sqrt(mx * mx + my * my + mz * mz) + inner - b[15] - infl;
    } else {
      const o = j * CAP_STRIDE;
      const pax = px - c[o], pay = py - c[o + 1], paz = pz - c[o + 2];
      const bax = c[o + 3], bay = c[o + 4], baz = c[o + 5];
      let h = (pax * bax + pay * bay + paz * baz) * c[o + 6];
      if (h < 0) h = 0; else if (h > 1) h = 1;
      const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
      di = Math.sqrt(dx * dx + dy * dy + dz * dz) - (c[o + 7] + c[o + 8] * h);
    }
    // polynomial smooth min
    const hh = K - Math.abs(d - di);
    if (hh > 0) {
      d = (d < di ? d : di) - hh * hh * INV4K;
    } else if (di < d) d = di;
  }
  return d;
}

function computeBounds(scene: Scene) {
  caps = scene.caps;
  box = scene.box;
  const n = scene.nCaps;
  primN = n + 1;
  boxIdx = n;
  if (bb.length < primN * 6) {
    bb = new Float32Array(primN * 6);
    rowCand = new Int32Array(primN);
    cand = new Int32Array(primN);
  }
  for (let i = 0; i < n; i++) {
    const o = i * CAP_STRIDE;
    const ax = caps[o], ay = caps[o + 1], az = caps[o + 2];
    const bx = ax + caps[o + 3], by = ay + caps[o + 4], bz = az + caps[o + 5];
    const r = Math.max(caps[o + 7], caps[o + 7] + caps[o + 8]) + PAD;
    const q = i * 6;
    bb[q] = Math.min(ax, bx) - r; bb[q + 1] = Math.max(ax, bx) + r;
    bb[q + 2] = Math.min(ay, by) - r; bb[q + 3] = Math.max(ay, by) + r;
    bb[q + 4] = Math.min(az, bz) - r; bb[q + 5] = Math.max(az, bz) + r;
  }
  // box: extent along each world axis = sum |axis_k component| * (h_k + round)
  const b = box;
  const hx = b[12] + b[15], hy = b[13] + b[15], hz = b[14] + b[15];
  const ex = Math.abs(b[3]) * hx + Math.abs(b[6]) * hy + Math.abs(b[9]) * (hz + PILLOW) + PAD;
  const ey = Math.abs(b[4]) * hx + Math.abs(b[7]) * hy + Math.abs(b[10]) * (hz + PILLOW) + PAD;
  const ez = Math.abs(b[5]) * hx + Math.abs(b[8]) * hy + Math.abs(b[11]) * (hz + PILLOW) + PAD;
  const q = n * 6;
  bb[q] = b[0] - ex; bb[q + 1] = b[0] + ex;
  bb[q + 2] = b[1] - ey; bb[q + 3] = b[1] + ey;
  bb[q + 4] = b[2] - ez; bb[q + 5] = b[2] + ez;
}

/**
 * Render the scene to a cols x rows block of characters (rows joined by "\n").
 * Hot loop is allocation free apart from the per-row strings.
 */
export function renderAscii(scene: Scene, cols: number, rows: number, opts?: RenderOpts): string {
  const aspect = opts?.cellAspect ?? 2;
  const cy = opts?.centerY ?? 0.78;
  const cx = opts?.centerX ?? 0.05;
  let viewH = opts?.viewHeight ?? 2.95;
  const minW = opts?.minViewWidth ?? 1.6;
  // world size of a cell
  let cellW = viewH / (rows * aspect);
  if (cellW * cols < minW) {
    cellW = minW / cols;
    viewH = cellW * aspect * rows;
  }
  const cellH = cellW * aspect;
  const sRows = rows * 2;
  const sH = cellH / 2;
  const n = cols * sRows;
  ensure(n, cols);
  K = Math.max(0.005, opts?.blend ?? BASE_BLEND);
  INV4K = 1 / (4 * K);
  PAD = K + 0.01;
  const silhouette = (opts?.look ?? 'silhouette') === 'silhouette';
  computeBounds(scene);

  const x0 = cx - (cols * cellW) / 2 + cellW / 2;
  const yTop = cy + viewH / 2 - sH / 2;

  // global z range for depth shading
  let zMinAll = 1e9, zMaxAll = -1e9;
  for (let i = 0; i < primN; i++) {
    if (bb[i * 6 + 4] < zMinAll) zMinAll = bb[i * 6 + 4];
    if (bb[i * 6 + 5] > zMaxAll) zMaxAll = bb[i * 6 + 5];
  }
  const zSpan = Math.max(0.3, zMaxAll - zMinAll);

  for (let sr = 0; sr < sRows; sr++) {
    const wy = yTop - sr * sH;
    // primitives overlapping this sample row
    let nr = 0;
    for (let i = 0; i < primN; i++) {
      const q = i * 6;
      if (wy >= bb[q + 2] && wy <= bb[q + 3]) rowCand[nr++] = i;
    }
    const rowBase = sr * cols;
    for (let c = 0; c < cols; c++) {
      const idx = rowBase + c;
      sHit[idx] = 0;
      if (nr === 0) continue;
      const wx = x0 + c * cellW;
      nc = 0;
      let zs = -1e9, ze = 1e9;
      for (let k = 0; k < nr; k++) {
        const i = rowCand[k];
        const q = i * 6;
        if (wx >= bb[q] && wx <= bb[q + 1]) {
          cand[nc++] = i;
          if (bb[q + 5] > zs) zs = bb[q + 5];
          if (bb[q + 4] < ze) ze = bb[q + 4];
        }
      }
      if (nc === 0) continue;
      // march from front to back
      let z = zs;
      let hit = false;
      let d = 0;
      for (let s = 0; s < MAX_STEPS; s++) {
        d = sdf(wx, wy, z);
        if (d < HIT_EPS) { hit = true; break; }
        z -= d;
        if (z < ze) break;
      }
      if (!hit) {
        if (d < 0.012 && z >= ze) hit = true;
        else continue;
      }
      // normal (tetrahedron technique)
      const e = 0.004;
      const d1 = sdf(wx + e, wy - e, z - e);
      const d2 = sdf(wx - e, wy - e, z + e);
      const d3 = sdf(wx - e, wy + e, z - e);
      const d4 = sdf(wx + e, wy + e, z + e);
      let nx = d1 - d2 - d3 + d4;
      let ny = -d1 - d2 + d3 + d4;
      let nz = -d1 + d2 - d3 + d4;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      // ambient occlusion: two probes along the normal
      const a1 = sdf(wx + nx * 0.035, wy + ny * 0.035, z + nz * 0.035);
      const a2 = sdf(wx + nx * 0.09, wy + ny * 0.09, z + nz * 0.09);
      let ao = 1 - 3.2 * ((0.035 - a1) + 0.5 * (0.09 - a2));
      if (ao < 0) ao = 0; else if (ao > 1) ao = 1;

      let diff = nx * lx + ny * ly + nz * lz;
      if (diff < 0) diff = 0;
      const rimBase = 1 - (nz < 0 ? 0 : nz);
      const rim = rimBase * rimBase * rimBase * 0.18;
      const depth = (z - zMinAll) / zSpan; // 0 back .. 1 front
      let b: number;
      if (silhouette) {
        // two-tone: a dense body with gentle interior modelling, falling off only in a thin rim
        const facing = nz < 0 ? -nz : nz;
        let rimF = facing / 0.42;
        if (rimF > 1) rimF = 1;
        rimF = rimF * rimF * (3 - 2 * rimF);
        const body = 0.62 + 0.2 * diff + 0.18 * ao;
        b = body * (0.22 + 0.78 * rimF) * (0.9 + 0.1 * depth);
        if (b > 1) b = 1;
      } else {
        b = (0.1 + diff * 0.95 + rim) * (0.35 + 0.65 * ao) * (0.62 + 0.38 * depth);
        if (b > 1) b = 1;
        b = Math.pow(b, GAMMA);
      }
      sHit[idx] = 1;
      sB[idx] = b;
      sZ[idx] = z;
      sNx[idx] = nx; sNy[idx] = ny; sNz[idx] = nz;
    }
  }

  return compose(cols, rows, opts?.invert ?? false);
}

const RAMP_CODES = Array.from(RAMP, (ch) => ch.charCodeAt(0));
const RL = RAMP_CODES.length;
const CH = (s: string) => s.charCodeAt(0);
const C_SPACE = CH(' ');
const C_APOS = CH("'"), C_BTICK = CH('`'), C_QUOT = CH('"');
const C_DOT = CH('.'), C_COMMA = CH(','), C_US = CH('_');
const C_SLASH = CH('/'), C_BSLASH = CH('\\');
const DEPTH_EDGE = 0.1;

const C_FIELD = CH('$');

/** Inverted mapping: bright body -> blank, dim rim -> ink. */
function invChar(b: number): number {
  let i = Math.floor((1 - b) * 1.6 * (RL - 1) + 0.5) - 7;
  if (i < 0) i = 0; else if (i > RL - 1) i = RL - 1;
  return RAMP_CODES[i];
}

function rampChar(b: number): number {
  let i = Math.floor(b * (RL - 1) + 0.5);
  if (i < 1) i = 1; else if (i > RL - 1) i = RL - 1;
  return RAMP_CODES[i];
}

/** Turn the sample buffers into characters. */
function compose(cols: number, rows: number, invert: boolean): string {
  const out: string[] = new Array(rows);
  for (let r = 0; r < rows; r++) {
    const t = r * 2 * cols;
    const bo = t + cols;
    for (let c = 0; c < cols; c++) {
      const it = t + c, ib = bo + c;
      const ht = sHit[it], hb = sHit[ib];
      let ch = C_SPACE;
      if (ht && hb) {
        let b = (sB[it] + sB[ib]) * 0.5;
        const z = sZ[it] > sZ[ib] ? sZ[it] : sZ[ib];
        // occlusion edge: a neighbour is notably nearer -> this cell sits behind an edge
        let edge = false;
        if (c > 0 && sHit[it - 1] && sZ[it - 1] - z > DEPTH_EDGE) edge = true;
        else if (c < cols - 1 && sHit[it + 1] && sZ[it + 1] - z > DEPTH_EDGE) edge = true;
        else if (r > 0 && sHit[it - cols] && sZ[it - cols] - z > DEPTH_EDGE) edge = true;
        else if (r < rows - 1 && sHit[ib + cols] && sZ[ib + cols] - z > DEPTH_EDGE) edge = true;
        if (Math.abs(sZ[it] - sZ[ib]) > DEPTH_EDGE) edge = true;
        if (edge) b *= 0.3;
        if (invert) {
          // negative: the body becomes empty space, the rim and occlusion edges become ink
          rowChars[c] = invChar(b);
          continue;
        }
        // silhouette: grazing normal and an empty horizontal neighbour -> directional stroke
        const nz = (sNz[it] + sNz[ib]) * 0.5;
        const emptyL = c === 0 || (!sHit[it - 1] && !sHit[ib - 1]);
        const emptyR = c === cols - 1 || (!sHit[it + 1] && !sHit[ib + 1]);
        if (!edge && nz < 0.28 && (emptyL || emptyR)) {
          const nx = sNx[it] + sNx[ib], ny = sNy[it] + sNy[ib];
          // tangent direction of the outline in screen space
          const a = Math.atan2(ny, nx); // normal angle
          const deg = ((a * 180) / Math.PI + 360) % 180; // 0..180
          if (b > 0.35) {
            ch = rampChar(b * 0.85);
          } else if (deg < 22 || deg > 158) ch = rampChar(b);
          else if (deg < 68) ch = C_BSLASH;
          else if (deg < 112) ch = rampChar(b);
          else ch = C_SLASH;
        } else ch = rampChar(b);
      } else if (invert) {
        // field ink fills whatever half the hand doesn't
        ch = ht ? (hb ? C_SPACE : C_COMMA) : hb ? C_QUOT : C_FIELD;
      } else if (ht) {
        // shape occupies only the top half: bottom edge of a form
        const b = sB[it];
        ch = b > 0.55 ? C_QUOT : b > 0.25 ? C_APOS : C_BTICK;
      } else if (hb) {
        const b = sB[ib];
        ch = b > 0.55 ? C_US : b > 0.25 ? C_COMMA : C_DOT;
      }
      rowChars[c] = ch;
    }
    out[r] = String.fromCharCode.apply(null, rowChars.subarray(0, cols) as unknown as number[]);
  }
  return out.join('\n');
}
