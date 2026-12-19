/* ------------------------------------------------------------------
   Gesture pose data for the ASCII hand.

   RESEARCH NOTES (what shaped the numbers below)
   1. Joint ranges. Published active-flexion norms for the fingers are roughly
      MCP 80-90°, PIP 95-105°, DIP 65-70° (index finger means ~80/104/68 in the
      review table at PMC4372184 "Table 3"; reference norms MP -20..90, PIP 0..100,
      DIP 0..70). Thumb: CMC flexion ~45-50°, MCP ~60°, IP ~80-90° flexion with
      ~10° hyperextension (healthy-adult cohort, PMC3653006; Queen's University
      clinical reference "carpal tunnel – motor exam"). All values here stay
      inside the ranges in types.ts.
   2. PIP→DIP coupling. Natural flexion is linearly coupled: about 0.7° of DIP per
      1° of PIP, and total ranges MCP:PIP:DIP ≈ 1 : 2.1 : 1.5 (tendon-loading
      study, PMC6436119). The f() helper derives DIP = 0.7 × PIP so every curl
      keeps that coupling unless a gesture needs otherwise (e.g. a hook).
   3. The resting hand is NOT flat. At rest the fingertips fall into a cascade of
      increasing flexion from index to little finger (eatonhand.com "e-Hand"
      resting cascade; Neff & Seidel, "Modeling Relaxed Hand Shape", AMDO 2006).
      Clinical texts quote MP 45-75° with the hand hanging; since our hand points
      up with the palm forward (fingers loosely open) we use a lighter cascade of
      ~10° (index) → ~22° (pinky) at the MCP, PIP slightly more than MCP, the
      thumb resting abducted ~35° with a little opposition.
   4. Coupled fingers. The juncturae tendinum and shared extrinsic flexor/extensor
      tendons mechanically link neighbouring fingers (Schieber lab, URMC, finger
      independence posters), so the ring finger can't move alone: when the ring
      lifts, the pinky (and a little the middle) "rides along". We add these
      sympathetic twitches in count, peace and fingerDrum.
   5. Cascades. When a hand closes, the fingers roll in a cascade (pinky leads,
      index follows ~40-80 ms later); when it opens, the index usually leads.
      Each per-finger keyframe below is offset by ~0.02-0.05 of the gesture.
   6. Animation principles (Thomas & Johnston's 12 principles; Wikipedia
      "Follow through and overlapping action"; SIGGRAPH HyperGraph "Follow
      Through"): anticipation (a small opposite move first), overshoot then
      settle, and overlapping action — root (wrist) moves first, distal parts
      (fingers) lag 2-4 frames per level of hierarchy and settle last. Nothing
      stops on the same frame. We use this in the wave (fingers trail the wrist
      roll), the snap (follow-through bounce of the middle finger) and the point.
   7. Wave: a natural greeting wave is a forearm/wrist roll oscillation of about
      ±20-30° at ~2-3 Hz, decaying, with the fingers slightly lagging and the
      fingers spread. Call-me / shaka: thumb + pinky extended, three middle
      fingers curled, small rocking about the forearm.
   ------------------------------------------------------------------ */

import type { Finger, Gesture, GestureId, Pose, PosePatch, Thumb } from './types';

/* ---------- helpers ---------- */

/** Finger curl with the natural PIP→DIP coupling (DIP ≈ 0.7 × PIP). */
function f(mcp: number, pip: number, spread?: number): Partial<Finger> {
  const curl: [number, number, number] = [mcp, pip, Math.round(pip * 0.7)];
  return spread === undefined ? { curl } : { curl, spread };
}

/** Thumb patch. */
function th(
  cmc: number,
  mcp: number,
  ip: number,
  spread?: number,
  opposition?: number,
): Partial<Thumb> {
  const out: Partial<Thumb> = { curl: [cmc, mcp, ip] };
  if (spread !== undefined) out.spread = spread;
  if (opposition !== undefined) out.opposition = opposition;
  return out;
}

