import { Fragment, useRef } from 'react';
import { dossier } from '../data/dossier';
import { site } from '../data/site';
import { AsciiDrift } from '../fx/AsciiDrift';
import { RaggedEdge } from '../fx/RaggedEdge';
import { useInView, useSectionCut } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { useNoticeInView } from '../type/NoticeToast';
import { AsciiBar } from '../ui/AsciiBar';
import { DecoFrame } from '../ui/DecoFrame';
import './sections.css';

const MUG = String.raw`
     .-""""""-.
   .'          '.
  /   ?      ?   \
 :                :
 |      .__.      |
 :     /    \     :
  \              /
   '.  ______  .'
     '-.____.-'
`.slice(1, -1);

/** Renders [[redacted]] words as phosphor bars; [[!words]] stay redacted forever. */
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

/** About = villain dossier. ALL CAPS, third person, laid out as DOS windows. */
export function About() {
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const s = site.sections.about;
  useSectionCut(root, 'about');
  useNoticeInView(root, 'about', site.notices.about, 0.25);
  useInView(grid, 0.2);

  return (
    <section id="about" className="about sect field-light hand-col" ref={root} aria-labelledby="about-title">
      <RaggedEdge side="top" seed={14} />
      <AsciiDrift seed={41} />
      <div className="wrap">
        <header className="sec-head">
          <p className="chapter-label">
            <b>{s.key}</b> C:\CLASSIFIED&gt; TYPE {s.file}
          </p>
          <AsciiTitle as="h2" id="about-title" text="THE VILLAIN" maxSize="20px" className="sec-title" />
        </header>

        <div className="dossier" ref={grid}>
          <article className="dpanel dpanel--main win">
            <div className="win__bar">
              <span>{dossier.fileNo}</span>
              <span className="dpanel__stamp">Classified</span>
            </div>
            <div className="dpanel__body">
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
            </div>
          </article>

          <figure className="dpanel dpanel--mug">
            <DecoFrame title="EXHIBIT_A.TXT" meta="1/1">
              <pre className="dpanel__mug" aria-hidden="true">
                {MUG}
              </pre>
            </DecoFrame>
            <figcaption>Exhibit A. No photograph on file. Subject declined.</figcaption>
          </figure>

          {dossier.panels.map((p, i) => (
            <article key={p.title} className={`dpanel dpanel--note dpanel--n${i} win`}>
              <h3 className="win__bar dpanel__tab">{p.title}</h3>
              <p className="dpanel__body">
                <Redact text={p.text} />
              </p>
            </article>
          ))}

          <article className="dpanel dpanel--threat win">
            <h3 className="win__bar dpanel__tab">{dossier.threat.label}</h3>
            <div className="dpanel__body">
              <div
                className="meter"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={dossier.threat.value}
                aria-label={dossier.threat.label}
              >
                <AsciiBar value={dossier.threat.value} cells={24} />
              </div>
              <p className="meter__note">// {dossier.threat.note}</p>
            </div>
          </article>
        </div>
      </div>
      <RaggedEdge side="bottom" seed={19} />
    </section>
  );
}
