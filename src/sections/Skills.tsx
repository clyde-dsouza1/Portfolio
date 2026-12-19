import { useRef, useState } from 'react';
import { site } from '../data/site';
import { skills } from '../data/skills';
import { AsciiDrift } from '../fx/AsciiDrift';
import { useSectionCut } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { useNoticeInView } from '../type/NoticeToast';
import { AsciiBar } from '../ui/AsciiBar';
import './sections.css';

const fileName = (name: string) => `${name.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()}.ITM`;

/** Skills as an inventory: a DOS list box of items with flavour text, effect and an ASCII level bar. */
export function Skills() {
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(0);
  const s = site.sections.skills;
  const item = skills[sel];
  useSectionCut(root, 'skills');
  useNoticeInView(root, 'skills', site.notices.skills, 0.25);

  return (
    <section id="skills" className="skills sect hand-col" ref={root} aria-labelledby="skills-title">
      <AsciiDrift seed={37} />
      <div className="wrap">
        <header className="sec-head">
          <p className="chapter-label">
            <b>{s.key}</b> C:\INVENTORY&gt; LIST
          </p>
          <AsciiTitle as="h2" id="skills-title" text="SKILLS" maxSize="20px" className="sec-title" />
          <p className="sec-head__intro">Twelve items, equipped. Hover, tap or tab through to read the descriptions.</p>
        </header>

        <div className="inv">
          <div className="inv__list win" ref={list}>
            <div className="win__bar" aria-hidden="true">
              <span>Tools &amp; Incantations</span>
              <span>{skills.length} items</span>
            </div>
            <ul className="inv__grid">
              {skills.map((k, i) => (
                <li key={k.name}>
                  <button
                    type="button"
                    className={`inv__slot ${i === sel ? 'is-sel' : ''}`}
                    aria-pressed={i === sel}
                    aria-controls="inv-detail"
                    onMouseEnter={() => setSel(i)}
                    onFocus={() => setSel(i)}
                    onClick={() => setSel(i)}
                  >
                    <span className="inv__caret" aria-hidden="true">
                      {i === sel ? '>' : ' '}
                    </span>
                    <span className="inv__slot-name">{k.name}</span>
                    <AsciiBar value={k.level} className="inv__bar" />
                    <span className="sr-only">, level {k.level} percent</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <article className="inv__detail win" id="inv-detail" aria-live="polite" key={sel}>
            <div className="win__bar" aria-hidden="true">
              <span>{fileName(item.name)}</span>
              <span>LVL {item.level}</span>
            </div>
            <div className="inv__detail-body">
              <div className="inv__head">
                <span className="inv__icon" aria-hidden="true">
                  {item.mono}
                </span>
                <div>
                  <h3 className="inv__name">{item.name}</h3>
                  <p className="inv__type">{item.type}</p>
                </div>
              </div>
              <AsciiBar value={item.level} cells={20} className="inv__bigbar abar--play" />
              <p className="inv__flavor">{item.flavor}</p>
              <p className="inv__effect">
                <span>EFFECT:</span> {item.effect}
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
