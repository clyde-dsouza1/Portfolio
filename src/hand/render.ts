/* ------------------------------------------------------------------
   ASCII raymarcher. Orthographic camera looking down -z.

   Output is a grid of (glyph, tone) cells rather than a string, so the
   component can draw each cell in its own grey (white highlights grading
   to dim grey falloff) on a canvas.

   - Each character cell gets two square-ish samples (top/bottom half) so
     silhouettes can use half-cell glyphs ( ° ' vs . o ) like the reference.
   - Rounded glyph ramp, soft wrap-around lighting, a thin rim glow.
   - Temporal hysteresis per cell: a cell only changes glyph / tone when its
     brightness moves clearly past the current step, so a nearly still hand
     doesn't shimmer.
   ------------------------------------------------------------------ */
import { BOX_STRIDE, CAP_STRIDE, FOREARM_CAPS, type Scene } from './skeleton';

/**
 * Brightness ramp, sparse -> dense. Reads as TONE first (no letter noise like s a e c),
 * rounded symbols only: dots, soft bars, rings, solid rounds.
 */
export const RAMP = ' .·:;~+oO0@';
/** Number of grey tones (1 = dimmest falloff … TONES = brightest white). 0 = empty cell. */
export const TONES = 8;
/** Every glyph the renderer can emit (for glyph atlases). */
export const GLYPHS = RAMP.slice(1) + "()/\\'°o,_`|~%#$";

export type View = {
  /** World x at the centre of column 0. */
  x0: number;
  /** World y at the top edge of row 0. */
  yTop: number;
  /** World size of one cell. */
  cellW: number;
  cellH: number;
};

export type Cells = {
  cols: number;
  rows: number;
  /** Char code per cell (32 = blank). */
  glyph: Uint16Array;
  /** Tone per cell: 0 blank, 1..TONES. */
  tone: Uint8Array;
};

export type RenderOpts = {
  /** Smooth-union radius. BASE_BLEND normally. */
  blend?: number;
  /** Figure/ground inversion: the hand is carved out of a filled glyph field. */
  invert?: boolean;
  /** Skip ambient occlusion + use fewer march steps (adaptive quality under load). */
  cheap?: boolean;
  /** Disable temporal hysteresis (e.g. single still frames). */
  noHysteresis?: boolean;
};

/** Default smooth-union radius: rounder knuckle/web blends, fingers still separate. */
export const BASE_BLEND = 0.04;
let K = BASE_BLEND;
let INV4K = 1 / (4 * K);
let maxSteps = 30;
const HIT_EPS = 0.0025;
let PAD = K + 0.01;
const PILLOW = 0.085;

/* key light: mostly frontal, a little from the upper right (rounded columns, no half-dark fingers) */
const LX = 0.16, LY = 0.36, LZ = 0.92;
const LN = 1 / Math.hypot(LX, LY, LZ);
const lx = LX * LN, ly = LY * LN, lz = LZ * LN;
/* half vector for the specular streak (viewer at +z) */
const HN = 1 / Math.hypot(lx, ly, lz + 1);
const hx = lx * HN, hy = ly * HN, hz = (lz + 1) * HN;

/* Palm creases (heart, head, life lines) as polylines in palm-local units (x toward the thumb,
   y toward the fingers, origin at the palm centre, unscaled). They only darken shading. */
const CREASES: number[][] = [
  [-0.43, 0.25, -0.2, 0.2, 0.0, 0.24, 0.12, 0.33, 0.17, 0.42],
  [0.37, 0.15, 0.16, 0.1, -0.08, 0.04, -0.37, -0.05],
  [0.35, 0.13, 0.19, 0.03, 0.12, -0.13, 0.12, -0.29, 0.17, -0.45],
];
const CREASE_W = 0.02;

function creaseAt(x: number, y: number): number {
  let best = 1e9;
  for (let k = 0; k < CREASES.length; k++) {
    const p = CREASES[k];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2] - ax, by = p[i + 3] - ay;
      const px = x - ax, py = y - ay;
      let h = (px * bx + py * by) / (bx * bx + by * by);
      if (h < 0) h = 0; else if (h > 1) h = 1;
      const dx = px - bx * h, dy = py - by * h;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
  }
  return Math.exp(-best / (CREASE_W * CREASE_W));
}

