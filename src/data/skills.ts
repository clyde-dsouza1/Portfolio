/* ------------------------------------------------------------------
   Skills as inventory items. DRAFT list inferred from the projects:
   add, remove or reorder freely. `mono` is the glyph drawn on the tile.
   ------------------------------------------------------------------ */

export type Skill = {
  name: string;
  mono: string;
  /** 0–100, drawn as an ASCII progress bar. DRAFT values: tune freely. */
  level: number;
  /** Item type line, e.g. "Sacred Seal · Engine" */
  type: string;
  flavor: string;
  effect: string;
};

export const skills: Skill[] = [
  {
    name: 'Unity',
    mono: 'U',
    level: 80,
    type: 'Sacred Seal · Engine',
    flavor:
      'An engine of many components, few of which agree. Those who wield it learn patience, and the meaning of “missing reference.”',
    effect: 'Raises game-building by a great amount. Prefabs may nest without end.',
  },
  {
    name: 'C#',
    mono: 'C#',
    level: 78,
    type: 'Incantation · Language',
    flavor:
      'A tongue of strict types and stricter compilers. Spoken in Unity’s halls, where MonoBehaviours awaken each frame.',
    effect: 'Grants Update() once per frame. Use sparingly.',
  },
  {
    name: 'React',
    mono: 'Re',
    level: 75,
    type: 'Talisman · Framework',
    flavor:
      'A framework favoured by those who fear the DOM. Its hooks whisper of re-renders long past.',
    effect: 'State flows downward. Bugs flow upward.',
  },
  {
    name: 'TypeScript',
    mono: 'TS',
    level: 70,
    type: 'Armament · Language',
    flavor:
      'JavaScript, bound in iron types by a careful smith. The wielder errs less, and is told so at length.',
    effect: 'Negates “undefined is not a function”. Mostly.',
  },
  {
    name: 'JavaScript',
    mono: 'JS',
    level: 78,
    type: 'Consumable · Language',
    flavor:
      'The common tongue of the web, older than it looks. Forgives everything, remembers nothing.',
    effect: 'Restores interactivity to any page. Side effects unknown.',
  },
  {
    name: 'Node.js',
    mono: 'No',
    level: 65,
    type: 'Spirit Ash · Runtime',
    flavor:
      'A summoned runtime that carries JavaScript beyond the browser. Its event loop never rests, nor does it block.',
    effect: 'Summons servers. node_modules weighs more than the summoner.',
  },
  {
    name: 'Express',
    mono: 'Ex',
    level: 60,
    type: 'Ashes of War · Framework',
    flavor:
      'A minimalist art of routes and middleware. Learned in a single afternoon, mastered never.',
    effect: 'app.get() hits fast. Error handling sold separately.',
  },
  {
    name: 'MongoDB',
    mono: 'Mg',
    level: 58,
    type: 'Key Item · Database',
    flavor:
      'A vault that asks no schema of those who enter. Freedom, until the data comes back shaped like a stranger.',
    effect: 'Stores documents. Joins are a matter of faith.',
  },
  {
    name: 'Python',
    mono: 'Py',
    level: 70,
    type: 'Sorcery · Language',
    flavor:
      'A serpent-sorcery prized by scholars and tinkerers. Whitespace is sacred; violating it summons IndentationError.',
    effect: 'Automates the tedious. Doubles as AI glue.',
  },
  {
    name: 'Local LLMs',
    mono: 'AI',
    level: 62,
    type: 'Great Rune · AI',
    flavor:
      'Thinking engines kept at home, fed on VRAM and patience. They answer only to the one who runs them.',
    effect: 'Grants private inference. Room temperature +4°C.',
  },
  {
    name: 'Git',
    mono: 'Gt',
    level: 75,
    type: 'Tool · Version control',
    flavor:
      'A ledger of every mistake ever committed, preserved forever. The wise branch before they act.',
    effect: 'Undo across time. Merge conflicts may manifest.',
  },
  {
    name: 'Motion (GSAP / CSS)',
    mono: 'Mo',
    level: 72,
    type: 'Prayerbook · Animation',
    flavor:
      'Arts of timing and easing, studied by those who believe a button should feel like a punch.',
    effect: 'Everything moves on twos. This page is the proof.',
  },
];
