import { useEffect, useRef } from 'react';
import { FRAME, nextPaint, prefersReducedMotion, requestFlash, sleep } from '../lib/motion';
import { installFx, type BurstOptions, type CutOptions } from './fx';
import './fx.css';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Speed lines: thin wedges radiating from a point, leaving a clear centre. */
function makeBurst(x: number, y: number, { color = 'ink', count = 44 }: BurstOptions) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 40;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `fx-burst fx-burst--${color}`);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.style.transformOrigin = `${x}px ${y}px`;
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
    const r0 = 70 + Math.random() * 120;
    const spread = 0.008 + Math.random() * 0.02;
    const r1 = R * (0.75 + Math.random() * 0.25);
    const p0 = [x + Math.cos(a) * r0, y + Math.sin(a) * r0];
    const p1 = [x + Math.cos(a - spread) * r1, y + Math.sin(a - spread) * r1];
    const p2 = [x + Math.cos(a + spread) * r1, y + Math.sin(a + spread) * r1];
    d += `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}L${p1[0].toFixed(1)} ${p1[1].toFixed(1)}L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}Z`;
  }
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  return svg;
}

export function FxLayer() {
  const impactRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const cjkRef = useRef<HTMLSpanElement>(null);
  const chapterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cutting = false;

    const cut = async ({ title, cjk = '', chapter = '', variant = 'crimson', frames = 2, during }: CutOptions) => {
      const card = cardRef.current;
      if (!card || cutting || !requestFlash()) {
        await during?.();
        return;
      }
      cutting = true;
      try {
        titleRef.current!.textContent = title;
        cjkRef.current!.textContent = cjk;
        chapterRef.current!.textContent = chapter;
        card.dataset.variant = variant;
        card.classList.add('is-on');
        if (during) {
          await nextPaint();
          await during();
          await nextPaint();
        }
        await sleep(frames * FRAME);
      } finally {
        card.classList.remove('is-on');
        cutting = false;
      }
    };

    const impact = async () => {
      const el = impactRef.current;
      if (!el || !requestFlash()) return;
      el.classList.add('is-on');
      await sleep(2 * FRAME);
      el.classList.remove('is-on');
    };

    const burst = (x: number, y: number, o: BurstOptions = {}) => {
      if (prefersReducedMotion() || !burstRef.current) return;
      const svg = makeBurst(x, y, o);
      burstRef.current.appendChild(svg);
      window.setTimeout(() => svg.remove(), 420);
    };

    installFx({ cut, impact, burst });
  }, []);

  return (
    <div className="fx" aria-hidden="true">
      <div className="fx-burst-host" ref={burstRef} />
      <div className="fx-impact" ref={impactRef} />
      <div className="fx-card" ref={cardRef}>
        <span className="fx-card__chapter" ref={chapterRef} />
        <span className="fx-card__title" ref={titleRef} />
        <span className="fx-card__cjk" ref={cjkRef} />
      </div>
    </div>
  );
}
