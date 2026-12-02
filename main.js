/* ---------------------------------------------------------------
   Edit these first.
   --------------------------------------------------------------- */
const NAME = "Clyde Mariano D'souza";
const GITHUB = 'https://github.com/clyde-dsouza1';
const EMAIL = 'clyde.dsouza1803@gmail.com';

/* One entry per project. Order here is chapter order (第1話, 第2話, ...).
   img     : base name in assets/img (uses -sm in the grid, -lg when opened)
   canvas  : 'flow' instead of img puts the live flow field in the panel
   pos     : focal point of the image as "x,y" from 0 to 1, used when cropping
   crop    : how far to zoom into that focal point (1 = fit the whole panel)
   area    : which slot of the page grid the panel fills (see grid-template-areas in styles.css)
   z       : depth in px; higher panels float closer when the page tilts
   sfx     : manga sound effect drawn on the panel corner, optional */
const PROJECTS = [
  {
    id: 'lacrimis',
    title: 'Lacrimis',
    kicker: 'game / <span lang="es">juego</span>',
    sfx: 'ズバッ',
    tagline: 'A 3D boss fight where the boss gets hungry, then gets angry.',
    body: [
      'A third-person boss arena in Unity. The boss runs on an Animator state machine, chases you across a NavMesh, and decides when to enrage based on a hunger meter that drains as the fight goes on.',
      'Sword swings use tight hit windows, so blocks and dodges feel fair instead of lucky.',
    ],
    meta: [['Role', 'Design and code'], ['Stack', 'Unity, C#, NavMesh, Animator']],
    img: 'hihi', pos: '0.5,0.6', crop: 1, tone: '1.8,0.97',
    alt: 'Woodblock print: an armoured warrior grapples with a giant white ape-like beast, sword drawn.',
    credit: 'pl. 1 / Utagawa Yoshitora, The Warrior Slaying the Giant White Hihi, 1859 / The Met, CC0',
    links: [
      { label: 'Source code', sub: 'código', lang: 'es', href: 'https://github.com/K-skr/LACRIMIS-3D' },
      { label: 'More on GitHub', sub: 'mehr', lang: 'de', href: GITHUB },
    ],
    area: 'lac', z: 40,
  },
  {
    id: 'perch',
    title: 'Perch',
    kicker: 'overlay / <span lang="ja">止まり木</span>',
    sfx: 'ピタッ',
    tagline: 'A small overlay that sits on top of your windows and stays out of the way.',
    body: [
      'Perch pins a small panel above whatever you are working in: a timer, a note, the current track.',
      'It lets clicks pass through until you hover it, so it never steals focus from the app underneath.',
    ],
    meta: [['Role', 'Solo'], ['Platform', 'Windows desktop']],
    img: 'bird', pos: '0.5,0.2', crop: 1.3, tone: '1.6,0.97',
    alt: 'Woodblock print: a long-tailed bird perched on a plum branch, its tail hanging down the page.',
    credit: 'pl. 2 / Utagawa Hiroshige, Bird on a Plum Branch / The Met, CC0',
    links: [
      { label: 'Source code', sub: 'código', lang: 'es', href: GITHUB },
    ],
    area: 'perch', z: 55,
  },
  {
    id: 'flow',
    title: 'Flow',
    kicker: 'generative / <span lang="ja">流れ</span>',
    sfx: 'サラサラ',
    tagline: 'Particles steered by drifting noise. Live: move your cursor through it.',
    body: [
      'A sketchbook of motion studies. Particles follow a field that slowly changes over time and leave ink-like trails behind.',
      'The trails pile up into something that looks drawn rather than computed. This one is running live: drag your cursor through it to stir the current.',
    ],
    meta: [['Role', 'Solo'], ['Medium', 'Canvas 2D, generative code']],
    canvas: 'flow',
    alt: 'A live generative drawing: thin ink strokes flowing in curling currents, with a few purple threads.',
    credit: 'pl. 3 / live flow field / generated in your browser',
    links: [
      { label: 'Source code', sub: 'código', lang: 'es', href: GITHUB },
    ],
    area: 'flow', z: 25,
  },
];

