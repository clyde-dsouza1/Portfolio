/* ------------------------------------------------------------------
   Site-wide content. Edit here, not in components.
   ------------------------------------------------------------------ */

export type Track = {
  title: string;
  artist: string;
  /** Path under /public, e.g. "/audio/rainy-crosswalk.mp3" */
  src: string;
  /** Licence line shown in the player, e.g. "CC BY 4.0 — artist.example" */
  license: string;
};

export type SectionId = 'works' | 'skills' | 'about' | 'contact';

export const site = {
  name: "CLYDE D'SOUZA",
  nameRows: ['CLYDE', "D'SOUZA"],
  role: 'Developer & solo game dev',
  blurb: 'MCA student at MIT-WPU, Pune. I build games, desktop tools and local AI experiments.',
  location: 'Pune, India',

  email: 'clyde.dsouza1803@gmail.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/clyde-dsouza1' },
    // { label: 'LinkedIn', href: 'https://www.linkedin.com/in/…' },
  ],

  /** Minecraft-style splash lines. One is picked per visit; clicking it rerolls. */
  splashes: [
    'Now with 40% more Lacrimis!',
    'Attendance system arc!',
    'Also quit Factorio!',
    'Runs on spite and city pop!',
    'Hooks whisper of re-renders!',
    'Solo dev, group chat energy!',
    'Compiles on the second try!',
    'Has opinions about easing curves!',
    'Ask about the Blaze Verse!',
    'Self-hosted, self-taught!',
    'The AI runs on my GPU, not yours!',
    'Scanned the QR code. Present!',
    'Battery at 12%. Still shipping!',
    'Bosses are just state machines!',
    'Now animated on twos!',
    'Unity: still not unified!',
    'Works on my machine (and yours)!',
    'Ships small things that work!',
    'Started with mods, never stopped!',
    '60fps of pure sadness!',
    'Certified MERN enjoyer!',
    'Undefined is not a function!',
    'Ctrl+Z is a lifestyle!',
    'Probably refactoring right now!',
    'Free of game-studio assets!',
  ],

  /** Tensura-style system messages. Each fires once per visit. */
  notices: {
    arrive: "The individual 'Visitor' has entered the domain of [CLYDE D'SOUZA].",
    works: "The individual 'Visitor' has acquired the skill [Scroll Resistance].",
    hitstop: "Unique skill [Curiosity] has been activated.",
    skills: "Analysis complete. Skill list obtained. Some items are cursed.",
    about: "Warning. Classified dossier accessed. This action has been logged.",
    contact: "Condition met. The individual 'Visitor' may now summon [CLYDE D'SOUZA].",
    reroll: "Splash text has been re-rolled. Luck stat unchanged.",
    notFound: "Notice. The page you seek has been consumed.",
  },

  /**
   * Per-section labels: `key` is the DOS function key (nav + shortcut),
   * `file` is the fake filename shown in window title bars and flash cards.
   */
  sections: {
    works: { title: 'WORKS', key: 'F1', file: 'WORKS.EXE' },
    skills: { title: 'SKILLS', key: 'F2', file: 'SKILLS.INV' },
    about: { title: 'THE VILLAIN', key: 'F3', file: 'DOSSIER.TXT' },
    contact: { title: 'CONTACT', key: 'F4', file: 'HELLO.BAT' },
  } satisfies Record<SectionId, { title: string; key: string; file: string }>,

  /**
   * Ambient player. Royalty-free tracks only. While this list is empty the
   * player stays hidden. Drop files in /public/audio and list them here.
   */
  tracks: [] as Track[],
};
