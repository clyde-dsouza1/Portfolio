import { useEffect, useRef, type RefObject } from 'react';
import { handBus, type PalmAnchor, type Point } from '../hand/bus';
import { useReducedMotion } from '../lib/motion';
import { readAnchor, type BeamEdge } from './layout';

/* ------------------------------------------------------------------
   Projection beam: a soft cone of pale light from the palm (or one per
   fingertip) to the hologram, with ASCII motes drifting up it and a
   glow pooled in the palm. Reads handBus.anchor() every frame so the
   beam stays glued to the hand while it breathes.
   ------------------------------------------------------------------ */

type Props = {
  /** true while a hologram is shown and not collapsing */
  on: boolean;
  edge: BeamEdge | null;
  panelRef: RefObject<HTMLElement | null>;
  handRef: RefObject<HTMLElement | null>;
};

type Mote = { t: number; s: number; v: number; ch: string; beam: number; a: number };
const MOTE_CH = '.:°o+*0';
const RGB = '190, 236, 255';

/** Landing segment on the panel for an edge. */
function landing(r: DOMRect, edge: BeamEdge, from: Point): [Point, Point] {
  const inset = 10;
  switch (edge) {
    case 'left':
      return [
        { x: r.left, y: r.top + inset },
        { x: r.left, y: r.bottom - inset },
      ];
    case 'right':
      return [
        { x: r.right, y: r.top + inset },
        { x: r.right, y: r.bottom - inset },
      ];
    default: {
      // bottom: a band under the panel centred over the palm, not the full width
      const half = Math.min(r.width * 0.42, 420);
      const cx = Math.min(r.right - half, Math.max(r.left + half, from.x));
      return [
        { x: cx - half, y: r.bottom },
        { x: cx + half, y: r.bottom },
      ];
    }
  }
}

export function Beam({ on, edge, panelRef, handRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const live = useRef({ on, edge });
  live.current = { on, edge };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cleared = false;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      cleared = false;
    };
    resize();
    window.addEventListener('resize', resize);

    const font = getComputedStyle(document.documentElement).getPropertyValue('--f-mono') || 'monospace';
    let level = 0;
    let raf = 0;
    let last = 0;
    let motes: Mote[] = [];
    const spawn = (beams: number): Mote => ({
      t: 0,
      s: Math.random() * 2 - 1,
      v: 0.25 + Math.random() * 0.55,
      ch: MOTE_CH[(Math.random() * MOTE_CH.length) | 0],
      beam: (Math.random() * beams) | 0,
      a: 0.35 + Math.random() * 0.5,
    });

    const cone = (p: Point, pw: number, a: Point, b: Point, alpha: number, flick: number, beamIdx: number, beams: number) => {
      // perpendicular at the palm
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const dx = mx - p.x;
      const dy = my - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const p0 = { x: p.x + nx * pw, y: p.y + ny * pw };
      const p1 = { x: p.x - nx * pw, y: p.y - ny * pw };
      // order the far points so the quad doesn't self-intersect
      const cross = (a.x - p.x) * ny - (a.y - p.y) * -nx;
      const [fa, fb] = cross > 0 ? [b, a] : [a, b];

      const grad = ctx.createLinearGradient(p.x, p.y, mx, my);
      grad.addColorStop(0, `rgba(${RGB}, ${0.26 * alpha * flick})`);
      grad.addColorStop(0.55, `rgba(${RGB}, ${0.09 * alpha * flick})`);
      grad.addColorStop(1, `rgba(${RGB}, ${0.05 * alpha * flick})`);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(fa.x, fa.y);
      ctx.lineTo(fb.x, fb.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // edge rays
      ctx.strokeStyle = `rgba(${RGB}, ${0.22 * alpha * flick})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(fa.x, fa.y);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(fb.x, fb.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // landing line glow
      ctx.strokeStyle = `rgba(${RGB}, ${0.5 * alpha * flick})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      if (reduced) return;
      // motes travel palm → panel, spreading with the cone
      ctx.font = `600 ${11}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const m of motes) {
        if (m.beam % beams !== beamIdx) continue;
        const sx = p.x + (mx - p.x) * m.t;
        const sy = p.y + (my - p.y) * m.t;
        const spread = pw + (Math.hypot(b.x - a.x, b.y - a.y) / 2 - pw) * m.t;
        const x = sx + nx * spread * m.s * 0.9;
        const y = sy + ny * spread * m.s * 0.9;
        const fade = Math.sin(Math.PI * Math.min(1, m.t));
        ctx.fillStyle = `rgba(${RGB}, ${m.a * fade * alpha})`;
        ctx.fillText(m.ch, x, y);
      }
    };

    const palmGlow = (p: Point, r: number, alpha: number) => {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(${RGB}, ${0.35 * alpha})`);
      g.addColorStop(0.4, `rgba(${RGB}, ${0.12 * alpha})`);
      g.addColorStop(1, `rgba(${RGB}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const { on: isOn, edge: ed } = live.current;
      const target = isOn && ed ? 1 : 0;
      level += (target - level) * Math.min(1, dt * (target ? 5 : 12));
      if (reduced) level = target;
      const panel = panelRef.current;
      if (level < 0.01 || !panel || !ed) {
        motes = [];
        if (!cleared) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          cleared = true;
        }
        return;
      }
      cleared = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const hand = handRef.current?.getBoundingClientRect() ?? null;
      const anchor: PalmAnchor | null = readAnchor(handBus.anchor(), hand);
      if (!anchor) return;
      const openK = anchor.open > 0 ? Math.max(0.35, anchor.open) : 1;
      const alpha = level * openK;
      // gentle flicker: slow sine + small noise, never a strobe
      const flick = reduced ? 1 : 0.86 + 0.1 * Math.sin(now / 370) + 0.04 * Math.sin(now / 53);

      const r = panel.getBoundingClientRect();
      if (ed === 'tips') {
        const cols = [...panel.querySelectorAll<HTMLElement>('[data-tip-col]')];
        const tips = (anchor.tips.length >= cols.length ? anchor.tips : readAnchor(null, hand)!.tips)
          .slice(0, cols.length)
          .sort((p, q) => p.x - q.x);
        const rects = cols.map((c) => c.getBoundingClientRect()).sort((p, q) => p.left - q.left);
        rects.forEach((cr, i) => {
          const tip = tips[i];
          if (!tip) return;
          const a = { x: cr.left + 8, y: cr.bottom };
          const b = { x: cr.right - 8, y: cr.bottom };
          cone(tip, 4, a, b, alpha, flick, i, rects.length);
          palmGlow(tip, 22, alpha);
        });
        updateMotes(dt, rects.length);
      } else {
        const p = { x: anchor.x, y: anchor.y };
        const [a, b] = landing(r, ed, p);
        cone(p, Math.max(10, anchor.size * 0.22), a, b, alpha, flick, 0, 1);
        palmGlow(p, Math.max(60, anchor.size * 0.9), alpha);
        updateMotes(dt, 1);
      }
    };

    const updateMotes = (dt: number, beams: number) => {
      if (reduced) return;
      const want = 26 * beams;
      while (motes.length < want) {
        const m = spawn(beams);
        m.t = Math.random();
        motes.push(m);
      }
      for (const m of motes) {
        m.t += m.v * dt;
        if (m.t >= 1) Object.assign(m, spawn(beams));
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [panelRef, handRef, reduced]);

  return <canvas ref={canvasRef} className="beam" aria-hidden="true" />;
}
