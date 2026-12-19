/* ------------------------------------------------------------------
   Pose interpolation + the hand controller.

   Everything the hand does is expressed as a TARGET vector of channels
   (finger joints, wrist, whole-arm rig). The displayed hand follows the
   target through per-channel second-order dynamics (critically / under-
   damped springs), so any re-target blends without snaps, fingers settle
   with staggered follow-through, and the wrist overshoots a touch.

   Modes:
     enter    first appearance: the hand rises in from below the frame
     idle     upright, breathing, slow sway "here and there"
     aim      procedural pointing: index straight, the in-screen angle is
              solved through the real skeleton so the index line passes
              through the target point
     press    regather (if open) → point → double tap → section reveal track
     present  hold the section's presentation pose (micro life only)
     close    soft cascade close, then idle
     gesture  legacy named gestures (handBus.play)
   ------------------------------------------------------------------ */
import type { StageSection } from './bus';
import {
  CLOSE_TRACK,
  GESTURES,
  NEUTRAL_RIG,
  POINT_SHAPE,
  REST_POSE,
  STAGE_TRACKS,
  composePose,
  type Rig,
  type Track,
} from './gestures';
import { BASE_BLEND } from './render';
import { ELBOW_Y, buildScene, createScene, type Scene } from './skeleton';
import type { Ease, Gesture, GestureId, Pose } from './types';

/* ---------------- easing ---------------- */
export function ease(name: Ease | undefined, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  switch (name) {
    case 'linear':
      return t;
    case 'in':
      return t * t * t;
    case 'out': {
      const u = 1 - t;
      return 1 - u * u * u;
    }
    case 'snap':
      return backOut(t, 2.0);
    case 'hold':
      return 0;
    case 'inOut':
    default:
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}

/** Back-out ease: overshoots then settles. */
export function backOut(t: number, c1: number): number {
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

/* ---------------- pose helpers ---------------- */
export function clonePose(p: Pose): Pose {
  return composePose(p, {});
}

/** out = a + (b - a) * t, field by field (out may alias a). */
export function lerpPose(a: Pose, b: Pose, t: number, out: Pose): Pose {
  const f = (k: 'thumb' | 'index' | 'middle' | 'ring' | 'pinky') => {
    const fa = a[k], fb = b[k], fo = out[k];
    fo.curl[0] = fa.curl[0] + (fb.curl[0] - fa.curl[0]) * t;
    fo.curl[1] = fa.curl[1] + (fb.curl[1] - fa.curl[1]) * t;
    fo.curl[2] = fa.curl[2] + (fb.curl[2] - fa.curl[2]) * t;
    fo.spread = fa.spread + (fb.spread - fa.spread) * t;
  };
  f('thumb'); f('index'); f('middle'); f('ring'); f('pinky');
  out.thumb.opposition = a.thumb.opposition + (b.thumb.opposition - a.thumb.opposition) * t;
  const wa = a.wrist, wb = b.wrist, wo = out.wrist;
  wo.pitch = wa.pitch + (wb.pitch - wa.pitch) * t;
  wo.yaw = wa.yaw + (wb.yaw - wa.yaw) * t;
  wo.roll = wa.roll + (wb.roll - wa.roll) * t;
  wo.x = wa.x + (wb.x - wa.x) * t;
  wo.y = wa.y + (wb.y - wa.y) * t;
  return out;
}

const absCache = new Map<GestureId, Pose[]>();
export function keyPoses(g: Gesture): Pose[] {
  let arr = absCache.get(g.id);
  if (!arr) {
    arr = [];
    let cur = REST_POSE;
    for (const k of g.keyframes) {
      cur = composePose(cur, k.pose);
      arr.push(cur);
    }
    absCache.set(g.id, arr);
  }
  return arr;
}

/** Sample a gesture at normalised time u (0..1) into `out`. */
export function sampleGesture(g: Gesture, u: number, out: Pose): Pose {
  const kp = keyPoses(g);
  const kf = g.keyframes;
  if (kf.length === 0) return lerpPose(REST_POSE, REST_POSE, 0, out);
  if (u <= kf[0].t) return lerpPose(kp[0], kp[0], 0, out);
  for (let i = 1; i < kf.length; i++) {
    if (u <= kf[i].t) {
      const span = kf[i].t - kf[i - 1].t;
      const local = span > 0 ? (u - kf[i - 1].t) / span : 1;
      return lerpPose(kp[i - 1], kp[i], ease(kf[i].ease, local), out);
    }
  }
  const last = kp[kp.length - 1];
  return lerpPose(last, last, 0, out);
}

/** The keyframe pose that differs most from rest (reduced-motion still for legacy gestures). */
export function signaturePose(id: GestureId): Pose {
  const g = GESTURES[id];
  const kp = keyPoses(g);
  let best = kp[0] ?? REST_POSE, bestD = -1;
  for (const p of kp) {
    let d = 0;
    for (const k of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      for (let j = 0; j < 3; j++) d += Math.abs(p[k].curl[j] - REST_POSE[k].curl[j]);
    }
    d += Math.abs(p.wrist.roll) + Math.abs(p.wrist.yaw) + Math.abs(p.wrist.pitch);
    if (d > bestD) { bestD = d; best = p; }
  }
  return clonePose(best);
}

/* ---------------- channel vectors ---------------- */
/** Channel layout: 5 fingers × [curl0, curl1, curl2, spread] (thumb first), then: */
const OPP = 20, PITCH = 21, YAW = 22, ROLL = 23, WX = 24, WY = 25;
const ARM_ROLL = 26, ARM_PITCH = 27, HAND_ROLL = 28, SCALE = 29, OX = 30, OY = 31;
export const NCH = 32;
const FK = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;

type Vec = Float64Array;
const vec = (): Vec => new Float64Array(NCH);

function pack(p: Pose, r: Rig, v: Vec): Vec {
  for (let k = 0; k < 5; k++) {
    const f = p[FK[k]];
    v[k * 4] = f.curl[0]; v[k * 4 + 1] = f.curl[1]; v[k * 4 + 2] = f.curl[2]; v[k * 4 + 3] = f.spread;
  }
  v[OPP] = p.thumb.opposition;
  v[PITCH] = p.wrist.pitch; v[YAW] = p.wrist.yaw; v[ROLL] = p.wrist.roll; v[WX] = p.wrist.x; v[WY] = p.wrist.y;
  v[ARM_ROLL] = r.armRoll; v[ARM_PITCH] = r.armPitch; v[HAND_ROLL] = r.handRoll;
  v[SCALE] = r.scale; v[OX] = r.ox; v[OY] = r.oy;
  return v;
}

function unpackPose(v: Vec, p: Pose): Pose {
  for (let k = 0; k < 5; k++) {
    const f = p[FK[k]];
    f.curl[0] = v[k * 4]; f.curl[1] = v[k * 4 + 1]; f.curl[2] = v[k * 4 + 2]; f.spread = v[k * 4 + 3];
  }
  p.thumb.opposition = v[OPP];
  p.wrist.pitch = v[PITCH]; p.wrist.yaw = v[YAW]; p.wrist.roll = v[ROLL]; p.wrist.x = v[WX]; p.wrist.y = v[WY];
  return p;
}

/* compiled tracks: absolute vectors for keys 1..n (key 0 is the live snapshot) */
const trackCache = new Map<Track, Vec[]>();
function compileTrack(tr: Track): Vec[] {
  let out = trackCache.get(tr);
  if (out) return out;
  out = [];
  let pose = REST_POSE;
  let rig: Rig = { ...NEUTRAL_RIG };
  for (let i = 0; i < tr.keys.length; i++) {
    const k = tr.keys[i];
    if (k.pose) pose = composePose(pose, k.pose);
    if (k.rig) rig = { ...rig, ...k.rig };
    out.push(pack(pose, rig, vec()));
  }
  trackCache.set(tr, out);
  return out;
}

/** Sine in-out: gentle (peak slope π/2 vs 3 for the cubic), for big wrist turns. */
const sineInOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * t));
/**
 * Hover-point blend curve: answers at once (slope 1 at 0, so the turn starts on the same frame
 * the pointer arrives) and lands softly (slope 0 at 1). Run backwards for the relax, it eases
 * out of the point gently and hands over to the idle springs.
 */