const ABOUT = {
  title: '<span lang="de">Über mich</span> / about',
  kicker: 'pl. 4 / <span lang="pt">sobre</span>',
  tagline: 'Started with game mods, never really stopped.',
  body: [
    'I am an MCA student who got into programming by breaking games and putting them back together.',
    'These days I split my time between Unity projects, small utilities for my own desktop, and testing what AI models are actually good for. I like shipping small things that work over big things that almost do.',
  ],
  meta: [['Now', 'MCA, building Lacrimis'], ['Tools', 'Unity, C#, JavaScript, Python']],
  img: 'sketches',
  alt: 'Hokusai sketch page: a scholar kneels at his work arranging a plant, beside a giant toad and a row of small figures.',
  credit: 'pl. 4 / 北斎漫画 vol. 10 / Katsushika Hokusai / The Met, CC0',
  links: [],
};

const CONTACT = {
  title: 'Contact',
  kicker: '<span lang="hi">संपर्क</span> / <span lang="ja">連絡</span>',
  links: [
    { label: 'Email', sub: 'メール', lang: 'ja', href: 'mailto:' + EMAIL },
    { label: 'GitHub', sub: 'código', lang: 'es', href: GITHUB },
  ],
};

const CREDITS = {
  title: 'Plates: Katsushika Hokusai (Hokusai Manga), Utagawa Yoshitora and Utagawa Hiroshige, The Met, public domain. Icons: Tabler Icons (MIT). Halftone, inked edges, paper, flow field and speed lines are generated in your browser.',
  kicker: '<span lang="es">Colofón</span> / <span lang="ja">奥付</span>',
  links: [
    { label: 'Full credits', sub: 'créditos', lang: 'es', href: 'assets/CREDITS.md' },
    { label: 'The Met Open Access', sub: 'museum', lang: 'en', href: 'https://www.metmuseum.org/about-the-met/policies-and-documents/open-access' },
    { label: 'Tabler Icons', sub: 'MIT', lang: 'en', href: 'https://github.com/tabler/tabler-icons' },
  ],
};

/* --------------------------------------------------------------- */

const ARROW = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 7l-10 10"/><path d="M8 7l9 0l0 9"/></svg>';
const TAU = Math.PI * 2;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const desktop = matchMedia('(min-width: 900px)');
const motionOK = () => !reduceMotion.matches;
const lively = () => motionOK() && finePointer.matches;

const page = document.getElementById('page');
const stage = document.getElementById('stage');
const rail = document.getElementById('rail');

document.title = `${NAME} / portfolio`;
document.querySelectorAll('[data-name]').forEach((el) => { el.textContent = NAME; });

/* ---------- Render projects into the page grid ---------- */

document.querySelector('.cover').insertAdjacentHTML('afterend', PROJECTS.map((p, i) => `
  <article class="panel panel--project" data-zoom="${p.id}" data-z="${p.z}" style="grid-area: ${p.area}"
    aria-labelledby="t-${p.id}">
    ${p.sfx ? `<span class="sfx panel__sfx" aria-hidden="true" lang="ja">${p.sfx}</span>` : ''}
    ${p.canvas
      ? `<div class="panel__media"><canvas class="flow" role="img" aria-label="${p.alt}"></canvas></div>`
      : `<div class="panel__media media" data-pos="${p.pos}" data-crop="${p.crop || 1}" data-tone="${p.tone || ''}">
           <img src="assets/img/${p.img}-sm.webp" decoding="async" alt="${p.alt}">
         </div>`}
    <div class="panel__text">
      <p class="cap"><span lang="ja">第${i + 1}話</span> / ${p.kicker}</p>
      <h3 class="panel__title" id="t-${p.id}"><button class="panel__open" type="button" aria-haspopup="dialog">${p.title}</button></h3>
      <p class="panel__tag">${p.tagline}</p>
    </div>
    <div class="strip">
      <button class="strip__btn" type="button" data-links="${p.id}" aria-haspopup="dialog" aria-label="${p.title} links">
        <span>links / <span lang="ja">リンク</span> / ${p.links.length}</span>${ARROW}
      </button>
    </div>
  </article>`).join(''));

