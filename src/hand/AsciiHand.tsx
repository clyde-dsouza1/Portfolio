import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { HandController } from './animator';
import { handBus, type HandDriver, type PalmAnchor } from './bus';
import { REST_POSE } from './gestures';
import { GLYPHS, TONES, TUNE, cellsToText, debugBuffers, renderAscii, renderCells, type Cells, type View } from './render';
import { buildScene, createScene } from './skeleton';
import './hand.css';

type Props = {
  className?: string;
  /** Fixed grid width in characters. Omit to derive it from the container and fontSize. */
  cols?: number;
  /** Fixed grid height in characters (chrome mode). Defaults to cols * 0.75. */
  rows?: number;
  /** Figure/ground inversion (light glyph field, hand carved out). Also toggled by handBus.invert(). */
  inverted?: boolean;
  /**
   * true (default): the DOS window (title bar, status bar, own black background, height from cols).
   * false: bare, transparent, fills its container (give the container a size).
   */
  chrome?: boolean;
  /** Glyph size in px when cols is not fixed. Default 14. */
  fontSize?: number;
  /**
   * Bare mode only: how far the drawing may spill outside the container, as a fraction of the
   * container width on each side (and half that above). The hand swings when it points; the
   * spill keeps it from being clipped. Default 0.3. The spill area ignores the pointer.
   */
  bleed?: number;
};

const FILE = 'hand2.txt';
/** Line height of a cell, relative to the font size. */
const LINE = 1.16;
/** World units the container height covers (palm height = 1), and minimum world width. */
const VIEW_H = 2.62;
const VIEW_W = 1.9;
/** World y at the bottom edge of the view: the forearm enters from below it. */
const VIEW_BOTTOM = -0.3;
const VIEW_CX = 0.02;

/** Brightest → dimmest greys (tone TONES … 1). Highlights are pure white on black. */
const HI = 0xff, LO = 0x4c;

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

/** Font family for the glyphs: --f-hand, then --f-mono, then monospace. */
function readFont(el: HTMLElement): string {
  const cs = getComputedStyle(el);
  const hand = cs.getPropertyValue('--f-hand').trim();
  const mono = cs.getPropertyValue('--f-mono').trim();
  return hand || mono || 'monospace';
}

/**
 * Variable-font axes for the glyphs. Canvas text has no API for them, but Chrome/Edge/Safari
 * apply the canvas ELEMENT's computed font-variation-settings while it is in the document.
 * Recursive with MONO 1 + CASL 1 is the soft, rounded monospace the brief asks for.
 */
function readAxes(el: HTMLElement): string {
  const cs = getComputedStyle(el);
  return cs.getPropertyValue('--mono-casual').trim() || "'MONO' 1, 'CASL' 1";
}

type Atlas = {
  canvas: HTMLCanvasElement;
  /** char code -> column (-1 = not in atlas) */
  col: Int16Array;
  sw: number;
  sh: number;
  /** sprite padding (device px) around the cell, for the glow */
  pad: number;
};

function toneColor(k: number, inverted: boolean): string {
  // k: 1..TONES
  const u = (k - 1) / (TONES - 1);
  const g = inverted ? Math.round(0x8a - u * 0x7a) : Math.round(LO + (HI - LO) * Math.pow(u, 1.1));
  return `rgb(${g},${g},${g})`;
}