/** Deep-merge a patch onto a full pose. Pure: never mutates its inputs. */
export function composePose(base: Pose, patch: PosePatch): Pose {
  const finger = (b: Finger, p?: Partial<Finger>): Finger => ({
    curl: p?.curl ? [p.curl[0], p.curl[1], p.curl[2]] : [b.curl[0], b.curl[1], b.curl[2]],
    spread: p?.spread ?? b.spread,
  });
  const t = patch.thumb;
  return {
    thumb: {
      ...finger(base.thumb, t),
      opposition: t?.opposition ?? base.thumb.opposition,
    },
    index: finger(base.index, patch.index),
    middle: finger(base.middle, patch.middle),
    ring: finger(base.ring, patch.ring),
    pinky: finger(base.pinky, patch.pinky),
    wrist: { ...base.wrist, ...patch.wrist },
  };
}

/* ---------- rest pose ---------- */

/** Natural relaxed open hand: a gentle curl cascade that increases toward the pinky. */
export const REST_POSE: Pose = {
  thumb: { curl: [8, 10, 8], spread: 35, opposition: 15 },
  index: { curl: [10, 12, 8], spread: 4 },
  middle: { curl: [13, 15, 10], spread: 0 },
  ring: { curl: [17, 18, 13], spread: 3 },
  pinky: { curl: [22, 22, 15], spread: 7 },
  wrist: { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0 },
};

/** Fresh full copy of the rest pose (used as the t:0 / t:1 anchor of gestures). */
const rest = (): Pose => composePose(REST_POSE, {});

/* Common shapes */
const FIST_THUMB = th(38, 48, 30, 10, 45); // thumb wrapped over middle phalanges
const TUCK_THUMB = th(34, 40, 24, 12, 45); // thumb resting over curled middle/ring
const CURLED = (spread = 0) => f(86, 100, spread);

/* ---------- gestures ---------- */

const idle: Gesture = {
  id: 'idle',
  label: 'IDLE',
  duration: 4,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // inhale: hand rises a hair, fingers open slightly, index leads
    { t: 0.14, pose: { index: f(8, 10), wrist: { y: 0.01, pitch: -1 } } },
    { t: 0.2, pose: { middle: f(11, 13), thumb: th(7, 9, 7, 37, 14) } },
    { t: 0.26, pose: { ring: f(15, 16), wrist: { roll: 0.8 } } },
    { t: 0.32, pose: { pinky: f(20, 20, 8), wrist: { y: 0.025, pitch: -2 } } },
    { t: 0.46, pose: { wrist: { y: 0.03, roll: 1.2, x: 0.005 } } },
    // exhale: settle, fingers drift into slightly deeper rest curl, pinky leads
    { t: 0.58, pose: { pinky: f(24, 25, 7), wrist: { y: 0.018, pitch: -0.5 } } },
    { t: 0.63, pose: { ring: f(19, 20), thumb: th(9, 11, 9, 34, 16) } },
    { t: 0.68, pose: { middle: f(15, 17), wrist: { roll: 0.4 } } },
    { t: 0.73, pose: { index: f(11, 14), wrist: { y: 0.006, pitch: 0.5, x: 0 } } },
    { t: 0.86, pose: { wrist: { y: -0.004, roll: -0.3 } } },
    { t: 1, pose: rest() },
  ],
};