/** Live-tunable shading constants (exported for the dev harness). */
export const TUNE = {
  /** wrap-lighting amount (0 = lambert, 1 = fully wrapped). */
  wrap: 0.4,
  ambient: 0.2,
  /** how much the edge (grazing normal) thins the glyphs. */
  edgeThin: 0.55,
  /** rim glow strength on tone. */
  rim: 0.4,
  /** glyph hysteresis in ramp steps. */
  hyst: 0.7,
  /** max brightness mapped to the ramp (keeps the densest glyphs rare). */
  gain: 0.88,
  /** gamma on brightness → glyph index. */
  gamma: 1.0,
  /** body brightness → tone (keeps the body grey so rims/highlights read as white accents). */
  body: 0.84,
  /** world y where the forearm starts / finishes fading out. */
  fadeTop: -0.04,
  fadeBottom: -0.55,
  /** share of facing-ratio relief vs key light. */
  relief: 0.5,
  spec: 0.75,
  specPow: 60,
  /** ambient-occlusion strength. */
  ao: 1,
  /** palm hollow darkening. */
  cup: 0.2,
  /** finger joint crease darkening (0 = off). */
  joint: 0.4,
  /** palm crease darkening (0 = off). */
  crease: 0.38,
};

/* ---- persistent buffers (grown on demand) ---- */
let primN = 0;
let bb = new Float32Array(6 * 40);
let rowCand = new Int32Array(40);
let cand = new Int32Array(40);
let nc = 0;
let caps: Float32Array = new Float32Array(0);
let box: Float32Array = new Float32Array(BOX_STRIDE);
let boxIdx = -1;

let sCap = 0;
let sHit = new Uint8Array(0); // 0 miss, 1 hit, 2 near-miss (anti-alias halo)
let sB = new Float32Array(0); // shade 0..1 (glyph density)
let sT = new Float32Array(0); // tone 0..1 (colour)
let sZ = new Float32Array(0);
let sNx = new Float32Array(0);
let sNy = new Float32Array(0);
let sNz = new Float32Array(0);

const cells: Cells = { cols: 0, rows: 0, glyph: new Uint16Array(0), tone: new Uint8Array(0) };
let prevK = new Int8Array(0);
let prevT = new Int8Array(0);

