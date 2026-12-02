import type { MouseEvent } from 'react';
import { site, type SectionId } from '../data/site';
import { useGoTo, type Target } from '../lib/nav';
import './ui.css';

const LINKS: { id: SectionId; label: string }[] = [
  { id: 'works', label: 'Works' },
  { id: 'skills', label: 'Skills' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

/** Plain, always-visible nav. Chaos lives in the transition it triggers, never in the bar. */
export function Nav() {
  const goTo = useGoTo();

  const onClick = (id: Target) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goTo(id);
  };

  return (
    <header className="nav">
      <a className="nav__logo" href="/" onClick={onClick('top')} aria-label={`${site.name}, home`}>
        <span className="nav__logo-full">{site.name}</span>
        <span className="nav__logo-mono" aria-hidden="true">
          CD
        </span>
      </a>
      <nav aria-label="Sections">
        <ul className="nav__links">
          {LINKS.map((l) => (
            <li key={l.id}>
              <a href={`/#${l.id}`} onClick={onClick(l.id)}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
