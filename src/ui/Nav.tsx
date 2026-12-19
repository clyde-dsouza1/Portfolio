import { useEffect, useRef, type MouseEvent } from 'react';
import { site, type SectionId } from '../data/site';
import { useGoTo, type Target } from '../lib/nav';
import './ui.css';

const LINKS: { id: SectionId; label: string }[] = [
  { id: 'works', label: 'Works' },
  { id: 'skills', label: 'Skills' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/**
 * DOS menu bar. Plain and always visible; chaos lives in the transition it triggers.
 * F1–F4 jump to the same sections (ignored while typing or with modifiers held).
 */
export function Nav() {
  const goTo = useGoTo();
  const goRef = useRef(goTo);
  goRef.current = goTo;

  const onClick = (id: Target) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goTo(id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat || isTyping(e.target)) return;
      const link = LINKS.find((l) => site.sections[l.id].key === e.key);
      if (!link) return;
      e.preventDefault();
      goRef.current(link.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="nav">
      <a className="nav__logo" href="/" onClick={onClick('top')} aria-label={`${site.name}, home`}>
        <span className="nav__logo-full" aria-hidden="true">
          C:\{site.nameRows[0]}&gt;
        </span>
        <span className="nav__logo-mono" aria-hidden="true">
          C:\&gt;
        </span>
      </a>
      <nav aria-label="Sections">
        <ul className="nav__links">
          {LINKS.map((l) => {
            const key = site.sections[l.id].key;
            return (
              <li key={l.id}>
                <a href={`/#${l.id}`} onClick={onClick(l.id)} aria-keyshortcuts={key}>
                  <span className="nav__key" aria-hidden="true">
                    {key}
                  </span>
                  <span className="nav__label">{l.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