function ensure(cols: number, rows: number) {
  const n = cols * rows * 2;
  if (n > sCap) {
    sCap = n;
    sHit = new Uint8Array(n);
    sB = new Float32Array(n);
    sT = new Float32Array(n);
    sZ = new Float32Array(n);
    sNx = new Float32Array(n);
    sNy = new Float32Array(n);
    sNz = new Float32Array(n);
  }
  if (cells.cols !== cols || cells.rows !== rows) {
    cells.cols = cols;
    cells.rows = rows;
    cells.glyph = new Uint16Array(cols * rows);
    cells.tone = new Uint8Array(cols * rows);
    prevK = new Int8Array(cols * rows).fill(-1);
    prevT = new Int8Array(cols * rows).fill(-1);
  }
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

function computeBounds(scene: Scene, halo: number) {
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
  const pad = PAD + halo;
  for (let i = 0; i < n; i++) {
    const o = i * CAP_STRIDE;
    const ax = caps[o], ay = caps[o + 1], az = caps[o + 2];
    const bx = ax + caps[o + 3], by = ay + caps[o + 4], bz = az + caps[o + 5];
    const r = Math.max(caps[o + 7], caps[o + 7] + caps[o + 8]) + pad;
    const q = i * 6;
    bb[q] = Math.min(ax, bx) - r; bb[q + 1] = Math.max(ax, bx) + r;
    bb[q + 2] = Math.min(ay, by) - r; bb[q + 3] = Math.max(ay, by) + r;
    bb[q + 4] = Math.min(az, bz) - r; bb[q + 5] = Math.max(az, bz) + r;
  }
  const b = box;
  const hx = b[12] + b[15], hy = b[13] + b[15], hz = b[14] + b[15];
  const ex = Math.abs(b[3]) * hx + Math.abs(b[6]) * hy + Math.abs(b[9]) * (hz + PILLOW) + pad;
  const ey = Math.abs(b[4]) * hx + Math.abs(b[7]) * hy + Math.abs(b[10]) * (hz + PILLOW) + pad;
  const ez = Math.abs(b[5]) * hx + Math.abs(b[8]) * hy + Math.abs(b[11]) * (hz + PILLOW) + pad;
  const q = n * 6;
  bb[q] = b[0] - ex; bb[q + 1] = b[0] + ex;
  bb[q + 2] = b[1] - ey; bb[q + 3] = b[1] + ey;
  bb[q + 4] = b[2] - ez; bb[q + 5] = b[2] + ez;
}

/** A view that frames the hand like the old fixed camera (used by renderAscii). */
export function defaultView(cols: number, rows: number, cellAspect = 2): View {
  let viewH = 2.95;
  let cellW = viewH / (rows * cellAspect);
  if (cellW * cols < 1.6) {
    cellW = 1.6 / cols;
    viewH = cellW * cellAspect * rows;
  }
  return { x0: 0.05 - (cols * cellW) / 2 + cellW / 2, yTop: 0.78 + viewH / 2, cellW, cellH: cellW * cellAspect };
}

/**
 * Raymarch the scene into the shared cell grid (reused between calls: copy it if you keep it).
 * Allocation free in steady state.
 */
export function renderCells(scene: Scene, cols: number, rows: number, view: View, opts?: RenderOpts): Cells {
  ensure(cols, rows);
  K = Math.max(0.005, opts?.blend ?? BASE_BLEND);
  INV4K = 1 / (4 * K);
  PAD = K + 0.01;
  const cheap = !!opts?.cheap;
  maxSteps = cheap ? 20 : 30;
  const { x0, yTop, cellW, cellH } = view;
  const sH = cellH / 2;
  const sRows = rows * 2;
  // near misses within this distance light a faint anti-alias halo
  const halo = cellW * 0.42;
  computeBounds(scene, halo);

  let zMinAll = 1e9, zMaxAll = -1e9;
  for (let i = 0; i < primN; i++) {
    if (bb[i * 6 + 4] < zMinAll) zMinAll = bb[i * 6 + 4];
    if (bb[i * 6 + 5] > zMaxAll) zMaxAll = bb[i * 6 + 5];
  }
  const zSpan = Math.max(0.3, zMaxAll - zMinAll);
  const T = TUNE;
  const aoE1 = 0.035, aoE2 = 0.09;

  for (let sr = 0; sr < sRows; sr++) {
    const wy = yTop - (sr + 0.5) * sH;
    let nr = 0;
    for (let i = 0; i < primN; i++) {
      const q = i * 6;
      if (wy >= bb[q + 2] && wy <= bb[q + 3]) rowCand[nr++] = i;
    }
    const rowBase = sr * cols;
    if (nr === 0) {
      sHit.fill(0, rowBase, rowBase + cols);
      continue;
    }
    for (let c = 0; c < cols; c++) {
      const idx = rowBase + c;
      sHit[idx] = 0;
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
      let z = zs;
      let hit = false;
      let d = 0;
      let dmin = 1e9;
      for (let s = 0; s < maxSteps; s++) {
        d = sdf(wx, wy, z);
        if (d < dmin) dmin = d;
        if (d < HIT_EPS) { hit = true; break; }
        z -= d < 0.004 ? 0.004 : d;
        if (z < ze) break;
      }
      if (!hit) {
        if (d < 0.012 && z >= ze) hit = true;
        else {
          if (dmin < halo) {
            sHit[idx] = 2;
            sB[idx] = 1 - dmin / halo;
          }
          continue;
        }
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

      let ao = 1;
      if (!cheap) {
        const a1 = sdf(wx + nx * aoE1, wy + ny * aoE1, z + nz * aoE1);
        const a2 = sdf(wx + nx * aoE2, wy + ny * aoE2, z + nz * aoE2);
        ao = 1 - 3.0 * T.ao * ((aoE1 - a1) + 0.5 * (aoE2 - a2));
        if (ao < 0) ao = 0; else if (ao > 1) ao = 1;
      }

      // palm lines: only on the palm side of the palm box
      let crease = 0;
      let cup = 0;
      if (T.crease > 0) {
        const b = box;
        const qx = wx - b[0], qy = wy - b[1], qz = z - b[2];
        const sc = b[15] / 0.088;
        const pz = (qx * b[9] + qy * b[10] + qz * b[11]) / sc;
        if (pz > 0.03) {
          const px = (qx * b[3] + qy * b[4] + qz * b[5]) / sc;
          const py = (qx * b[6] + qy * b[7] + qz * b[8]) / sc;
          if (px > -0.46 && px < 0.44 && py > -0.5 && py < 0.48) {
            crease = creaseAt(px, py) * T.crease;
            // the hollow of the palm: a touch darker, no gloss (mounds around it catch the light)
            const cx_ = px / 0.24, cy_ = (py + 0.02) / 0.28;
            cup = Math.exp(-(cx_ * cx_ + cy_ * cy_));
          }
        }
      }

      // finger joint creases / knuckle hints: nearest finger segment, near its base
      let nearJ = -1;
      {
        let best = 1e9, bh = 0, bf = 0, bl = 0;
        for (let k = 0; k < nc; k++) {
          const j = cand[k];
          if (j === boxIdx) continue;
          const o = j * CAP_STRIDE;
          const pax = wx - caps[o], pay = wy - caps[o + 1], paz = z - caps[o + 2];
          const bax = caps[o + 3], bay = caps[o + 4], baz = caps[o + 5];
          let h = (pax * bax + pay * bay + paz * baz) * caps[o + 6];
          if (h < 0) h = 0; else if (h > 1) h = 1;
          const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
          const dd = Math.sqrt(dx * dx + dy * dy + dz * dz) - (caps[o + 7] + caps[o + 8] * h);
          if (dd < best) {
            best = dd;
            nearJ = j;
            bh = h;
            bf = caps[o + 9];
            bl = caps[o + 6] > 0 ? 1 / Math.sqrt(caps[o + 6]) : 0;
          }
        }
        if (bf > 0 && T.joint > 0) {
          const off = (bh - (bf === 1 ? 0.1 : 0.02)) * bl;
          const jw = 0.022;
          crease = Math.max(crease, Math.exp(-(off * off) / (jw * jw)) * T.joint);
        }
      }

      const ndl = nx * lx + ny * ly + nz * lz;
      let wrap = (ndl + T.wrap) / (1 + T.wrap);
      if (wrap < 0) wrap = 0;
      const facing = nz < 0 ? 0 : nz;
      // rounded falloff: glyphs thin out smoothly toward the silhouette
      let ef = facing / 0.55;
      if (ef > 1) ef = 1;
      ef = ef * ef * (3 - 2 * ef);
      const depth = (z - zMinAll) / zSpan; // 0 back .. 1 front
      // half facing-ratio (soft rounded relief), half wrapped key light
      const fr = Math.pow(facing, 0.85);
      let b = (T.ambient + (1 - T.ambient) * (T.relief * fr + (1 - T.relief) * wrap)) * (0.5 + 0.5 * ao) * (0.85 + 0.15 * depth);
      // glossy streak along the rounded forms
      let ndh = nx * hx + ny * hy + nz * hz;
      if (ndh < 0) ndh = 0;
      const sp = Math.pow(ndh, T.specPow) * T.spec * ao * (1 - 0.9 * cup);
      b *= 1 - T.cup * cup;
      b += sp * 0.3;
      b *= 1 - T.edgeThin * (1 - ef);
      b *= 1 - crease;
      if (b > 1) b = 1;
      // tone: shade plus a soft rim glow along the outline
      const rimB = 1 - facing;
      const rim = rimB * rimB * rimB;
      let t = b * T.body + rim * T.rim * (0.5 + 0.5 * ao) + sp * 0.7;
      if (t > 1) t = 1;
      // the forearm fades out toward the bottom edge
      if (nearJ >= 0 && nearJ < FOREARM_CAPS && wy < T.fadeTop) {
        let fd = (wy - T.fadeBottom) / (T.fadeTop - T.fadeBottom);
        if (fd < 0) fd = 0;
        fd = fd * fd * (3 - 2 * fd);
        b *= 0.3 + 0.7 * fd;
        t *= 0.25 + 0.75 * fd;
      }
      sHit[idx] = 1;
      sB[idx] = b;
      sT[idx] = t;
      sZ[idx] = z;
      sNx[idx] = nx; sNy[idx] = ny; sNz[idx] = nz;
    }
  }

  compose(cols, rows, !!opts?.invert, !!opts?.noHysteresis);
  return cells;
}

/**
 * Legacy string renderer (used for text fallbacks / tests).
 */
export function renderAscii(scene: Scene, cols: number, rows: number, opts?: RenderOpts & { cellAspect?: number }): string {
  const c = renderCells(scene, cols, rows, defaultView(cols, rows, opts?.cellAspect ?? 2), { ...opts, noHysteresis: true });
  return cellsToText(c);
}

export function cellsToText(c: Cells): string {
  const out: string[] = new Array(c.rows);
  for (let r = 0; r < c.rows; r++) {
    out[r] = String.fromCharCode.apply(null, c.glyph.subarray(r * c.cols, (r + 1) * c.cols) as unknown as number[]);
  }
  return out.join('\n');
}

const RAMP_CODES = Array.from(RAMP, (ch) => ch.charCodeAt(0));
const RL = RAMP_CODES.length;
const CH = (s: string) => s.charCodeAt(0);
const C_SPACE = 32;
const C_APOS = CH("'"), C_DEG = CH('°');
const C_DOT = CH('.'), C_O = CH('o'), C_MID = CH('·');
const C_LP = CH('('), C_RP = CH(')');
const C_SLASH = CH('/'), C_BSLASH = CH('\\');
const C_FIELD = CH('0');
const DEPTH_EDGE = 0.09;

/** Brightness 0..1 -> tone 1..TONES with hysteresis on cell i. */
function toneOf(i: number, t: number, hy: boolean): number {
  const f = t * (TONES - 1);
  let k = prevT[i];
  if (!hy || k < 0 || Math.abs(f - k) > 0.72) k = Math.round(f);
  if (k < 0) k = 0; else if (k > TONES - 1) k = TONES - 1;
  prevT[i] = k;
  return k + 1;
}

/** Shade 0..1 -> ramp char with hysteresis on cell i. */
function rampOf(i: number, b: number, hy: boolean): number {
  let x = b * TUNE.gain;
  if (x < 0) x = 0;
  x = Math.pow(x, TUNE.gamma);
  const f = 1 + x * (RL - 2);
  let k = prevK[i];
  if (!hy || k < 1 || Math.abs(f - k) > TUNE.hyst) k = Math.round(f);
  if (k < 1) k = 1; else if (k > RL - 1) k = RL - 1;
  prevK[i] = k;
  return RAMP_CODES[k];
}

/** Turn the sample buffers into cells. */
function compose(cols: number, rows: number, invert: boolean, noHy: boolean) {
  const G = cells.glyph, TN = cells.tone;
  const hy = !noHy;
  for (let r = 0; r < rows; r++) {
    const t = r * 2 * cols;
    const bo = t + cols;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const it = t + c, ib = bo + c;
      const ht = sHit[it] === 1, hb = sHit[ib] === 1;
      let ch = C_SPACE;
      let tone = 0;
      if (ht && hb) {
        let b = (sB[it] + sB[ib]) * 0.5;
        let tv = (sT[it] + sT[ib]) * 0.5;
        const z = sZ[it] > sZ[ib] ? sZ[it] : sZ[ib];
        // occlusion edge: a neighbour is notably nearer -> this cell sits behind an edge
        let edge = false;
        if (c > 0 && sHit[it - 1] === 1 && sZ[it - 1] - z > DEPTH_EDGE) edge = true;
        else if (c < cols - 1 && sHit[it + 1] === 1 && sZ[it + 1] - z > DEPTH_EDGE) edge = true;
        else if (r > 0 && sHit[it - cols] === 1 && sZ[it - cols] - z > DEPTH_EDGE) edge = true;
        else if (r < rows - 1 && sHit[ib + cols] === 1 && sZ[ib + cols] - z > DEPTH_EDGE) edge = true;
        if (Math.abs(sZ[it] - sZ[ib]) > DEPTH_EDGE) edge = true;
        if (edge) {
          // a soft groove, not a hole: heavy darkening here shredded folded fingers into dots
          b *= 0.6;
          tv *= 0.6;
        }
        if (invert) {
          // negative: the body becomes empty space, rim and occlusion edges become ink
          const k = Math.round((1 - b) * 1.5 * (RL - 1)) - 6;
          if (k >= 1) {
            ch = RAMP_CODES[k > RL - 1 ? RL - 1 : k];
            tone = TONES;
          }
          prevK[i] = -1;
        } else {
          const nz = (sNz[it] + sNz[ib]) * 0.5;
          const emptyL = c === 0 || (sHit[it - 1] !== 1 && sHit[ib - 1] !== 1);
          const emptyR = c === cols - 1 || (sHit[it + 1] !== 1 && sHit[ib + 1] !== 1);
          if (!edge && nz < 0.3 && (emptyL || emptyR)) {
            // silhouette cell: rounded stroke that follows the outline
            const nx = sNx[it] + sNx[ib], ny = sNy[it] + sNy[ib];
            const deg = ((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 180;
            if (deg < 30 || deg > 150) ch = emptyL && !emptyR ? C_LP : emptyR && !emptyL ? C_RP : rampOf(i, b, hy);
            else if (deg < 62) ch = C_BSLASH;
            else if (deg < 118) ch = rampOf(i, b, hy);
            else ch = C_SLASH;
            if (ch !== RAMP_CODES[prevK[i]]) prevK[i] = -1;
            tone = toneOf(i, Math.max(tv, 0.55), hy);
          } else {
            ch = rampOf(i, b, hy);
            tone = toneOf(i, tv, hy);
          }
        }
      } else if (invert) {
        ch = ht ? C_DOT : hb ? C_APOS : C_FIELD;
        tone = ht || hb ? TONES : 3;
        prevK[i] = -1;
      } else if (ht) {
        // shape fills only the top half: underside of a form
        const b = sT[it];
        ch = b > 0.5 ? C_DEG : C_APOS;
        tone = toneOf(i, 0.35 + b * 0.6, hy);
        prevK[i] = -1;
      } else if (hb) {
        // shape fills only the bottom half: top edge of a form (rounded cap)
        const b = sT[ib];
        ch = b > 0.5 ? C_O : C_DOT;
        tone = toneOf(i, 0.35 + b * 0.6, hy);
        prevK[i] = -1;
      } else {
        // anti-alias halo: faint dot where the surface passes just outside the samples
        // (outer silhouette only: not in the slots between fingers)
        const h = Math.max(sHit[it] === 2 ? sB[it] : 0, sHit[ib] === 2 ? sB[ib] : 0);
        const hitL = c > 0 && (sHit[it - 1] === 1 || sHit[ib - 1] === 1);
        const hitR = c < cols - 1 && (sHit[it + 1] === 1 || sHit[ib + 1] === 1);
        const hitU = r > 0 && sHit[it - cols] === 1;
        const hitD = r < rows - 1 && sHit[ib + cols] === 1;
        if (h > 0.45 && !(hitL && hitR) && !(hitU && hitD)) {
          ch = h > 0.8 ? C_MID : C_DOT;
          tone = 1;
        }
        prevK[i] = -1;
        if (tone === 0) prevT[i] = -1;
      }
      G[i] = ch;
      TN[i] = tone;
    }
  }
}

/** Dev probe: raw per-sample buffers of the last render (top/bottom half-cells, row-major). */
export function debugBuffers() {
  return { hit: sHit, b: sB, t: sT, z: sZ, nx: sNx, ny: sNy, nz: sNz, cols: cells.cols, rows: cells.rows };
}
