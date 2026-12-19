/* ------------------------------------------------------------------
   Forward kinematics: Pose -> a list of SDF primitives in camera space.

   Hand space (rest): wrist joint at the origin, palm spans y 0..~1.05,
   fingers point +y, palm faces +z (camera), thumb on +x.
   Units: "hand units", palm height = 1.
   ------------------------------------------------------------------ */
import type { Finger, Pose } from './types';

const D2R = Math.PI / 180;

/** Floats per capsule: ax ay az  bax bay baz  invLenSq  ra  (rb-ra)  pad */
export const CAP_STRIDE = 10;
/** Box layout: cx cy cz  ux(3) uy(3) uz(3)  hx hy hz  round */
export const BOX_STRIDE = 16;
export const MAX_CAPS = 32;

export type Scene = {
  caps: Float32Array;
  nCaps: number;
  box: Float32Array;
};

export function createScene(): Scene {
  return { caps: new Float32Array(MAX_CAPS * CAP_STRIDE), nCaps: 0, box: new Float32Array(BOX_STRIDE) };
}

export type BuildOpts = {
  /** Uniform scale of the whole hand about the pivot (used for the spin "pop"). */
  scale?: number;
  /** Extra offset in hand units after scaling. */
  ox?: number;
  oy?: number;
  /** Anisotropic stretch about the hand centre (liquid morph). */
  sx?: number;
  sy?: number;
};

/* ---------- tiny 3x3 matrix helpers (row-major, Float64Array(9)) ---------- */
type M3 = Float64Array;
const m3 = (): M3 => new Float64Array(9);

function setRotX(o: M3, deg: number): M3 {
  const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R);
  o[0] = 1; o[1] = 0; o[2] = 0;
  o[3] = 0; o[4] = c; o[5] = -s;
  o[6] = 0; o[7] = s; o[8] = c;
  return o;
}
function setRotY(o: M3, deg: number): M3 {
  const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R);
  o[0] = c; o[1] = 0; o[2] = s;
  o[3] = 0; o[4] = 1; o[5] = 0;
  o[6] = -s; o[7] = 0; o[8] = c;
  return o;
}
function setRotZ(o: M3, deg: number): M3 {
  const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R);
  o[0] = c; o[1] = -s; o[2] = 0;
  o[3] = s; o[4] = c; o[5] = 0;
  o[6] = 0; o[7] = 0; o[8] = 1;
  return o;
}
const tmpMul = m3();
/** o = a * b (o may alias a or b). */
function mul(o: M3, a: M3, b: M3): M3 {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      tmpMul[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
  }
  o.set(tmpMul);
  return o;
}

/* ---------- hand geometry ---------- */
type FingerSpec = {
  key: 'index' | 'middle' | 'ring' | 'pinky';
  base: [number, number, number];
  /** Natural splay (z rotation, deg) at spread 0. */
  splay: number;
  /** +1: positive spread -> +z rotation (toward -x), -1: toward +x (thumb). */
  sign: number;
  len: [number, number, number];
  /** Radii at MCP, PIP, DIP, tip. */
  r: [number, number, number, number];
};

const FINGERS: FingerSpec[] = [
  { key: 'index', base: [0.3, 0.97, 0], splay: -4, sign: -1, len: [0.43, 0.265, 0.195], r: [0.084, 0.077, 0.07, 0.062] },
  { key: 'middle', base: [0.1, 1.0, 0], splay: -1, sign: -1, len: [0.48, 0.3, 0.215], r: [0.087, 0.08, 0.072, 0.064] },
  { key: 'ring', base: [-0.11, 0.98, 0], splay: 3, sign: 1, len: [0.445, 0.275, 0.2], r: [0.082, 0.075, 0.068, 0.06] },
  { key: 'pinky', base: [-0.3, 0.92, 0], splay: 8, sign: 1, len: [0.35, 0.215, 0.165], r: [0.071, 0.065, 0.059, 0.053] },
];

const THUMB_BASE: [number, number, number] = [0.24, 0.17, 0.02];
const THUMB_LEN: [number, number, number] = [0.37, 0.29, 0.23];
const THUMB_R: [number, number, number, number] = [0.118, 0.092, 0.082, 0.07];