const wave: Gesture = {
  id: 'wave',
  label: 'WAVE',
  duration: 2.2,
  repeat: 1,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: small dip + counter-roll, fingers gather a little
    {
      t: 0.07,
      pose: {
        wrist: { y: -0.03, roll: -6, pitch: 3 },
        index: f(14, 16),
        middle: f(17, 19),
        ring: f(21, 22),
        pinky: f(26, 26),
      },
    },
    // open up and swing into the first stroke (index opens first)
    {
      t: 0.15,
      ease: 'out',
      pose: {
        wrist: { y: 0.05, roll: 24, pitch: -4, x: -0.04 },
        index: f(-4, 2, 9),
        thumb: th(0, 4, 2, 46, 6),
      },
    },
    { t: 0.19, pose: { middle: f(-2, 3, 1), ring: f(2, 5, 7), pinky: f(5, 6, 13) } },
    // stroke right (CW): fingers trail the wrist (overlap) with a slight curl
    {
      t: 0.3,
      pose: {
        wrist: { roll: -22, x: 0.05, y: 0.04 },
        index: f(4, 6),
        middle: f(5, 7),
        ring: f(8, 10),
        pinky: f(11, 12),
      },
    },
    { t: 0.35, pose: { index: f(-6, 0), middle: f(-4, 1), ring: f(0, 3), pinky: f(3, 4) } },
    // stroke left (CCW)
    {
      t: 0.44,
      pose: {
        wrist: { roll: 25, x: -0.05, y: 0.05 },
        index: f(5, 7),
        middle: f(6, 8),
        ring: f(9, 10),
        pinky: f(12, 12),
      },
    },
    { t: 0.49, pose: { index: f(-5, 0), middle: f(-3, 1), ring: f(1, 3), pinky: f(4, 5) } },
    // stroke right
    {
      t: 0.58,
      pose: {
        wrist: { roll: -20, x: 0.045, y: 0.04 },
        index: f(4, 6),
        middle: f(5, 7),
        ring: f(8, 9),
        pinky: f(10, 11),
      },
    },
    { t: 0.63, pose: { index: f(-4, 1), middle: f(-2, 2), ring: f(1, 4), pinky: f(4, 5) } },
    // decaying stroke left
    {
      t: 0.72,
      pose: { wrist: { roll: 16, x: -0.03, y: 0.035 }, index: f(3, 5), pinky: f(9, 10) },
    },
    // smaller stroke right — amplitude decays
    {
      t: 0.83,
      pose: {
        wrist: { roll: -7, x: 0.012, y: 0.02 },
        index: f(2, 4),
        middle: f(4, 6),
        ring: f(7, 8),
        pinky: f(10, 11),
      },
    },
    // overshoot past centre then settle back to rest (pinky relaxes first)
    { t: 0.91, pose: { wrist: { roll: 3, x: -0.004, y: 0.006, pitch: 1 }, pinky: f(19, 19, 8), ring: f(14, 15, 4) } },
    { t: 0.95, pose: { middle: f(11, 13, 0), index: f(8, 10, 5), thumb: th(7, 9, 7, 37, 13) } },
    { t: 1, pose: rest() },
  ],
};

const point: Gesture = {
  id: 'point',
  label: 'POINT',
  duration: 1.8,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: wind back, fingers loosen open a touch
    {
      t: 0.08,
      pose: {
        wrist: { pitch: -6, roll: 5, y: -0.02 },
        index: f(4, 6, 6),
        middle: f(8, 10),
        ring: f(12, 13),
        pinky: f(16, 16, 9),
      },
    },
    // closing cascade: pinky → ring → middle, thumb tucks last
    { t: 0.17, pose: { pinky: CURLED(2), wrist: { roll: -6 } } },
    { t: 0.21, pose: { ring: CURLED(0) } },
    { t: 0.25, pose: { middle: f(84, 98, 0), wrist: { roll: -14, pitch: 2 } } },
    { t: 0.3, pose: { thumb: TUCK_THUMB } },
    // index shoots out with hyperextension overshoot, wrist drives the point
    {
      t: 0.34,
      ease: 'out',
      pose: { index: f(-10, 0, 2), wrist: { roll: -30, pitch: 9, y: 0.05, x: 0.04 } },
    },
    { t: 0.42, pose: { index: f(-2, 0, 0), wrist: { roll: -25, pitch: 4, y: 0.03, x: 0.03 } } },
    { t: 0.48, pose: { index: f(-4, 0, 0), wrist: { roll: -27, pitch: 5 } } },
    // first emphasis jab
    { t: 0.55, pose: { wrist: { pitch: 12, y: 0.06, x: 0.045 }, index: f(-6, 0, 0) } },
    { t: 0.62, pose: { wrist: { pitch: 2, y: 0.02, x: 0.03 }, index: f(-2, 2, 0) } },
    // second (smaller) jab, thumb presses in tighter
    { t: 0.7, pose: { wrist: { pitch: 9, y: 0.05, x: 0.04 }, thumb: th(36, 44, 28, 10, 48) } },
    { t: 0.77, pose: { wrist: { pitch: 3, y: 0.025, x: 0.03 }, index: f(-3, 0, 0) } },
    // hold with tiny settle drift
    { t: 0.88, pose: { wrist: { pitch: 4, roll: -26, y: 0.03 }, pinky: f(84, 98, 3) } },
    { t: 1, ease: 'hold', pose: { wrist: { pitch: 4, roll: -26, y: 0.03, x: 0.03 } } },
  ],
};

