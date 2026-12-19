import type { PalmAnchor, Point, StageSection } from '../hand/bus';

/* ------------------------------------------------------------------
   Where things sit on the one screen: orbit buttons around the hand,
   and each section's hologram rectangle relative to the open palm.
   ------------------------------------------------------------------ */

export const MOBILE_MAX = 767;
export const isMobileWidth = (w: number) => w <= MOBILE_MAX;

export type Rect = { left: number; top: number; width: number; height: number };
/** Which side of the panel the projection beam lands on. */
export type BeamEdge = 'left' | 'right' | 'bottom' | 'tips';
export type HoloLayout = Rect & { edge: BeamEdge; mobile: boolean };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Height of the docked button row / top chrome band. */
export const DOCK_H = 64;

/** Palm estimate when the engine has not reported an anchor yet. */
export function fallbackAnchor(hand: DOMRect): PalmAnchor {
  const x = hand.left + hand.width * 0.5;
  const y = hand.top + hand.height * 0.55;
  const size = hand.width * 0.28;
  const tips: Point[] = [-0.42, -0.2, 0, 0.2, 0.38].map((k, i) => ({
    x: x + k * hand.width * 0.9,
    y: y - size * (i === 0 ? 0.7 : 1.5 + (i === 2 ? 0.25 : 0)),
  }));
  return { x, y, dx: 0, dy: -1, open: 1, size, tips, section: null };
}

/**
 * Anchor from the engine, sanity-checked against the viewport (falls back if bogus).
 * The stage scales the hand with a CSS transform; the engine already reports true client
 * px under that transform (it measures its own on-screen scale), so no correction here.
 */
export function readAnchor(raw: PalmAnchor | null, hand: HTMLElement | null): PalmAnchor | null {
  const a = raw;
  const ok =
    a &&
    Number.isFinite(a.x) &&
    Number.isFinite(a.y) &&
    a.x > -200 &&
    a.y > -200 &&
    a.x < window.innerWidth + 200 &&
    a.y < window.innerHeight + 200;
  if (ok) return a;
  return hand ? fallbackAnchor(hand.getBoundingClientRect()) : null;
}

/** Where the idle hand's art actually is: palm + the highest fingertip. */
export type HandFrame = { cx: number; palmY: number; tipY: number; halfW: number };

export function handFrame(a: PalmAnchor | null, hand: DOMRect): HandFrame {
  if (a && a.tips.length) {
    const xs = a.tips.map((t) => t.x);
    const tipY = Math.min(...a.tips.map((t) => t.y));
    const halfW = Math.max(a.size * 0.9, (Math.max(...xs) - Math.min(...xs)) / 2 + a.size * 0.35);
    return { cx: a.x, palmY: a.y, tipY, halfW };
  }
  return { cx: hand.left + hand.width / 2, palmY: hand.top + hand.height * 0.62, tipY: hand.top + hand.height * 0.3, halfW: hand.width * 0.25 };
}

/**
 * Orbit button centres. Idle: a tight arc framing the hand, centred on the palm.
 * Docked (a hologram is open): a compact row packed to the top-right, clear of the name.
 * `widths` = the buttons' measured docked widths (falls back to an estimate).
 */
export function orbitPositions(
  count: number,
  f: HandFrame,
  vw: number,
  vh: number,
  docked: boolean,
  widths?: number[],
): Point[] {
  const mobile = isMobileWidth(vw);
  if (docked) {
    if (mobile) {
      const gap = (vw - 16) / count;
      return Array.from({ length: count }, (_, i) => ({ x: 8 + gap * (i + 0.5), y: 28 }));
    }
    const ws = Array.from({ length: count }, (_, i) => widths?.[i] || 112);
    const gap = vw < 1100 ? 2 : 10;
    const total = ws.reduce((s, w) => s + w, 0) + gap * (count - 1);
    const right = vw - Math.max(14, Math.min(40, vw * 0.03));
    let x = right - total;
    return ws.map((w) => {
      const p = { x: x + w / 2, y: 34 };
      x += w + gap;
      return p;
    });
  }
  const g = arcGeom(f, vw, vh);
  return Array.from({ length: count }, (_, i) => {
    const a = ((g.a0 + ((g.a1 - g.a0) * i) / Math.max(1, count - 1)) * Math.PI) / 180;
    return {
      x: clamp(g.cx + Math.cos(a) * g.rx, mobile ? 44 : 70, vw - (mobile ? 44 : 70)),
      y: clamp(g.cy + Math.sin(a) * g.ry, mobile ? 96 : 110, vh - 70),
    };
  });
}

