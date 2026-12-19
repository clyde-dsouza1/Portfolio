import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react';
import { getProject, projects, tierInfo, type Project, type Tier } from '../data/projects';
import { prefersReducedMotion } from '../lib/motion';
import { useMaterialize } from './materialize';

/* ------------------------------------------------------------------
   WORKS — a ring of project cards spinning above the cupped palm.
   Build: the ring starts as a flat disc in the palm, cards appear as
   wireframes, the ring rises and spins in, then each card fills.
   ←/→, drag or wheel rotates; the front card opens a detail view that
   unfolds inside the hologram (deep link: /work/:slug).
   ------------------------------------------------------------------ */

export const TIER_MARK: Record<Tier, string> = {
  exotic: '<@>',
  legendary: '{*}',
  rare: '(+)',
  common: '(.)',
};

const N = projects.length;
const mod = (v: number, n: number) => ((v % n) + n) % n;

type Props = {
  slug: string | null;
  onSelect: (slug: string | null) => void;
};

export function HoloWorks({ slug, onSelect }: Props) {
  const project = getProject(slug ?? undefined) ?? null;
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const initial = Math.max(0, projects.findIndex((p) => p.slug === slug));
  const target = useRef(initial);
  const rot = useRef(prefersReducedMotion() ? initial : initial - N * 0.75);
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null);
  const [front, setFront] = useState(initial);
  const [cardW, setCardW] = useState(220);
  const frontRef = useRef(front);

  // card size from the hologram's box (the ring floats in a short band above the palm)
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      const h = e.contentRect.height;
      setCardW(Math.round(Math.max(150, Math.min(260, w * 0.25, (h - 70) / 1.32))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // spring the ring toward its target; write transforms directly (no re-render per frame).
  // The ring is drawn as an orbit seen from slightly above: the front card faces you, the
  // neighbours swing out and back only a little (so they stay readable), the far ones fade.
  useEffect(() => {
    let raf = 0;
    let vel = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (!drag.current) {
        if (prefersReducedMotion()) {
          rot.current = target.current;
          vel = 0;
        } else {
          const k = 60;
          const d = 13;
          vel += ((target.current - rot.current) * k - vel * d) * dt;
          rot.current += vel * dt;
        }
      }
      const r = rot.current;
      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const o = mod(i - r + N / 2, N) - N / 2; // signed slot offset, 0 = front
        const ao = Math.abs(o);
        const sg = Math.sign(o);
        const x = sg * cardW * (0.9 * Math.min(ao, 1) + 0.5 * Math.max(0, Math.min(ao, 2) - 1) - 0.25 * Math.max(0, ao - 2));
        const y = -cardW * 0.07 * Math.min(ao, 2.5);
        const z = -cardW * 0.55 * ao;
        const ry = -sg * Math.min(34, ao * 24);
        const sc = 1 - Math.min(ao, 2.5) * 0.1;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.opacity = String(Math.max(0, Math.min(1, ao <= 1 ? 1 - ao * 0.1 : 0.9 - (ao - 1) * 0.62)));
        el.style.filter = ao > 1.2 ? `blur(${Math.min(2, (ao - 1.2) * 1.6).toFixed(2)}px)` : '';
        el.style.zIndex = String(100 - Math.round(ao * 10));
        el.style.visibility = ao > 2.9 ? 'hidden' : '';
        el.style.setProperty('--front', String(Math.max(0, 1 - ao) ** 2));
      });
      const f = mod(Math.round(r), N);
      if (f !== frontRef.current) {
        frontRef.current = f;
        setFront(f);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cardW]);

  // keyboard: ←/→ rotate, Enter opens the front card (when focus isn't on a control)
  useEffect(() => {
    if (project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        target.current = Math.round(target.current) - 1;
        e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        target.current = Math.round(target.current) + 1;
        e.preventDefault();
      } else if (e.key === 'Enter') {
        const a = document.activeElement;
        if (a && (a.tagName === 'BUTTON' || a.tagName === 'A')) return;
        onSelect(projects[frontRef.current].slug);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onSelect]);

  const goTo = (i: number) => {
    // shortest way round
    const cur = target.current;
    const delta = mod(i - mod(cur, N) + N / 2, N) - N / 2;
    target.current = Math.round(cur + delta);
  };

  const onDown = (e: RPointerEvent) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, start: rot.current, moved: false };
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4 && !d.moved) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.moved) rot.current = d.start - dx / (cardW * 1.1);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) target.current = Math.round(rot.current);
  };
  const onWheel = (e: RWheelEvent) => {
    if (Math.abs(e.deltaY) + Math.abs(e.deltaX) < 8) return;
    target.current = Math.round(target.current) + (e.deltaY + e.deltaX > 0 ? 1 : -1);
  };

  const fp = projects[front];

  return (
    <div className={`hworks ${project ? 'has-detail' : ''}`} ref={rootRef} style={{ '--cw': `${cardW}px` } as CSSProperties}>
      <div className="hworks__stage" aria-hidden={project ? true : undefined}>
        <p className="hworks__hint mono" aria-hidden="true">
          <span>works.exe</span> <span>&lt;- -&gt; drag · enter opens</span>
        </p>
        <div
          className="hworks__viewport"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
        >
          <div className="hworks__ring">
            {projects.map((p, i) => (
              <button
                key={p.slug}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                type="button"
                className={`wcard wcard--${p.tier} ${i === front ? 'is-front' : ''}`}
                style={{ '--i': i } as CSSProperties}
                tabIndex={project ? -1 : 0}
                aria-label={`${p.title}. ${tierInfo[p.tier].label}. ${p.oneLiner}`}
                onFocus={() => goTo(i)}
                onClick={(e) => {
                  if (drag.current?.moved) return;
                  if (i === frontRef.current) onSelect(p.slug);
                  else {
                    goTo(i);
                    (e.currentTarget as HTMLElement).focus();
                  }
                }}
              >
                <span className="wcard__wire" aria-hidden="true" />
                <span className="wcard__glyph" aria-hidden="true">
                  ({p.title.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()})
                </span>
                <span className="wcard__tier mono">
                  {TIER_MARK[p.tier]} {tierInfo[p.tier].label}
                </span>
                <span className="wcard__title">{p.title}</span>
                <span className="wcard__kind mono">{p.kind}</span>
                <span className="wcard__line">{p.oneLiner}</span>
                <span className="wcard__open mono" aria-hidden="true">
                  ( open )
                </span>
              </button>
            ))}
          </div>
          <div className="hworks__disc" aria-hidden="true" />
        </div>
        <div className="hworks__caption" aria-live="polite">
          <span className="mono hworks__count">
            {String(front + 1).padStart(2, '0')} / {String(N).padStart(2, '0')}
          </span>
          <span className="hworks__roast">“{fp.roast}”</span>
          <span className="hworks__nav">
            <button type="button" className="rbtn" onClick={() => (target.current = Math.round(target.current) - 1)} aria-label="Previous project">
              &lt;
            </button>
            <button type="button" className="rbtn" onClick={() => (target.current = Math.round(target.current) + 1)} aria-label="Next project">
              &gt;
            </button>
          </span>
        </div>
      </div>
      {project && <WorkDetail key={project.slug} project={project} onBack={() => onSelect(null)} />}
    </div>
  );
}