const aimEase = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = 1 - t;
  return 0.5 * sineInOut(t) + 0.5 * (1 - u * u);
};
/** Inverse of aimEase (monotonic; bisection). */
const aimEaseInv = (v: number) => {
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (aimEase(m) < v) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};

/**
 * Sample a track at time t. `t1` stretches the FIRST segment (live snapshot → key 1) to
 * that many seconds (later keys shift back by the difference) and eases it with a sine:
 * leaving a pointing hand needs a real wrist turn, not a 0.16s spin.
 */
function sampleTrack(tr: Track, snap: Vec, t: number, out: Vec, t1 = 0): Vec {
  const abs = compileTrack(tr);
  const ks = tr.keys;
  const n = ks.length;
  const k1 = n > 1 ? ks[1].t : 0;
  const stretch = t1 > k1 ? t1 - k1 : 0;
  if (stretch > 0) {
    if (t < t1) {
      const u = sineInOut(t / t1);
      const b = abs[1];
      for (let c = 0; c < NCH; c++) out[c] = snap[c] + (b[c] - snap[c]) * u;
      return out;
    }
    t -= stretch;
  }
  if (t >= ks[n - 1].t) {
    out.set(n > 1 ? abs[n - 1] : snap);
    return out;
  }
  for (let i = 1; i < n; i++) {
    if (t <= ks[i].t) {
      const a = i === 1 ? snap : abs[i - 1];
      const b = abs[i];
      const span = ks[i].t - ks[i - 1].t;
      const u = ease(ks[i].ease, span > 0 ? (t - ks[i - 1].t) / span : 1);
      for (let c = 0; c < NCH; c++) out[c] = a[c] + (b[c] - a[c]) * u;
      return out;
    }
  }
  out.set(snap);
  return out;
}

function trackEnd(tr: Track): number {
  return tr.keys[tr.keys.length - 1].t;
}

/* ---------------- second-order dynamics ---------------- */
class Dynamics {
  readonly y = vec();
  readonly yd = vec();
  private readonly xp = vec();
  private readonly k1 = vec();
  private readonly k2 = vec();
  private readonly k3 = vec();

