import { tierInfo, type Tier } from '../data/projects';
import './ui.css';

const PIPS: Record<Tier, number> = { exotic: 4, legendary: 3, rare: 2, common: 1 };

/** Destiny-style rarity tier, rebuilt in the site palette. */
export function RarityBadge({ tier, showNote = true }: { tier: Tier; showNote?: boolean }) {
  const info = tierInfo[tier];
  return (
    <span className={`rarity rarity--${tier}`}>
      <span className="rarity__pips" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <i key={i} className={i < PIPS[tier] ? 'on' : ''} />
        ))}
      </span>
      <span className="rarity__label">{info.label}</span>
      {showNote && <span className="rarity__note">{info.note}</span>}
    </span>
  );
}