/** Palm: rounded box centred at y 0.52, half extents (before rounding) + rounding radius. */
const PALM_C: [number, number, number] = [0.0, 0.52, 0];
const PALM_H: [number, number, number] = [0.33, 0.44, 0.006];
const PALM_ROUND = 0.088;

/** Pivot for the global scale pop (roughly the hand's centre). */
const PIVOT_Y = 0.8;

/* scratch */
const W = m3(); // wrist (hand) rotation
const F = m3(); // forearm rotation
const M = m3();
const M0 = m3();
const R = m3();
const T1 = m3();
const v = new Float64Array(3);

let gScale = 1, gOx = 0, gOy = 0, gWx = 0, gWy = 0, gSx = 1, gSy = 1;
/** Roll pivots about the palm centre (keeps rolled gestures in frame). */
const ROLL_PIVOT_Y = 0.55;

/** hand space point -> camera space, via rotation `rot`, written into v. */
function xf(rot: M3, x: number, y: number, z: number) {
  const X = rot[0] * x + rot[1] * y + rot[2] * z;
  const Y = rot[3] * x + rot[4] * y + rot[5] * z;
  const Z = rot[6] * x + rot[7] * y + rot[8] * z;
  v[0] = X * gScale * gSx + gWx + gOx;
  v[1] = (Y - PIVOT_Y) * gScale * gSy + PIVOT_Y + gWy + gOy;
  v[2] = Z * gScale;
}

function pushCap(s: Scene, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number) {
  if (s.nCaps >= MAX_CAPS) return;
  const o = s.nCaps * CAP_STRIDE;
  const c = s.caps;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  c[o] = ax; c[o + 1] = ay; c[o + 2] = az;
  c[o + 3] = dx; c[o + 4] = dy; c[o + 5] = dz;
  c[o + 6] = l2 > 1e-9 ? 1 / l2 : 0;
  c[o + 7] = ra * gScale;
  c[o + 8] = (rb - ra) * gScale;
  c[o + 9] = 0;
  s.nCaps++;
}

/** Push a capsule given hand-space endpoints transformed by `rot`. */
function capHand(s: Scene, rot: M3, a: ArrayLike<number>, b: ArrayLike<number>, ra: number, rb: number) {
  xf(rot, a[0], a[1], a[2]);
  const ax = v[0], ay = v[1], az = v[2];
  xf(rot, b[0], b[1], b[2]);
  pushCap(s, ax, ay, az, v[0], v[1], v[2], ra, rb);
}

const pA = new Float64Array(3);
const pB = new Float64Array(3);

/** Walk a 3-segment chain from `base` with initial orientation M, flexing about local x. */
function chain(s: Scene, base: ArrayLike<number>, curl: [number, number, number], len: [number, number, number], r: [number, number, number, number]) {
  pA[0] = base[0]; pA[1] = base[1]; pA[2] = base[2];
  for (let j = 0; j < 3; j++) {
    mul(M, M, setRotX(R, curl[j]));
    const L = len[j];
    pB[0] = pA[0] + M[1] * L;
    pB[1] = pA[1] + M[4] * L;
    pB[2] = pA[2] + M[7] * L;
    capHand(s, W, pA, pB, r[j], r[j + 1]);
    pA[0] = pB[0]; pA[1] = pB[1]; pA[2] = pB[2];
  }
}

