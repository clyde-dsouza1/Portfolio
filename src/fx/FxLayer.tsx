import { useEffect, useRef } from 'react';
import { FRAME, prefersReducedMotion, requestFlash, sleep } from '../lib/motion';
import { installFx, type BurstOptions, type CutOptions } from './fx';
import { runWipe } from './wipe';
import './fx.css';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Glyphs along each ray, from the click point outward. */
const RAY = ['.', ':', '+', '*', '#'];

/** ASCII speed lines: rays of glyphs radiating from a point, leaving a clear centre. */
function makeBurst(x: number, y: number, { count = 28 }: BurstOptions) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'fx-burst');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.style.transformOrigin = `${x}px ${y}px`;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
    const r0 = 60 + Math.random() * 60;
    const step = (R * (0.5 + Math.random() * 0.4) - r0) / RAY.length;
    RAY.forEach((ch, j) => {
      const r = r0 + step * j;
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', (x + Math.cos(a) * r).toFixed(1));
      t.setAttribute('y', (y + Math.sin(a) * r).toFixed(1));
      t.setAttribute('font-size', String(16 + j * 5));
      t.textContent = ch;
      svg.appendChild(t);
    });
  }
  return svg;
}

export function FxLayer() {
  const impactRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLCanvasElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cutting = false;

    // Reduced motion: a plain dark fade hides the jump (no inversion, no movement).
    const fade = async (during?: () => void | Promise<void>) => {
      const el = fadeRef.current;
      if (!el) return void (await during?.());
      el.classList.add('is-on');
      await sleep(160);
      await during?.();
      el.classList.remove('is-on');
      await sleep(160);
    };

    const cut = async ({ title, chapter = '', frames = 2, during }: CutOptions) => {
      const canvas = wipeRef.current;
      if (cutting) return void (await during?.());
      if (prefersReducedMotion()) {
        cutting = true;
        try {
          await fade(during);
        } finally {
          cutting = false;
        }
        return;
      }
      // A wipe is two luminance flips (flood + drain): it needs two flash tokens.
      if (!canvas || !requestFlash() || !requestFlash()) return void (await during?.());
      cutting = true;
      try {
        await runWipe(canvas, {
          title,
          chapter: chapter ? `C:\\> ${chapter}` : 'C:\\>',
          holdFrames: frames,
          during,
        });
      } finally {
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
      <canvas className="fx-wipe" ref={wipeRef} />
      <div className="fx-fade" ref={fadeRef} />
    </div>
  );
}