const ENTRIES = Object.fromEntries(PROJECTS.map((p, i) => [p.id, { ...p, kicker: `<span lang="ja">第${i + 1}話</span> / ${p.kicker}` }]));
ENTRIES.about = ABOUT;
ENTRIES.contact = CONTACT;
ENTRIES.credits = CREDITS;

const panels = [...page.querySelectorAll('.panel')];
// Each panel sits on a paper sheet: rough ink edge, fibres and a deckled outline (styled in CSS).
panels.forEach((p) => p.insertAdjacentHTML('afterbegin', '<span class="sheet" aria-hidden="true"></span>'));
document.querySelectorAll('.panel__media').forEach((m) => m.insertAdjacentHTML('beforeend', '<span class="frame" aria-hidden="true"></span>'));
panels.forEach((p) => p.style.setProperty('--z', (p.dataset.z || 0) + 'px'));

/* ---------- Halftone: every picture is redrawn as dots ---------- */

const tone = { cell: Number(document.getElementById('tone').value) };

class Halftone {
  constructor(media) {
    this.media = media;
    this.img = media.querySelector('img');
    const [px, py] = (media.dataset.pos || '0.5,0.5').split(',').map(Number);
    this.pos = { x: px, y: py };
    this.crop = Number(media.dataset.crop || 1); // >1 zooms into the focal point
    // tone = "gamma,paper": higher gamma lightens mid-tones (colour prints need it);
    // paper is the brightness percentile treated as blank paper.
    const [gamma, paper] = (media.dataset.tone || '1.25,0.9').split(',').map(Number);
    this.gamma = gamma; this.paper = paper;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ht';
    this.canvas.setAttribute('aria-hidden', 'true');
    media.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.lens = { x: 0, y: 0, on: false, k: 0 };
    this.raf = 0;
  }

  async init() {
    try { await this.img.decode(); } catch { return this.fallback(); }
    this.media.classList.add('ht-on');
    this.build();
    new ResizeObserver(() => this.refresh()).observe(this.media);
  }

  // file:// pages can't read pixels back from images; keep the plain print.
  fallback() {
    this.dark = null;
    this.canvas.remove();
    this.media.classList.remove('ht-on');
    this.media.classList.add('ht-off');
  }

  build() {
    if (this.media.classList.contains('ht-off')) return;
    const w = this.media.clientWidth, h = this.media.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.cell = tone.cell;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sample the image at one pixel per dot: the browser averages each cell for us.
    const cols = Math.ceil(w / this.cell) + 1, rows = Math.ceil(h / this.cell) + 1;
    const s = document.createElement('canvas');
    s.width = cols; s.height = rows;
    const sc = s.getContext('2d', { willReadFrequently: true });
    const iw = this.img.naturalWidth, ih = this.img.naturalHeight;
    const k = Math.max(cols / iw, rows / ih) * this.crop;
    const sw = cols / k, sh = rows / k;
    sc.drawImage(this.img, (iw - sw) * this.pos.x, (ih - sh) * this.pos.y, sw, sh, 0, 0, cols, rows);
    let px;
    try { px = sc.getImageData(0, 0, cols, rows).data; } catch { return this.fallback(); }
    const n = cols * rows, lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
    // Stretch each picture's own range: its paper becomes no dot, its darkest ink a full dot.
    const sorted = lum.slice().sort();
    const lo = sorted[Math.floor(n * 0.02)], hi = sorted[Math.min(n - 1, Math.floor(n * this.paper))];
    const span = Math.max(0.05, hi - lo);
    this.dark = new Float32Array(n);
    for (let i = 0; i < n; i++) this.dark[i] = Math.min(1, Math.max(0, (hi - lum[i]) / span)) ** this.gamma;
    this.cols = cols; this.rows = rows;
    this.draw();
  }

  refresh() {
    cancelAnimationFrame(this.rebuildRaf);
    this.rebuildRaf = requestAnimationFrame(() => this.build());
  }

