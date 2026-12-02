import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { projects } from '../data/projects';
import { site } from '../data/site';
import { useSectionCut } from '../lib/nav';
import { NeonGlyph } from '../type/NeonGlyph';
import { useNoticeInView } from '../type/NoticeToast';
import { RansomText } from '../type/RansomText';
import { ProjectCard } from '../ui/ProjectCard';
import './sections.css';

/**
 * Pinned works. Desktop: the section pins and the card track scrolls sideways,
 * smearing (skew) with scroll velocity. Small screens / reduced motion: a plain stack.
 */
export function Works() {
  const root = useRef<HTMLElement>(null);
  const s = site.sections.works;
  useSectionCut(root, 'works', 'crimson');
  useNoticeInView(root, 'works', site.notices.works, 0.2);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        const pin = root.current!.querySelector<HTMLElement>('.works__pin')!;
        const track = root.current!.querySelector<HTMLElement>('.works__track')!;
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 80);
        const smear = gsap.quickTo(track, 'skewX', { duration: 0.35, ease: 'power3.out' });
        let settle: gsap.core.Tween | null = null;

        gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: pin,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              // Smear frame: skew snaps in whole 3° drawings, then settles.
              const v = self.getVelocity();
              const skew = Math.round(gsap.utils.clamp(-12, 12, -v / 260) / 3) * 3;
              smear(skew);
              settle?.kill();
              settle = gsap.delayedCall(0.12, () => smear(0));
            },
          },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="works" className="works" ref={root} aria-labelledby="works-title">
      <div className="works__pin">
        <div className="works__neon">
          <NeonGlyph text={s.cjk} meaning="works" vertical size="clamp(110px, 16vw, 230px)" />
        </div>
        <header className="works__head wrap">
          <p className="chapter-label">
            <b>{s.chapter}</b> Selected works
          </p>
          <RansomText as="h2" id="works-title" text="WORKS" size="clamp(48px, 8vw, 120px)" />
          <p className="works__intro">
            Six projects, sorted by rarity. Click one to open its file. <span className="works__hint">Scroll →</span>
          </p>
        </header>
        <div className="works__viewport">
          <ol className="works__track">
            {projects.map((p, i) => (
              <li key={p.slug} className="works__item">
                <ProjectCard project={p} index={i} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
