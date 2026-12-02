import { useState, type MouseEvent } from 'react';
import { site } from '../data/site';
import { fx } from '../fx/fx';
import { pick, pickOther } from '../lib/rand';
import { notify } from './NoticeToast';
import './type.css';

/** Minecraft-style splash: tilted, pulsing, random per visit. Click to re-roll. */
export function SplashText({ className = '' }: { className?: string }) {
  const [line, setLine] = useState(() => pick(site.splashes));
  const [n, setN] = useState(0);

  const reroll = (e: MouseEvent<HTMLButtonElement>) => {
    setLine((prev) => pickOther(site.splashes, prev));
    setN((v) => v + 1);
    fx.burst(e.clientX, e.clientY, { color: 'crimson', count: 24 });
    notify('reroll', site.notices.reroll);
  };

  return (
    <button
      type="button"
      className={`splash ${className}`}
      onClick={reroll}
      title="Re-roll the splash text"
      aria-label={`${line} (click for another splash line)`}
    >
      <span className="splash__text" key={n}>
        {line}
      </span>
    </button>
  );
}
