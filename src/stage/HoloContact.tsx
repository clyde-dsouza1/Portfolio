import { useEffect, useState } from 'react';
import { site } from '../data/site';
import { prefersReducedMotion } from '../lib/motion';

/* ------------------------------------------------------------------
   CONTACT — a small comm terminal floating right in front of the palm.
   Build: CRT power-on (a dot → a line → the box), then the handshake
   types itself out line by line, then the address lights up.
   ------------------------------------------------------------------ */

const LINES: [string, string][] = [
  ['> open channel --to clyde', ''],
  ['  handshake', 'ok'],
  ['  encryption', 'casual'],
  ['  latency', 'one coffee'],
  ['  status', 'accepting quests'],
];

export function HoloContact() {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? LINES.length + 1 : 0));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (shown > LINES.length) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 520 : 170);
    return () => window.clearTimeout(t);
  }, [shown]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${site.email}`;
    }
  };

  const gh = site.links.find((l) => /github/i.test(l.label));

  return (
    <div className="hcontact">
      <ol className="hcontact__log mono" aria-hidden="true">
        {LINES.slice(0, shown).map(([k, v]) => (
          <li key={k}>
            <span>{k}</span>
            {v && (
              <>
                <span className="hcontact__dots" />
                <b>{v}</b>
              </>
            )}
          </li>
        ))}
        {shown <= LINES.length && (
          <li>
            <span className="caret" />
          </li>
        )}
      </ol>
      <div className={`hcontact__main ${shown > LINES.length ? 'is-on' : ''}`}>
        <p className="hcontact__k mono">channel open. say hi:</p>
        <a className="hcontact__email" href={`mailto:${site.email}`}>
          {site.email}
        </a>
        <div className="hcontact__actions">
          <button type="button" className="rbtn hcontact__cta" onClick={copy}>
            {copied ? 'copied [ok]' : 'copy address'}
          </button>
          <a className="rbtn" href={`mailto:${site.email}`}>
            write mail
          </a>
          {gh && (
            <a className="rbtn" href={gh.href} target="_blank" rel="noreferrer">
              github -&gt;
            </a>
          )}
        </div>
        <p className="hcontact__foot mono">
          {site.location} · replies faster than unity compiles
        </p>
        <span className="sr-only" aria-live="polite">
          {copied ? 'Email address copied' : ''}
        </span>
      </div>
    </div>
  );
}
