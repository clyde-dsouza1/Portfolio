import { useEffect, useMemo, useRef, useState, type CSSProperties, type ElementType } from 'react';
import { chance, pick, rand } from '../lib/rand';
import './type.css';

type Tone = 'light' | 'dark';

const FONTS = ['var(--f-sans)', 'var(--f-block)', 'var(--f-cond)', 'var(--f-serif)'];
const LOOKS: Record<Tone, string[]> = {
  light: ['paper', 'ink', 'crimson', 'outline', 'ink-crimson', 'bare'],
  dark: ['paper', 'crimson', 'outline-paper', 'paper-crimson', 'bare-paper', 'crimson'],
};

type Letter = {
  ch: string;
  look: string;
  font: string;
  k: number;
  r: number;
  r0: number;
  d: number;
};

function buildLetters(text: string, tone: Tone, stagger: number) {
  const words = text.split(' ');
  let i = 0;
  let prevLook = '';
  let prevFont = '';
  return words.map((word) =>
    [...word].map((raw): Letter => {
      const punct = /[^\p{L}\p{N}]/u.test(raw);
      let look = punct ? (tone === 'dark' ? 'bare-paper' : 'bare') : pick(LOOKS[tone]);
      if (!punct && look === prevLook) look = pick(LOOKS[tone]);
      let font = pick(FONTS);
      if (font === prevFont) font = pick(FONTS);
      prevLook = look;
      prevFont = font;
      const big = !punct && chance(0.32);
      const letter: Letter = {
        ch: punct ? raw : chance(0.3) ? raw.toLowerCase() : raw.toUpperCase(),
        look,
        font,
        k: punct ? 0.9 : big ? rand(1.18, 1.38) : rand(0.82, 1.04),
        r: rand(-8, 8),
        r0: rand(-45, 45),
        d: i * stagger + rand(0, 0.04),
      };
      i++;
      return letter;
    }),
  );
}

type Props = {
  text: string;
  as?: ElementType;
  /** CSS length for the base letter size. */
  size?: string;
  /** Seconds before the first letter pops. */
  delay?: number;
  stagger?: number;
  /** 'mount' pops after fonts load; 'view' pops when scrolled into view. */
  trigger?: 'mount' | 'view' | 'manual';
  /** For 'manual': pops when true. */
  play?: boolean;
  tone?: Tone;
  className?: string;
  id?: string;
};

/** Ransom-note headline: per-letter tiles that pop in on twos with overshoot. Headlines only. */
export function RansomText({
  text,
  as: Tag = 'span',
  size = 'clamp(40px, 7vw, 96px)',
  delay = 0,
  stagger = 0.06,
  trigger = 'view',
  play,
  tone = 'light',
  className = '',
  id,
}: Props) {
  const ref = useRef<HTMLElement>(null);
  const [go, setGo] = useState(false);
  const words = useMemo(() => buildLetters(text, tone, stagger), [text, tone, stagger]);

  useEffect(() => {
    if (trigger === 'manual') {
      setGo(!!play);
      return;
    }
    let cancelled = false;
    if (trigger === 'mount') {
      document.fonts.ready.then(() => !cancelled && setGo(true));
      return () => {
        cancelled = true;
      };
    }
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setGo(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [trigger, play]);

  return (
    <Tag
      ref={ref}
      id={id}
      className={`ransom ${go ? 'is-go' : ''} ${className}`}
      style={{ '--rs': size, '--rd': `${delay}s` } as CSSProperties}
    >
      <span className="sr-only">{text}</span>
      <span className="ransom__rows boil" aria-hidden="true">
        {words.map((letters, wi) => (
          <span className="ransom__word" key={wi}>
            {letters.map((l, li) => (
              <span
                key={li}
                className={`ransom__l l--${l.look}`}
                style={
                  {
                    fontFamily: l.font,
                    '--k': l.k,
                    '--r': `${l.r}deg`,
                    '--r0': `${l.r0}deg`,
                    '--d': `${l.d}s`,
                  } as CSSProperties
                }
              >
                {l.ch}
              </span>
            ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}
