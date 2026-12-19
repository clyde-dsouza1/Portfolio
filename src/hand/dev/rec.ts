/* Dev-only motion recorder for the stage (not imported by the app).
   Load in the browser console on the dev server:  await import('/src/hand/dev/rec.ts')
   Then: R.rec(ms, shotEvery) → { log, shots }; R.sheet(shots, cols); R.seq(...); R.churn(ms); hov(i) / unhov(i) / clk(i). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { handBus } from '../bus';

type Shot = HTMLCanvasElement;
const W = window as any;
const raf = () => new Promise<number>((r) => requestAnimationFrame(r));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const btns = () => [...document.querySelectorAll<HTMLButtonElement>('.orbit__btn')];
const props = (el: Element) => (el as any)[Object.keys(el).find((k) => k.startsWith('__reactProps'))!];
W.hov = (i: number) => { const b = btns()[i]; props(b).onPointerEnter({ currentTarget: b }); };
W.unhov = (i: number) => { const b = btns()[i]; props(b).onPointerLeave({ currentTarget: b }); };
W.clk = (i: number) => { const b = btns()[i]; props(b).onClick({ currentTarget: b }); };
W.key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
W.wait = wait;

const hand = () => (document.querySelector('.ahand') as any).__hand;

function bbox(src: HTMLCanvasElement) {
  const d = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (let y = 0; y < src.height; y += 4)
    for (let x = 0; x < src.width; x += 4)
      if (d[(y * src.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}

function sheet(shots: Shot[], cols = 5) {
  document.getElementById('rsheet')?.remove();
  const ov = document.createElement('canvas');
  ov.id = 'rsheet';
  ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;background:#111';
  ov.width = innerWidth * 2; ov.height = innerHeight * 2;
  const x = ov.getContext('2d')!;
  const rows = Math.ceil(shots.length / cols);
  const tw = ov.width / cols, th = ov.height / rows;
  shots.forEach((c, i) => {
    const s = Math.min(tw / c.width, th / c.height);
    x.drawImage(c, (i % cols) * tw, Math.floor(i / cols) * th, c.width * s, c.height * s);
    x.strokeStyle = '#333'; x.strokeRect((i % cols) * tw, Math.floor(i / cols) * th, tw, th);
  });
  document.body.appendChild(ov);
}

type Entry = {
  t: number; ph: string; sec: string; hp: string; mode: string; sub: string; open: number;
  hw: number; hx: number; ax: number; ay: number;
  holo: { x: number; y: number; w: number; h: number; op: number; tf: string } | null;
  btn: [number, number][]; beam: number;
};

/** Record every frame for `ms`: state log + full-stage composite shots every `shotEvery` ms. */
async function rec(ms = 2500, shotEvery = 120, scale = 0.4, start?: () => void) {
  const log: Entry[] = [];
  const shots: Shot[] = [];
  const handEl = document.querySelector('.stage__hand') as HTMLElement;
  const hc = document.querySelector('.ahand canvas') as HTMLCanvasElement;
  const bc = document.querySelector('.beam') as HTMLCanvasElement;
  const st = document.querySelector('.stage') as HTMLElement;
  const t0 = performance.now();
  let lastShot = -1e9;
  start?.();
  for (;;) {
    const now = await raf();
    const t = now - t0;
    const h = hand();
    const holoEl = document.querySelector('.holo') as HTMLElement | null;
    const hr = handEl.getBoundingClientRect();
    const a = handBus.anchor();
    const e: Entry = {
      t: Math.round(t), ph: st.dataset.phase!, sec: st.dataset.section!, hp: st.dataset.hand!, mode: h.ctrl.mode, sub: h.ctrl.sub,
      open: +h.ctrl.open.toFixed(2), hw: Math.round(hr.width), hx: Math.round(hr.left),
      ax: a ? Math.round(a.x) : -1, ay: a ? Math.round(a.y) : -1,
      holo: holoEl
        ? (() => {
            const r = holoEl.getBoundingClientRect();
            const cs = getComputedStyle(holoEl);
            return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), op: +(+cs.opacity).toFixed(2), tf: cs.transform };
          })()
        : null,
      btn: btns().map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] as [number, number]; }),
      beam: 0,
    };
    log.push(e);
    if (t - lastShot >= shotEvery) {
      lastShot = t;
      const c = document.createElement('canvas');
      c.width = innerWidth * scale; c.height = innerHeight * scale;
      const x = c.getContext('2d')!;
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
      const r = hc.getBoundingClientRect();
      x.drawImage(hc, r.left * scale, r.top * scale, r.width * scale, r.height * scale);
      x.drawImage(bc, 0, 0, c.width, c.height);
      if (holoEl) {
        const r2 = holoEl.getBoundingClientRect();
        x.strokeStyle = `rgba(0,255,200,${Math.max(0.2, e.holo!.op)})`; x.lineWidth = 2;
        x.strokeRect(r2.left * scale, r2.top * scale, r2.width * scale, r2.height * scale);
      }
      x.fillStyle = '#fa0';
      btns().forEach((b) => {
        const br = b.getBoundingClientRect();
        const op = +getComputedStyle(b).opacity;
        if (getComputedStyle(b).visibility === 'hidden') return;
        x.globalAlpha = op; x.beginPath(); x.arc((br.left + br.width / 2) * scale, (br.top + br.height / 2) * scale, 4, 0, 7); x.fill(); x.globalAlpha = 1;
      });
      x.font = '13px monospace';
      x.fillText(`${e.t}ms ${e.ph} ${e.mode}/${e.sub} o${e.open} hp:${e.hp}`, 4, 14);
      shots.push(c);
    }
    if (t >= ms) break;
  }
  return { log, shots };
}

