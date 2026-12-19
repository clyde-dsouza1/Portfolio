import { useMemo } from 'react';
import type { Project } from '../data/projects';
import { AsciiTitle } from '../type/AsciiTitle';
import './ui.css';

const RAMP = ' .:-=+*#%@';
const COLS = 56;
const ROWS = 18;

/** Small deterministic hash so each project's pattern is stable between visits. */
function seedOf(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** Density-ramp ASCII field: plasma, rings or rain depending on the project index. */
function field(kind: number, seed: number) {
  const out: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    let row = '';
    for (let x = 0; x < COLS; x++) {
      const u = x / COLS;
      const v = y / ROWS;
      let d: number;
      if (kind === 0) {
        d = (Math.sin(u * 9 + seed * 6) + Math.sin(v * 7 - seed * 4) + Math.sin((u + v) * 6 + seed * 9)) / 3;
      } else if (kind === 1) {
        const r = Math.hypot((u - 0.5) * 1.9, v - 0.5);
        d = Math.sin(r * 26 - seed * 12);
      } else {
        const col = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453;
        const len = (col - Math.floor(col)) * ROWS;
        d = ((y + len) % ROWS) / ROWS < 0.45 ? 1 - (((y + len) % ROWS) / ROWS) * 2 : -1;
      }
      const i = Math.max(0, Math.min(RAMP.length - 1, Math.floor(((d + 1) / 2) * RAMP.length)));
      row += RAMP[i];
    }
    out.push(row);
  }
  return out.join('\n');
}

/**
 * Project key art. Shows the real image when the project has one (as a dithered grey
 * "screen grab"); otherwise a generated ASCII field with the title in block letters.
 */
export function KeyArt({ project, index, large = false }: { project: Project; index: number; large?: boolean }) {
  const art = useMemo(() => field(index % 3, seedOf(project.slug)), [index, project.slug]);
  if (project.image) {
    return (
      <div className={`keyart keyart--img ${large ? 'keyart--lg' : ''}`}>
        <img src={project.image.src} alt={project.image.alt} loading="lazy" decoding="async" />
      </div>
    );
  }
  return (
    <div className={`keyart ${large ? 'keyart--lg' : ''}`} role="img" aria-label={`Generated ASCII key art for ${project.title}.`}>
      <pre className="keyart__field" aria-hidden="true">
        {art}
      </pre>
      <div className="keyart__title" aria-hidden="true">
        <AsciiTitle text={project.title} heading={false} maxSize={large ? '20px' : '9px'} />
      </div>
    </div>
  );
}
