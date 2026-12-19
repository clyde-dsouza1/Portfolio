/* ------------------------------------------------------------------
   Projects. Order here = order on the site.

   To add real assets:
   - image:  put a file in /public/work/ and set image: { src: '/work/lacrimis.webp', alt: '…' }
   - video:  set video: { src: '/work/lacrimis.mp4', poster: '/work/lacrimis.webp' }
   Until then each project shows generated key art built from its `glyph`.
   ------------------------------------------------------------------ */

export type Tier = 'exotic' | 'legendary' | 'rare' | 'common';

export type Project = {
  slug: string;
  title: string;
  tier: Tier;
  /** Short category line on the card. */
  kind: string;
  /** One sentence a recruiter reads on the card. */
  oneLiner: string;
  /** Apple-style headline on the project page: "<title>. <tagline>" */
  tagline: string;
  /** Self-roasting rarity flavour line. */
  roast: string;
  /** CJK word used as key art. Must be a real word. */
  glyph: string;
  glyphMeaning: string;
  tags: string[];
  overview: string[];
  specs: [label: string, value: string][];
  highlights: { label: string; text: string }[];
  links: { label: string; href: string }[];
  image?: { src: string; alt: string };
  video?: { src: string; poster?: string };
};

export const tierInfo: Record<Tier, { label: string; note: string }> = {
  exotic: { label: 'Exotic', note: 'One per loadout' },
  legendary: { label: 'Legendary', note: 'Masterwork pending' },
  rare: { label: 'Rare', note: 'Reliable drop' },
  common: { label: 'Common', note: 'But cursed' },
};

