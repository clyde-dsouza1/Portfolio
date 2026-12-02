import { gsap } from 'gsap';
import { prefersReducedMotion, setFrozen, sleep } from '../lib/motion';
import { lockScroll, unlockScroll } from '../lib/scroll';
import { fx, type CutOptions } from './fx';

let busy = false;

/**
 * Sekiro hit-stop: ~80ms freeze → 2-frame inverted impact + speed lines → text-card cut.
 * `go` performs the navigation while the card covers the screen.
 */
export async function hitStop(
  point: { x: number; y: number },
  el: HTMLElement | null,
  go: () => void,
  card: Omit<CutOptions, 'during'>,
) {
  if (busy) return;
  if (prefersReducedMotion()) {
    go();
    return;
  }
  busy = true;
  try {
    lockScroll();
    el?.classList.add('is-hit');
    gsap.globalTimeline.pause();
    setFrozen(true);
    await sleep(80);
    setFrozen(false);
    gsap.globalTimeline.resume();
    fx.burst(point.x, point.y, { color: 'ink' });
    await fx.impact();
    await fx.cut({ ...card, frames: 1, during: go });
  } finally {
    el?.classList.remove('is-hit');
    unlockScroll();
    busy = false;
  }
}
