import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { site } from '../data/site';
import { useGoTo } from '../lib/nav';
import { NeonGlyph } from '../type/NeonGlyph';
import { notify } from '../type/NoticeToast';
import { RansomText } from '../type/RansomText';
import { RisoText } from '../type/RisoText';
import { SplashText } from '../type/SplashText';
import './sections.css';

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const goTo = useGoTo();

  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => alive && setReady(true));
    const t = window.setTimeout(() => notify('arrive', site.notices.arrive), 2600);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  // Scroll out: the two name rows smear apart, the slash swings, the sign drifts.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({
            scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.4 },
            defaults: { ease: 'none' },
          })
          .to('.hero__row--a', { xPercent: -16, skewX: -14 }, 0)
          .to('.hero__row--b', { xPercent: 12, skewX: 14 }, 0)
          .to('.hero__slash-wrap', { rotate: -6, scaleY: 1.8 }, 0)
          .to('.hero__dream', { yPercent: -22 }, 0)
          .to('.hero__meta', { y: -60, opacity: 0 }, 0);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="top" className={`hero ${ready ? 'is-ready' : ''}`} ref={root} aria-label="Intro">
      <div className="hero__dream">
        <NeonGlyph text="夢" meaning="dream" vertical size="clamp(220px, 44vw, 620px)" />
      </div>
      <div className="hero__slash-wrap" aria-hidden="true">
        <div className="hero__slash" />
      </div>

      <div className="hero__inner wrap">
        <p className="chapter-label hero__label">
          <b>序章</b> Portfolio · {new Date().getFullYear()}
        </p>

        <div className="hero__name-block">
          <h1 className="hero__name">
            <span className="hero__row hero__row--a">
              <RansomText text={site.nameRows[0]} trigger="manual" play={ready} delay={0.3} size="clamp(52px, min(11vw, 17vh), 172px)" />
            </span>
            <span className="hero__row hero__row--b">
              <RansomText text={site.nameRows[1]} trigger="manual" play={ready} delay={0.62} size="clamp(44px, min(9.6vw, 15vh), 152px)" />
            </span>
          </h1>
          <SplashText className="hero__splash" />
        </div>

        <div className="hero__meta">
          <p className="hero__role">
            <RisoText text={`${site.role}.`} />
          </p>
          <p className="hero__blurb">{site.blurb}</p>
          <a
            className="hero__cta"
            href="/#works"
            onClick={(e) => {
              e.preventDefault();
              goTo('works');
            }}
          >
            See the works <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>

      <span className="hero__cue" aria-hidden="true">
        Scroll
      </span>
    </section>
  );
}
