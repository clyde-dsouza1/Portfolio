import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { skills, type Skill } from '../data/skills';
import { useMaterialize } from './materialize';

/* ------------------------------------------------------------------
   SKILLS — five columns of item tiles, one projected from each
   fingertip. Build: columns ripple in finger by finger (matching the
   hand's counting flick), each tile printing upward from the tip.
   Selecting a tile shows its Elden Ring-style item description.
   ------------------------------------------------------------------ */

const GROUPS: { finger: string; title: string; names: string[] }[] = [
  { finger: 'thumb', title: 'Engines', names: ['Unity', 'C#'] },
  { finger: 'index', title: 'Web', names: ['React', 'TypeScript', 'JavaScript'] },
  { finger: 'middle', title: 'Server', names: ['Node.js', 'Express', 'MongoDB'] },
  { finger: 'ring', title: 'Brains', names: ['Python', 'Local LLMs'] },
  { finger: 'pinky', title: 'Craft', names: ['Git', 'Motion (GSAP / CSS)'] },
];

function useGroups() {
  return useMemo(() => {
    const used = new Set<string>();
    const out = GROUPS.map((g) => {
      const items = g.names.map((n) => skills.find((s) => s.name === n)).filter((s): s is Skill => !!s);
      items.forEach((s) => used.add(s.name));
      return { ...g, items };
    });
    // anything new in data/skills.ts lands on the pinky
    out[out.length - 1].items.push(...skills.filter((s) => !used.has(s.name)));
    return out;
  }, []);
}

/** (oooooooo....) — level as a round ASCII bar. */
const bar = (level: number, cells = 10) => {
  const on = Math.round((level / 100) * cells);
  return `(${'o'.repeat(on)}${'.'.repeat(cells - on)})`;
};

export function HoloSkills() {
  const groups = useGroups();
  const [sel, setSel] = useState<Skill>(groups[1].items[0] ?? skills[0]);
  // the first item card waits for the columns to finish rippling in; later picks swap instantly
  const first = useRef(true);
  useEffect(() => {
    first.current = false;
  }, [sel]);

  return (
    <div className="hskills">
      <ItemCard key={sel.name} skill={sel} delay={first.current ? 0.95 : 0} />
      <div className="hskills__cols">
        {groups.map((g, gi) => (
          <section
            key={g.finger}
            className="hskills__col"
            data-tip-col={gi}
            style={{ '--g': gi } as CSSProperties}
            aria-label={`${g.title} (${g.finger})`}
          >
            <ul className="hskills__tiles">
              {g.items.map((s, si) => (
                <li key={s.name} style={{ '--t': si } as CSSProperties}>
                  <button
                    type="button"
                    className={`stile ${sel.name === s.name ? 'is-sel' : ''}`}
                    aria-pressed={sel.name === s.name}
                    onClick={() => setSel(s)}
                    onFocus={() => setSel(s)}
                  >
                    <span className="stile__mono mono" aria-hidden="true">
                      {s.mono}
                    </span>
                    <span className="stile__name">{s.name}</span>
                    <span className="stile__bar mono" aria-label={`level ${s.level} of 100`}>
                      {bar(s.level)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="hskills__label mono" aria-hidden="true">
              <b>{g.title}</b>
              <span>{g.finger}</span>
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}

function ItemCard({ skill: s, delay }: { skill: Skill; delay: number }) {
  const nameRef = useMaterialize<HTMLSpanElement>(s.name, { order: 'ltr', duration: 380, delay: delay * 1000, band: 0.4 });
  return (
    <div className="hskills__item" aria-live="polite" style={{ '--d': `${delay}s` } as CSSProperties}>
      <div className="hskills__itemhead">
        <span className="hskills__itemmono mono" aria-hidden="true">
          {s.mono}
        </span>
        <div>
          <p className="hskills__itemname">
            <span className="sr-only">{s.name}</span>
            <span ref={nameRef} aria-hidden="true" />
          </p>
          <p className="hskills__itemtype mono">{s.type}</p>
        </div>
        <span className="hskills__itemlvl mono">
          {bar(s.level, 14)} {s.level}
        </span>
      </div>
      <p className="hskills__flavor">{s.flavor}</p>
      <p className="hskills__effect mono">
        <b>effect</b> {s.effect}
      </p>
    </div>
  );
}