const count: Gesture = {
  id: 'count',
  label: 'COUNT 1-5',
  duration: 3.5,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: open a little
    {
      t: 0.05,
      pose: {
        index: f(2, 4, 7),
        middle: f(4, 6, 1),
        ring: f(7, 8, 6),
        pinky: f(10, 10, 11),
        wrist: { y: 0.02, pitch: -3 },
      },
    },
    // close to a fist: pinky leads, index last, thumb wraps
    { t: 0.1, pose: { pinky: CURLED(0) } },
    { t: 0.125, pose: { ring: CURLED(0), wrist: { y: -0.01, pitch: 4 } } },
    { t: 0.15, pose: { middle: CURLED(0) } },
    { t: 0.17, pose: { index: CURLED(0) } },
    { t: 0.2, pose: { thumb: FIST_THUMB, wrist: { y: -0.02, pitch: 5 } } },
    { t: 0.24, ease: 'hold', pose: { wrist: { y: -0.015, pitch: 4 } } },
    // ONE: index up, overshoot, settle; wrist bobs with each count
    { t: 0.3, ease: 'out', pose: { index: f(-8, 0, 2), middle: f(80, 96), wrist: { y: 0.03, pitch: -2 } } },
    { t: 0.35, pose: { index: f(0, 2, 3), middle: CURLED(0), wrist: { y: 0.01, pitch: 1 } } },
    // TWO: middle up
    { t: 0.42, ease: 'out', pose: { middle: f(-8, 0, -2), ring: f(78, 94), wrist: { y: 0.04, pitch: -2 } } },
    { t: 0.47, pose: { middle: f(0, 2, -1), index: f(0, 2, 6), ring: CURLED(0), wrist: { y: 0.015, pitch: 1 } } },
    // THREE: ring up — pinky rides along (juncturae tendinum), then sinks back
    {
      t: 0.55,
      ease: 'out',
      pose: { ring: f(-4, 0, 3), pinky: f(62, 75), wrist: { y: 0.04, pitch: -2 } },
    },
    { t: 0.6, pose: { ring: f(2, 4, 4), pinky: f(82, 96), wrist: { y: 0.015, pitch: 1 } } },
    // FOUR: pinky up
    { t: 0.68, ease: 'out', pose: { pinky: f(-6, 0, 10), wrist: { y: 0.045, pitch: -2 } } },
    { t: 0.73, pose: { pinky: f(3, 4, 8), ring: f(1, 3, 5), wrist: { y: 0.015, pitch: 1 } } },
    // FIVE: thumb swings out with anticipation (tucks a bit first)
    { t: 0.79, pose: { thumb: th(42, 52, 34, 6, 50) } },
    {
      t: 0.86,
      ease: 'out',
      pose: { thumb: th(-6, 0, -8, 52, 0), wrist: { y: 0.05, pitch: -3, roll: 3 } },
    },
    { t: 0.91, pose: { thumb: th(0, 3, 0, 45, 4), wrist: { y: 0.02, pitch: 0, roll: 1 } } },
    // fan the fingers to finish, held
    {
      t: 0.96,
      pose: {
        index: f(-2, 0, 10),
        middle: f(-2, 0, 0),
        ring: f(0, 2, 8),
        pinky: f(2, 3, 14),
        wrist: { y: 0.03 },
      },
    },
    { t: 1, ease: 'hold', pose: { wrist: { y: 0.025, roll: 0 } } },
  ],
};

const peace: Gesture = {
  id: 'peace',
  label: 'PEACE',
  duration: 1.6,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    { t: 0.08, pose: { wrist: { roll: 6, y: -0.02 }, index: f(6, 8, 6), middle: f(8, 10, 1) } },
    // ring + pinky fold (pinky first), thumb pins them
    { t: 0.18, pose: { pinky: CURLED(2) } },
    { t: 0.23, pose: { ring: CURLED(0), middle: f(4, 6, -2) } },
    { t: 0.29, pose: { thumb: th(36, 42, 26, 12, 50) } },
    // V opens with overshoot
    {
      t: 0.36,
      ease: 'out',
      pose: { index: f(-6, 0, 16), middle: f(-5, 0, -13), wrist: { roll: -10, y: 0.05 } },
    },
    { t: 0.46, pose: { index: f(-1, 2, 11), middle: f(0, 2, -9), wrist: { roll: -6, y: 0.03 } } },
    { t: 0.54, pose: { index: f(-2, 1, 13), middle: f(-1, 1, -10), wrist: { roll: -8 } } },
    // little "cheese" tilt
    { t: 0.66, pose: { wrist: { roll: -14, y: 0.04, x: 0.02 } } },
    { t: 0.78, pose: { wrist: { roll: -7, y: 0.03, x: 0.01 }, ring: f(84, 98) } },
    { t: 1, ease: 'hold', pose: { wrist: { roll: -8, y: 0.03, x: 0.01 } } },
  ],
};