  draw() {
    const { ctx, cell, cols, rows, dark, lens } = this;
    if (!dark) return;
    ctx.fillStyle = '#f1ece2';
    ctx.fillRect(0, 0, this.w, this.h);
    const ink = new Path2D(), hot = new Path2D();
    const R2 = (cell * 13) ** 2;
    const max = cell * 0.68;
    for (let j = 0; j < rows; j++) {
      const y = j * cell;
      const off = j & 1 ? cell / 2 : 0;
      for (let i = 0; i < cols; i++) {
        const x = i * cell + off;
        let r = cell * 0.6 * Math.sqrt(dark[j * cols + i]);
        let b = 0;
        if (lens.k > 0.01) {
          const dx = x - lens.x, dy = y - lens.y;
          b = Math.exp(-(dx * dx + dy * dy) / R2) * lens.k;
          r = r * (1 + b * 0.9) + b * cell * 0.14;
        }
        if (r < 0.4) continue;
        r = Math.min(r, max);
        const path = b > 0.35 ? hot : ink;
        path.moveTo(x + r, y);
        path.arc(x, y, r, 0, TAU);
      }
    }
    ctx.fillStyle = '#0c0c0c'; ctx.fill(ink);
    ctx.fillStyle = '#6d28d9'; ctx.fill(hot);
  }

  point(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    this.lens.x = (clientX - r.left) * (this.w / r.width);
    this.lens.y = (clientY - r.top) * (this.h / r.height);
    this.lens.on = true;
    this.animate();
  }

  leave() { this.lens.on = false; this.animate(); }

  animate() {
    if (this.raf || !this.dark) return;
    const tick = () => {
      const target = this.lens.on ? 1 : 0;
      this.lens.k += (target - this.lens.k) * 0.18;
      this.draw();
      if (Math.abs(target - this.lens.k) < 0.01 && !this.lens.on) { this.lens.k = 0; this.draw(); this.raf = 0; return; }
      this.raf = requestAnimationFrame(tick);
      if (this.lens.on && Math.abs(1 - this.lens.k) < 0.01) { cancelAnimationFrame(this.raf); this.raf = 0; }
    };
    this.raf = requestAnimationFrame(tick);
  }
}

const halftones = [...document.querySelectorAll('.media')].map((m) => new Halftone(m));
halftones.forEach((h) => h.init());

document.getElementById('tone').addEventListener('input', (e) => {
  tone.cell = Number(e.target.value);
  halftones.forEach((h) => h.refresh());
});

/* ---------- Live flow field (original generative art) ---------- */

function createFlow(canvas, count) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, parts = [], raf = 0, running = false, t = 0, frame = 0;
  const seed = Math.random() * 100;
  const cursor = { x: 0, y: 0, on: false };

  const spawn = () => ({ x: Math.random() * w, y: Math.random() * h, life: 40 + Math.random() * 180, purple: Math.random() < 0.05 });
  const angle = (x, y) => {
    const nx = (x / w) * 3, ny = (y / h) * 3;
    return (Math.sin(nx * 1.7 + t + seed) * 1.6 + Math.cos(ny * 2.1 - t * 0.6) * 1.4 + Math.sin((nx + ny) * 1.3 + seed * 2)) * Math.PI * 0.6;
  };

  function fit() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#f1ece2';
    ctx.fillRect(0, 0, w, h);
    parts = Array.from({ length: count }, spawn);
    return true;
  }

  function step() {
    // Fade in coarse steps: tiny per-frame alphas round off in 8-bit and leave tinted ghosts.
    if (++frame % 10 === 0) {
      ctx.fillStyle = 'rgba(241, 236, 226, 0.12)';
      ctx.fillRect(0, 0, w, h);
    }
    const ink = new Path2D(), purple = new Path2D();
    const R2 = 90 * 90;
    for (const p of parts) {
      let a = angle(p.x, p.y);
      let hot = p.purple;
      if (cursor.on) {
        const dx = p.x - cursor.x, dy = p.y - cursor.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const f = 1 - d2 / R2; a = Math.atan2(dy, dx) + Math.PI / 2 + f * 0.9; hot = hot || f > 0.6; }
      }
      const nx = p.x + Math.cos(a) * 1.4, ny = p.y + Math.sin(a) * 1.4;
      const path = hot ? purple : ink;
      path.moveTo(p.x, p.y); path.lineTo(nx, ny);
      p.x = nx; p.y = ny;
      if (--p.life < 0 || nx < 0 || ny < 0 || nx > w || ny > h) Object.assign(p, spawn());
    }
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(12, 12, 12, 0.28)'; ctx.stroke(ink);
    ctx.strokeStyle = 'rgba(109, 40, 217, 0.6)'; ctx.stroke(purple);
    t += 0.0016;
  }

  function loop() { step(); raf = requestAnimationFrame(loop); }

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    cursor.x = (e.clientX - r.left) * (w / r.width);
    cursor.y = (e.clientY - r.top) * (h / r.height);
    cursor.on = true;
  });
  canvas.addEventListener('pointerleave', () => { cursor.on = false; });

  const api = {
    start() {
      if (running) return;
      if (!w && !fit()) return;
      if (!motionOK()) { for (let i = 0; i < 260; i++) step(); return; }
      running = true; loop();
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    refit() { const was = running; api.stop(); w = 0; if (was || !motionOK()) api.start(); },
  };
  return api;
}

