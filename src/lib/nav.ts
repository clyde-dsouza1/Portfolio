import { useEffect, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { site, type SectionId } from '../data/site';
import { fx } from '../fx/fx';
import { jumpTo, ScrollTrigger } from './scroll';

export type Target = SectionId | 'top';

const cardFor = (id: Target) =>
  id === 'top'
    ? { title: site.name, cjk: '夢', chapter: '序章' }
    : { title: site.sections[id].title, cjk: site.sections[id].cjk, chapter: site.sections[id].chapter };

/** Nav jump: a text-card cut hides an instant scroll (or a route change back home). */
export function useGoTo() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (id: Target) =>
    fx.cut({
      ...cardFor(id),
      variant: 'ink',
      frames: 1,
      during: () => {
        if (pathname === '/') {
          const el = document.getElementById(id);
          if (el) jumpTo(el);
          history.replaceState(history.state, '', id === 'top' ? '/' : `/#${id}`);
        } else {
          navigate(id === 'top' ? '/' : `/#${id}`);
        }
      },
    });
}

/** Monogatari cut the first time a section is scrolled into (downwards only). */
export function useSectionCut(ref: RefObject<HTMLElement | null>, id: SectionId, variant: 'crimson' | 'ink' = 'crimson') {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 55%',
      once: true,
      onEnter: (self) => {
        // Skip cuts triggered by jumps (nav, hash load): only real scrolling counts.
        if (Math.abs(self.getVelocity()) > 9000) return;
        fx.cut({ ...cardFor(id), variant, frames: 2 });
      },
    });
    return () => st.kill();
  }, [ref, id, variant]);
}

/** Adds `is-in` once the element enters the viewport (for stepped entrances). */
export function useInView(ref: RefObject<HTMLElement | null>, threshold = 0.25) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add('is-in');
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
}
