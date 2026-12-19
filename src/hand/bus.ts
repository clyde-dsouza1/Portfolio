import type { GestureId, HandTarget } from './types';

/* ------------------------------------------------------------------
   Hand bus: the ONLY way the page talks to the hand.

   Stage contract (single-screen site, v3):
   - aim(point)   The pointer is near / focused on a button. The hand turns and points its
                  index finger at that screen point (client px), tracking smoothly. aim(null)
                  releases it back to idle.
   - press(point) A button was clicked. The hand points at it, double-taps toward it
                  (two quick index jabs), then turns palm-up/forward and opens WIDE.
                  Resolves when the palm is fully open, so the hologram can start projecting.
                  Calling press() again while open re-targets: palm closes, taps, reopens.
   - close()      The hologram is dismissed. Palm closes softly, hand returns to idle.
                  Resolves when the palm has closed.
   - anchor()     Where the hologram projects from, in client px, read every frame by the
                  stage: the open palm's centre, the direction the palm faces (unit 2D vector,
                  screen space, y down), how open it is (0..1) and the palm's on-screen size.
                  null until the hand has rendered.
   The engine (AsciiHand) registers the implementation; callers never touch the engine.
   ------------------------------------------------------------------ */

export type Point = { x: number; y: number };

/** Each section has its OWN choreography and presentation pose (see STAGE_CHOREO below). */
export type StageSection = 'home' | 'works' | 'skills' | 'about' | 'contact';

export type PalmAnchor = {
  /** Palm centre, client px. */
  x: number;
  y: number;
  /** Unit vector the palm faces, screen space (y down). Upward-facing palm ≈ { dx: 0, dy: -1 }. */
  dx: number;
  dy: number;
  /** 0 = closed / not presenting, 1 = palm fully open. */
  open: number;
  /** Approximate palm width on screen, px. */
  size: number;
  /** Fingertip positions, client px, order thumb→pinky (skills projects from these). */
  tips: Point[];
  /** Which section's presentation pose the hand is holding, if any. */
  section: StageSection | null;
};

export type HandDriver = {
  aim(p: Point | null): void;
  press(p: Point, section: StageSection): Promise<void>;
  close(): Promise<void>;
  anchor(): PalmAnchor | null;
};

type Listener = (id: GestureId) => void;
const listeners = new Set<Listener>();
type InvertListener = (on: boolean) => void;
const invertListeners = new Set<InvertListener>();
let inverted = false;
let driver: HandDriver | null = null;

export const handBus = {
  /** Play a named gesture (legacy / extras, e.g. a wave on load). */
  play(id: GestureId) {
    listeners.forEach((l) => l(id));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Figure/ground inversion ("negative" look). */
  invert(on: boolean) {
    inverted = on;
    invertListeners.forEach((l) => l(on));
  },
  get inverted() {
    return inverted;
  },
  subscribeInvert(l: InvertListener) {
    invertListeners.add(l);
    return () => {
      invertListeners.delete(l);
    };
  },

  /* ---- stage contract ---- */
  aim(p: Point | null) {
    driver?.aim(p);
  },
  press(p: Point, section: StageSection): Promise<void> {
    return driver ? driver.press(p, section) : Promise.resolve();
  },
  close(): Promise<void> {
    return driver ? driver.close() : Promise.resolve();
  },
  anchor(): PalmAnchor | null {
    return driver ? driver.anchor() : null;
  },
  /** Engine side: AsciiHand registers itself here. Returns an unregister function. */
  register(d: HandDriver) {
    driver = d;
    return () => {
      if (driver === d) driver = null;
    };
  },
};

/**
 * Per-section choreography. press(p, section) = point at p → double-tap toward p → this
 * section's own reveal move → hold its presentation pose. The hologram projects from where
 * the pose presents it (anchor().x/y/dx/dy, or tips for skills).
 */
export const STAGE_CHOREO: Record<StageSection, { reveal: string; present: string; projects: string }> = {
  home: {
    reveal: 'hand rises from below, a crisp finger SNAP',
    present: 'palm turned toward screen-LEFT, fingers fanned like presenting a title card',
    projects: 'big name/intro hologram to the LEFT of the hand',
  },
  works: {
    reveal: 'double tap, then the hand flips palm-UP and fingers bloom open wide',
    present: 'palm up, fingers spread, cupped slightly like holding something',
    projects: 'a rotating ring/carousel of project cards rising ABOVE the palm',
  },
  skills: {
    reveal: 'fingers flick out one at a time (counting ripple)',
    present: 'palm forward, all five fingers spread wide, tips up',
    projects: 'skill tiles emitted as columns from each FINGERTIP',
  },
  about: {
    reveal: 'hand turns sideways with a slow wrist roll, then opens',
    present: 'palm facing screen-RIGHT, like gesturing "this is me"',
    projects: 'tall dossier panel to the RIGHT side of the hand',
  },
  contact: {
    reveal: '"call me" gesture rocks twice, then the hand opens',
    present: 'palm forward and slightly tilted, relaxed open hand reaching toward the viewer',
    projects: 'compact terminal/comm panel close in FRONT of the palm, slightly up',
  },
};

/** Section → legacy gesture (kept for extras). */
export const gestureFor: Record<HandTarget, GestureId> = {
  top: 'wave',
  works: 'point',
  skills: 'count',
  about: 'steeple',
  contact: 'callMe',
};
