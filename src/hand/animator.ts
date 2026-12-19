/* ------------------------------------------------------------------
   Pose interpolation + the gesture controller.

   Controller phases:
     idle   -> loops GESTURES.idle
     spin   -> ~0.95s "melt" morph: anticipation counter-turn, then a real wrist
               yaw +360 with a roll swirl and liquid stretch while the SDF blend
               radius ramps up (fingers merge into a blob), one negative pulse,
               then fingers re-emerge in the gesture's first keyframe
     gesture-> the gesture, (repeat + 1) passes
     return -> 0.4s crossfade back into the (still running) idle loop
   Any play() mid-flight snapshots the current pose and spins from there,
   so nothing ever snaps.
   ------------------------------------------------------------------ */
import { GESTURES, REST_POSE, composePose } from './gestures';
import { BASE_BLEND } from './render';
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

/** Back-out ease: overshoots by roughly (c1 * 5)% then settles. */
export function backOut(t: number, c1: number): number {
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function smooth(a: number, b: number, x: number): number {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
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

/* Absolute keyframe poses (patches composed cumulatively over REST_POSE), cached per gesture. */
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

/** The keyframe pose that differs most from rest: used as the reduced-motion still. */
export function signaturePose(id: GestureId): Pose {
  const g = GESTURES[id];
  const kp = keyPoses(g);
  let best = kp[0] ?? REST_POSE, bestD = -1;
  for (const p of kp) {
    const d = poseDistance(p, REST_POSE);
    if (d > bestD) { bestD = d; best = p; }
  }
  return clonePose(best);
}

function poseDistance(a: Pose, b: Pose): number {
  let d = 0;
  for (const k of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
    for (let j = 0; j < 3; j++) d += Math.abs(a[k].curl[j] - b[k].curl[j]);
    d += Math.abs(a[k].spread - b[k].spread);
  }
  d += Math.abs(a.thumb.opposition - b.thumb.opposition);
  d += Math.abs(a.wrist.pitch - b.wrist.pitch) + Math.abs(a.wrist.roll - b.wrist.roll) + Math.abs(a.wrist.yaw - b.wrist.yaw);
  return d;
}

/* ---------------- procedural noise ---------------- */
/** Smooth 1D value-ish noise from a few incommensurate sines, range ~[-1, 1]. */
function wobble(t: number, seed: number): number {
  return (
    Math.sin(t * 1.7 + seed * 12.9898) * 0.5 +
    Math.sin(t * 2.9 + seed * 78.233) * 0.3 +
    Math.sin(t * 5.3 + seed * 37.719) * 0.2
  );
}

/* ---------------- controller ---------------- */
/** Length of the melt/swirl morph that precedes every gesture. */
export const SPIN_DURATION = 0.95;
/** Smooth-union radius at the peak of the morph (fingers fully merged). */
export const MORPH_BLEND = 0.15;
export const RETURN_DURATION = 0.4;
const WRAP_BLEND = 0.14;

type Phase = 'idle' | 'spin' | 'gesture' | 'return';

export type Frame = {
  pose: Pose;
  /** Global scale for the morph pop. */
  scale: number;
  ox: number;
  oy: number;
  /** Anisotropic stretch (about the hand centre) for the liquid morph. */
  sx: number;
  sy: number;
  /** Smooth-union radius for the renderer (BASE_BLEND normally, up to MORPH_BLEND mid-morph). */
  blend: number;
  /** True during the single figure/ground inversion pulse mid-morph. */
  pulse: boolean;
};

export class HandController {
  private phase: Phase = 'idle';
  private phaseT = 0;
  private idleT = 0;
  private time = 0;
  private gesture: Gesture = GESTURES.idle;
  private lastPass = 0;

  private readonly base = clonePose(REST_POSE); // phase target (pre-blend)
  private readonly cur = clonePose(REST_POSE); // blended output (pre-noise)
  private readonly out = clonePose(REST_POSE); // final output (with life)
  private readonly from = clonePose(REST_POSE); // blend snapshot
  private readonly tmp = clonePose(REST_POSE);
  private blendT = 0;
  private blendDur = 0;
  private popFromS = 0;
  private popFromY = 0;
  private popFromB = 0;

  private readonly frame: Frame = { pose: this.out, scale: 1, ox: 0, oy: 0, sx: 1, sy: 1, blend: BASE_BLEND, pulse: false };
  /** 0..1, eased toward 1 while idling: scales the idle drift. */
  private drift = 1;

  /** Called whenever the displayed gesture changes (label for the status bar). */
  onChange?: (id: GestureId) => void;

  /** Gesture currently shown (idle while idling/returning). */
  get current(): GestureId {
    return this.phase === 'spin' || this.phase === 'gesture' ? this.gesture.id : 'idle';
  }

  play(id: GestureId) {
    if (id === 'idle') {
      this.toReturn();
      return;
    }
    this.gesture = GESTURES[id] ?? GESTURES.idle;
    this.snapshot(this.from);
    // keep the snapshot's yaw in -180..180 so the spin math stays tidy (visually identical)
    this.from.wrist.yaw = ((((this.from.wrist.yaw + 180) % 360) + 360) % 360) - 180;
    this.phase = 'spin';
    this.phaseT = 0;
    this.blendDur = 0; // spin does its own blending from `from`
    // carry any in-flight pop so an interrupted spin doesn't jump in size
    this.popFromS = this.frame.scale - 1;
    this.popFromY = this.frame.oy;
    this.popFromB = this.frame.blend - BASE_BLEND;
    this.onChange?.(this.gesture.id);
  }

  private snapshot(into: Pose) {
    // the pre-noise blended pose plus the current spin offsets baked in
    lerpPose(this.cur, this.cur, 0, into);
  }

  private startBlend(dur: number) {
    lerpPose(this.cur, this.cur, 0, this.from);
    this.blendT = 0;
    this.blendDur = dur;
  }

  private toReturn() {
    if (this.phase === 'idle') return;
    this.startBlend(RETURN_DURATION);
    this.phase = 'return';
    this.phaseT = 0;
    this.onChange?.('idle');
  }

  /** Advance by dt seconds and return the frame to render. */
  update(dt: number): Frame {
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    this.time += dt;
    this.idleT += dt;
    this.phaseT += dt;
    this.blendT += dt;
    const fr = this.frame;
    fr.scale = 1; fr.ox = 0; fr.oy = 0; fr.sx = 1; fr.sy = 1; fr.blend = BASE_BLEND; fr.pulse = false;

    const idle = GESTURES.idle;

    switch (this.phase) {
      case 'idle':
      case 'return': {
        sampleGesture(idle, (this.idleT % idle.duration) / idle.duration, this.base);
        if (this.phase === 'return' && this.phaseT >= RETURN_DURATION) this.phase = 'idle';
        break;
      }
      case 'spin': {
        // "Bad Apple" morph: the hand melts into a fluid blob (smooth-union radius ramps up),
        // swirls through a real 3D turn while stretching, flashes negative once, and the
        // fingers re-emerge already in the next gesture's opening pose.
        const u = Math.min(1, this.phaseT / SPIN_DURATION);
        const melt = smooth(0.0, 0.38, u) * (1 - smooth(0.62, 1.0, u));
        sampleGesture(this.gesture, 0, this.tmp);
        // swap the pose while it's a blob so the change reads as a metamorphosis
        lerpPose(this.from, this.tmp, smooth(0.25, 0.75, u), this.base);
        // yaw: anticipation (counter-turn) then a full turn that overshoots and settles
        const A = 0.16;
        let yawOff: number;
        if (u < A) yawOff = -24 * Math.sin((u / A) * Math.PI * 0.5);
        else yawOff = -24 + 384 * backOut((u - A) / (1 - A), 1.1);
        this.base.wrist.yaw += yawOff;
        // swirl: roll sweeps one way and back, pitch wobble decays
        this.base.wrist.roll += Math.sin(u * Math.PI) * 20 * (1 - 0.4 * u);
        this.base.wrist.pitch += Math.sin(u * Math.PI * 3) * 12 * (1 - u);
        // stretch: squash in anticipation, then a tall liquid stretch
        const sq = u < A ? -0.08 * Math.sin((u / A) * Math.PI) : 0.26 * Math.sin(((u - A) / (1 - A)) * Math.PI);
        fr.sy = 1 + sq;
        fr.sx = 1 / Math.sqrt(fr.sy);
        fr.blend = BASE_BLEND + (MORPH_BLEND - BASE_BLEND) * melt;
        fr.pulse = u > 0.44 && u < 0.6;
        const pop = u < A ? -0.04 * Math.sin((u / A) * Math.PI) : 0.08 * Math.sin(((u - A) / (1 - A)) * Math.PI);
        // shrink a touch while melted: the big blend radius inflates the volume
        fr.scale = 1 + pop - 0.14 * melt;
        fr.oy = u < A ? -0.04 * Math.sin((u / A) * Math.PI) : 0.07 * Math.sin(((u - A) / (1 - A)) * Math.PI);
        const carry = 1 - ease('out', Math.min(1, u / 0.3));
        fr.scale += this.popFromS * carry;
        fr.oy += this.popFromY * carry;
        fr.blend += this.popFromB * carry;
        if (u >= 1) {
          this.base.wrist.yaw -= 360;
          this.phase = 'gesture';
          this.phaseT = 0;
          this.lastPass = 0;
        }
        break;
      }
      case 'gesture': {
        const g = this.gesture;
        const total = g.duration * (g.repeat + 1);
        if (this.phaseT >= total) {
          sampleGesture(g, 1, this.base);
          lerpPose(this.base, this.base, 0, this.cur);
          this.toReturn();
          sampleGesture(idle, (this.idleT % idle.duration) / idle.duration, this.base);
          break;
        }
        const pass = Math.floor(this.phaseT / g.duration);
        if (pass !== this.lastPass) {
          // loop seam: blend briefly in case the last keyframe != the first
          this.lastPass = pass;
          this.startBlend(WRAP_BLEND);
        }
        sampleGesture(g, (this.phaseT - pass * g.duration) / g.duration, this.base);
        break;
      }
    }

    // blend from snapshot into the phase target
    if (this.blendDur > 0 && this.blendT < this.blendDur) {
      lerpPose(this.from, this.base, ease('inOut', this.blendT / this.blendDur), this.cur);
    } else {
      lerpPose(this.base, this.base, 0, this.cur);
    }

    const target = this.phase === 'idle' || this.phase === 'return' ? 1 : 0.25;
    this.drift += (target - this.drift) * Math.min(1, dt * 1.5);
    this.applyLife(this.cur, this.out);
    return fr;
  }

  /** Procedural life: per-finger tremor (< 2 deg) and a breathing bob. */
  private applyLife(src: Pose, dst: Pose) {
    lerpPose(src, src, 0, dst);
    const t = this.time;
    const keys = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
    for (let i = 0; i < 5; i++) {
      const f = dst[keys[i]];
      const n = wobble(t * 1.3, i + 1) * 1.4;
      f.curl[0] += n;
      f.curl[1] += n * 0.8 + wobble(t * 2.1, i + 7) * 0.5;
      f.curl[2] += n * 0.6;
      f.spread += wobble(t * 0.9, i + 13) * 0.8;
    }
    const breath = Math.sin(t * ((Math.PI * 2) / 4.2));
    dst.wrist.y += breath * 0.016;
    dst.wrist.pitch += breath * 1.4;
    dst.wrist.roll += wobble(t * 0.35, 21) * 0.8;
    // slow drift "here and there" — full strength while idling, faint during gestures
    const d = this.drift;
    dst.wrist.roll += d * (5.5 * Math.sin(t * 0.67) + 2 * Math.sin(t * 0.29 + 1.3));
    dst.wrist.yaw += d * (11 * Math.sin(t * 0.47 + 0.7) + 4 * Math.sin(t * 0.19));
    dst.wrist.x += d * (0.05 * Math.sin(t * 0.53 + 2.1) + 0.02 * Math.sin(t * 0.23));
    dst.wrist.y += d * 0.025 * Math.sin(t * 0.41 + 0.4);
    dst.wrist.pitch += d * 3 * Math.sin(t * 0.37 + 1.9);
  }
}