/** Hand-only sequence: `n` crops of the hand canvas every `ms`, shared bbox. */
async function seq(start: () => void, n = 12, ms = 50, cols = 4, label: () => string = () => '') {
  const hc = document.querySelector('.ahand canvas') as HTMLCanvasElement;
  const raw: [HTMLCanvasElement, number, string][] = [];
  const t0 = performance.now();
  start();
  let next = 0;
  while (raw.length < n) {
    await raf();
    const t = performance.now() - t0;
    if (t >= next) {
      next += ms;
      const c = document.createElement('canvas');
      c.width = hc.width; c.height = hc.height;
      c.getContext('2d')!.drawImage(hc, 0, 0);
      raw.push([c, Math.round(t), label()]);
    }
  }
  let U = [1e9, 1e9, 0, 0];
  raw.forEach(([c]) => { const b = bbox(c); U = [Math.min(U[0], b[0]), Math.min(U[1], b[1]), Math.max(U[2], b[2]), Math.max(U[3], b[3])]; });
  const w = U[2] - U[0] + 20, h = U[3] - U[1] + 20;
  const shots = raw.map(([c, t, l]) => {
    const o = document.createElement('canvas');
    o.width = w; o.height = h;
    const x = o.getContext('2d')!;
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.drawImage(c, U[0] - 10, U[1] - 10, w, h, 0, 0, w, h);
    x.fillStyle = '#fa0'; x.font = `${Math.round(Math.max(w, h) / 16)}px monospace`;
    x.fillText(`${t}ms ${l}`, 6, Math.max(w, h) / 16);
    return o;
  });
  sheet(shots, cols);
  return raw.length;
}

/** Glyph churn: cells changed per frame (text only). */
async function churn(ms = 2000) {
  const h = hand();
  let prev: string = h.text();
  const ds: number[] = [];
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    await raf();
    const s: string = h.text();
    let d = 0;
    for (let i = 0; i < s.length; i++) if (s[i] !== prev[i]) d++;
    ds.push(d);
    prev = s;
  }
  ds.sort((a, b) => a - b);
  return { mean: +(ds.reduce((a, b) => a + b, 0) / ds.length).toFixed(1), med: ds[ds.length >> 1], max: ds[ds.length - 1] };
}

function fps(log: { t: number }[]) {
  const d: number[] = [];
  for (let i = 1; i < log.length; i++) d.push(log[i].t - log[i - 1].t);
  d.sort((a, b) => a - b);
  return { n: d.length, med: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], max: d[d.length - 1], over20: d.filter((x) => x > 20).length };
}

/** Condensed state transitions of a log. */
function phases(log: Entry[]) {
  const out: string[] = [];
  let prev = '';
  for (const e of log) {
    const k = `${e.ph}|${e.mode}/${e.sub}|hp:${e.hp}|${e.holo ? 'H' : '-'}`;
    if (k !== prev) { out.push(`${e.t} ${k} open${e.open} hw${e.hw}`); prev = k; }
  }
  return out;
}

/** Largest per-frame jumps of a numeric series (pops/snaps). */
function jumps(log: Entry[], f: (e: Entry) => number | null, top = 5) {
  const js: [number, number][] = [];
  for (let i = 1; i < log.length; i++) {
    const a = f(log[i - 1]), b = f(log[i]);
    if (a == null || b == null) continue;
    js.push([log[i].t, Math.round((b - a) * 10) / 10]);
  }
  return js.sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])).slice(0, top);
}

W.R = { rec, sheet, seq, churn, fps, phases, jumps, unsheet: () => document.getElementById('rsheet')?.remove(), hand };
export {};
