import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { getProject } from '../data/projects';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { AsciiHand } from '../hand/AsciiHand';
import { handBus, type Point, type StageSection } from '../hand/bus';
import { nextPaint, prefersReducedMotion, sleep, useReducedMotion } from '../lib/motion';
import { notify } from '../type/NoticeToast';
import { roundText } from '../type/roundFont';
import { Beam } from './Beam';
import { Hologram } from './Hologram';
import { HoloAbout } from './HoloAbout';
import { HoloContact } from './HoloContact';
import { HoloHome } from './HoloHome';
import { HoloSkills } from './HoloSkills';
import { HoloWorks } from './HoloWorks';
import { arcGeom, handFrame, holoLayout, isMobileWidth, orbitPositions, readAnchor, type HandFrame, type HoloLayout } from './layout';
import './stage.css';
import './holo.css';

/* ------------------------------------------------------------------
   The whole site is this one screen: the ASCII hand low and centre,
   five orbit buttons in an arc over it. Hover → the hand points.
   Click → it double-taps, opens its palm, and the section projects
   out of it as a hologram. Esc / close / empty space → collapse.
   ------------------------------------------------------------------ */

type Sec = { id: StageSection; label: string; key: string; file: string; doc: string };

const SECTIONS: Sec[] = [
  { id: 'home', label: 'Home', key: '1', file: 'hello.txt', doc: site.name },
  { id: 'works', label: 'Works', key: '2', file: 'works.exe', doc: 'Works' },
  { id: 'skills', label: 'Skills', key: '3', file: 'skills.inv', doc: 'Skills' },
  { id: 'about', label: 'About', key: '4', file: 'dossier.txt', doc: 'The villain' },
  { id: 'contact', label: 'Contact', key: '5', file: 'comms.bat', doc: 'Contact' },
];
const byId = Object.fromEntries(SECTIONS.map((s) => [s.id, s])) as Record<StageSection, Sec>;

const NOTICE: Partial<Record<StageSection, string>> = {
  works: site.notices.works.replace('[Scroll Resistance]', '[Hologram Sight]'),
  skills: site.notices.skills,
  about: site.notices.about,
  contact: site.notices.contact,
};


type Phase = 'idle' | 'pressing' | 'open' | 'closing';

/** First load: measure the risen hand after this long, then unfold the buttons over UNFOLD_MS. */
const INTRO_SETTLE_MS = 850;
const UNFOLD_MS = 820;
const HOME_AT_MS = 480;

const centerOf = (el: HTMLElement): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

