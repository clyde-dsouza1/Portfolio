import { useRef, useState } from 'react';
import { site } from '../data/site';
import { skills } from '../data/skills';
import { useSectionCut } from '../lib/nav';
import { NeonGlyph } from '../type/NeonGlyph';
import { useNoticeInView } from '../type/NoticeToast';
import { RansomText } from '../type/RansomText';
import './sections.css';

/** Skills as an inventory: each tool is an item with flavour text and an effect line. */
export function Skills() {
  const root = useRef<HTMLElement>(null);
  const [sel, setSel] = useState(0);
  const s = site.sections.skills;
  const item = skills[sel];
  useSectionCut(root, 'skills', 'ink');
  useNoticeInView(root, 'skills', site.notices.skills, 0.25);

  return (
    <section id="skills" className="skills" ref={root} aria-labelledby="skills-title">
      <div className="wrap">
        <header className="sec-head">
          <p className="chapter-label">
            <b>{s.chapter}</b> Inventory
          </p>
          <RansomText as="h2" id="skills-title" text="SKILLS" size="clamp(48px, 8vw, 120px)" />
          <p className="sec-head__intro">Twelve items, equipped. Hover, tap or tab through to read the descriptions.</p>
          <div className="skills__neon">
            <NeonGlyph text={s.cjk} meaning="technique, skill" size="clamp(120px, 18vw, 240px)" />
          </div>
        </header>

        <div className="inv">
          <div className="inv__grid-wrap">
            <p className="inv__cat">Tools &amp; Incantations</p>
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
                    <span className="inv__mono" aria-hidden="true">
                      {k.mono}
                    </span>
                    <span className="inv__slot-name">{k.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <article className="inv__detail" id="inv-detail" aria-live="polite" key={sel}>
            <div className="inv__head">
              <span className="inv__icon" aria-hidden="true">
                {item.mono}
              </span>
              <div>
                <h3 className="inv__name">{item.name}</h3>
                <p className="inv__type">{item.type}</p>
              </div>
            </div>
            <div className="inv__rule" aria-hidden="true" />
            <p className="inv__flavor">{item.flavor}</p>
            <p className="inv__effect">
              <span>Effect</span> {item.effect}
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
