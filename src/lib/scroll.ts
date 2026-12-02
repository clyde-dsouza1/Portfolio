import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './motion';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let tick: ((time: number) => void) | null = null;

/** Smooth page scroll (Apple discipline). Disabled under reduced motion. */
export function startSmoothScroll() {
  if (lenis || prefersReducedMotion()) return;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
}

export function stopSmoothScroll() {
  if (tick) gsap.ticker.remove(tick);
  lenis?.destroy();
  lenis = null;
  tick = null;
}

export const lockScroll = () => lenis?.stop();
export const unlockScroll = () => lenis?.start();

const NAV_OFFSET = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 56;

/** Jumps (no tween) so the jump can hide behind a text-card cut. */
export function jumpTo(target: HTMLElement | number) {
  if (typeof target === 'number') {
    if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    else window.scrollTo(0, target);
    return;
  }
  const y = target.getBoundingClientRect().top + window.scrollY - (target.id === 'top' ? 0 : NAV_OFFSET() - 1);
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

export { gsap, ScrollTrigger };