  /** f = natural frequency (Hz), z = damping (<1 overshoots), r = initial response (<0 anticipates). */
  set(from: number, to: number, f: number, z: number, r = 0) {
    const k1 = z / (Math.PI * f);
    const k2 = 1 / ((2 * Math.PI * f) * (2 * Math.PI * f));
    const k3 = (r * z) / (2 * Math.PI * f);
    for (let i = from; i < to; i++) {
      this.k1[i] = k1; this.k2[i] = k2; this.k3[i] = k3;
    }
  }

  reset(x: Vec) {
    this.y.set(x);
    this.xp.set(x);
    this.yd.fill(0);
  }

  step(x: Vec, dt: number) {
    if (dt <= 0) return;
    const { y, yd, xp, k1, k2, k3 } = this;
    for (let i = 0; i < NCH; i++) {
      const xd = (x[i] - xp[i]) / dt;
      xp[i] = x[i];
      const k2s = Math.max(k2[i], (dt * dt) / 2 + (dt * k1[i]) / 2, dt * k1[i]);
      y[i] += dt * yd[i];
      yd[i] += (dt * (x[i] + k3[i] * xd - y[i] - k1[i] * yd[i])) / k2s;
    }
  }
}

type Profile = 'enter' | 'idle' | 'aim' | 'track' | 'present' | 'gesture';

function applyProfile(d: Dynamics, p: Profile) {
  // finger groups: thumb 0-3 (+OPP), index 4-7, middle 8-11, ring 12-15, pinky 16-19
  const fingers = (fs: [number, number, number, number, number], z: number) => {
    for (let k = 0; k < 5; k++) d.set(k * 4, k * 4 + 4, fs[k], z);
    d.set(OPP, OPP + 1, fs[0], z);
  };
  switch (p) {
    case 'enter':
      // rise in and settle in ~1.1s with one soft overshoot on the lift, fingers unfurl just behind
      fingers([1.15, 1.35, 1.25, 1.15, 1.05], 0.82);
      d.set(PITCH, WY + 1, 1.1, 0.8);
      d.set(ARM_ROLL, HAND_ROLL + 1, 1.1, 0.85);
      d.set(SCALE, OY + 1, 1.05, 0.74);
      break;
    case 'idle':
      fingers([2.0, 2.4, 2.2, 2.0, 1.8], 0.85);
      d.set(PITCH, WY + 1, 1.5, 0.85);
      d.set(ARM_ROLL, HAND_ROLL + 1, 1.3, 0.85);
      d.set(SCALE, OY + 1, 1.6, 0.8);
      break;
    case 'aim':
      // the pointing TARGET is already eased in (see aimW / the press point ramp), so the
      // springs only smooth it: well damped, no overshoot spin. The index leads a touch, the
      // curl cascades out to the pinky; re-aiming between buttons glides on the arm/hand roll.
      fingers([3.4, 4.4, 3.9, 3.5, 3.1], 0.86);
      d.set(PITCH, WY + 1, 3.0, 0.92);
      d.set(YAW, YAW + 1, 2.8, 0.97);
      d.set(ARM_ROLL, HAND_ROLL + 1, 2.6, 0.86);
      d.set(SCALE, OY + 1, 2.8, 0.9);
      break;
    case 'track':
      fingers([6.5, 7.5, 7.0, 6.6, 6.2], 0.6);
      d.set(PITCH, WY + 1, 4.6, 0.68);
      d.set(ARM_ROLL, HAND_ROLL + 1, 3.6, 0.72);
      d.set(SCALE, OY + 1, 5.0, 0.55);
      break;
    case 'present':
      fingers([3.0, 3.2, 3.0, 2.9, 2.8], 0.9);
      d.set(PITCH, WY + 1, 2.6, 0.95);
      d.set(ARM_ROLL, HAND_ROLL + 1, 2.4, 0.95);
      d.set(SCALE, OY + 1, 2.6, 0.95);
      break;
    case 'gesture':
      fingers([7, 8, 7.5, 7, 6.5], 0.7);
      d.set(PITCH, WY + 1, 6, 0.75);
      d.set(ARM_ROLL, HAND_ROLL + 1, 4, 0.8);
      d.set(SCALE, OY + 1, 5, 0.7);
      break;
  }
}

/* ---------------- procedural noise ---------------- */
function wobble(t: number, seed: number): number {
  return (
    Math.sin(t * 1.7 + seed * 12.9898) * 0.5 +
    Math.sin(t * 2.9 + seed * 78.233) * 0.3 +
    Math.sin(t * 5.3 + seed * 37.719) * 0.2
  );
}
function smooth01(x: number): number {
  const t = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return t * t * (3 - 2 * t);
}
const wrapDeg = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/* double-tap jab profile: (time s, displacement along the pointing line, hand units) */
const JAB: [number, number][] = [
  [0, 0], [0.06, -0.04], [0.13, 0.16], [0.21, 0.01], [0.26, -0.025], [0.33, 0.15], [0.42, -0.015], [0.5, 0],
];
const TAP_DUR = 0.5;
function jabAt(t: number): number {
  if (t <= 0 || t >= TAP_DUR) return 0;
  for (let i = 1; i < JAB.length; i++) {
    if (t <= JAB[i][0]) {
      const [t0, v0] = JAB[i - 1];
      const [t1, v1] = JAB[i];
      return v0 + (v1 - v0) * smooth01((t - t0) / (t1 - t0));
    }
  }
  return 0;
}

