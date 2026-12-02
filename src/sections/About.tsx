import { Fragment, useRef } from 'react';
import { dossier } from '../data/dossier';
import { site } from '../data/site';
import { useInView, useSectionCut } from '../lib/nav';
import { NeonGlyph } from '../type/NeonGlyph';
import { useNoticeInView } from '../type/NoticeToast';
import { RansomText } from '../type/RansomText';
import { DecoFrame } from '../ui/DecoFrame';
import './sections.css';

/** Renders [[redacted]] words as ink bars; [[!words]] stay redacted forever. */
function Redact({ text }: { text: string }) {
  const parts = text.split(/(\[\[!?[^\]]+\]\])/g);
  let n = 0;
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[\[(!?)([^\]]+)\]\]$/);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        const perm = m[1] === '!';
        const idx = n++;
        return perm ? (
          <span key={i} className="redact redact--perm">
            <span className="sr-only">[redacted]</span>
            <span aria-hidden="true">{m[2]}</span>
          </span>
        ) : (
          <span key={i} className="redact" style={{ ['--ri' as string]: idx }}>
            {m[2]}
          </span>
        );
      })}
    </>
  );
}

/** About = villain dossier. ALL CAPS, third person, comic-panel grid. */
export function About() {
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const s = site.sections.about;
  useSectionCut(root, 'about', 'crimson');
  useNoticeInView(root, 'about', site.notices.about, 0.25);
  useInView(grid, 0.2);

  return (
    <section id="about" className="about" ref={root} aria-labelledby="about-title">
      <div className="wrap">
        <header className="sec-head sec-head--dark">
          <p className="chapter-label">
            <b>{s.chapter}</b> Dossier
          </p>
          <RansomText as="h2" id="about-title" text="THE VILLAIN" tone="dark" size="clamp(44px, 7.5vw, 112px)" />
        </header>

        <div className="dossier" ref={grid}>
          <article className="dpanel dpanel--main">
            <span className="dpanel__stamp">Classified</span>
            <p className="dpanel__file">{dossier.fileNo}</p>
            <p className="dpanel__k">Subject</p>
            <p className="dpanel__subject">{dossier.subject}</p>
            <dl className="dpanel__rows">
              <div>
                <dt>Alias</dt>
                <dd>
                  <Redact text={dossier.alias} />
                </dd>
              </div>
              {dossier.rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>
                    <Redact text={v} />
                  </dd>
                </div>
              ))}
              <div>
                <dt>Status</dt>
                <dd className="dpanel__status">{dossier.status}</dd>
              </div>
            </dl>
          </article>

          <figure className="dpanel dpanel--mug">
            <DecoFrame className="dpanel__frame">
              <div className="dpanel__mug-inner">
                <NeonGlyph text={s.cjk} meaning="villain" vertical color="paper" size="clamp(110px, 13vw, 190px)" />
              </div>
            </DecoFrame>
            <figcaption>Exhibit A. No photograph on file. Subject declined.</figcaption>
          </figure>

          {dossier.panels.map((p, i) => (
            <article key={p.title} className={`dpanel dpanel--note dpanel--n${i}`}>
              <h3 className="dpanel__tab">{p.title}</h3>
              <p>
                <Redact text={p.text} />
              </p>
            </article>
          ))}

          <article className="dpanel dpanel--threat">
            <h3 className="dpanel__tab">{dossier.threat.label}</h3>
            <div
              className="meter"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={dossier.threat.value}
              aria-label={dossier.threat.label}
            >
              <div className="meter__fill" style={{ ['--v' as string]: dossier.threat.value / 100 }} />
            </div>
            <p className="meter__note">{dossier.threat.note}</p>
          </article>
        </div>
      </div>
    </section>
  );
}
