/* ------------------------------------------------------------------
   About = villain dossier. ALL CAPS is applied in CSS, write normally.
   Wrap words in [[double brackets]] to redact them: they wipe away on
   scroll. Use [[!words]] to keep them redacted forever.
   ------------------------------------------------------------------ */

export const dossier = {
  fileNo: 'FILE № 0418-CD',
  subject: "Clyde D'souza",
  alias: '[[!classified]]',
  status: 'At large. Still shipping.',
  rows: [
    ['Last seen', 'MIT-WPU, Pune. Pursuing an [[MCA]].'],
    ['Class', 'Developer / solo game dev'],
    ['Origin', 'Broke games with [[mods]], then put them back together. Never stopped.'],
    ['Known weapons', 'Unity, C#, React, Python, [[a local LLM]]'],
  ] as [string, string][],
  panels: [
    {
      title: 'Modus operandi',
      text: 'The subject builds alone. No team, no publisher, no [[save points]]. Prefers small things that work over big things that almost do.',
    },
    {
      title: 'Known associates',
      text: 'A Unity install. A GPU running a self-hosted AI. A desktop bird named Perch. [[!Several unfinished prototypes]].',
    },
    {
      title: 'Last known quote',
      text: '“It works on my machine. Now it works on yours.”',
    },
  ],
  threat: { label: 'Threat level', value: 72, note: 'Mild. Spikes near deadlines.' },
};