/** Build all primitives for `pose` into `s`. No allocations. */
export function buildScene(pose: Pose, s: Scene, opts?: BuildOpts): Scene {
  gScale = opts?.scale ?? 1;
  gOx = opts?.ox ?? 0;
  gOy = opts?.oy ?? 0;
  gSx = opts?.sx ?? 1;
  gSy = opts?.sy ?? 1;
  const w = pose.wrist;
  {
    // roll about (0, ROLL_PIVOT_Y): p' = Rz p + (P - Rz P)
    const c = Math.cos(w.roll * D2R), sn = Math.sin(w.roll * D2R);
    gWx = w.x + sn * ROLL_PIVOT_Y;
    gWy = w.y + ROLL_PIVOT_Y - c * ROLL_PIVOT_Y;
  }
  s.nCaps = 0;

  // forearm: roll * yaw ; hand: roll * yaw * pitch
  mul(F, setRotZ(T1, w.roll), setRotY(R, w.yaw));
  mul(W, F, setRotX(R, w.pitch));

  // forearm stub + wrist
  capHand(s, F, [0, -1.3, -0.01], [0, -0.05, -0.01], 0.27, 0.235);

  // fingers
  for (let i = 0; i < FINGERS.length; i++) {
    const f = FINGERS[i];
    const pf: Finger = pose[f.key];
    // fingers converge slightly toward the middle as they curl
    const conv = (pf.curl[0] + pf.curl[1]) * 0.03 * -f.sign * (f.key === 'middle' ? 0 : 1);
    setRotZ(M, f.splay + f.sign * pf.spread + conv);
    // knuckle sits slightly toward the back of the palm and drops a touch as it flexes
    const k = Math.max(0, pf.curl[0]) / 90;
    const bx = f.base[0], by = f.base[1] - 0.03 * k, bz = f.base[2] - 0.015 * k;
    pA[0] = bx; pA[1] = by; pA[2] = bz;
    chain(s, pA, pf.curl, f.len, f.r);
  }

  // thumb: abduct in palm plane, tilt forward with opposition, twist so flexion swings across the palm
  const th = pose.thumb;
  const opp = th.opposition;
  // opposition brings the thumb forward (palmar abduction) and more upright, toward the fingertips
  setRotZ(M, -(6 + th.spread * 0.9) * (1 - Math.min(1, opp / 90) * 0.55));
  mul(M, M, setRotX(R, 8 + opp * 0.4));
  mul(M, M, setRotY(R, -(62 - opp * 0.35)));
  // orientation of the metacarpal after CMC flexion (for the web)
  mul(M0, M, setRotX(R, th.curl[0]));
  chain(s, THUMB_BASE, th.curl, THUMB_LEN, THUMB_R);
  // thumb web / thenar flesh: from the palm toward the thumb's MCP joint
  {
    const mx = THUMB_BASE[0] + M0[1] * THUMB_LEN[0];
    const my = THUMB_BASE[1] + M0[4] * THUMB_LEN[0];
    const mz = THUMB_BASE[2] + M0[7] * THUMB_LEN[0];
    pB[0] = mx * 0.85 + 0.03; pB[1] = my * 0.9; pB[2] = mz * 0.7;
    capHand(s, W, [0.12, 0.3, 0.02], pB, 0.1, 0.07);
    pB[0] = mx; pB[1] = my; pB[2] = mz;
    capHand(s, W, [0.27, 0.62, 0.0], pB, 0.06, 0.06);
  }
  // thenar pad: fills the palm between thumb root and the palm centre
  {
    const tx = THUMB_BASE[0], ty = THUMB_BASE[1];
    capHand(s, W, [0.06, 0.2, 0.03], [tx + 0.02, ty + 0.06, 0.025], 0.1, 0.1);
    // hypothenar (pinky-side heel of the palm)
    capHand(s, W, [-0.2, 0.14, 0.02], [-0.3, 0.62, 0.01], 0.1, 0.085);
  }

  // palm box (with W rotation)
  const b = s.box;
  xf(W, PALM_C[0], PALM_C[1], PALM_C[2]);
  b[0] = v[0]; b[1] = v[1]; b[2] = v[2];
  // local axes in camera space = columns of W
  // (stretch is ignored for the box orientation; it's small and the blob hides it)
  b[3] = W[0]; b[4] = W[3]; b[5] = W[6];
  b[6] = W[1]; b[7] = W[4]; b[8] = W[7];
  b[9] = W[2]; b[10] = W[5]; b[11] = W[8];
  b[12] = PALM_H[0] * gScale * gSx; b[13] = PALM_H[1] * gScale * gSy; b[14] = PALM_H[2] * gScale;
  b[15] = PALM_ROUND * gScale;
  return s;
}