/* ---------------- controller ---------------- */
export type Frame = {
  pose: Pose;
  scale: number;
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  armRoll: number;
  armPitch: number;
  handRoll: number;
  /** Smooth-union radius for the renderer. */
  blend: number;
};

type Mode = 'enter' | 'idle' | 'aim' | 'press' | 'present' | 'close' | 'gesture';
type PressSub = 'point' | 'tap' | 'reveal';
export type WorldPoint = { x: number; y: number };

const ENTER_DUR = 1.4;
/** Reveal tracks play this much faster than authored. */
const TRACK_SPEED = 1.15;
const CLOSE_RESOLVE = 0.46;
const CLOSE_DONE = 0.62;
/** Hover pointing: seconds to turn into / relax out of the point (sine eased, on the target). */
const AIM_IN = 0.46;
const AIM_OUT = 0.6;
/** After the pointer leaves a button, hold the point this long: crossing the gap to the
 * next button re-aims (glides) instead of relaxing and re-turning. */
const AIM_GRACE = 0.22;
/** Pointing view, by aim angle: straight up it is the back of the hand (~-162°), so the index
 * rises from the EDGE of the fist (from a 3/4 view a centred finger can read as the rude one);
 * toward the sides it opens to a 3/4 view (~-140°) that shows the stepped knuckles. The turn is
 * eased in (aimEase / sineInOut on the target), so it reads as a forearm turn, not a flip. */
const POINT_YAW = -162;
const pointYaw = (phi: number) => POINT_YAW + 22 * smooth01((Math.abs(phi) - 20) / 50);
/** Open-ness at which the palm counts as open: press() resolves and the hologram starts. */
const OPEN_RESOLVE = 0.6;

export class HandController {
  private mode: Mode = 'enter';
  private sub: PressSub = 'point';
  private modeT = 0;
  private subT = 0;
  private time = 0;
  /** Idle cycle phase 0..1 and breath phase 0..1, advanced at slowly drifting rates. */
  private idlePhase = 0;
  private breathPhase = 0;
  /** Hover pointing blend 0..1 (eased), the grace timer and the last aimed world point. */
  private aimW = 0;
  private aimHold = 0;
  private aimWorld: WorldPoint | null = null;
  private readonly pointV = vec();
  /** Press: seconds for the point ramp; reveal: stretched first-segment length + shift. */
  private pointIn = 0.3;
  private revealT1 = 0;
  private revealShift = 0;

  private readonly X = vec(); // target
  private readonly snap = vec(); // track snapshot
  private readonly tmpV = vec();
  private readonly dyn = new Dynamics();
  private readonly out = clonePose(REST_POSE);
  private readonly tmpPose = clonePose(REST_POSE);
  private readonly fkScene: Scene = createScene();
  private readonly fkPose = clonePose(REST_POSE);
  private readonly pointBase = pack(composePose(REST_POSE, POINT_SHAPE), NEUTRAL_RIG, vec());
  private profile: Profile | null = null;

  private readonly frame: Frame = {
    pose: this.out, scale: 1, ox: 0, oy: 0, sx: 1, sy: 1, armRoll: 0, armPitch: 0, handRoll: 0, blend: BASE_BLEND,
  };

  /** Client → world converter (set by the component). */
  toWorld: ((x: number, y: number) => WorldPoint) | null = null;
  /** Reduced motion: no springs, no taps, tracks jump to their end. */
  instant = false;

  private aimClient: { x: number; y: number } | null = null;
  private pressClient: { x: number; y: number } | null = null;
  private phi = 0; // solved in-screen pointing angle (deg, CCW from straight up)
  private pressSection: StageSection | null = null;
  private track: Track | null = null;
  private pressResolve: (() => void) | null = null;
  private closeResolve: (() => void) | null = null;
  private presentW = 0;
  private lifeW = 1;
  private gestureRef: Gesture | null = null;
  private jab = 0;
  /** A jab interrupted by a re-press decays out instead of popping back. */
  private jabCarry = 0;
  /** Close track playback rate (slower when closing from a far-turned pose). */
  private closeRate = 1;
  private openV = 0;

  /** Section whose presentation the hand is revealing / holding. */
  section: StageSection | null = null;
  /** Short state label (status bar / a11y). */
  label = 'IDLE';
  onLabel?: (label: string) => void;

  constructor() {
    // start below the frame with the fingers loosely curled; the springs bring it up
    this.idleTarget(this.X, 0);
    this.tmpV.set(this.X);
    this.tmpV[OY] -= 2.7;
    this.tmpV[PITCH] += 18;
    for (let k = 1; k < 5; k++) { this.tmpV[k * 4] += 35; this.tmpV[k * 4 + 1] += 45; }
    this.dyn.reset(this.tmpV);
    this.setProfile('enter');
  }