const thumbsUp: Gesture = {
  id: 'thumbsUp',
  label: 'THUMBS UP',
  duration: 1.6,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    { t: 0.07, pose: { wrist: { y: -0.03, pitch: -4 }, thumb: th(14, 16, 12, 30, 20) } },
    // fingers roll into a fist, pinky first
    { t: 0.14, pose: { pinky: CURLED(0) } },
    { t: 0.18, pose: { ring: CURLED(0) } },
    { t: 0.22, pose: { middle: CURLED(0) } },
    { t: 0.26, pose: { index: f(84, 96, 0), thumb: th(20, 20, 18, 18, 25) } },
    // thumb pops up with hyperextension overshoot, wrist punches up
    {
      t: 0.34,
      ease: 'out',
      pose: { thumb: th(-8, 0, -10, 14, 8), wrist: { y: 0.07, pitch: 6, roll: 6 } },
    },
    { t: 0.44, pose: { thumb: th(-2, 2, -4, 16, 10), wrist: { y: 0.03, pitch: 2, roll: 3 } } },
    { t: 0.52, pose: { thumb: th(-4, 0, -7, 15, 9), wrist: { y: 0.045, roll: 4 } } },
    // satisfied double bump
    { t: 0.62, pose: { wrist: { y: 0.06, pitch: 4 } } },
    { t: 0.7, pose: { wrist: { y: 0.035, pitch: 1 } } },
    { t: 0.8, pose: { wrist: { y: 0.045, pitch: 2 }, index: CURLED(0) } },
    { t: 1, ease: 'hold', pose: { wrist: { y: 0.04, pitch: 2, roll: 4 } } },
  ],
};

const ok: Gesture = {
  id: 'ok',
  label: 'OK',
  duration: 1.8,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: thumb and index part slightly
    { t: 0.08, pose: { thumb: th(2, 6, 4, 44, 10), index: f(2, 4, 8), wrist: { y: -0.02 } } },
    // thumb swings into opposition first
    { t: 0.2, pose: { thumb: th(26, 20, 14, 30, 68) } },
    // index curls down to meet it (MCP leads PIP)
    { t: 0.26, pose: { index: f(30, 35, 2) } },
    // pinch with squeeze overshoot
    {
      t: 0.34,
      ease: 'out',
      pose: { index: { curl: [42, 62, 42], spread: 0 }, thumb: th(32, 27, 22, 26, 76) },
    },
    { t: 0.42, pose: { index: { curl: [40, 56, 36], spread: 0 }, thumb: th(30, 25, 19, 27, 74) } },
    // remaining fingers fan out, cascade toward the pinky
    { t: 0.46, pose: { middle: f(4, 6, -2), wrist: { roll: 4, y: 0.03 } } },
    { t: 0.5, pose: { ring: f(8, 10, 8) } },
    { t: 0.54, pose: { pinky: f(12, 12, 15) } },
    // little "perfect" shake
    { t: 0.64, pose: { wrist: { y: 0.05, pitch: 4, roll: 6 } } },
    { t: 0.72, pose: { wrist: { y: 0.02, pitch: -1, roll: 2 } } },
    { t: 0.8, pose: { wrist: { y: 0.04, pitch: 2, roll: 4 }, pinky: f(14, 14, 14) } },
    { t: 1, ease: 'hold', pose: { wrist: { y: 0.035, pitch: 1, roll: 4 } } },
  ],
};

