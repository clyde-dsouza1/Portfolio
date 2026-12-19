import { useEffect, useMemo, useRef, type CSSProperties, type ElementType } from 'react';
import { isFrozen, prefersReducedMotion, TWOS_FPS } from '../lib/motion';
import { renderAscii } from './asciiFont';
import './type.css';

const NOISE = '#%&@$*+=/\\<>?!;:~^';
const BAND = 0.18; // fraction of the width that is "decoding" at once
const DURATION = 0.9; // seconds for the sweep

type Props = {
  text: string;
  /** Element for the real (visually hidden) heading. Ignored when `heading` is false. */
  as?: ElementType;
  /** Render the hidden real-text heading. Turn off when a parent already provides it. */
  heading?: boolean;
  id?: string;
  /** Upper bound for the cell size, as a CSS length. Text also shrinks to fit its container. */
  maxSize?: string;
  /** 'view' decodes when scrolled into view, 'mount' after fonts load, 'manual' when `play` turns true. */
  trigger?: 'view' | 'mount' | 'manual';
  play?: boolean;
  /** Milliseconds before decoding starts. */
  delay?: number;
  className?: string;
};

/** Scrambled frame: columns left of the sweep are final, a band decodes, the rest is blank. */
function frame(rows: string[], p: number) {
  const cols = Math.max(...rows.map((r) => [...r].length));
  const solved = Math.floor((p * (1 + BAND) - BAND) * cols);
  const edge = Math.floor(p * (1 + BAND) * cols);
  return rows
    .map((row) =>
      [...row]
        .map((c, x) => {
          if (x < solved || c === ' ') return x < solved ? c : ' ';
          if (x < edge) return NOISE[(Math.random() * NOISE.length) | 0];
          return ' ';
        })
        .join(''),
    )
    .join('\n');
}

/**
 * Figlet-style heading: the word drawn in a 5-row block font inside an aria-hidden <pre>,
 * with the real text in a visually hidden heading. Decodes left→right on twos (~12fps).
 * A narrow cut is used in tight containers, a square-pixel "wide" cut when there is room.
 */
export function AsciiTitle({
  text,
  as: Tag = 'h2',
  heading = true,
  id,
  maxSize = '22px',
  trigger = 'view',
  play,
  delay = 0,
  className = '',
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const narrowRef = useRef<HTMLPreElement>(null);
  const wideRef = useRef<HTMLPreElement>(null);
  const narrow = useMemo(() => renderAscii(text, false), [text]);
  const wide = useMemo(() => renderAscii(text, true), [text]);
  const cols = (rows: string[]) => Math.max(...rows.map((r) => [...r].length));
  const done = useRef(false);

  // Pick the cut: square-pixel "wide" when its cells would still be ≥ 7px, else narrow.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cw = cols(wide);
    const ro = new ResizeObserver(([e]) => {
      const fit = e.contentRect.width / (cw * 0.62);
      el.dataset.cut = fit >= 7 ? 'wide' : 'narrow';
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide]);

  // Paint the resting state for the current progress.
  const paint = (p: number) => {
    if (narrowRef.current) narrowRef.current.textContent = p >= 1 ? narrow.join('\n') : frame(narrow, p);
    if (wideRef.current) wideRef.current.textContent = p >= 1 ? wide.join('\n') : frame(wide, p);
  };

  useEffect(() => {
    if (done.current || prefersReducedMotion()) {
      done.current = true;
      paint(1);
      return;
    }
    paint(0);

    let timer = 0;
    let interval = 0;
    let io: IntersectionObserver | null = null;
    let cancelled = false;

    const run = () => {
      timer = window.setTimeout(() => {
        const total = Math.max(2, Math.round(DURATION * TWOS_FPS));
        let k = 0;
        interval = window.setInterval(() => {
          if (isFrozen()) return;
          k++;
          paint(k / total);
          if (k >= total) {
            done.current = true;
            window.clearInterval(interval);
          }
        }, 1000 / TWOS_FPS);
      }, delay);
    };

    if (trigger === 'manual') {
      if (play) run();
    } else if (trigger === 'mount') {
      document.fonts.ready.then(() => !cancelled && run());
    } else if (root.current) {
      io = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting) {
            io?.disconnect();
            run();
          }
        },
        { threshold: 0.4 },
      );
      io.observe(root.current);
    }

    return () => {
      cancelled = true;
      io?.disconnect();
      window.clearTimeout(timer);
      window.clearInterval(interval);
      if (!done.current) paint(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, trigger, play, delay]);

  return (
    <div
      ref={root}
      className={`atitle ${className}`}
      style={
        {
          '--at-max': maxSize,
          '--at-cols-n': cols(narrow),
          '--at-cols-w': cols(wide),
        } as CSSProperties
      }
    >
      {heading && (
        <Tag id={id} className="sr-only">
          {text}
        </Tag>
      )}
      <pre className="atitle__art atitle__art--narrow" ref={narrowRef} aria-hidden="true" />
      <pre className="atitle__art atitle__art--wide" ref={wideRef} aria-hidden="true" />
    </div>
  );
}