  /** 0..1, how open the presenting palm is. */
  get open(): number {
    return this.openV;
  }

  private setProfile(p: Profile) {
    if (this.profile === p) return;
    this.profile = p;
    applyProfile(this.dyn, p);
  }

  private setLabel(l: string) {
    if (l === this.label) return;
    this.label = l;
    this.onLabel?.(l);
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
  }

  /* ---------- public API ---------- */

  aim(p: { x: number; y: number } | null) {
    this.aimClient = p;
    if (this.mode === 'press' || this.mode === 'present' || this.mode === 'close') return; // busy presenting
    if (p) {
      if (this.mode !== 'aim') this.setMode('aim');
      this.setLabel('POINT');
    } else if (this.mode === 'aim') {
      // keep pointing for a beat (the pointer may be crossing to the next button), then relax
      this.aimHold = AIM_GRACE;
      this.setMode('idle');
      this.setLabel('IDLE');
    }
  }

  press(p: { x: number; y: number }, section: StageSection): Promise<void> {
    this.flushPress();
    this.flushClose();
    // already pointing (hover) → a short settle; otherwise one continuous eased turn from
    // wherever the hand is (idle, or a presenting palm when switching sections) into the point
    const pointing = (this.mode === 'aim' || this.mode === 'idle') && this.aimW > 0.9;
    this.snap.set(this.dyn.y);
    this.pointIn = pointing ? 0.14 : clamp(0.3 + Math.abs(wrapDeg(this.dyn.y[YAW] - POINT_YAW)) / 620, 0.3, 0.58);
    this.aimW = 0;
    this.aimHold = 0;
    this.jabCarry = this.jab;
    this.pressClient = p;
    this.pressSection = section;
    this.track = STAGE_TRACKS[section];
    const pr = new Promise<void>((res) => {
      this.pressResolve = res;
    });
    this.setMode('press');
    this.sub = 'point';
    this.subT = 0;
    this.section = null;
    this.setLabel('TAP');
    if (this.instant) this.finishInstantPress();
    return pr;
  }

  close(): Promise<void> {
    this.flushPress();
    this.flushClose();
    if (this.mode !== 'press' && this.mode !== 'present') return Promise.resolve();
    this.jabCarry = this.jab;
    if (this.mode === 'press' && this.sub !== 'reveal' && !this.instant) {
      // dismissed while still pointing / tapping (nothing projected): "never mind" — relax out
      // of the point exactly like leaving a button, instead of folding a fist from a point
      const w = this.pressClient && this.world(this.pressClient);
      if (w) this.aimWorld = w;
      this.aimW = this.sub === 'point' ? aimEaseInv(sineInOut(this.subT / this.pointIn)) : 1;
      this.aimHold = 0;
      this.section = null;
      this.toIdleOrAim();
      return Promise.resolve();
    }
    const pr = new Promise<void>((res) => {
      this.closeResolve = res;
    });
    this.snap.set(this.dyn.y);
    // the soft close is authored from an upright presenting palm; a hand turned far from that
    // (about / home presents, or a mid-reveal turn) gets a proportionally slower close
    const s = this.snap;
    const turn = Math.abs(wrapDeg(s[YAW])) + Math.abs(s[PITCH]) * 0.6 + Math.abs(s[HAND_ROLL] + s[ARM_ROLL]) * 0.5;
    this.closeRate = clamp(1.12 - turn / 300, 0.62, 1);
    this.setMode('close');
    this.section = null;
    this.setLabel('CLOSE');
    if (this.instant) {
      this.toIdleOrAim();
      this.flushClose();
    }
    return pr;
  }

  /** Legacy named gestures. Ignored while presenting so the hologram isn't disturbed. */
  play(id: GestureId) {
    if (this.mode === 'press' || this.mode === 'present' || this.mode === 'close') return;
    if (id === 'idle') {
      this.toIdleOrAim();
      return;
    }
    this.gestureRef = GESTURES[id] ?? null;
    if (!this.gestureRef) return;
    this.setMode('gesture');
    this.setLabel(this.gestureRef.label);
  }

  /** Skip the rise-in (e.g. reduced motion). */
  skipEnter() {
    if (this.mode === 'enter') this.setMode('idle');
  }

  private flushPress() {
    const r = this.pressResolve;
    this.pressResolve = null;
    r?.();
  }
  private flushClose() {
    const r = this.closeResolve;
    this.closeResolve = null;
    r?.();
  }

  private toIdleOrAim() {
    if (this.aimClient) {
      this.setMode('aim');
      this.setLabel('POINT');
    } else {
      this.setMode('idle');
      this.setLabel('IDLE');
    }
  }

  private finishInstantPress() {
    if (!this.track || !this.pressSection) return;
    const abs = compileTrack(this.track);
    this.X.set(abs[abs.length - 1]);
    this.dyn.reset(this.X);
    this.section = this.pressSection;
    this.setMode('present');
    this.presentW = 1;
    this.setLabel(this.track.label);
    this.updateOpen();
    this.flushPress();
  }

  /* ---------- targets ---------- */

