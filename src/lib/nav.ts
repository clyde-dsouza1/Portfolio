import { useEffect, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { site, type SectionId } from '../data/site';
import { fx } from '../fx/fx';
import { gestureFor, handBus } from '../hand/bus';
import { jumpTo, ScrollTrigger } from './scroll';

export type Target = SectionId | 'top';

const cardFor = (id: Target) =>
  id === 'top'
    ? { title: site.name, chapter: 'CD \\' }
    : { title: site.sections[id].title, chapter: `${site.sections[id].key}  RUN ${site.sections[id].file}` };

/** Nav jump: a text-card cut hides an instant scroll (or a route change back home). */
export function useGoTo() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (id: Target) => {
    // The hand spins, then performs this section's gesture.
    handBus.play(gestureFor[id]);
    fx.cut({
      ...cardFor(id),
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
  };
}

/** ASCII silhouette wipe the first time a section is scrolled into (downwards only). */
export function useSectionCut(ref: RefObject<HTMLElement | null>, id: SectionId) {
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
        fx.cut({ ...cardFor(id), frames: 2 });
      },
    });
    return () => st.kill();
  }, [ref, id]);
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
