import { Fragment, type CSSProperties } from 'react';
import { dossier } from '../data/dossier';

/* ------------------------------------------------------------------
   ABOUT — the villain dossier, held out to the right.
   Build: a CRT "sideways turn-on" (a bright vertical line that widens
   into the panel), then a scan bar sweeps top→bottom printing the file,
   then the [[redactions]] burn off one by one. [[!words]] stay black.
   ------------------------------------------------------------------ */

const MUG = String.raw`
     .-"""""""-.
   .'           '.
  /   o       o   \
 :                 :
 |       .__.      |
 :      /    \     :
  \               /
   '.   _____   .'
     '-._____.-'
`.slice(1, -1);

let redactIdx = 0;

function Redact({ text }: { text: string }) {
  const parts = text.split(/(\[\[!?[^\]]+\]\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[\[(!?)([^\]]+)\]\]$/);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        if (m[1] === '!')
          return (
            <span key={i} className="redact redact--perm">
              <span className="sr-only">[redacted]</span>
              <span aria-hidden="true">{m[2]}</span>
            </span>
          );
        return (
          <span key={i} className="redact" style={{ '--ri': redactIdx++ } as CSSProperties}>
            {m[2]}
          </span>
        );
      })}
    </>
  );
}

export function HoloAbout() {
  redactIdx = 0;
  const pct = dossier.threat.value;
  const cells = 16;
  const on = Math.round((pct / 100) * cells);
  return (
    <div className="habout">
      <div className="habout__head mono">
        <span>{dossier.fileNo}</span>
        <span className="habout__stamp">classified</span>
      </div>
      <div className="habout__id">
        <pre className="habout__mug mono" aria-hidden="true">
          {MUG}
        </pre>
        <div>
          <p className="habout__k mono">subject</p>
          <p className="habout__subject">{dossier.subject}</p>
          <p className="habout__k mono">alias</p>
          <p className="habout__alias">
            <Redact text={dossier.alias} />
          </p>
          <p className="habout__status mono">
            <i className="holo__dot" aria-hidden="true" /> {dossier.status}
          </p>
        </div>
      </div>
      <dl className="habout__rows">
        {dossier.rows.map(([k, v]) => (
          <div key={k}>
            <dt className="mono">{k}</dt>
            <dd>
              <Redact text={v} />
            </dd>
          </div>
        ))}
      </dl>
      {dossier.panels.map((p) => (
        <section key={p.title} className="habout__panel">
          <h3 className="habout__ptitle mono">{p.title}</h3>
          <p>
            <Redact text={p.text} />
          </p>
        </section>
      ))}
      <div className="habout__threat">
        <p className="mono">
          {dossier.threat.label} <b>{pct}%</b>
        </p>
        <p className="habout__meter mono" aria-hidden="true">
          ({'o'.repeat(on)}
          {'.'.repeat(cells - on)})
        </p>
        <p className="habout__note">{dossier.threat.note}</p>
      </div>
    </div>
  );
}
