import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { useSectionCut } from '../lib/nav';
import { NeonGlyph } from '../type/NeonGlyph';
import { useNoticeInView } from '../type/NoticeToast';
import { RansomText } from '../type/RansomText';
import './sections.css';

const center = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2] as const;
};

/** Contact: the one jade CTA on the site, with a jade speed-line finisher. */
export function Contact() {
  const root = useRef<HTMLElement>(null);
  const lastBurst = useRef(0);
  const s = site.sections.contact;
  useSectionCut(root, 'contact', 'ink');
  useNoticeInView(root, 'contact', site.notices.contact, 0.35);

  const onEnter = (e: PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now();
    if (now - lastBurst.current < 1200) return;
    lastBurst.current = now;
    fx.burst(...center(e.currentTarget), { color: 'jade', count: 30 });
  };
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    fx.burst(...center(e.currentTarget), { color: 'jade', count: 48 });
  };

  return (
    <section id="contact" className="contact" ref={root} aria-labelledby="contact-title">
      <div className="contact__neon">
        <NeonGlyph text={s.cjk} meaning="final chapter" vertical size="clamp(120px, 18vw, 260px)" />
      </div>
      <div className="wrap contact__inner">
        <p className="chapter-label">
          <b>{s.chapter}</b> Contact
        </p>
        <RansomText as="h2" id="contact-title" text="SAY HELLO" size="clamp(52px, 10vw, 150px)" />
        <p className="contact__lead">
          Got a project, a role or a strange idea? My inbox is open, and I reply faster than a Unity import.
        </p>
        <a className="cta" href={`mailto:${site.email}`} onPointerEnter={onEnter} onClick={onClick}>
          <span className="cta__label">Send a message</span>
          <span className="cta__arrow" aria-hidden="true">
            →
          </span>
        </a>
        <ul className="contact__alt">
          <li>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </li>
          {site.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label} <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <footer className="foot wrap">
        <p>
          © {new Date().getFullYear()} Clyde D'souza. Built from scratch: no game-studio assets were harmed.
        </p>
        <p>Fonts: Anton, Archivo Black, Bebas Neue, Shippori Mincho B1, Noto Serif TC, Inter (SIL Open Font License).</p>
      </footer>
    </section>
  );
}
