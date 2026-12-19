import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AsciiHand } from '../hand/AsciiHand';
import { handBus } from '../hand/bus';

/**
 * Fixed window that holds the ASCII hand. Desktop: a column on the right under the nav.
 * Mobile: a small window in the bottom-left corner.
 * While a light section (.field-light) fills the middle of the screen, the hand goes negative
 * (figure/ground inversion), so it always reads against what's behind it.
 */
export function HandDock() {
  const { pathname } = useLocation();

  useEffect(() => {
    const fields = Array.from(document.querySelectorAll<HTMLElement>('.field-light'));
    if (!fields.length) {
      handBus.invert(false);
      return;
    }
    const visible = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        handBus.invert(visible.size > 0);
      },
      // A thin band across the middle of the viewport decides which field "owns" the screen.
      { rootMargin: '-45% 0px -45% 0px' },
    );
    fields.forEach((f) => io.observe(f));
    return () => {
      io.disconnect();
      handBus.invert(false);
    };
  }, [pathname]);

  // Say hello once on first load.
  useEffect(() => {
    const t = window.setTimeout(() => handBus.play('wave'), 1400);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <aside className="hand-dock" aria-label="Animated ASCII hand">
      <AsciiHand className="hand-dock__hand" />
    </aside>
  );
}
