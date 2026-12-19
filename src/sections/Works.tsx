import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { projects } from '../data/projects';
import { site } from '../data/site';
import { AsciiDrift } from '../fx/AsciiDrift';
import { RaggedEdge } from '../fx/RaggedEdge';
import { useSectionCut } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { useNoticeInView } from '../type/NoticeToast';
import { ProjectCard } from '../ui/ProjectCard';
import './sections.css';

/**
 * Pinned works. Desktop: the section pins and the window track scrolls sideways,
 * smearing (skew) with scroll velocity. Small screens / reduced motion: a plain stack.
 */
export function Works() {
  const root = useRef<HTMLElement>(null);
  const s = site.sections.works;
  useSectionCut(root, 'works');
  useNoticeInView(root, 'works', site.notices.works, 0.2);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        const pin = root.current!.querySelector<HTMLElement>('.works__pin')!;
        const viewport = root.current!.querySelector<HTMLElement>('.works__viewport')!;
        const track = root.current!.querySelector<HTMLElement>('.works__track')!;
        // Measured against the content column, not the window: the hand window owns the right side.
        const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth + 40);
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
              const skew = Math.round(gsap.utils.clamp(-9, 9, -v / 300) / 3) * 3;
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
    <section id="works" className="works sect field-light" ref={root} aria-labelledby="works-title">
      <RaggedEdge side="top" seed={5} />
      <div className="works__pin hand-col">
        <AsciiDrift seed={23} />
        <header className="works__head wrap">
          <p className="chapter-label">
            <b>{s.key}</b> C:\WORKS&gt; DIR /O:RARITY
          </p>
          <AsciiTitle as="h2" id="works-title" text="WORKS" maxSize="20px" className="sec-title" />
          <p className="works__intro">
            Six projects, sorted by rarity. Click one to open its file. <span className="works__hint">Scroll --&gt;</span>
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
      <RaggedEdge side="bottom" seed={8} />
    </section>
  );
}
