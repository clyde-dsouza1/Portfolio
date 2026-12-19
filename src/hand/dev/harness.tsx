/* Dev-only visual harness for the hand engine (not part of the app build). */
import '@fontsource-variable/recursive/full.css';
import '../../styles/tokens.css';
import { createRoot } from 'react-dom/client';
import { AsciiHand } from '../AsciiHand';
import { handBus, type StageSection } from '../bus';

const S: [StageSection, number, number][] = [
  ['home', 0.14, 0.47],
  ['works', 0.28, 0.19],
  ['skills', 0.5, 0.1],
  ['about', 0.71, 0.17],
  ['contact', 0.83, 0.39],
];
const stage = document.getElementById('stage')!;
for (const [id, x, y] of S) {
  const b = document.createElement('button');
  b.className = 'b';
  b.textContent = id;
  b.dataset.id = id;
  b.style.left = `${x * 100}vw`;
  b.style.top = `${y * 100}vh`;
  const c = () => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  b.onpointerenter = () => handBus.aim(c());
  b.onpointerleave = () => handBus.aim(null);
  b.onclick = () => handBus.press(c(), id);
  stage.appendChild(b);
}
(window as unknown as Record<string, unknown>).H = {
  aim: (id: string | null) => {
    const b = id ? (document.querySelector(`[data-id=${id}]`) as HTMLElement) : null;
    if (!b) return handBus.aim(null);
    const r = b.getBoundingClientRect();
    handBus.aim({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  },
  press: (id: StageSection) => {
    // mimic the stage: the hand container zooms down (transform) while a section is open
    const z: Record<string, number> = { home: 70 / 90, about: 70 / 90, works: 56 / 90, skills: 50 / 90, contact: 62 / 90 };
    const host = document.getElementById('hand')!;
    host.style.transition = 'transform .8s cubic-bezier(.2,.8,.2,1)';
    host.style.transformOrigin = '50% 100%';
    host.style.transform = `translateX(-50%) scale(${z[id]})`;
    const b = document.querySelector(`[data-id=${id}]`) as HTMLElement;
    const r = b.getBoundingClientRect();
    return handBus.press({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, id);
  },
  close: () => {
    const host = document.getElementById('hand')!;
    host.style.transform = 'translateX(-50%) scale(1)';
    return handBus.close();
  },
};
window.addEventListener('keydown', (e) => {
  const i = '12345'.indexOf(e.key);
  if (i >= 0) (window as any).H.press(S[i][0]);
  if (e.key === 'Escape') (window as any).H.close();
});
setInterval(() => {
  const el = document.querySelector('.ahand') as HTMLElement | null;
  document.getElementById('hud')!.textContent = `render ${el?.dataset.ms ?? '-'} ms`;
}, 500);
createRoot(document.getElementById('hand')!).render(<AsciiHand chrome={false} fontSize={14} />);

/* inspect: show a crop of the hand canvas magnified so a downscaled screenshot is ~1:1 */
let ov: HTMLCanvasElement | null = null;
let ovRaf = 0;
(window as any).H.inspect = (cx: number, cy: number, mag = 1440 / 846) => {
  const src = document.querySelector('.ahand canvas') as HTMLCanvasElement;
  if (!ov) {
    ov = document.createElement('canvas');
    ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99;background:#000';
    document.body.appendChild(ov);
  }
  ov.width = innerWidth * devicePixelRatio;
  ov.height = innerHeight * devicePixelRatio;
  const r = src.getBoundingClientRect();
  const k = src.width / r.width;
  const w = innerWidth / mag, h = innerHeight / mag;
  const draw = () => {
    const x = ov!.getContext('2d')!;
    x.imageSmoothingEnabled = true;
    x.fillStyle = '#000';
    x.fillRect(0, 0, ov!.width, ov!.height);
    x.drawImage(src, (cx - w / 2 - r.left) * k, (cy - h / 2 - r.top) * k, w * k, h * k, 0, 0, ov!.width, ov!.height);
    ovRaf = requestAnimationFrame(draw);
  };
  cancelAnimationFrame(ovRaf);
  draw();
};
(window as any).H.uninspect = () => { cancelAnimationFrame(ovRaf); ov?.remove(); ov = null; };

/* stress: animate the container's width/height (like the old stage CSS) and count frames
   where the canvas would be presented blank */
(window as any).H.stress = async (ms = 2400) => {
  const host = document.getElementById('hand')!;
  const src = document.querySelector('.ahand canvas') as HTMLCanvasElement;
  const x = src.getContext('2d')!;
  let frames = 0, blank = 0;
  const check = () => {
    frames++;
    const d = x.getImageData(0, 0, src.width, src.height).data;
    let lit = 0;
    for (let i = 3; i < d.length; i += 64) if (d[i] > 0) { lit++; if (lit > 20) break; }
    if (lit <= 20) blank++;
  };
  const ro = new ResizeObserver(check);
  ro.observe(host.firstElementChild as Element);
  host.style.transition = 'width .8s, height .8s';
  const t0 = performance.now();
  let big = false;
  while (performance.now() - t0 < ms) {
    big = !big;
    host.style.height = big ? '50vh' : '90vh';
    host.style.width = big ? '40vw' : '60vw';
    await new Promise((r) => setTimeout(r, 600));
  }
  ro.disconnect();
  host.style.cssText = '';
  return { frames, blank };
};

/* contact sheet: n snapshots of the hand canvas every `ms`, tiled full-screen */
(window as any).H.sheet = async (start: () => void, n = 12, ms = 100, cols = 4) => {
  const src = document.querySelector('.ahand canvas') as HTMLCanvasElement;
  const shots: HTMLCanvasElement[] = [];
  start();
  for (let i = 0; i < n; i++) {
    await new Promise((r) => setTimeout(r, ms));
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0);
    shots.push(c);
  }
  const ov = document.createElement('canvas');
  ov.id = 'sheet';
  ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99;background:#000';
  ov.width = innerWidth; ov.height = innerHeight;
  const rows = Math.ceil(n / cols);
  const tw = innerWidth / cols, th = innerHeight / rows;
  const x = ov.getContext('2d')!;
  shots.forEach((c, i) => {
    const s = Math.min(tw / c.width, th / c.height);
    x.drawImage(c, (i % cols) * tw + (tw - c.width * s) / 2, Math.floor(i / cols) * th + (th - c.height * s) / 2, c.width * s, c.height * s);
    x.fillStyle = '#f80'; x.font = '14px monospace'; x.fillText(String((i + 1) * ms) + 'ms', (i % cols) * tw + 6, Math.floor(i / cols) * th + 16);
  });
  document.body.appendChild(ov);
};
(window as any).H.unsheet = () => document.getElementById('sheet')?.remove();
