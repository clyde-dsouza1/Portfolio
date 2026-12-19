import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { HandController, signaturePose } from './animator';
import { handBus } from './bus';
import { GESTURES, REST_POSE } from './gestures';
import { BASE_BLEND, renderAscii } from './render';
import { buildScene, createScene } from './skeleton';
import type { GestureId } from './types';
import './hand.css';

type Props = {
  className?: string;
  /** Fixed grid width in characters. Omit to pick from the container width. */
  cols?: number;
  /** Fixed grid height in characters. Defaults to cols * 0.75. */
  rows?: number;
  /** Figure/ground inversion (black glyph field, hand carved out). Also toggled by handBus.invert(). */
  inverted?: boolean;
};

/** Never flip figure/ground more often than this (≤ 3 inversions per second). */
const MIN_FLIP_GAP_MS = 340;

const FILE = 'hand2.txt';

/** Plain-language descriptions for the accessible label. */
const DESCRIBE: Record<GestureId, string> = {
  idle: 'resting, fingers gently relaxed',
  wave: 'waving hello',
  point: 'pointing',
  count: 'counting on its fingers',
  peace: 'making a peace sign',
  thumbsUp: 'giving a thumbs up',
  ok: 'making an OK sign',
  beckon: 'beckoning you closer',
  callMe: 'making a call-me sign',
  fingerDrum: 'drumming its fingers',
  fist: 'making a fist',
  steeple: 'steepling its fingers',
  snap: 'snapping its fingers',
};

function autoCols(width: number): number {
  if (width < 360) return 48;
  if (width < 480) return 56;
  if (width < 640) return 64;
  return 72;
}

function titleLine(cols: number): string {
  const mid = `[ ${FILE} ]`;
  const left = Math.max(1, Math.floor((cols - mid.length) / 2));
  const right = Math.max(1, cols - left - mid.length);
  return '─'.repeat(left) + mid + '─'.repeat(right);
}

function statusLine(cols: number, label: string): string {
  const s = `-UUU:**-  F1  ${FILE}   [${label}]   L42`;
  return s.length >= cols ? s.slice(0, cols) : s + ' '.repeat(cols - s.length);
}

/** Measure the monospace cell (width ratio to font-size) of the given element's font. */
function measureCell(el: HTMLElement): number {
  const probe = document.createElement('span');
  probe.textContent = 'M'.repeat(20);
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:100px;line-height:1;';
  el.appendChild(probe);
  const w = probe.getBoundingClientRect().width / 20;
  el.removeChild(probe);
  return w > 0 ? w / 100 : 0.6;
}

