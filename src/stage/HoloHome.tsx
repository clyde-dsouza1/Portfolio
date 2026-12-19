import { useMemo, type CSSProperties } from 'react';
import { site } from '../data/site';
import type { StageSection } from '../hand/bus';
import { SplashText } from '../type/SplashText';
import { roundText, roundWidth } from '../type/roundFont';
import { useMaterialize } from './materialize';

/**
 * HOME — the title card the hand presents to its left.
 * Build: the name rains in as glyph noise that resolves right→left (the beam pushes
 * outward from the palm), then the role types, then the blurb lines scan up.
 */
export function HoloHome({ onGo }: { onGo: (s: StageSection) => void }) {
  const art = useMemo(() => site.nameRows.map((r) => roundText(r)), []);
  const cols = Math.max(...art.map(roundWidth));
  const text = art.map((rows) => rows.join('\n')).join('\n\n');
  const nameRef = useMaterialize<HTMLPreElement>(text, { order: 'rtl', duration: 1100, delay: 120, band: 0.22 });
  const roleRef = useMaterialize<HTMLSpanElement>(site.role, { order: 'ltr', duration: 520, delay: 950, band: 0.3 });

  return (
    <div className="hhome">
      <h1 className="sr-only">
        {site.name}, {site.role}
      </h1>
      <p className="hhome__kicker mono" aria-hidden="true">
        <span>hello.txt</span>
        <span>// you found a person</span>
      </p>
      <div className="hhome__name" style={{ '--cols': cols } as CSSProperties} aria-hidden="true">
        <pre ref={nameRef} className="hhome__art" />
        <pre className="hhome__art hhome__art--ghost">{text}</pre>
      </div>
      <p className="hhome__role mono" aria-hidden="true">
        <span className="hhome__prompt">&gt;</span> <span ref={roleRef} />
        <span className="caret" />
      </p>
      <p className="hhome__blurb">{site.blurb}</p>
      <div className="hhome__row">
        <SplashText className="hhome__splash" />
      </div>
      <div className="hhome__cta">
        <button type="button" className="rbtn" onClick={() => onGo('works')}>
          see the works
        </button>
        <button type="button" className="rbtn" onClick={() => onGo('contact')}>
          summon me
        </button>
        <span className="hhome__loc mono">{site.location}</span>
      </div>
    </div>
  );
}