function WorkDetail({ project: p, onBack }: { project: Project; onBack: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleRef = useMaterialize<HTMLSpanElement>(p.title, { order: 'center', duration: 560, delay: 260, band: 0.35 });
  useEffect(() => {
    const t = window.setTimeout(() => ref.current?.focus({ preventScroll: true }), 80);
    document.title = `${p.title} — ${p.tagline}`;
    return () => window.clearTimeout(t);
  }, [p]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <article className="wdetail" ref={ref} tabIndex={-1} aria-labelledby="wdetail-title">
      <div className="wdetail__top">
        <button type="button" className="rbtn" onClick={onBack}>
          &lt;- all works
        </button>
        <span className={`wdetail__tier mono wcard--${p.tier}`}>
          {TIER_MARK[p.tier]} {tierInfo[p.tier].label} · {tierInfo[p.tier].note}
        </span>
      </div>
      <div className="wdetail__grid">
        <div className="wdetail__lead">
          <span className="wdetail__glyph" aria-hidden="true">
            ({p.title.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()})
          </span>
          <h3 id="wdetail-title" className="wdetail__title">
            <span className="sr-only">{p.title}</span>
            <span ref={titleRef} aria-hidden="true" />
          </h3>
          <p className="wdetail__tagline">{p.tagline}</p>
          <p className="wdetail__kind mono">{p.kind}</p>
          <p className="wdetail__roast">“{p.roast}”</p>
          <ul className="wdetail__tags">
            {p.tags.map((t) => (
              <li key={t} className="mono">
                {t}
              </li>
            ))}
          </ul>
          {p.links.length > 0 && (
            <div className="wdetail__links">
              {p.links.map((l) => (
                <a key={l.href} className="rbtn" href={l.href} target="_blank" rel="noreferrer">
                  {l.label} -&gt;
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="wdetail__info">
          <section>
            <h4 className="wdetail__h mono">overview</h4>
            {p.overview.map((para, i) => (
              <p key={i} className="wdetail__p">
                {para}
              </p>
            ))}
          </section>
          <section>
            <h4 className="wdetail__h mono">spec sheet</h4>
            <dl className="wdetail__specs mono">
              {p.specs.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h4 className="wdetail__h mono">highlights</h4>
            <ul className="wdetail__hl">
              {p.highlights.map((h) => (
                <li key={h.label}>
                  <b className="mono">{h.label}</b>
                  <span>{h.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </article>
  );
}