export const projects: Project[] = [
  {
    slug: 'lacrimis',
    title: 'Lacrimis',
    tier: 'exotic',
    kind: 'Game · Unity · Solo',
    oneLiner: 'A solo 3D atmospheric platformer built in Unity.',
    tagline: 'Sadness, rendered at 60fps.',
    roast: 'Drops rarely. Mostly drops tears.',
    glyph: '涙',
    glyphMeaning: 'tears',
    tags: ['Unity', 'C#', '3D', 'Solo'],
    overview: [
      'Lacrimis is a 3D atmospheric platformer that I am building alone in Unity. Design, code, levels and mood all come from one desk.',
      'The goal is a game that feels heavy and quiet: movement you can trust, spaces that say more than any HUD does.',
    ],
    specs: [
      ['Engine', 'Unity'],
      ['Language', 'C#'],
      ['Genre', '3D atmospheric platformer'],
      ['Team', 'Solo'],
    ],
    highlights: [
      { label: '1', text: 'Developer. Every system, every level, every mistake.' },
      { label: '3D', text: 'Platforming built around atmosphere, not a checklist.' },
      { label: 'C#', text: 'Gameplay code written from scratch in Unity.' },
    ],
    links: [{ label: 'Source code', href: 'https://github.com/K-skr/LACRIMIS-3D' }],
  },
  {
    slug: 'verses',
    title: 'Verses',
    tier: 'legendary',
    kind: 'Game · Action roguelite',
    oneLiner: 'A martial-arts action roguelite where each elemental "Verse" changes how you fight.',
    tagline: 'Every fist has a verse.',
    roast: 'The other Verses are still in the forge.',
    glyph: '拳',
    glyphMeaning: 'fist',
    tags: ['Game design', 'Combat', 'Roguelite'],
    overview: [
      'Verses is a martial-arts action roguelite. Each run, you fight through a set of elemental styles called Verses, and each one rewrites your moveset.',
      'The first playable prototype is the Blaze Verse: fire-flavoured strikes built to test how the combat feels before anything else gets built.',
    ],
    specs: [
      ['Genre', 'Action roguelite'],
      ['Combat', 'Martial arts'],
      ['Status', 'Prototype'],
      ['First Verse', 'Blaze'],
    ],
    highlights: [
      { label: 'Blaze', text: 'The first Verse, prototyped to prove the combat loop.' },
      { label: 'Runs', text: 'Roguelite structure: every run reshuffles the fight.' },
      { label: 'Styles', text: 'Elemental Verses that change how each fist lands.' },
    ],
    links: [],
  },
  {
    slug: 'nightshift-studio',
    title: 'Nightshift Studio',
    tier: 'legendary',
    kind: 'Desktop app · Local AI · Electron',
    oneLiner: 'A cozy, local-first Windows studio where a small team of AI collaborators helps build software, games, writing and art.',
    tagline: 'A studio that works the night shift.',
    roast: 'Four coworkers. Zero standups.',
    glyph: '夜',
    glyphMeaning: 'night',
    tags: ['Electron', 'JavaScript', 'SQLite', 'Local AI', 'Codex'],
    overview: [
      'Nightshift Studio is a local-first Windows creative and development studio. You talk to Aki, keep ideas with Hana, and bring specialists into a shared team room for software, research, games, writing, art and audio projects.',
      'Everything lives on your machine: conversations, notes, decisions and backups are stored locally, keys are encrypted with Windows protection, and team discussions are capped so nothing runs away in the background.',
    ],
    specs: [
      ['Platform', 'Windows desktop (Electron)'],
      ['Storage', 'Local SQLite + readable memory files'],
      ['AI', 'Codex runtime, OpenAI & Anthropic adapters'],
      ['Status', 'In active development'],
    ],
    highlights: [
      { label: 'Team', text: 'Distinct collaborators with their own chats, plus a persistent Studio Room for group conversation.' },
      { label: 'Local-first', text: 'Projects, notes, backups and encrypted credentials stay on your PC. No cloud sync.' },
      { label: 'Bounded', text: 'Hand-offs, research and team discussions run under hard turn and time caps, with real results recorded.' },
    ],
    links: [{ label: 'GitHub', href: 'https://github.com/clyde-dsouza1/nightshift-studio' }],
  },
  {
    slug: 'perch',
    title: 'Perch',
    tier: 'rare',
    kind: 'Desktop · Windows overlay',
    oneLiner: 'A small Windows overlay showing battery and now playing, with a pulse in the album cover’s colour.',
    tagline: 'Sits on top. Stays out of the way.',
    roast: 'Commonly mistaken for a real widget.',
    glyph: '鳥',
    glyphMeaning: 'bird',
    tags: ['Windows', 'Desktop', 'Overlay'],
    overview: [
      'Perch pins a small panel above whatever you are working in: battery level and the track that is playing right now.',
      'It picks up the colour of the album cover and pulses with it. Clicks pass through until you hover it, so it never steals focus from the app underneath.',
    ],
    specs: [
      ['Platform', 'Windows desktop'],
      ['Shows', 'Battery, now playing'],
      ['Input', 'Click-through until hover'],
      ['Team', 'Solo'],
    ],
    highlights: [
      { label: 'Pulse', text: 'Glows in the colour of the current album cover.' },
      { label: 'Ghost', text: 'Click-through until you hover it.' },
      { label: 'Glance', text: 'Battery and now playing, one look.' },
    ],
    links: [],
  },
  {
    slug: 'presence',
    title: 'Presence',
    tier: 'rare',
    kind: 'Web · MERN · Team',
    oneLiner: 'A QR-based lab attendance system built on the MERN stack as a team mini-project.',
    tagline: 'Scan in. Be present.',
    roast: 'Attendance: 100%. Proxies: 0%.',
    glyph: '出席',
    glyphMeaning: 'attendance',
    tags: ['MongoDB', 'Express', 'React', 'Node.js'],
    overview: [
      'Presence replaces the paper register in a lab with a QR code. Students scan in, and the attendance is recorded.',
      'It was built as a team mini-project on the MERN stack: MongoDB, Express, React and Node.js.',
    ],
    specs: [
      ['Stack', 'MongoDB · Express · React · Node.js'],
      ['Method', 'QR code check-in'],
      ['Team', 'Team mini-project'],
    ],
    highlights: [
      { label: 'QR', text: 'Scan to mark attendance. No paper register.' },
      { label: 'MERN', text: 'Full stack, front to database.' },
      { label: 'Team', text: 'Built and shipped as a group.' },
    ],
    links: [],
  },
  {
    slug: 'web-toys',
    title: 'Web toys',
    tier: 'common',
    kind: 'Web · Toys & prototypes',
    oneLiner: 'Party games, event sites and small prototypes. Built fast, mostly for fun.',
    tagline: 'Small. Fast. Slightly haunted.',
    roast: 'Common. Cursed. Do not equip.',
    glyph: '遊',
    glyphMeaning: 'play',
    tags: ['JavaScript', 'Canvas', 'Prototypes'],
    overview: [
      'Not everything needs to be a product. These are the party games, event sites and quick prototypes I build when an idea will not leave me alone.',
      'One of them is Flow: particles steered by drifting noise that leave ink-like trails, drawn live in the browser.',
    ],
    specs: [
      ['Type', 'Party games, event sites, prototypes'],
      ['Stack', 'JavaScript, Canvas'],
      ['Team', 'Usually solo'],
    ],
    highlights: [
      { label: 'Party', text: 'Games for a room full of people and one screen.' },
      { label: 'Events', text: 'Sites that live for a weekend.' },
      { label: 'Flow', text: 'Generative ink trails, drawn live.' },
    ],
    links: [{ label: 'More on GitHub', href: 'https://github.com/clyde-dsouza1' }],
  },
];

export const getProject = (slug: string | undefined) => projects.find((p) => p.slug === slug);
