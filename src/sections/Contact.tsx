import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { site } from '../data/site';
import { AsciiDrift } from '../fx/AsciiDrift';
import { fx } from '../fx/fx';
import { useSectionCut } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { useNoticeInView } from '../type/NoticeToast';
import './sections.css';

const center = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2] as const;
};

/** Contact: the one CTA on the site (an inverted block), with an ASCII-burst finisher. */
export function Contact() {
  const root = useRef<HTMLElement>(null);
  const lastBurst = useRef(0);
  const s = site.sections.contact;
  useSectionCut(root, 'contact');
  useNoticeInView(root, 'contact', site.notices.contact, 0.35);

  const onEnter = (e: PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now();
    if (now - lastBurst.current < 1200) return;
    lastBurst.current = now;
    fx.burst(...center(e.currentTarget), { count: 20 });
  };
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    fx.burst(...center(e.currentTarget), { count: 32 });
  };

  return (
    <section id="contact" className="contact sect hand-col" ref={root} aria-labelledby="contact-title">
      <AsciiDrift seed={53} />
      <div className="wrap contact__inner">
        <p className="chapter-label">
          <b>{s.key}</b> C:\&gt; {s.file}
        </p>
        <AsciiTitle as="h2" id="contact-title" text="SAY HELLO" maxSize="24px" className="sec-title" />
        <p className="contact__lead">
          Got a project, a role or a strange idea? My inbox is open, and I reply faster than a Unity import.
        </p>
        <a className="cta" href={`mailto:${site.email}`} onPointerEnter={onEnter} onClick={onClick}>
          <span className="cta__label">Send a message</span>
          <span className="cta__arrow" aria-hidden="true">
            --&gt;
          </span>
        </a>
        <ul className="contact__alt">
          <li>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </li>
          {site.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label} <span aria-hidden="true">^</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <footer className="foot">
        <p className="foot__status">
          <span aria-hidden="true">-UUU:**-</span>
          <span aria-hidden="true">{s.key}</span>
          <span aria-hidden="true">{s.file.toLowerCase()}</span>
          <span>© {new Date().getFullYear()} Clyde D'souza. Built from scratch.</span>
        </p>
        <p className="foot__fonts">Fonts: VT323, IBM Plex Mono (SIL Open Font License).</p>
      </footer>
    </section>
  );
}