const flows = [...document.querySelectorAll('canvas.flow')].map((c) => {
  const f = createFlow(c, 900);
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? f.start() : f.stop(); }).observe(c);
  let t;
  new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => visible && f.refit(), 150); }).observe(c);
  return f;
});

/* ---------- Fit the vertical name to the rail ---------- */

const railName = rail.querySelector('.rail__name');
function fitName() {
  railName.style.fontSize = '';
  if (!desktop.matches) return;
  const avail = window.innerHeight * 0.4;
  const size = parseFloat(getComputedStyle(railName).fontSize);
  const maxByWidth = (rail.clientWidth - 24) / 0.86; // line-height .86 sets column width
  railName.style.fontSize = Math.min(size * (avail / railName.scrollHeight), maxByWidth) + 'px';
}
document.fonts.ready.then(() => { fitName(); document.documentElement.classList.add('fonts-in'); entrance(); });
addEventListener('resize', fitName);

/* ---------- Entrance: panels rise out of the page in depth ---------- */

function entrance() {
  if (!motionOK()) return;
  panels.forEach((p, i) => {
    const z = parseFloat(p.dataset.z || 0);
    p.animate(
      [{ opacity: 0, transform: `translateZ(${z - 220}px) rotateX(14deg)` }, { opacity: 1, transform: `translateZ(${z}px)` }],
      { duration: 800, delay: 120 + i * 80, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
  });
}

/* ---------- 3D page tilt + speed lines and halftone lens follow the pointer ---------- */

const tilt = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
const cover = document.querySelector('.cover');
// Speed lines start focused on the clear area left of the gutter.
cover.style.setProperty('--mx', `${cover.offsetWidth * 0.26}px`);
cover.style.setProperty('--my', `${cover.offsetHeight * 0.4}px`);

function tiltLoop() {
  tilt.x += (tilt.tx - tilt.x) * 0.08;
  tilt.y += (tilt.ty - tilt.y) * 0.08;
  page.style.setProperty('--rx', `${(-tilt.y * 7).toFixed(3)}deg`);
  page.style.setProperty('--ry', `${(tilt.x * 9).toFixed(3)}deg`);
  page.style.setProperty('--gx', `${(50 - tilt.x * 30).toFixed(2)}%`);
  page.style.setProperty('--gy', `${(50 - tilt.y * 30).toFixed(2)}%`);
  if (Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > 0.0005) tilt.raf = requestAnimationFrame(tiltLoop);
  else tilt.raf = 0;
}
function aim(x, y) {
  tilt.tx = x; tilt.ty = y;
  if (!tilt.raf) tilt.raf = requestAnimationFrame(tiltLoop);
}

document.addEventListener('pointermove', (e) => {
  if (!lively() || state) return;
  aim(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  const r = cover.getBoundingClientRect();
  const k = cover.offsetWidth / r.width; // undo the tilt's projection
  cover.style.setProperty('--mx', `${((e.clientX - r.left) * k).toFixed(1)}px`);
  cover.style.setProperty('--my', `${((e.clientY - r.top) * k).toFixed(1)}px`);
});
document.documentElement.addEventListener('pointerleave', () => aim(0, 0));

halftones.forEach((h) => {
  const panel = h.media.closest('.panel');
  panel.addEventListener('pointermove', (e) => {
    if (!lively() || state) return;
    const r = h.media.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    inside ? h.point(e.clientX, e.clientY) : h.lens.on && h.leave();
  });
  panel.addEventListener('pointerleave', () => h.lens.on && h.leave());
});

/* ---------- Arrow keys move between panels ---------- */

function moveFocus(dir) {
  const items = [...page.querySelectorAll('.panel__open')];
  const cur = items.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) return items[0].focus();
  const c = cur.closest('.panel').getBoundingClientRect();
  const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  let best = null, bestScore = Infinity;
  for (const it of items) {
    if (it === cur) continue;
    const r = it.closest('.panel').getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const main = { ArrowRight: dx, ArrowLeft: -dx, ArrowDown: dy, ArrowUp: -dy }[dir];
    if (main < 40) continue; // depth shifts projected centres a little; ignore same-row/column neighbours
    const side = dir === 'ArrowLeft' || dir === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
    const score = main + side * 2;
    if (score < bestScore) { bestScore = score; best = it; }
  }
  if (best) best.focus();
}

/* ---------- Shared-element zoom ---------- */

const zoom = document.getElementById('zoom');
const sheet = document.getElementById('zoom-sheet');
const bars = [...document.getElementById('zoom-frame').children];
const zImg = document.getElementById('zoom-img');
const zCanvas = document.getElementById('zoom-canvas');
const zCredit = document.getElementById('zoom-credit');
const zBody = document.getElementById('zoom-body');
const backdrop = zoom.querySelector('.zoom__backdrop');
const zFlow = createFlow(zCanvas, 2200);

const EASE = 'cubic-bezier(.2, .8, .2, 1)';
let state = null; // { returnFocus, anims, closing }

function linkRows(links) {
  return `<ul class="sheet-links">${links.map((l) => `
    <li><a href="${l.href}"${l.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>
      <span class="sheet-links__label">${l.label}</span>
      <span class="sheet-links__sub cap" lang="${l.lang}">${l.sub}</span>${ARROW}
    </a></li>`).join('')}</ul>`;
}

function fill(entry, mode) {
  zoom.dataset.mode = mode;
  if (mode === 'links') {
    zImg.removeAttribute('src');
    zBody.innerHTML = `
      <p class="cap">${entry.kicker ? entry.kicker + ' / ' : ''}links</p>
      <h2 class="zoom__title" id="zoom-title">${entry.title}</h2>
      ${linkRows(entry.links)}`;
    return null;
  }
  zCredit.textContent = entry.credit;
  zImg.hidden = !!entry.canvas;
  zCanvas.hidden = !entry.canvas;
  if (entry.canvas) {
    zCanvas.setAttribute('role', 'img');
    zCanvas.setAttribute('aria-label', entry.alt);
  } else {
    zImg.src = `assets/img/${entry.img}-sm.webp`;
    zImg.alt = entry.alt;
    const lg = new Image();
    lg.src = `assets/img/${entry.img}-lg.webp`;
    lg.decode().then(() => { if (zoom.dataset.mode === 'full' && !zImg.hidden) zImg.src = lg.src; }).catch(() => {});
  }
  zBody.innerHTML = `
    <p class="cap">${entry.kicker}</p>
    <h2 class="zoom__title" id="zoom-title">${entry.title}</h2>
    <p class="zoom__tag">${entry.tagline}</p>
    ${entry.body.map((t) => `<p>${t}</p>`).join('')}
    <dl class="zoom__meta">${entry.meta.map(([k, v]) => `<div><dt class="cap">${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${entry.links.length ? linkRows(entry.links) : ''}`;
  return entry.canvas ? zCanvas : zImg;
}

/* Transforms that put a full-size bar onto the edge of rect r (inside box f). */
function barFrames(r, f) {
  const sx = r.width / f.width, sy = r.height / f.height;
  const x = r.left - f.left, y = r.top - f.top;
  return [
    `translate(${x}px, ${y}px) scaleX(${sx})`,                    // top
    `translate(${r.right - f.right}px, ${y}px) scaleY(${sy})`,   // right
    `translate(${x}px, ${r.bottom - f.bottom}px) scaleX(${sx})`, // bottom
    `translate(${x}px, ${y}px) scaleY(${sy})`,                    // left
  ];
}

function open(source, entry, mode, returnFocus) {
  if (state || !entry) return;
  const zMedia = fill(entry, mode);

  const src = source.getBoundingClientRect();
  const srcMedia = source.querySelector('.panel__media');
  const srcMediaRect = srcMedia ? srcMedia.getBoundingClientRect() : null;
  halftones.forEach((h) => h.lens.on && h.leave());

  document.body.classList.add('is-zoomed');
  zoom.hidden = false;
  stage.inert = true; rail.inert = true;
  if (zMedia === zCanvas) { zFlow.refit(); zFlow.start(); }

  const f = sheet.getBoundingClientRect();
  const dur = motionOK() ? 680 : 0;
  const anims = [];

  if (!dur) {
    anims.push(zoom.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' }));
  } else {
    const clipFrom = `inset(${src.top - f.top}px ${f.right - src.right}px ${f.bottom - src.bottom}px ${src.left - f.left}px)`;
    anims.push(sheet.animate(
      [{ clipPath: clipFrom }, { clipPath: 'inset(0px 0px 0px 0px)' }],
      { duration: dur, easing: EASE, fill: 'both' }));

    barFrames(src, f).forEach((from, i) => {
      anims.push(bars[i].animate([{ transform: from }, { transform: 'none' }],
        { duration: dur, easing: EASE, fill: 'both' }));
    });

    if (zMedia && srcMediaRect) {
      const to = zMedia.getBoundingClientRect();
      const k = Math.max(srcMediaRect.width / to.width, srcMediaRect.height / to.height);
      const dx = (srcMediaRect.left + srcMediaRect.width / 2) - (to.left + to.width / 2);
      const dy = (srcMediaRect.top + srcMediaRect.height / 2) - (to.top + to.height / 2);
      anims.push(zMedia.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${k})`, filter: 'contrast(1.6) grayscale(1)' }, { transform: 'none', filter: 'none' }],
        { duration: dur, easing: EASE, fill: 'both' }));
    }

    anims.push(zBody.animate(
      [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: dur * 0.55, delay: dur * 0.45, easing: EASE, fill: 'both' }));

    const ox = src.left + src.width / 2, oy = src.top + src.height / 2;
    const g = stage.getBoundingClientRect();
    stage.style.transformOrigin = `${ox - g.left}px ${oy - g.top}px`;
    const tiltY = (ox / innerWidth - 0.5) * -10;
    anims.push(stage.animate(
      [{ transform: 'none' }, { transform: `perspective(1400px) rotateX(6deg) rotateY(${tiltY}deg) scale(.92)` }],
      { duration: dur, easing: EASE, fill: 'both' }));
    anims.push(backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur * 0.7, fill: 'both' }));
  }

  state = { returnFocus, anims };
  zoom.querySelector('.zoom__close').focus({ preventScroll: true });
}

function close() {
  if (!state || state.closing) return;
  state.closing = true;
  const { anims, returnFocus } = state;
  anims.forEach((a) => a.reverse());
  Promise.all(anims.map((a) => a.finished)).then(() => {
    anims.forEach((a) => a.cancel());
    zFlow.stop();
    zoom.hidden = true;
    document.body.classList.remove('is-zoomed');
    stage.inert = false; rail.inert = false;
    zImg.removeAttribute('src');
    state = null;
    returnFocus.focus({ preventScroll: true });
  });
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) return close();
  const linksBtn = e.target.closest('[data-links]');
  if (linksBtn) {
    const source = linksBtn.closest('.panel') || linksBtn;
    return open(source, ENTRIES[linksBtn.dataset.links], 'links', linksBtn);
  }
  const panel = e.target.closest('.panel[data-zoom]');
  if (panel && !e.target.closest('a')) open(panel, ENTRIES[panel.dataset.zoom], 'full', panel.querySelector('.panel__open'));
});

document.addEventListener('keydown', (e) => {
  if (state) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') {
      const items = [...zoom.querySelectorAll('a[href], button')];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !e.target.closest?.('input, a')) {
    e.preventDefault();
    moveFocus(e.key);
  }
});