  /** Idle target at cycle phase `phase` (0..1). */
  private idleTarget(out: Vec, phase: number) {
    sampleGesture(GESTURES.idle, phase, this.tmpPose);
    pack(this.tmpPose, NEUTRAL_RIG, out);
    // stage idle: longer, straighter fingers with a little air between them (more elegant
    // silhouette at large glyph sizes than the relaxed rest cascade)
    for (let k = 1; k < 5; k++) {
      out[k * 4] *= 0.4;
      out[k * 4 + 1] *= 0.45;
      out[k * 4 + 2] *= 0.5;
    }
    out[4 + 3] += 3; out[12 + 3] += 3; out[16 + 3] += 5;
    // thumb clearly out to the side (a readable, shaped thumb, not a bump on the palm)
    out[3] += 16;
    out[OPP] -= 6;
    out[0] -= 4;
  }

  /** Pointing target for angle phi, leaning a little toward the target. */
  private pointTarget(phi: number, tx: number, ty: number, out: Vec) {
    out.set(this.pointBase);
    // the forearm stays rooted at bottom-centre and only leans a little (≤ ~18°); the wrist
    // and hand orientation do most of the aiming
    const arm = clamp(phi * 0.2, -18, 18);
    out[ARM_ROLL] = arm;
    out[HAND_ROLL] = clamp(phi - arm, -92, 92);
    // elbow slides opposite to the lean so the wrist stays on the centre line
    const ar = (arm * Math.PI) / 180;
    out[OX] = Math.sin(ar) * -ELBOW_Y * 0.9;
    out[OY] = (1 - Math.cos(ar)) * -ELBOW_Y * 0.9 - 0.06;
    // never jab the fingertip into the target: near targets get a slightly smaller hand
    const reach = Math.hypot(tx, ty - 0.1);
    // the hand turns (thumb first) to show its back / a 3/4 back view: a rounded fist with a
    // crisp row of knuckles and the index rising clear of it (the palm side reads as mush:
    // curled fingers seen end-on)
    out[YAW] = pointYaw(phi);
    out[PITCH] = 4;
    out[SCALE] = clamp(reach / 2.85, 0.78, 0.94);
    // the arm lifts while pointing so the bend happens mid-frame, not down at the edge
    // side targets (near horizontal) lift it further, so the wrist bends less and the fist
    // doesn't lie flat along the bottom edge
    out[OY] += 0.3 + 0.42 * smooth01((Math.abs(phi) - 25) / 45);
  }

  /** Iteratively solve phi so the index MCP→tip line passes through (tx, ty), via real FK. */
  private solvePhi(tx: number, ty: number, iters: number) {
    let phi = this.phi;
    const s = this.fkScene;
    for (let it = 0; it < iters; it++) {
      this.pointTarget(phi, tx, ty, this.tmpV);
      this.vecToFrameInto(this.tmpV, this.fkPose);
      const b = s.bases, tp = s.tips;
      const mx = b[3], my = b[4];
      const ax = tp[3] - mx, ay = tp[4] - my;
      const dx = tx - mx, dy = ty - my;
      // near targets: blend toward aiming along the line from a fixed pivot (aiming from a
      // moving knuckle at a target within the hand's reach has no stable solution)
      const aK = (Math.atan2(dy, dx) * 180) / Math.PI;
      const aP = (Math.atan2(ty - 0.35, tx) * 180) / Math.PI;
      const wK = smooth01((Math.sqrt(dx * dx + dy * dy) - 0.7) / 0.5);
      const want = aP + wrapDeg(aK - aP) * wK;
      const err = wrapDeg(want - (Math.atan2(ay, ax) * 180) / Math.PI);
      // never fold the hand down past ~horizontal-and-a-bit: it reads as broken
      phi = clamp(phi + err, -108, 108);
      if (Math.abs(err) < 0.3) break;
    }
    this.phi = phi;
  }

  /** Build the FK scene for a channel vector (used by the solver). */
  private vecToFrameInto(v: Vec, pose: Pose) {
    unpackPose(v, pose);
    buildScene(pose, this.fkScene, {
      scale: v[SCALE], ox: v[OX], oy: v[OY], armRoll: v[ARM_ROLL], armPitch: v[ARM_PITCH], handRoll: v[HAND_ROLL],
    });
  }

  private world(p: { x: number; y: number }): WorldPoint | null {
    return this.toWorld ? this.toWorld(p.x, p.y) : null;
  }

  /* ---------- update ---------- */