export function Stage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeSlug = matchPath('/work/:slug', location.pathname)?.params.slug ?? null;
  const validSlug = routeSlug && getProject(routeSlug) ? routeSlug : null;
  const notFound = location.pathname !== '/' && !validSlug;

  const vp = useViewport();
  const mobile = isMobileWidth(vp.w);
  const reduced = useReducedMotion();
  const handRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Partial<Record<StageSection, HTMLButtonElement | null>>>({});
  const lastBtn = useRef<HTMLElement | null>(null);
  const op = useRef(0);
  const touched = useRef(false);

  const [handRect, setHandRect] = useState<DOMRect | null>(null);
  const [active, setActive] = useState<StageSection | null>(null);
  const [pending, setPending] = useState<StageSection | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [docked, setDocked] = useState(false);
  /** Which section's presenting spot the hand has stepped back to (CSS transform), if any.
   * Set when the tap lands and the reveal begins, cleared once the panel has collapsed. */
  const [handPose, setHandPose] = useState<StageSection | null>(null);
  /** First load: wait (hand rising) → unfold (buttons along the arc) → done. */
  const [intro, setIntro] = useState<'wait' | 'unfold' | 'done'>(() => (prefersReducedMotion() ? 'done' : 'wait'));
  const [layout, setLayout] = useState<HoloLayout | null>(null);
  const [origin, setOrigin] = useState<Point>({ x: 0, y: 0 });
  const [announce, setAnnounce] = useState('');

  const st = useRef({ active, phase, docked, validSlug, notFound });
  st.current = { active, phase, docked, validSlug, notFound };
  const COLLAPSE_MS = reduced ? 0 : 340;

  /* ---- hand box (for orbit + layout maths) ---- */
  useLayoutEffect(() => {
    const el = handRef.current;
    if (!el) return;
    const read = () => setHandRect(el.getBoundingClientRect());
    read();
    // styles/fonts can land after the first layout (dev CSS injection): re-read once settled
    const t = window.setTimeout(read, 250);
    document.fonts?.ready.then(read);
    const ro = new ResizeObserver(read);
    ro.observe(el);
    window.addEventListener('resize', read);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
      window.removeEventListener('resize', read);
    };
  }, []);

  const measure = useCallback((section: StageSection) => {
    const el = handRef.current;
    if (!el) return null;
    const hand = el.getBoundingClientRect();
    const a = readAnchor(handBus.anchor(), el)!;
    const L = holoLayout(section, window.innerWidth, window.innerHeight, hand, a, { detail: section === 'works' && !!st.current.validSlug });
    return { L, o: { x: a.x, y: a.y } };
  }, []);
  const placeFor = useCallback(
    (section: StageSection) => {
      const m = measure(section);
      if (!m) return null;
      setOrigin(m.o);
      return m.L;
    },
    [measure],
  );

  /**
   * The hologram starts the moment the palm opens, while the pose is still settling into its
   * presentation: for that settle it rides on the live palm (written straight to the panel's
   * style each frame, no transition), then React takes the final placement over. So it
   * materialises ON its anchor and never slides to catch up afterwards.
   */
  const followPalm = useCallback(
    (section: StageSection, id: number, ms: number) => {
      const t0 = performance.now();
      let el: HTMLDivElement | null = null;
      let prev: NonNullable<ReturnType<typeof measure>> | null = null;
      const done = (last: ReturnType<typeof measure>) => {
        el?.classList.remove('is-following');
        // hand over the true final placement (the panel's own transition covers the last px)
        const m = measure(section) ?? last;
        if (m) {
          setLayout(m.L);
          setOrigin(m.o);
        }
      };
      const step = () => {
        const c = st.current;
        if (id !== op.current || c.active !== section || c.phase !== 'open') {
          el?.classList.remove('is-following');
          return;
        }
        el = panelRef.current;
        const m = measure(section);
        if (el && m) {
          el.classList.add('is-following');
          // light low-pass (~50ms): the fingers' snap-open overshoot shouldn't shake the panel
          if (prev) {
            const k = 0.32;
            const mix = (a: number, b: number) => a + (b - a) * k;
            m.L = { ...m.L, left: mix(prev.L.left, m.L.left), top: mix(prev.L.top, m.L.top), width: mix(prev.L.width, m.L.width), height: mix(prev.L.height, m.L.height) };
            m.o = { x: mix(prev.o.x, m.o.x), y: mix(prev.o.y, m.o.y) };
          }
          prev = m;
          const { L, o } = m;
          el.style.left = `${L.left}px`;
          el.style.top = `${L.top}px`;
          el.style.width = `${L.width}px`;
          el.style.height = `${L.height}px`;
          el.style.setProperty('--ox', `${o.x - L.left}px`);
          el.style.setProperty('--oy', `${o.y - L.top}px`);
        }
        if (performance.now() - t0 < ms) requestAnimationFrame(step);
        else done(m);
      };
      requestAnimationFrame(step);
    },
    [measure],
  );

  /* ---- open / close ---- */
  const open = useCallback(
    async (section: StageSection) => {
      touched.current = true;
      // a key pressed while the hand is still rising skips the unfold (buttons go straight to
      // the docked row); once unfolding, let it finish
      setIntro((v) => (v === 'wait' ? 'done' : v));
      const s = st.current;
      if (s.active === section && s.phase === 'open') {
        panelRef.current?.querySelector<HTMLElement>('.holo__body')?.focus();
        return;
      }
      const id = ++op.current;
      if (s.notFound || (s.validSlug && section !== 'works')) navigate('/');
      if (s.active) {
        setPhase('closing');
        await sleep(COLLAPSE_MS);
        if (id !== op.current) return;
        setActive(null);
        setLayout(null);
      }
      const btn = btnRefs.current[section] ?? null;
      lastBtn.current = btn;
      setPending(section);
      setPhase('pressing');
      setAnnounce(`Opening ${byId[section].label}.`);
      const pt = btn ? centerOf(btn) : { x: window.innerWidth / 2, y: 80 };
      fx.burst(pt.x, pt.y, { count: 20 });
      // the double tap has landed and the reveal begins (the engine reports the section from
      // that moment): the buttons get out of the way and the hand steps back to its spot
      // while it turns and opens, never while it is still reaching for the button
      let watch = 0;
      const reveal = () => {
        if (id !== op.current) return;
        if (handBus.anchor()?.section === section) {
          setDocked(true);
          setHandPose(section);
          return;
        }
        watch = requestAnimationFrame(reveal);
      };
      watch = requestAnimationFrame(reveal);
      // resolves the moment the palm opens
      await Promise.race([handBus.press(pt, section), sleep(4500)]);
      cancelAnimationFrame(watch);
      if (id !== op.current) return;
      setDocked(true);
      setHandPose(section);
      // reduced motion: the press resolved at once and the hand jumps to its presenting spot
      // with this render; measure the palm after that has landed
      if (reduced) await nextPaint();
      if (id !== op.current) return;
      const L = placeFor(section);
      setLayout(L);
      setActive(section);
      setPending(null);
      setPhase('open');
      if (!reduced) followPalm(section, id, 760);
      setAnnounce(`${byId[section].label} hologram open. Press Escape to close.`);
      const n = NOTICE[section];
      if (n) window.setTimeout(() => notify(section, n), 1400);
    },
    [COLLAPSE_MS, navigate, placeFor, followPalm, reduced],
  );

  const close = useCallback(async () => {
    const s = st.current;
    if (!s.active && s.phase !== 'pressing') return;
    const id = ++op.current;
    setPhase('closing');
    setPending(null);
    setAnnounce('Hologram closed.');
    // nothing projected yet (Esc mid-press): no panel to fold away, the hand closes at once
    if (s.active) await sleep(COLLAPSE_MS);
    if (id !== op.current) return;
    setActive(null);
    setLayout(null);
    if (s.validSlug) navigate('/');
    // the panel is back in the palm: the fingers curl, the hand steps forward again and the
    // buttons fold back onto the arc, together
    setHandPose(null);
    setDocked(false);
    await Promise.race([handBus.close(), sleep(2500)]);
    if (id !== op.current) return;
    setPhase('idle');
    // hand focus back to the button that opened it (keyboard users), without making the hand point at it
    window.setTimeout(() => {
      quietFocus.current = true;
      lastBtn.current?.focus({ preventScroll: true });
      quietFocus.current = false;
    }, reduced ? 0 : 420);
  }, [COLLAPSE_MS, navigate, reduced]);

  /* ---- routing: /work/:slug opens the works hologram on that project ---- */
  useEffect(() => {
    if (validSlug && st.current.active !== 'works' && st.current.phase !== 'pressing') {
      const t = window.setTimeout(() => open('works'), op.current === 0 ? 700 : 0);
      return () => window.clearTimeout(t);
    }
  }, [validSlug, open]);

  /* ---- first visit: wave, then present the name ---- */
  useEffect(() => {
    if (location.pathname !== '/') return;
    const t1 = window.setTimeout(() => notify('arrive', site.notices.arrive), 2600);
    return () => window.clearTimeout(t1);
  }, []);

  /* ---- intro: the hand rises, the buttons unfold along the arc, then it presents the name ---- */
  useEffect(() => {
    const first = () => {
      if (location.pathname === '/' && !touched.current && op.current === 0) open('home');
    };
    if (intro === 'unfold') {
      // the hand starts turning toward Home while the last buttons are still landing
      const t1 = window.setTimeout(first, HOME_AT_MS);
      const t2 = window.setTimeout(() => setIntro('done'), UNFOLD_MS);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (intro === 'done' && reduced) {
      const t = window.setTimeout(first, 300);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro]);

  useEffect(() => {
    if (notFound) {
      document.title = `404 — ${site.name}`;
      const t = window.setTimeout(() => notify('notFound', site.notices.notFound.replace(/^Notice\.\s*/, '')), 900);
      return () => window.clearTimeout(t);
    }
    if (active === 'works' && validSlug) return; // WorkDetail sets its own title
    document.title = active && active !== 'home' ? `${byId[active].doc} — ${site.name}` : `${site.name} — ${site.role}`;
  }, [active, notFound, validSlug]);

  /* ---- keep the hologram placed on resize, and grow/shrink works for a project's detail ---- */
  useEffect(() => {
    if (active && phase === 'open') setLayout(placeFor(active));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h, validSlug]);

  /* ---- keys: 1–5 / F1–F5 open, Esc closes ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') {
        if (st.current.validSlug && st.current.active === 'works') navigate('/');
        else close();
        return;
      }
      const m = /^F?([1-5])$/.exec(e.key);
      if (m) {
        e.preventDefault();
        open(SECTIONS[Number(m[1]) - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close, navigate]);

  /* ---- hover / focus → the hand points ---- */
  const aiming = useRef(false);
  const quietFocus = useRef(false);
  const aim = (el: HTMLElement) => {
    if (st.current.phase !== 'idle' || quietFocus.current) return;
    aiming.current = true;
    handBus.aim(centerOf(el));
  };
  const release = () => {
    aiming.current = false;
    if (st.current.phase === 'idle') handBus.aim(null);
  };

  /* ---- the arc frames the resting hand: sample the live palm/fingertips while idle ---- */
  const [frame, setFrame] = useState<HandFrame | null>(null);
  useEffect(() => {
    if (phase !== 'idle' || docked || !handRect) return;
    const sample = (trust = true) => {
      if (aiming.current) return;
      const el = handRef.current;
      if (!el) return;
      const raw = trust ? handBus.anchor() : null;
      const settled = raw && raw.section === null && raw.open < 0.35;
      const f = handFrame(settled ? readAnchor(raw, el) : null, el.getBoundingClientRect());
      setFrame((o) =>
        o && Math.abs(o.cx - f.cx) < 18 && Math.abs(o.palmY - f.palmY) < 18 && Math.abs(o.tipY - f.tipY) < 18 ? o : f,
      );
    };
    // the hand needs a moment to settle (rise-in, or back into its idle pose) before it is
    // measured. First load: buttons appear only once the real, settled hand is measured, so
    // they unfold straight into their slots (never from the centre, never re-placed)
    let iv = 0;
    const t0 = window.setTimeout(
      () => {
        sample();
        if (!frame) setIntro((v) => (v === 'wait' ? 'unfold' : v));
        iv = window.setInterval(sample, 500);
      },
      frame ? 1300 : reduced ? 0 : INTRO_SETTLE_MS,
    );
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, docked, handRect]);

  /* ---- docked row: measure real button widths so the row packs tight to the right ---- */
  // On the 404 the death message owns the space above the hand, so the buttons dock too.
  const rowDocked = docked || (notFound && !active);
  const [dockW, setDockW] = useState<number[] | undefined>(undefined);
  useLayoutEffect(() => {
    if (!rowDocked) return;
    const ws = SECTIONS.map((s) => btnRefs.current[s.id]?.offsetWidth ?? 0);
    setDockW((o) => (o && o.every((w, i) => w === ws[i]) ? o : ws));
  }, [rowDocked, vp.w]);

  const positions = useMemo(
    () => {
      // docked before the hand was ever measured (a key pressed during the intro): the row
      // doesn't depend on the hand, so place it from the box estimate
      const f = frame ?? (rowDocked && handRect ? handFrame(null, handRect) : null);
      return f ? orbitPositions(SECTIONS.length, f, vp.w, vp.h, rowDocked, dockW) : null;
    },
    [frame, vp.w, vp.h, rowDocked, dockW, handRect],
  );

  const status =
    phase === 'pressing' && pending
      ? `run ${byId[pending].file} ...`
      : phase === 'open' && active
        ? `projecting ${byId[active].file} [ok]`
        : phase === 'closing'
          ? 'collapsing hologram ...'
          : notFound
            ? 'error 404: path not found'
            : 'awaiting input';

  // how far each section's pose sinks the hand, so its hologram gets the room it needs
  // above the fingertips on any screen (the hand's box scales from its bottom centre)
  const handVars = useMemo(() => {
    if (!frame) return {};
    const reach = Math.max(120, vp.h - frame.tipY);
    const fit = (target: number, max: number) => Math.max(0.45, Math.min(max, (vp.h - target) / reach)).toFixed(3);
    if (mobile) {
      return { '--hs-all': fit(vp.h * 0.6, 0.72) };
    }
    return {
      '--hs-works': fit(72 + Math.min(vp.h * 0.46, 480) - 6, 0.84),
      '--hs-skills': fit(72 + 420 + 26, 0.8),
      '--hs-contact': fit(72 + 340 + 14, 0.88),
    };
  }, [frame, vp.h, mobile]);

  const sec = active ? byId[active] : null;
  const showHint = phase === 'idle' && !docked && !notFound && intro === 'done';
  // unfold: each button slides out from its neighbour's slot (the first from the arc's start)
  const unfoldFrom = useMemo(() => {
    if (!positions || !frame || intro !== 'unfold') return null;
    const g = arcGeom(frame, vp.w, vp.h);
    const a0 = ((g.a0 - 8) * Math.PI) / 180;
    const start = { x: g.cx + Math.cos(a0) * g.rx, y: g.cy + Math.sin(a0) * g.ry };
    return positions.map((p, i) => {
      const q = i === 0 ? start : positions[i - 1];
      return { x: (q.x - p.x) * 0.85, y: (q.y - p.y) * 0.85 };
    });
  }, [positions, frame, intro, vp.w, vp.h]);

  return (
    <div
      className={`stage ${rowDocked ? 'is-docked' : ''} ${mobile ? 'is-mobile' : ''}`}
      data-phase={phase}
      data-section={active ?? pending ?? 'none'}
      data-hand={handPose ?? 'none'}
      style={handVars as CSSProperties}
      onPointerDown={(e) => {
        const t = e.target as HTMLElement;
        if (st.current.phase === 'open' && (t === e.currentTarget || t.closest('.stage__hand, .stage__bg'))) close();
      }}
    >
      <div className="stage__bg" aria-hidden="true" />

      <header className="stage__id">
        <p className="stage__name mono">{site.name}</p>
        <p className="stage__role">{site.role}</p>
      </header>

      <div className="stage__hand" ref={handRef}>
        <AsciiHand chrome={false} fontSize={mobile ? 10 : 14} />
      </div>

      <Beam on={phase === 'open' && !!active} edge={layout?.edge ?? null} panelRef={panelRef} handRef={handRef} />

      {notFound && !active && (
        <section className="stage__lost" aria-labelledby="lost-title">
          <pre className="stage__lost-art mono" aria-hidden="true">
            {roundText('404').join('\n')}
          </pre>
          <h1 id="lost-title" className="stage__lost-title">
            This page has died.
          </h1>
          <p className="stage__lost-sub mono">
            Abort, Retry,{' '}
            <button type="button" className="rbtn" onClick={() => navigate('/')}>
              resurrect
            </button>
            ?
          </p>
        </section>
      )}

      {active && layout && sec && (
        <Hologram
          key={active}
          ref={panelRef}
          section={active}
          layout={layout}
          origin={origin}
          closing={phase === 'closing'}
          file={sec.file}
          label={sec.doc}
          onClose={close}
        >
          {active === 'home' && <HoloHome onGo={open} />}
          {active === 'works' && (
            <HoloWorks slug={validSlug} onSelect={(slug) => navigate(slug ? `/work/${slug}` : '/')} />
          )}
          {active === 'skills' && <HoloSkills />}
          {active === 'about' && <HoloAbout />}
          {active === 'contact' && <HoloContact />}
        </Hologram>
      )}

      {frame && !rowDocked && intro !== 'wait' && <OrbitGuide frame={frame} vw={vp.w} vh={vp.h} />}

      <nav className={`orbit ${intro === 'unfold' ? 'is-unfolding' : ''}`} aria-label="Sections">
        {SECTIONS.map((s, i) => {
          const p = intro === 'wait' && !rowDocked ? undefined : positions?.[i];
          const u = unfoldFrom?.[i];
          const isOn = active === s.id || pending === s.id;
          return (
            <button
              key={s.id}
              ref={(el) => {
                btnRefs.current[s.id] = el;
              }}
              type="button"
              className={`orbit__btn ${isOn ? 'is-on' : ''}`}
              style={
                {
                  '--x': `${p?.x ?? vp.w / 2}px`,
                  '--y': `${p?.y ?? vp.h / 2}px`,
                  '--i': i,
                  '--fx': u ? `${u.x.toFixed(1)}px` : undefined,
                  '--fy': u ? `${u.y.toFixed(1)}px` : undefined,
                  visibility: p ? undefined : 'hidden',
                } as CSSProperties
              }
              aria-pressed={isOn}
              aria-keyshortcuts={`${s.key} F${s.key}`}
              onPointerEnter={(e) => aim(e.currentTarget)}
              onPointerLeave={release}
              onFocus={(e) => aim(e.currentTarget)}
              onBlur={release}
              onClick={() => open(s.id)}
            >
              <span className="orbit__key mono" aria-hidden="true">
                {s.key}
              </span>
              <span className="orbit__label">
                <span className="orbit__paren" aria-hidden="true">
                  (
                </span>
                {s.label}
                <span className="orbit__paren" aria-hidden="true">
                  )
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {showHint && (
        <p className="stage__hint mono" aria-hidden="true">
          hover - it points · click - it shows you · keys 1-5
        </p>
      )}

      <footer className="stage__foot">
        <p className="stage__status mono" aria-hidden="true">
          <span className="stage__prompt">clyde@pune:~$</span> {status}
          <span className="caret" />
        </p>
        <div className="stage__links">
          {site.links.map((l) => (
            <a key={l.href} className="rbtn" href={l.href} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          ))}
        </div>
      </footer>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

/** Dotted ASCII-ish arc that ties the five buttons to the hand (idle only). */
function OrbitGuide({ frame, vw, vh }: { frame: HandFrame; vw: number; vh: number }) {
  const g = arcGeom(frame, vw, vh);
  const pt = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(g.cx + Math.cos(a) * g.rx).toFixed(1)} ${(g.cy + Math.sin(a) * g.ry).toFixed(1)}`;
  };
  const pad = 6;
  const d = `M ${pt(g.a0 - pad)} A ${g.rx.toFixed(1)} ${g.ry.toFixed(1)} 0 0 1 ${pt(g.a1 + pad)}`;
  return (
    <svg className="orbit-guide" viewBox={`0 0 ${vw} ${vh}`} width={vw} height={vh} aria-hidden="true">
      <defs>
        <mask id="orbit-guide-draw" maskUnits="userSpaceOnUse" x="0" y="0" width={vw} height={vh}>
          <path className="orbit-guide__reveal" d={d} pathLength={1} />
          <path className="orbit-guide__reveal" d={d} pathLength={1} transform={`translate(${g.cx} ${g.cy}) scale(0.84) translate(${-g.cx} ${-g.cy})`} />
        </mask>
      </defs>
      <g mask="url(#orbit-guide-draw)">
        <path className="orbit-guide__arc" d={d} pathLength={1000} />
        <path className="orbit-guide__inner" d={d} transform={`translate(${g.cx} ${g.cy}) scale(0.84) translate(${-g.cx} ${-g.cy})`} />
      </g>
    </svg>
  );
}
