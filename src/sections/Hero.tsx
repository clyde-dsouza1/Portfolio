import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { site } from '../data/site';
import { AsciiDrift } from '../fx/AsciiDrift';
import { useGoTo } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { notify } from '../type/NoticeToast';
import { SplashText } from '../type/SplashText';
import { TermText } from '../type/TermText';
import './sections.css';

const BOOT = ['PORTFOLIO BIOS v2.6  (C) CLYDE D\'SOUZA', 'MEMORY TEST: 640K OK', 'LOADING HAND.SYS ......... OK'];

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

  // Scroll out: the two name rows slide apart in whole character steps.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({
            scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
            defaults: { ease: 'steps(10)' },
          })
          .to('.hero__row--a', { xPercent: -14 }, 0)
          .to('.hero__row--b', { xPercent: 10 }, 0)
          .to('.hero__meta', { y: -48, opacity: 0 }, 0);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="top" className={`hero sect hand-col ${ready ? 'is-ready' : ''}`} ref={root} aria-label="Intro">
      <AsciiDrift seed={11} />
      <div className="hero__inner wrap">
        <pre className="hero__boot" aria-hidden="true">
          {BOOT.join('\n')}
        </pre>
        <p className="chapter-label hero__label">
          <b>C:\&gt;</b> TYPE CLYDE.TXT · {new Date().getFullYear()}
        </p>

        <div className="hero__name-block">
          <h1 className="sr-only">{site.name}</h1>
          <div className="hero__row hero__row--a">
            <AsciiTitle text={site.nameRows[0]} heading={false} trigger="manual" play={ready} delay={250} maxSize="28px" />
          </div>
          <div className="hero__row hero__row--b">
            <AsciiTitle text={site.nameRows[1]} heading={false} trigger="manual" play={ready} delay={650} maxSize="28px" />
          </div>
          <SplashText className="hero__splash" />
        </div>

        <div className="hero__meta">
          <p className="hero__role">
            <TermText text={`${site.role}.`} caret />
          </p>
          <p className="hero__blurb">{site.blurb}</p>
          <a
            className="hero__cta btn"
            href="/#works"
            onClick={(e) => {
              e.preventDefault();
              goTo('works');
            }}
          >
            See the works <span aria-hidden="true">v</span>
          </a>
        </div>
      </div>

      <span className="hero__cue" aria-hidden="true">
        -- SCROLL --
      </span>
    </section>
  );
}