  update(dt: number): Frame {
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    this.time += dt;
    this.modeT += dt;
    this.subT += dt;
    // the idle cycle and the breath run at slowly wandering rates (never a metronome), and
    // each breath is a little deeper or shallower than the last
    const t = this.time;
    const idleRate = 1 + 0.2 * Math.sin(t * 0.173 + 0.6) + 0.1 * Math.sin(t * 0.071 + 2.2);
    this.idlePhase = (this.idlePhase + (dt * idleRate) / GESTURES.idle.duration) % 1;
    this.breathPhase = (this.breathPhase + (dt * (1 + 0.16 * Math.sin(t * 0.113 + 1.1))) / 4.6) % 1;
    const X = this.X;
    let lifeTarget = 1;
    this.jabCarry *= Math.exp(-dt * 22);
    if (Math.abs(this.jabCarry) < 1e-3) this.jabCarry = 0;
    this.jab = this.jabCarry;
    if (this.instant) this.aimW = this.aimClient && this.mode === 'aim' ? 1 : 0;

    switch (this.mode) {
      case 'enter':
      case 'idle': {
        this.idleTarget(X, this.idlePhase);
        if (this.mode === 'enter' && this.modeT > ENTER_DUR) this.setMode('idle');
        if (this.aimW > 0) {
          // relaxing out of a point: hold for the grace beat, then ease the turn back
          if (this.aimHold > 0) this.aimHold -= dt;
          else this.aimW = Math.max(0, this.aimW - dt / AIM_OUT);
          lifeTarget = 0.06 + 0.94 * (1 - this.aimW);
          this.blendPoint(X);
          this.setProfile('aim');
        } else this.setProfile(this.mode === 'enter' ? 'enter' : 'idle');
        break;
      }
      case 'aim': {
        this.setProfile('aim');
        lifeTarget = 0.06;
        const w = this.aimClient && this.world(this.aimClient);
        if (w) {
          this.aimWorld = w;
          this.solvePhi(w.x, w.y, this.instant ? 8 : 3);
        }
        this.aimHold = 0;
        this.aimW = Math.min(1, this.aimW + dt / AIM_IN);
        this.idleTarget(X, this.idlePhase);
        this.blendPoint(X);
        break;
      }
      case 'press': {
        lifeTarget = 0;
        const w = this.pressClient && this.world(this.pressClient);
        if (this.sub === 'point') {
          // one eased move from the snapshot (idle / hover point / presenting palm) into the point
          this.setProfile('aim');
          if (w) {
            this.solvePhi(w.x, w.y, 3);
            this.pointTarget(this.phi, w.x, w.y, this.pointV);
          } else this.pointV.set(this.snap);
          const u = sineInOut(this.subT / this.pointIn);
          for (let c = 0; c < NCH; c++) X[c] = this.snap[c] + (this.pointV[c] - this.snap[c]) * u;
          const y = this.dyn.y;
          const err =
            Math.abs(y[HAND_ROLL] - X[HAND_ROLL]) + Math.abs(y[ARM_ROLL] - X[ARM_ROLL]) + Math.abs(y[YAW] - X[YAW]) * 0.3 +
            Math.abs(y[4 + 1] - X[4 + 1]) * 0.3 + Math.abs(y[8 + 1] - X[8 + 1]) * 0.2;
          if (this.subT >= this.pointIn && (err < 9 || this.subT > this.pointIn + 0.28)) { this.sub = 'tap'; this.subT = 0; }
        }
        if (this.sub === 'tap') {
          this.setProfile('aim');
          if (w) {
            this.solvePhi(w.x, w.y, 2);
            this.pointTarget(this.phi, w.x, w.y, X);
          }
          this.jab = jabAt(this.subT) + this.jabCarry;
          if (this.subT >= TAP_DUR) {
            this.sub = 'reveal';
            this.subT = 0;
            this.snap.set(this.dyn.y);
            this.section = this.pressSection;
            if (this.track) {
              this.setLabel(this.track.label);
              // the first move out of the point is a real wrist turn: give it time in
              // proportion to how far the hand has to turn and swing (sine eased)
              const k = compileTrack(this.track)[1] ?? this.snap;
              const s = this.snap;
              const dYaw = Math.abs(wrapDeg(s[YAW] - k[YAW]));
              const dRoll = Math.abs(s[HAND_ROLL] + s[ARM_ROLL] - k[HAND_ROLL] - k[ARM_ROLL]);
              const k1 = this.track.keys[1]?.t ?? 0;
              this.revealT1 = Math.max(k1, Math.min(0.48, dYaw / 430 + dRoll / 650));
              this.revealShift = this.revealT1 - k1;
            }
          }
        }
        if (this.sub === 'reveal' && this.track) {
          this.setProfile('track');
          const tt = this.subT * TRACK_SPEED;
          sampleTrack(this.track, this.snap, tt, X, this.revealT1);
          if (tt - this.revealShift >= trackEnd(this.track) + 0.06) {
            this.setMode('present');
            this.flushPress();
          }
        }
        break;
      }
      case 'present': {
        this.setProfile('present');
        lifeTarget = 0.035;
        if (this.track) {
          const abs = compileTrack(this.track);
          X.set(abs[abs.length - 1]);
        }
        break;
      }
      case 'close': {
        this.setProfile('track');
        lifeTarget = 0.3;
        const ct = this.modeT * this.closeRate;
        sampleTrack(CLOSE_TRACK, this.snap, ct, X);
        if (ct >= CLOSE_RESOLVE) this.flushClose();
        if (ct >= CLOSE_DONE) this.toIdleOrAim();
        break;
      }
      case 'gesture': {
        this.setProfile('gesture');
        lifeTarget = 0.2;
        const g = this.gestureRef;
        if (!g) { this.toIdleOrAim(); break; }
        const total = g.duration * (g.repeat + 1);
        if (this.modeT >= total) { this.toIdleOrAim(); break; }
        sampleGesture(g, (this.modeT % g.duration) / g.duration, this.tmpPose);
        pack(this.tmpPose, NEUTRAL_RIG, X);
        break;
      }
    }

    // follow the target
    if (this.instant) this.dyn.reset(X);
    else {
      const n = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / n;
      for (let i = 0; i < n; i++) this.dyn.step(X, h);
    }

    // presentation weight (drives anchor().open)
    const revealing = this.mode === 'press' && this.sub === 'reveal' && !!this.track;
    const openT =
      this.mode === 'present' || (revealing && this.subT * TRACK_SPEED - this.revealShift >= this.track!.openAt) ? 1 : 0;
    this.presentW = this.instant ? openT : this.presentW + (openT - this.presentW) * Math.min(1, dt * 7);
    this.lifeW += (lifeTarget - this.lifeW) * Math.min(1, dt * 2.5);
    this.updateOpen();
    // the palm is open: press() resolves now, so the hologram starts exactly as it opens
    // (the pose keeps settling into its presentation underneath)
    if (revealing && this.openV >= OPEN_RESOLVE) this.flushPress();
    this.emit();
    return this.frame;
  }

