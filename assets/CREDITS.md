# Asset credits

Every file in `assets/` is listed here. Licenses were checked on 2026-11-01.

## Images (`assets/img/`)

All four images come from the Metropolitan Museum of Art's Open Access program. The Met API returned `isPublicDomain: true` for each object, which means CC0 (no attribution required). They are credited on the page anyway.

The images were converted to grayscale, contrast-stretched, tinted to the site's ink (#0c0c0c) and paper (#f1ece2) colors, resized, and saved as WebP. `*-sm.webp` is 720px wide (the source for the live halftone); `*-lg.webp` is at most 1500px tall (loaded only when a panel opens).

| Files | Used for | Work | Author | Source | License |
|---|---|---|---|---|---|
| `storm-sm.webp`, `storm-lg.webp` | Cover | *Hokusai Manga* (Transmitting the Spirit, Revealing the Form of Things: Hokusai Sketchbooks), vol. 6, rider in a storm spread | Katsushika Hokusai | Object 57683, https://www.metmuseum.org/art/collection/search/57683 (file `JIB81_6_d9_MM74044.JPG`) | Public domain / CC0 |
| `hihi-sm.webp`, `hihi-lg.webp` | Lacrimis | *The Warrior Slaying the Giant White Hihi*, 1859, woodblock print | Utagawa Yoshitora | Object 63376, https://www.metmuseum.org/art/collection/search/63376 (file `DP143378.jpg`) | Public domain / CC0 |
| `bird-sm.webp`, `bird-lg.webp` | Perch | *Bird on a Plum Branch*, woodblock print | Utagawa Hiroshige | Object 55808, https://www.metmuseum.org/art/collection/search/55808 (file `DP123573.jpg`) | Public domain / CC0 |
| `sketches-sm.webp`, `sketches-lg.webp` | About | *Hokusai Manga*, vol. 10, scholar at work, toad and figures sketch page | Katsushika Hokusai | Object 57687, https://www.metmuseum.org/art/collection/search/57687 (file `JIB81_10_d1_MM52979.JPG`) | Public domain / CC0 |

## Icons (`assets/icons/`)

| Files | Source | Author | License |
|---|---|---|---|
| `arrow-up-right.svg`, `x.svg` | Tabler Icons, https://github.com/tabler/tabler-icons (`icons/outline/`, commit `ed177a085b652fe04ec4f37ced867c94621e7840`) | Paweł Kuna | MIT. Full text: `assets/licenses/tabler-icons.txt` |

The icon paths are also inlined in `main.js` and `index.html`. The MIT notice travels with them through `assets/licenses/tabler-icons.txt`.

## Generated in code (`assets/gen/`)

Original art made for this site by a seeded Node script. There's no third-party source, and it's free to reuse.

| File | What it is |
|---|---|
| `speedlines.svg` | Manga focus lines: 260 thin wedges radiating around a clear center |
| `screentone.svg` | Screentone gradient: an offset dot grid whose dot radius ramps diagonally |
| `grain.svg` | Paper grain: an SVG `feTurbulence` fractal-noise tile used as the page overlay |
| `paper.svg` | Hand-made paper: soft mottling plus sparse long fibres (three `feTurbulence` layers), used on the page and every panel sheet |

There are also four pieces drawn live in the browser, with no files:

- **Halftone renderer** (`Halftone` in `main.js`): redraws each Met image above as a dot screen on a canvas. It's an original rendering of public-domain sources.
- **Hand-inked edges** (`#rough` and `#rough-fine` in `index.html`): SVG displacement filters that turn straight CSS borders into wobbly brush lines and deckled paper edges.
- **Flow field** (`createFlow` in `main.js`): particles following a drifting trigonometric field, drawn as ink strokes on a canvas. Used for the Flow project panel and its zoomed view.
- **Sound-effect lettering** (ズバッ, ピタッ, サラサラ, カリカリ, ゴゴゴ): plain text set in Noto Sans JP and styled with CSS.

## Fonts

Loaded from Google Fonts at runtime (the only network dependency), all under the SIL Open Font License 1.1: Anton, Space Grotesk, JetBrains Mono, Noto Sans JP and Noto Sans Devanagari.

## Considered and skipped

- **Hokusai Manga vol. 6 duel and galloping-horses spreads (Met 57683)**: public domain. Used in an earlier version and replaced by prints whose subjects fit the projects better.
- **Kuniyoshi, Hokusai and Kunisada demon and ghost prints (Met 45282, 45818, 45819, 48885, 55743, 890793)**: all public domain. Considered for Lacrimis, but the Yoshitora hihi fight reads more clearly as a boss fight.
- **Lucas van Leyden, "Samson and Delilah" (Met 364688)**: public domain, downloaded, then dropped to keep page weight down.
- **Altdorfer (754895), Boldrini (358295), Vicentino (632600)**: all verified public domain. They're European woodcuts with dense compositions, and the Hokusai Manga pages fit a manga poster far better, so they weren't used.
- **Third-party screentone and speed-line packs on GitHub**: many repos are MIT for code but say nothing about their image files, or bundle art from other sources. Rather than guess, these textures were generated in code.
