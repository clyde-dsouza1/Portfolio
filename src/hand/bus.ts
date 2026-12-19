import type { GestureId, HandTarget } from './types';

/** Tiny event bus: anything (nav clicks, sections) can ask the hand to perform. */
type Listener = (id: GestureId) => void;
const listeners = new Set<Listener>();
type InvertListener = (on: boolean) => void;
const invertListeners = new Set<InvertListener>();
let inverted = false;

export const handBus = {
  play(id: GestureId) {
    listeners.forEach((l) => l(id));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** Figure/ground inversion ("negative" look): black glyph field with the hand carved out. */
  invert(on: boolean) {
    inverted = on;
    invertListeners.forEach((l) => l(on));
  },
  /** Current inversion state. */
  get inverted() {
    return inverted;
  },
  subscribeInvert(l: InvertListener) {
    invertListeners.add(l);
    return () => {
      invertListeners.delete(l);
    };
  },
};

/** Nav target → gesture the hand performs (after its spin). */
export const gestureFor: Record<HandTarget, GestureId> = {
  top: 'wave',
  works: 'point',
  skills: 'count',
  about: 'steeple',
  contact: 'callMe',
};
