import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { getProject } from '../data/projects';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { AsciiHand } from '../hand/AsciiHand';
import { handBus, type Point, type StageSection } from '../hand/bus';
import { sleep, useReducedMotion } from '../lib/motion';
import { notify } from '../type/NoticeToast';
import { roundText } from '../type/roundFont';
import { Beam } from './Beam';
import { Hologram } from './Hologram';
import { HoloAbout } from './HoloAbout';
import { HoloContact } from './HoloContact';
import { HoloHome } from './HoloHome';
import { HoloSkills } from './HoloSkills';
import { HoloWorks } from './HoloWorks';
import { holoLayout, isMobileWidth, orbitPositions, readAnchor, type HoloLayout } from './layout';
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

  const placeFor = useCallback((section: StageSection) => {
    const hand = handRef.current?.getBoundingClientRect();
    if (!hand) return null;
    const a = readAnchor(handBus.anchor(), hand)!;
    setOrigin({ x: a.x, y: a.y });
    return holoLayout(section, window.innerWidth, window.innerHeight, hand, a);
  }, []);

  /* ---- open / close ---- */
  const open = useCallback(
    async (section: StageSection) => {
      touched.current = true;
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
      const t0 = performance.now();
      await Promise.race([handBus.press(pt, section), sleep(4500)]);
      // let the hand finish stepping back (CSS size transition) before placing the hologram
      const rest = (reduced ? 0 : 820) - (performance.now() - t0);
      if (rest > 0) await sleep(rest);
      if (id !== op.current) return;
      const L = placeFor(section);
      setLayout(L);
      setActive(section);
      setPending(null);
      setPhase('open');
      setDocked(true);
      setAnnounce(`${byId[section].label} hologram open. Press Escape to close.`);
      const n = NOTICE[section];
      if (n) window.setTimeout(() => notify(section, n), 1400);
    },
    [COLLAPSE_MS, navigate, placeFor, reduced],
  );

  const close = useCallback(async () => {
    const s = st.current;
    if (!s.active && s.phase !== 'pressing') return;
    const id = ++op.current;
    setPhase('closing');
    setPending(null);
    setAnnounce('Hologram closed.');
    await sleep(COLLAPSE_MS);
    if (id !== op.current) return;
    setActive(null);
    setLayout(null);
    if (s.validSlug) navigate('/');
    await Promise.race([handBus.close(), sleep(2500)]);
    if (id !== op.current) return;
    setPhase('idle');
    setDocked(false);
    window.setTimeout(() => lastBtn.current?.focus({ preventScroll: true }), reduced ? 0 : 420);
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
    const t2 = window.setTimeout(() => {
      if (!touched.current && op.current === 0) open('home');
    }, reduced ? 300 : 1300);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // first mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (notFound) {
      document.title = `404 — ${site.name}`;
      const t = window.setTimeout(() => notify('notFound', site.notices.notFound.replace(/^Notice\.\s*/, '')), 900);
      return () => window.clearTimeout(t);
    }
    if (active === 'works' && validSlug) return; // WorkDetail sets its own title
    document.title = active && active !== 'home' ? `${byId[active].doc} — ${site.name}` : `${site.name} — ${site.role}`;
  }, [active, notFound, validSlug]);

  /* ---- keep the hologram placed on resize ---- */
  useEffect(() => {
    if (active && phase === 'open') setLayout(placeFor(active));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h]);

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
  const aim = (el: HTMLElement) => {
    if (st.current.phase === 'idle') handBus.aim(centerOf(el));
  };
  const release = () => {
    if (st.current.phase === 'idle') handBus.aim(null);
  };

  // the arc hangs off the idle hand: freeze it while the hand shrinks to project
  const idleRect = useRef<DOMRect | null>(null);
  if (handRect && phase === 'idle' && !docked) idleRect.current = handRect;
  const arcRect = idleRect.current ?? handRect;
  const positions = useMemo(
    () => (arcRect ? orbitPositions(SECTIONS.length, arcRect, vp.w, vp.h, docked) : null),
    [arcRect, vp.w, vp.h, docked],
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

  const sec = active ? byId[active] : null;
  const showHint = phase === 'idle' && !docked && !notFound;

  return (
    <div
      className={`stage ${docked ? 'is-docked' : ''} ${mobile ? 'is-mobile' : ''}`}
      data-phase={phase}
      data-section={active ?? pending ?? 'none'}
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

      <nav className="orbit" aria-label="Sections">
        {SECTIONS.map((s, i) => {
          const p = positions?.[i];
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