function buildAtlas(font: string, axes: string, fs: number, cw: number, ch: number, dpr: number, inverted: boolean): Atlas {
  const glyphs = Array.from(GLYPHS);
  const pad = Math.ceil(fs * 0.75 * dpr);
  const sw = Math.ceil(cw * dpr) + pad * 2;
  const sh = Math.ceil(ch * dpr) + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = sw * glyphs.length;
  canvas.height = sh * TONES;
  // attached (invisibly) while drawing so the variation axes apply
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:fixed;left:-99999px;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;font-variation-settings:${axes}`;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${fs * dpr}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const col = new Int16Array(65536).fill(-1);
  for (let t = 1; t <= TONES; t++) {
    const u = (t - 1) / (TONES - 1);
    // brighter tones are drawn heavier and a touch larger: the lit core reads as solid volume,
    // the falloff stays light and airy
    const wght = inverted ? 500 : Math.round(380 + 420 * u);
    const size = fs * (1 + 0.1 * u) * dpr;
    ctx.font = `${wght} ${size}px ${font}`;
    ctx.fillStyle = toneColor(t, inverted);
    const glow = !inverted && t >= TONES - 2;
    ctx.shadowColor = glow ? `rgba(255,255,255,${t === TONES ? 0.7 : t === TONES - 1 ? 0.42 : 0.22})` : 'transparent';
    ctx.shadowBlur = glow ? fs * (t === TONES ? 0.6 : 0.4) * dpr : 0;
    for (let i = 0; i < glyphs.length; i++) {
      col[glyphs[i].charCodeAt(0)] = i;
      ctx.fillText(glyphs[i], i * sw + sw / 2, (t - 1) * sh + sh / 2 + fs * 0.04 * dpr);
    }
  }
  canvas.remove();
  return { canvas, col, sw, sh, pad };
}

type Layout = {
  cols: number;
  rows: number;
  fs: number;
  cw: number; // cell width, css px
  ch: number; // cell height, css px
  w: number; // canvas css size
  h: number;
  offX: number; // grid offset inside the canvas, css px
  offY: number;
  wpp: number; // world units per css px
  yBottom: number; // world y at the canvas bottom edge
  font: string;
};

export function AsciiHand(props: Props) {
  const { className, cols: colsProp, rows: rowsProp, inverted: invertedProp, chrome = true, fontSize = 14, bleed = 0.3 } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [label, setLabel] = useState('IDLE');
  const [barCols, setBarCols] = useState(colsProp ?? 72);
  const [barFs, setBarFs] = useState(fontSize);
  const invertRef = useRef<boolean>(invertedProp ?? handBus.inverted);
  const applyInvertRef = useRef<(() => void) | null>(null);
  const relayoutRef = useRef<(() => void) | null>(null);

  // keep the latest props visible to the long-lived engine effect
  const propsRef = useRef({ colsProp, rowsProp, chrome, fontSize, bleed });
  propsRef.current = { colsProp, rowsProp, chrome, fontSize, bleed };

  useEffect(() => {
    const root = rootRef.current;
    const screen = screenRef.current;
    const canvas = canvasRef.current;
    if (!root || !screen || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const scene = createScene();
    const ctrl = new HandController();
    ctrl.onLabel = (l) => setLabel(l);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches;
    ctrl.instant = reduced;
    if (reduced) ctrl.skipEnter();

    let L: Layout | null = null;
    let atlas: Atlas | null = null;
    let atlasKey = '';
    let dpr = 1;
    /** canvas client rect origin + the CSS transform scale applied by ancestors (stage zoom) */
    let rect = { left: 0, top: 0, k: 1 };
    let rendered = false;
    let lastCells: Cells | null = null;
    /** set when layout() reallocated the backing store (the canvas is blank until redrawn) */
    let sized = false;

    /* ---- layout: grid + world mapping from the container ---- */
    const layout = () => {
      const P = propsRef.current;
      const font = readFont(root);
      const axes = readAxes(root);
      canvas.style.fontVariationSettings = axes;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      // measure the advance of the actual font
      ctx.font = `100px ${font}`;
      const ratio = (ctx.measureText('0000000000').width / 10 / 100) || 0.6;
      let w: number, h: number, fs: number, cols: number, rows: number;
      let bx = 0, bt = 0; // spill outside the container (css px)
      if (P.chrome) {
        w = root.clientWidth;
        if (w <= 0) return;
        cols = P.colsProp ?? autoCols(w);
        rows = P.rowsProp ?? Math.round(cols * 0.75);
        fs = Math.max(6, w / (cols * ratio));
        h = Math.round(rows * fs * LINE);
      } else {
        const cw0 = root.clientWidth;
        const ch0 = root.clientHeight;
        if (cw0 <= 0 || ch0 <= 0) return;
        bx = Math.round(cw0 * Math.max(0, P.bleed));
        bt = Math.round(bx * 0.5);
        w = cw0 + bx * 2;
        h = ch0 + bt;
        fs = P.colsProp ? Math.max(6, cw0 / (P.colsProp * ratio)) : P.fontSize;
        cols = Math.max(8, Math.floor(w / (fs * ratio)));
        rows = Math.max(8, P.rowsProp ?? Math.floor(h / (fs * LINE)));
      }
      const cw = fs * ratio;
      const ch = fs * LINE;
      // the world scale comes from the container itself, not the spill area
      const wpp = Math.max(VIEW_H / (h - bt), VIEW_W / (w - bx * 2));
      L = {
        cols, rows, fs, cw, ch, w, h, wpp, font,
        offX: (w - cols * cw) / 2,
        offY: (h - rows * ch) / 2,
        yBottom: VIEW_BOTTOM,
      };
      // only touch the backing store when its size really changes (assigning width/height
      // clears the canvas, even to the same value)
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        sized = true;
      }
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.style.left = `${-bx}px`;
      canvas.style.top = `${-bt}px`;
      const key = `${font}|${axes}|${fs}|${dpr}|${invertRef.current ? 1 : 0}`;
      if (key !== atlasKey) {
        atlas = buildAtlas(font, axes, fs, cw, ch, dpr, invertRef.current);
        atlasKey = key;
      }
      if (P.chrome) {
        setBarCols(cols);
        setBarFs(Math.round(fs * 100) / 100);
      }
      readRect();
    };

    const readRect = () => {
      const r = canvas.getBoundingClientRect();
      // ancestors may scale the hand with a CSS transform: client px = layout px * k
      const k = L && L.w > 0 && r.width > 0 ? r.width / L.w : 1;
      rect = { left: r.left, top: r.top, k };
    };

    /* world <-> client */
    const toClientX = (wx: number) => rect.left + (L!.w / 2 + (wx - VIEW_CX) / L!.wpp) * rect.k;
    const toClientY = (wy: number) => rect.top + (L!.h - (wy - L!.yBottom) / L!.wpp) * rect.k;
    ctrl.toWorld = (x, y) => {
      if (!L) return { x: 0, y: 1 };
      const k = rect.k || 1;
      return { x: VIEW_CX + ((x - rect.left) / k - L.w / 2) * L.wpp, y: L.yBottom + (L.h - (y - rect.top) / k) * L.wpp };
    };

    const view = (): View => {
      const l = L!;
      return {
        x0: VIEW_CX + (l.offX + l.cw / 2 - l.w / 2) * l.wpp,
        yTop: l.yBottom + (l.h - l.offY) * l.wpp,
        cellW: l.cw * l.wpp,
        cellH: l.ch * l.wpp,
      };
    };

    /* ---- adaptive quality ---- */
    let ema = 8;
    let cheap = false;
    let skip = false;
    let frameNo = 0;

    const paint = (cells: Cells) => {
      const l = L!, a = atlas!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (invertRef.current) {
        ctx.fillStyle = '#d9d9d9';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const { cols, rows, glyph, tone } = cells;
      const sw = a.sw, sh = a.sh, pad = a.pad;
      const ox = l.offX * dpr, oy = l.offY * dpr, cwd = l.cw * dpr, chd = l.ch * dpr;
      for (let r = 0; r < rows; r++) {
        const dy = Math.round(oy + r * chd) - pad;
        const base = r * cols;
        for (let c = 0; c < cols; c++) {
          const t = tone[base + c];
          if (t === 0) continue;
          const gi = a.col[glyph[base + c]];
          if (gi < 0) continue;
          ctx.drawImage(a.canvas, gi * sw, (t - 1) * sh, sw, sh, Math.round(ox + c * cwd) - pad, dy, sw, sh);
        }
      }
    };

    const render = (fr: ReturnType<HandController['update']>) => {
      if (!L || !atlas) return;
      const t0 = performance.now();
      buildScene(fr.pose, scene, fr);
      const cells = renderCells(scene, L.cols, L.rows, view(), { blend: fr.blend, invert: invertRef.current, cheap, noHysteresis: reduced });
      paint(cells);
      lastCells = cells;
      rendered = true;
      const ms = performance.now() - t0;
      ema += (ms - ema) * 0.08;
      if (!cheap && ema > 13) cheap = true;
      else if (cheap && ema < 6) cheap = false;
      skip = ema > 22;
      root.dataset.ms = ema.toFixed(1);
    };

    /* ---- loop ---- */
    let raf = 0;
    let last = 0;
    let visible = document.visibilityState !== 'hidden';
    let onScreen = true;
    let fr = ctrl.update(0);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      fr = ctrl.update(dt);
      frameNo++;
      if (skip && frameNo % 2 === 1) return; // under heavy load: render at half rate
      readRect();
      render(fr);
    };
    const drawNow = () => {
      readRect();
      fr = ctrl.update(0);
      render(fr);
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
      if (reduced) drawNow();
    };

    // ResizeObserver callbacks run AFTER this frame's rAF and BEFORE paint: a resized canvas
    // would be presented blank. Redraw synchronously from the last frame (no time step) so a
    // continuously resizing container (CSS transitions) never flashes an empty frame.
    relayoutRef.current = () => {
      sized = false;
      layout();
      if (!raf) drawNow();
      else if (sized || rendered) render(fr);
    };
    applyInvertRef.current = () => {
      atlasKey = '';
      layout();
      root.dataset.inv = invertRef.current ? '1' : '0';
      if (!raf) drawNow();
    };

    layout();
    root.dataset.inv = invertRef.current ? '1' : '0';
    // static fallback text for no-canvas environments
    {
      const s = createScene();
      buildScene(REST_POSE, s);
      canvas.textContent = renderAscii(s, 48, 30);
    }

    const ro = new ResizeObserver(() => relayoutRef.current?.());
    ro.observe(root);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (cancelled) return;
      atlasKey = '';
      relayoutRef.current?.();
    });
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
      ctrl.instant = reduced;
      if (reduced) ctrl.skipEnter();
      sync();
    };
    mq.addEventListener('change', onMq);
    const onWin = () => readRect();
    window.addEventListener('scroll', onWin, true);

    const unsubInv = handBus.subscribeInvert((on) => {
      invertRef.current = on;
      applyInvertRef.current?.();
    });
    const unsubPlay = handBus.subscribe((id) => {
      ctrl.play(id);
      if (reduced) drawNow();
    });

    /* ---- stage driver ---- */
    const tipsBuf = [0, 1, 2, 3, 4].map(() => ({ x: 0, y: 0 }));
    const driver: HandDriver = {
      aim(p) {
        ctrl.aim(p);
        if (reduced) drawNow();
      },
      press(p, section) {
        const pr = ctrl.press(p, section);
        if (reduced) drawNow();
        return pr;
      },
      close() {
        const pr = ctrl.close();
        if (reduced) drawNow();
        return pr;
      },
      anchor(): PalmAnchor | null {
        if (!rendered || !L) return null;
        if (!raf) readRect();
        const pl = scene.palm;
        let vx = pl[3], vy = -pl[4];
        const len = Math.hypot(vx, vy);
        // palm facing the viewer: the 2D direction is ill-defined, bias it smoothly toward "up"
        const w = Math.max(0, 0.25 - len) / 0.25;
        vy -= w * 0.25;
        const n = Math.hypot(vx, vy) || 1;
        vx /= n;
        vy /= n;
        const tips = tipsBuf.map((_, i) => ({ x: toClientX(scene.tips[i * 3]), y: toClientY(scene.tips[i * 3 + 1]) }));
        return {
          x: toClientX(pl[0]),
          y: toClientY(pl[1]),
          dx: vx,
          dy: vy,
          open: ctrl.open,
          size: ((0.68 * pl[9]) / L.wpp) * rect.k,
          tips,
          section: ctrl.section,
        };
      },
    };
    const unregister = handBus.register(driver);

    // dev-only hook for visual test harnesses
    if (import.meta.env.DEV) {
      (root as unknown as { __hand?: unknown }).__hand = { ctrl, scene, tune: TUNE, buf: debugBuffers, text: () => (lastCells ? cellsToText(lastCells) : '') };
    }

    sync();

    return () => {
      cancelled = true;
      unregister();
      unsubInv();
      unsubPlay();
      ro.disconnect();
      io.disconnect();
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('scroll', onWin, true);
      relayoutRef.current = null;
      applyInvertRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  }, []);

  // prop changes that affect the grid
  useEffect(() => {
    relayoutRef.current?.();
  }, [colsProp, rowsProp, chrome, fontSize, bleed]);

  // the `inverted` prop drives figure/ground (never automatic)
  useEffect(() => {
    if (invertedProp === undefined) return;
    invertRef.current = invertedProp;
    applyInvertRef.current?.();
  }, [invertedProp]);

  const cls = ['ahand', chrome ? 'ahand--chrome' : 'ahand--bare', className].filter(Boolean).join(' ');
  const style = { ['--ahand-fs' as string]: `${chrome ? barFs : fontSize}px` } as CSSProperties;

  return (
    <div ref={rootRef} className={cls} role="img" aria-label={`ASCII-art hand, ${describe(label)}`} style={style}>
      {chrome && (
        <div className="ahand__bar" aria-hidden="true">
          {titleLine(barCols)}
        </div>
      )}
      <div ref={screenRef} className="ahand__screen">
        <canvas ref={canvasRef} className="ahand__art" aria-hidden="true" />
        {chrome && <span className="ahand__cursor" aria-hidden="true" />}
      </div>
      {chrome && (
        <div className="ahand__status" aria-hidden="true">
          {statusLine(barCols, label)}
        </div>
      )}
    </div>
  );
}

function describe(label: string): string {
  switch (label) {
    case 'POINT':
      return 'pointing';
    case 'TAP':
      return 'tapping';
    case 'CLOSE':
      return 'closing its palm';
    case 'IDLE':
      return 'resting, gently breathing';
    case 'HELLO':
      return 'snapping its fingers and presenting';
    case 'WORKS':
      return 'holding its palm up';
    case 'SKILLS':
      return 'spreading its fingers';
    case 'ABOUT':
      return 'gesturing to its side';
    case 'CONTACT':
      return 'reaching out, open palm';
    default:
      return `gesturing (${label.toLowerCase()})`;
  }
}