const beckon: Gesture = {
  id: 'beckon',
  label: 'COME HERE',
  duration: 2.4,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // close the other fingers (pinky leads), thumb tucks
    { t: 0.08, pose: { pinky: CURLED(1), wrist: { pitch: -4, y: -0.02 } } },
    { t: 0.12, pose: { ring: CURLED(0) } },
    { t: 0.16, pose: { middle: f(82, 96, 0), thumb: TUCK_THUMB } },
    { t: 0.22, ease: 'out', pose: { index: f(-6, 2, 2), wrist: { pitch: -6, y: 0.02 } } },
    // cycle 1: MCP leads, PIP/DIP hook follows, wrist pulls in
    { t: 0.3, pose: { index: f(40, 50), wrist: { pitch: 6 } } },
    { t: 0.35, pose: { index: f(62, 96), wrist: { pitch: 10, y: -0.01 } } },
    { t: 0.42, ease: 'out', pose: { index: f(2, 12), wrist: { pitch: -2, y: 0.02 } } },
    // cycle 2 (a touch faster)
    { t: 0.5, pose: { index: f(42, 55), wrist: { pitch: 7 } } },
    { t: 0.54, pose: { index: f(64, 98), wrist: { pitch: 11, y: -0.01 } } },
    { t: 0.61, ease: 'out', pose: { index: f(0, 10), wrist: { pitch: -3, y: 0.02 } } },
    // cycle 3
    { t: 0.69, pose: { index: f(40, 52), wrist: { pitch: 6 } } },
    { t: 0.73, pose: { index: f(62, 96), wrist: { pitch: 10, y: -0.01 } } },
    { t: 0.81, ease: 'out', pose: { index: f(-2, 8), wrist: { pitch: -2, y: 0.02 } } },
    // relax: index half-curled, other fingers loosen (index first)
    { t: 0.9, pose: { index: f(20, 30), wrist: { pitch: 2, y: 0.01 } } },
    { t: 1, pose: { middle: f(60, 70), ring: f(65, 75), pinky: f(70, 80), wrist: { pitch: 0, y: 0 } } },
  ],
};

const callMe: Gesture = {
  id: 'callMe',
  label: 'CALL ME',
  duration: 2,
  repeat: 1,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: slight curl + counter tilt
    {
      t: 0.06,
      pose: {
        wrist: { roll: -5, y: -0.02 },
        index: f(18, 20),
        middle: f(20, 22),
        ring: f(24, 25),
        thumb: th(14, 14, 12, 30, 20),
      },
    },
    // middle three curl (ring first, index last)
    { t: 0.13, pose: { ring: CURLED(-2) } },
    { t: 0.16, pose: { middle: CURLED(0) } },
    { t: 0.19, pose: { index: CURLED(-2) } },
    // thumb + pinky fling out with overshoot, hand tilts toward the ear
    {
      t: 0.26,
      ease: 'out',
      pose: {
        thumb: th(-8, 0, -8, 56, 0),
        pinky: f(-6, 0, 20),
        wrist: { roll: 44, yaw: 18, y: 0.06, x: -0.04 },
      },
    },
    { t: 0.33, pose: { thumb: th(-4, 2, -4, 52, 2), pinky: f(-2, 2, 16), wrist: { roll: 36, y: 0.04 } } },
    // rock (shaka wobble), pinky trailing the wrist
    { t: 0.42, pose: { wrist: { roll: 48, yaw: 24, x: -0.05 }, pinky: f(2, 4, 15) } },
    { t: 0.46, pose: { pinky: f(-4, 0, 18) } },
    { t: 0.54, pose: { wrist: { roll: 32, yaw: 12, x: -0.03 }, pinky: f(-2, 1, 17) } },
    { t: 0.64, pose: { wrist: { roll: 46, yaw: 22, x: -0.05 }, thumb: th(-6, 0, -6, 54, 0) } },
    { t: 0.68, pose: { pinky: f(1, 3, 15) } },
    { t: 0.75, pose: { wrist: { roll: 34, yaw: 14, x: -0.03 }, pinky: f(-3, 0, 18) } },
    { t: 0.83, pose: { wrist: { roll: 40, yaw: 18, x: -0.04 } } },
    // release back toward rest (index opens first, pinky last)
    { t: 0.9, pose: { wrist: { roll: 12, yaw: 4, x: -0.01, y: 0.02 }, index: f(30, 36, 4), middle: f(40, 46) } },
    { t: 0.95, pose: { ring: f(30, 32, 3), thumb: th(8, 10, 8, 38, 14), pinky: f(18, 18, 9), wrist: { roll: -2 } } },
    { t: 1, pose: rest() },
  ],
};