/** The idle arc as an ellipse segment centred on the palm (degrees, y down). */
export function arcGeom(f: HandFrame, vw: number, vh: number) {
  const mobile = isMobileWidth(vw);
  // radius from the hand's own reach: just outside the fingertips, never miles away
  const reach = Math.max(60, f.palmY - f.tipY);
  const ry = clamp(reach * (mobile ? 1.34 : 1.55), 150, vh * 0.7);
  const rx = clamp(Math.max(f.halfW * 2.1, reach * (mobile ? 1.08 : 1.7)), mobile ? 130 : 300, vw * (mobile ? 0.43 : 0.42));
  if (mobile) {
    // Phones: the hand fills the width, so the arc floats entirely ABOVE the fingertips.
    const cy = f.tipY - 34;
    const mry = clamp(cy - 120, 70, 150);
    return { cx: vw / 2, cy, rx: vw * 0.38, ry: mry, a0: -175, a1: -5 };
  }
  return { cx: f.cx, cy: f.palmY, rx, ry, a0: -168, a1: -12 };
}

/** The hologram's rectangle for a section, given the palm and the hand box. */
export function holoLayout(
  section: StageSection,
  vw: number,
  vh: number,
  hand: DOMRect,
  a: PalmAnchor,
  opts: { detail?: boolean } = {},
): HoloLayout {
  const g = vw < 1100 ? 16 : 32;
  const dock = DOCK_H + 8;
  const s = a.size || hand.width * 0.28;
  const tipTop = a.tips.length ? Math.min(...a.tips.map((t) => t.y)) : a.y - s * 1.6;
  if (isMobileWidth(vw)) {
    const top = 62;
    if (section === 'skills') {
      const bottom = clamp(tipTop - 18, vh * 0.45, vh - 160);
      return { left: 8, top, width: vw - 16, height: bottom - top, edge: 'tips', mobile: true };
    }
    const bottom = clamp(Math.min(a.y - s * 0.7, vh * 0.72), vh * 0.5, vh - 110);
    return { left: 8, top, width: vw - 16, height: bottom - top, edge: 'bottom', mobile: true };
  }
  switch (section) {
    case 'home': {
      // title card to the LEFT of the hand, vertically centred on the palm
      const right = clamp(a.x - s * 0.9, 320, vw - 200);
      const width = Math.min(720, right - g);
      const height = Math.min(vh - dock - 70, 480);
      // between "centred on the palm" and "centred on the screen"
      const top = clamp((vh - height) / 2 + 24, dock, vh - height - 44);
      return { left: right - width, top, width, height, edge: 'right', mobile: false };
    }
    case 'about': {
      // tall dossier to the RIGHT of the hand
      const left = clamp(a.x + s * 0.9, 200, vw - 340);
      const width = Math.min(620, vw - g - left);
      const top = dock;
      return { left, top, width, height: vh - top - 46, edge: 'left', mobile: false };
    }
    case 'works': {
      // a ring floating over the palm: at most ~46% of the screen, the palm stays in view
      const width = Math.min(980, vw - 2 * g);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const bottom = clamp(tipTop + 6, dock + 300, vh - 120);
      // a project's detail page grows the hologram upward; the palm stays in view below it
      const height = opts.detail ? bottom - dock : clamp(Math.min(vh * 0.46, bottom - dock), 300, 480);
      return { left, top: bottom - height, width, height, edge: 'bottom', mobile: false };
    }
    case 'skills': {
      // compact columns hovering just above the fingertips
      const width = Math.min(1040, vw - 2 * g);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const bottom = clamp(tipTop - 26, dock + 300, vh - 120);
      const height = Math.min(bottom - dock, 470);
      return { left, top: bottom - height, width, height, edge: 'tips', mobile: false };
    }
    case 'contact': {
      // small comm terminal right in front of the palm, slightly up
      const width = Math.min(520, vw - 2 * g);
      const height = Math.min(340, vh - dock - 40);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const top = clamp(tipTop - height - 12, dock, vh - height - 20);
      return { left, top, width, height, edge: 'bottom', mobile: false };
    }
  }
}