export function AsciiHand(props: Props) {
  const { className, cols: colsProp, rows: rowsProp, inverted: invertedProp } = props;
  const invertBaseRef = useRef<boolean>(invertedProp ?? handBus.inverted);
  const applyInvertRef = useRef<(() => void) | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const [gesture, setGesture] = useState<GestureId>('idle');
  const [grid, setGrid] = useState(() => {
    const c = colsProp ?? 72;
    return { cols: c, rows: rowsProp ?? Math.round(c * 0.75), fontPx: 0, aspect: 2 };
  });
  const gridRef = useRef(grid);
  const redrawRef = useRef<(() => void) | null>(null);
  gridRef.current = grid;

  /* ---- sizing: pick cols from width, scale the font so the grid fills it ---- */
  useEffect(() => {
    const root = rootRef.current;
    const pre = preRef.current;
    if (!root || !pre) return;
    let ratio = measureCell(pre);
    const fit = () => {
      const width = root.clientWidth;
      if (width <= 0) return;
      const cols = colsProp ?? autoCols(width);
      const rows = rowsProp ?? Math.round(cols * 0.75);
      const fontPx = Math.max(6, Math.floor((width / (cols * ratio)) * 100) / 100);
      const aspect = 1 / ratio; // line-height 1 → cell height = font-size
      setGrid((g) =>
        g.cols === cols && g.rows === rows && Math.abs(g.fontPx - fontPx) < 0.01 && Math.abs(g.aspect - aspect) < 0.001
          ? g
          : { cols, rows, fontPx, aspect },
      );
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    // web fonts may land after first measure
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (cancelled) return;
      ratio = measureCell(pre);
      fit();
    });
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [colsProp, rowsProp]);

  /* ---- animation loop ---- */
  useEffect(() => {
    const root = rootRef.current;
    const pre = preRef.current;
    if (!root || !pre) return;

    const scene = createScene();
    const ctrl = new HandController();
    ctrl.onChange = (id) => setGesture(id);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches;
    let staticId: GestureId = 'idle';

    /* figure/ground: displayed = base (prop / bus) XOR the mid-morph pulse, rate limited */
    let shownInv = false;
    let lastFlip = -1e9;
    const setInv = (on: boolean, force: boolean) => {
      if (on === shownInv) return;
      const now = performance.now();
      if (!force && now - lastFlip < MIN_FLIP_GAP_MS) return;
      shownInv = on;
      lastFlip = now;
      root.dataset.inv = on ? '1' : '0';
    };
    setInv(invertBaseRef.current, true);
    root.dataset.inv = shownInv ? '1' : '0';

    type DrawFrame = { pose: typeof REST_POSE; scale: number; ox: number; oy: number; sx: number; sy: number; blend: number; pulse: boolean };
    const STILL: DrawFrame = { pose: REST_POSE, scale: 1, ox: 0, oy: 0, sx: 1, sy: 1, blend: BASE_BLEND, pulse: false };
    const draw = (f: DrawFrame = STILL) => {
      const g = gridRef.current;
      buildScene(f.pose, scene, f);
      setInv(invertBaseRef.current !== (f.pulse && !reduced), false);
      pre.textContent = renderAscii(scene, g.cols, g.rows, { cellAspect: g.aspect, blend: f.blend, invert: shownInv });
    };
    const drawStatic = () => draw(staticId === 'idle' ? STILL : { ...STILL, pose: signaturePose(staticId) });
    let lastFrame: DrawFrame | null = null;
    applyInvertRef.current = () => {
      setInv(invertBaseRef.current, true);
      if (reduced || !raf) {
        if (reduced) drawStatic();
        else draw(lastFrame ?? STILL);
      }
    };
    const unsubInv = handBus.subscribeInvert((on) => {
      invertBaseRef.current = on;
      applyInvertRef.current?.();
    });

    let raf = 0;
    let last = 0;
    let visible = true;
    let onScreen = true;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const fr = ctrl.update(dt);
      lastFrame = fr;
      draw(fr);
    };
    const sync = () => {
      const run = visible && onScreen && !reduced;
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (reduced) drawStatic();
    };

    const onVis = () => {
      visible = document.visibilityState !== 'hidden';
      sync();
    };
    document.addEventListener('visibilitychange', onVis);
    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      sync();
    });
    io.observe(root);
    const onMq = () => {
      reduced = mq.matches;
      sync();
    };
    mq.addEventListener('change', onMq);

    const unsub = handBus.subscribe((id) => {
      if (reduced) {
        staticId = id;
        setGesture(id);
        drawStatic();
      } else {
        ctrl.play(id);
      }
    });

    redrawRef.current = () => {
      if (reduced) drawStatic();
      else if (!raf) {
        draw(lastFrame ?? STILL);
      }
    };

    // first paint immediately (also covers reduced motion)
    draw();
    sync();

    return () => {
      redrawRef.current = null;
      applyInvertRef.current = null;
      unsubInv();
      unsub();
      io.disconnect();
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVis);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  }, []);

  // the `inverted` prop drives the base figure/ground state
  useEffect(() => {
    if (invertedProp === undefined) return;
    invertBaseRef.current = invertedProp;
    applyInvertRef.current?.();
  }, [invertedProp]);

  // repaint at the new size when the grid changes while paused / reduced
  useEffect(() => {
    redrawRef.current?.();
  }, [grid]);

  const label = GESTURES[gesture]?.label ?? 'IDLE';
  const style = grid.fontPx ? ({ ['--ahand-fs' as string]: `${grid.fontPx}px` } as CSSProperties) : undefined;

  return (
    <div
      ref={rootRef}
      className={className ? `ahand ${className}` : 'ahand'}
      role="img"
      aria-label={`ASCII-art hand, ${DESCRIBE[gesture] ?? 'gesturing'}`}
      style={style}
    >
      <div className="ahand__bar" aria-hidden="true">
        {titleLine(grid.cols)}
      </div>
      <div className="ahand__screen">
        <pre ref={preRef} className="ahand__art" aria-hidden="true" />
        <span className="ahand__cursor" aria-hidden="true" />
      </div>
      <div className="ahand__status" aria-hidden="true">
        {statusLine(grid.cols, label)}
      </div>
    </div>
  );
}
