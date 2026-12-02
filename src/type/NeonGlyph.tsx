import { useEffect, useRef, type CSSProperties } from 'react';
import { FRAME, isFrozen, prefersReducedMotion } from '../lib/motion';
import './type.css';

type Props = {
  /** A real CJK word. */
  text: string;
  /** English meaning, kept as a tooltip for the curious. */
  meaning: string;
  vertical?: boolean;
  size?: string;
  color?: 'crimson' | 'ink' | 'paper';
  flicker?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Hong Kong neon-sign lettering: an outlined "tube" plus an offset ink tube,
 * with a rare 2-frame flicker (unlit), far below 3 per second.
 */
export function NeonGlyph({
  text,
  meaning,
  vertical = false,
  size = 'clamp(120px, 22vw, 320px)',
  color = 'crimson',
  flicker = true,
  className = '',
  style,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!flicker || prefersReducedMotion()) return;
    let t: number;
    const loop = () => {
      t = window.setTimeout(() => {
        const el = ref.current;
        if (el && !document.hidden && !isFrozen()) {
          el.classList.add('is-flick');
          window.setTimeout(() => el.classList.remove('is-flick'), 2 * FRAME);
        }
        loop();
      }, 3500 + Math.random() * 6000);
    };
    loop();
    return () => window.clearTimeout(t);
  }, [flicker]);

  return (
    <span
      ref={ref}
      className={`neon neon--${color} ${vertical ? 'neon--v' : ''} ${className}`}
      lang="zh-Hant"
      aria-hidden="true"
      title={`${text}: ${meaning}`}
      data-text={text}
      style={{ fontSize: size, ...style }}
    >
      {text}
    </span>
  );
}