const fingerDrum: Gesture = {
  id: 'fingerDrum',
  label: 'DRUM',
  duration: 2.4,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // tip the hand forward as if over a desk, fingers arch
    {
      t: 0.1,
      pose: {
        wrist: { pitch: 34, y: -0.04 },
        index: f(36, 30, 2),
        middle: f(38, 32, 0),
        ring: f(40, 34, 2),
        pinky: f(44, 36, 5),
        thumb: th(12, 14, 10, 30, 25),
      },
    },
    // lift all fingers (anticipation of the roll)
    {
      t: 0.18,
      pose: { index: f(12, 18), middle: f(14, 20), ring: f(16, 22), pinky: f(18, 24) },
    },
    // ripple 1: pinky → index, each tap overlaps the next lift
    { t: 0.24, ease: 'in', pose: { pinky: f(56, 40) } },
    { t: 0.28, ease: 'in', pose: { pinky: f(24, 26), ring: f(54, 40) } },
    { t: 0.32, ease: 'in', pose: { ring: f(20, 24), middle: f(52, 40), pinky: f(42, 36) } },
    { t: 0.36, ease: 'in', pose: { middle: f(18, 22), index: f(50, 38), ring: f(40, 34) } },
    { t: 0.41, pose: { index: f(14, 20), middle: f(38, 32) } },
    // ripple 2
    { t: 0.5, pose: { index: f(12, 18), middle: f(14, 20), ring: f(16, 22), pinky: f(18, 24) } },
    { t: 0.55, ease: 'in', pose: { pinky: f(56, 40) } },
    { t: 0.59, ease: 'in', pose: { pinky: f(24, 26), ring: f(54, 40) } },
    { t: 0.63, ease: 'in', pose: { ring: f(20, 24), middle: f(52, 40), pinky: f(42, 36) } },
    { t: 0.67, ease: 'in', pose: { middle: f(18, 22), index: f(50, 38), ring: f(40, 34) } },
    { t: 0.72, pose: { index: f(14, 20), middle: f(38, 32) } },
    // ripple 3, quicker
    { t: 0.78, pose: { index: f(12, 18), middle: f(14, 20), ring: f(16, 22), pinky: f(18, 24) } },
    { t: 0.81, ease: 'in', pose: { pinky: f(56, 40) } },
    { t: 0.84, ease: 'in', pose: { pinky: f(30, 30), ring: f(54, 40) } },
    { t: 0.87, ease: 'in', pose: { ring: f(26, 28), middle: f(52, 40) } },
    { t: 0.9, ease: 'in', pose: { middle: f(24, 26), index: f(50, 38) } },
    // settle back to rest
    { t: 1, pose: rest() },
  ],
};

const fist: Gesture = {
  id: 'fist',
  label: 'FIST',
  duration: 1.4,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: fingers stretch and spread wide
    {
      t: 0.1,
      pose: {
        index: f(-8, 0, 10),
        middle: f(-6, 0, 1),
        ring: f(-4, 0, 9),
        pinky: f(-2, 0, 15),
        thumb: th(-6, 0, -6, 50, 0),
        wrist: { pitch: -6, y: 0.03 },
      },
    },
    // cascade closed: pinky leads, index last
    { t: 0.2, ease: 'in', pose: { pinky: CURLED(0) } },
    { t: 0.24, ease: 'in', pose: { ring: CURLED(0) } },
    { t: 0.28, ease: 'in', pose: { middle: CURLED(0) } },
    { t: 0.32, ease: 'in', pose: { index: CURLED(0), wrist: { pitch: 4, y: -0.02 } } },
    // thumb wraps over and squeezes (overshoot)
    { t: 0.4, pose: { thumb: th(44, 54, 36, 6, 50), wrist: { pitch: 8, y: -0.035 } } },
    {
      t: 0.48,
      pose: {
        thumb: FIST_THUMB,
        index: f(88, 104, 0),
        middle: f(88, 104, 0),
        wrist: { pitch: 5, y: -0.02 },
      },
    },
    // tension tremor
    { t: 0.6, pose: { wrist: { roll: 1.5, y: -0.015 } } },
    { t: 0.68, pose: { wrist: { roll: -1.5, y: -0.02 } } },
    { t: 0.76, pose: { wrist: { roll: 1, y: -0.017 } } },
    { t: 1, ease: 'hold', pose: { wrist: { roll: 0, pitch: 5, y: -0.02 } } },
  ],
};