  /** X ← lerp(X, pointing target at the last aimed point, eased aimW). */
  private blendPoint(X: Vec) {
    const w = this.aimWorld;
    if (!w || this.aimW <= 0) return;
    this.pointTarget(this.phi, w.x, w.y, this.pointV);
    const u = aimEase(this.aimW);
    for (let c = 0; c < NCH; c++) X[c] += (this.pointV[c] - X[c]) * u;
  }

  private updateOpen() {
    const y = this.dyn.y;
    let curl = 0;
    for (let k = 1; k < 5; k++) curl += Math.max(0, y[k * 4]) + Math.max(0, y[k * 4 + 1]) + Math.max(0, y[k * 4 + 2]);
    const ext = 1 - curl / (4 * 220);
    this.openV = this.presentW * clamp((ext - 0.5) / 0.32, 0, 1);
  }

  /** Displayed vector → frame, plus the tap jab and procedural life. */
  private emit() {
    const y = this.dyn.y;
    const fr = this.frame;
    const p = unpackPose(y, this.out);
    fr.armRoll = y[ARM_ROLL];
    fr.armPitch = y[ARM_PITCH];
    fr.handRoll = y[HAND_ROLL];
    fr.scale = y[SCALE];
    fr.ox = y[OX];
    fr.oy = y[OY];
    fr.sx = 1;
    fr.sy = 1;
    fr.blend = BASE_BLEND;

    if (this.jab !== 0 && !this.instant) {
      // jab along the pointing line (offsets are screen space)
      const j = this.jab;
      const a = (this.phi * Math.PI) / 180;
      fr.ox += -Math.sin(a) * j;
      fr.oy += Math.cos(a) * j;
      fr.scale += j * 0.35; // swells toward the viewer on impact
      p.index.curl[0] -= j * 25; // index snaps fully straight on the jab, softens on recoil
      for (let k = 2; k < 5; k++) p[FK[k]].curl[1] += j * 30; // fist squeezes on impact
    }

    if (this.instant) return;
    const t = this.time;
    const L = this.lifeW;
    // finger life: slow, small, independent drift per finger (no fast tremor: at glyph
    // resolution a fast sub-degree jitter only reads as edge glyphs shimmering)
    const micro = 0.2 + 0.8 * Math.min(1, L * 3);
    for (let i = 0; i < 5; i++) {
      const f = p[FK[i]];
      const n = wobble(t * 0.45, i + 1) * 1.6 * micro;
      f.curl[0] += n;
      f.curl[1] += n * 0.8 + wobble(t * 0.62, i + 7) * 0.5 * micro;
      f.curl[2] += n * 0.6;
      f.spread += wobble(t * 0.33, i + 13) * 0.8 * micro;
    }
    // breathing: a wandering period (see breathPhase) and depth, asymmetric (slow exhale)
    const bp = this.breathPhase;
    const breath = Math.sin(Math.PI * 2 * (bp + 0.08 * Math.sin(Math.PI * 2 * bp)));
    const depth = 0.8 + 0.2 * Math.sin(t * 0.09 + 0.3) + 0.12 * Math.sin(t * 0.037);
    p.wrist.y += breath * depth * (0.004 + 0.012 * L);
    p.wrist.pitch += breath * depth * (0.3 + 1.1 * L);
    // slow drift "here and there" (idle only, fades out when busy); incommensurate rates so
    // the combined path never visibly loops
    p.wrist.roll += L * (3.6 * Math.sin(t * 0.61) + 1.6 * Math.sin(t * 0.267 + 1.3) + 0.8 * Math.sin(t * 0.113 + 4));
    p.wrist.yaw += L * (7 * Math.sin(t * 0.43 + 0.7) + 3.5 * Math.sin(t * 0.181) + 2 * Math.sin(t * 0.077 + 2.4));
    p.wrist.x += L * (0.04 * Math.sin(t * 0.53 + 2.1) + 0.018 * Math.sin(t * 0.229));
    p.wrist.y += L * 0.02 * Math.sin(t * 0.41 + 0.4);
    p.wrist.pitch += L * 2.4 * Math.sin(t * 0.37 + 1.9);
  }
}
