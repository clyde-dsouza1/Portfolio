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

/** Anchor from the engine, sanity-checked against the viewport (falls back if bogus). */
export function readAnchor(raw: PalmAnchor | null, hand: DOMRect | null): PalmAnchor | null {
  const ok =
    raw &&
    Number.isFinite(raw.x) &&
    Number.isFinite(raw.y) &&
    raw.x > -200 &&
    raw.y > -200 &&
    raw.x < window.innerWidth + 200 &&
    raw.y < window.innerHeight + 200;
  if (ok) return raw;
  return hand ? fallbackAnchor(hand) : null;
}

/** Orbit button centres. Idle: an arc over the hand. Docked (a hologram is open): a row up top. */
export function orbitPositions(count: number, hand: DOMRect, vw: number, vh: number, docked: boolean): Point[] {
  const mobile = isMobileWidth(vw);
  if (docked) {
    const gap = mobile ? Math.min(74, (vw - 24) / count) : 128;
    const y = mobile ? 26 : 34;
    const x0 = vw / 2 - ((count - 1) * gap) / 2;
    return Array.from({ length: count }, (_, i) => ({ x: x0 + i * gap, y }));
  }
  const cx = hand.left + hand.width / 2;
  const cy = hand.top + hand.height * (mobile ? 0.62 : 0.6);
  const rx = mobile ? Math.min(vw * 0.4, 170) : Math.min(hand.width * 0.78, vw * 0.42);
  const ry = mobile ? Math.min(hand.height * 0.72, vh * 0.3) : hand.height * 0.62;
  const a0 = mobile ? -168 : -162;
  const a1 = mobile ? -12 : -18;
  return Array.from({ length: count }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / Math.max(1, count - 1)) * Math.PI) / 180;
    return {
      x: clamp(cx + Math.cos(a) * rx, 56, vw - 56),
      y: clamp(cy + Math.sin(a) * ry, mobile ? 70 : 84, vh - 40),
    };
  });
}

/** The hologram's rectangle for a section, given the palm and the hand box. */
export function holoLayout(section: StageSection, vw: number, vh: number, hand: DOMRect, a: PalmAnchor): HoloLayout {
  const g = vw < 1100 ? 16 : 32;
  if (isMobileWidth(vw)) {
    const top = 58;
    const bottom = clamp(Math.min(a.y - a.size * 0.9, vh * 0.7), vh * 0.5, vh - 120);
    return { left: 10, top, width: vw - 20, height: bottom - top, edge: 'bottom', mobile: true };
  }
  const dock = 70;
  const s = a.size || hand.width * 0.28;
  switch (section) {
    case 'home': {
      const right = clamp(Math.min(a.x - s * 0.55, hand.left + hand.width * 0.34), 360, vw - 200);
      const width = Math.min(760, right - g);
      const height = Math.min(vh - dock - 70, 500);
      const top = clamp(vh * 0.46 - height / 2, dock, vh - height - 40);
      return { left: right - width, top, width, height, edge: 'right', mobile: false };
    }
    case 'about': {
      const left = clamp(Math.max(a.x + s * 0.55, hand.right - hand.width * 0.34), 200, vw - 360);
      const width = Math.min(600, vw - g - left);
      const top = dock + 6;
      return { left, top, width, height: vh - top - 44, edge: 'left', mobile: false };
    }
    case 'works': {
      const width = Math.min(1060, vw - 2 * g);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const top = dock;
      const bottom = clamp(a.y - s * 0.45, top + 400, vh - 30);
      return { left, top, width, height: bottom - top, edge: 'bottom', mobile: false };
    }
    case 'skills': {
      const width = Math.min(1240, vw - 2 * g);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const top = dock;
      const tipTop = a.tips.length ? Math.min(...a.tips.map((t) => t.y)) : a.y - s * 1.6;
      const bottom = clamp(tipTop - 22, top + 440, vh - 60);
      return { left, top, width, height: bottom - top, edge: 'tips', mobile: false };
    }
    case 'contact': {
      const width = Math.min(540, vw - 2 * g);
      const height = Math.min(360, vh - dock - 40);
      const left = clamp(a.x - width / 2, g, vw - g - width);
      const top = clamp(a.y - height - s * 0.35, dock, vh - height - 20);
      return { left, top, width, height, edge: 'bottom', mobile: false };
    }
  }
}