const steeple: Gesture = {
  id: 'steeple',
  label: 'EXCELLENT...',
  duration: 3,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: slight lift back
    { t: 0.05, pose: { wrist: { pitch: -5, y: 0.02 } } },
    // tent the hand: tip forward, fingers arched like on a steeple
    {
      t: 0.14,
      pose: {
        wrist: { pitch: 22, yaw: -12, roll: -4, y: -0.02 },
        index: f(32, 28, 1),
        middle: f(34, 30, 0),
        ring: f(36, 32, 1),
        pinky: f(38, 34, 3),
        thumb: th(16, 14, 10, 28, 45),
      },
    },
    // ripple 1 (slow, deliberate): pinky → index taps
    { t: 0.22, pose: { pinky: f(54, 44) } },
    { t: 0.27, pose: { pinky: f(38, 34), ring: f(52, 42) } },
    { t: 0.32, pose: { ring: f(36, 32), middle: f(50, 40) } },
    { t: 0.37, pose: { middle: f(34, 30), index: f(48, 38) } },
    { t: 0.42, pose: { index: f(32, 28), wrist: { pitch: 24 } } },
    // ripple 2 (slower still)
    { t: 0.5, pose: { pinky: f(56, 46) } },
    { t: 0.56, pose: { pinky: f(38, 34), ring: f(54, 44) } },
    { t: 0.62, pose: { ring: f(36, 32), middle: f(52, 42) } },
    { t: 0.68, pose: { middle: f(34, 30), index: f(50, 40) } },
    { t: 0.74, pose: { index: f(32, 28) } },
    // fingertips slowly converge toward the thumb: scheming close
    {
      t: 0.86,
      pose: {
        index: f(40, 34, -4),
        middle: f(42, 36, 2),
        ring: f(44, 38, -6),
        pinky: f(46, 40, -8),
        thumb: th(26, 20, 14, 22, 68),
        wrist: { pitch: 26, yaw: -16, roll: -6 },
      },
    },
    // tiny squeeze, then hold
    { t: 0.93, pose: { index: f(44, 38, -5), middle: f(46, 40, 2), thumb: th(28, 22, 16, 21, 70) } },
    { t: 1, ease: 'hold', pose: { index: f(42, 36, -4), middle: f(44, 38, 2) } },
  ],
};

const snap: Gesture = {
  id: 'snap',
  label: 'SNAP',
  duration: 1.6,
  repeat: 0,
  keyframes: [
    { t: 0, pose: rest() },
    // anticipation: wrist cocks back
    { t: 0.08, pose: { wrist: { pitch: -8, roll: 4, y: 0.02 } } },
    // ring + pinky fold, index loosely curls (pinky first)
    { t: 0.14, pose: { pinky: f(72, 92) } },
    { t: 0.18, pose: { ring: f(68, 88) } },
    { t: 0.22, pose: { index: f(30, 36, 2) } },
    // middle and thumb meet (pad to pad)
    {
      t: 0.3,
      pose: { middle: f(36, 30, 2), thumb: th(30, 22, 12, 26, 72), wrist: { pitch: -10 } },
    },
    // build pressure: thumb IP bends back, slight tremble
    { t: 0.38, pose: { thumb: th(32, 24, -6, 25, 74), middle: f(40, 34, 2) } },
    { t: 0.44, ease: 'hold', pose: { thumb: th(33, 25, -8, 25, 75), wrist: { pitch: -11, roll: 5 } } },
    // SNAP: middle slams to the palm, thumb flicks out, wrist jolts
    {
      t: 0.48,
      ease: 'snap',
      pose: {
        middle: f(88, 104, 0),
        thumb: th(4, 8, -6, 42, 30),
        index: f(22, 28, 4),
        wrist: { pitch: 9, roll: -6, y: -0.03 },
      },
    },
    // follow-through bounce of the middle finger and wrist
    { t: 0.56, pose: { middle: f(74, 88), wrist: { pitch: 4, roll: -2, y: -0.01 } } },
    { t: 0.63, pose: { middle: f(82, 96), thumb: th(8, 10, 2, 38, 24), wrist: { pitch: 6, roll: -3 } } },
    { t: 0.72, pose: { wrist: { pitch: 3, roll: -1, y: 0 } } },
    // relax open to rest: index first, pinky last
    { t: 0.82, pose: { index: f(12, 14, 4), middle: f(40, 45, 0) } },
    { t: 0.88, pose: { middle: f(16, 18, 0), ring: f(30, 32, 3) } },
    { t: 0.93, pose: { pinky: f(26, 26, 7), ring: f(18, 19, 3) } },
    { t: 1, pose: rest() },
  ],
};

export const GESTURES: Record<GestureId, Gesture> = {
  idle,
  wave,
  point,
  count,
  peace,
  thumbsUp,
  ok,
  beckon,
  callMe,
  fingerDrum,
  fist,
  steeple,
  snap,
};
