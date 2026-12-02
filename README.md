# Clyde D'souza — portfolio

Personal portfolio: games, desktop tools and local AI experiments.
Persona-style menus and ransom-note type, Monogatari-style text-card cuts, Apple-style scroll pacing.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the build locally
```

## Editing content

All content lives in `src/data/`. Components never need to change for copy or assets.

| File | What's in it |
|---|---|
| `src/data/site.ts` | Name, blurb, email and links, splash lines, "Notice." messages, section labels, music tracks |
| `src/data/projects.ts` | Projects: rarity tier, copy, spec sheet, highlights, links, images and video |
| `src/data/skills.ts` | Skill "items": flavour text and effect lines |
| `src/data/dossier.ts` | The About dossier. `[[word]]` is redacted until it scrolls into view, `[[!word]]` stays redacted |

- **Project media:** put files in `public/work/` and set `image` / `video` on the project. Until then each project shows generated key art.
- **Music:** the corner player stays hidden until `site.tracks` has entries. Use royalty-free tracks only, served from `public/audio/`.
- **CJK characters:** any CJK text in `src/` is picked up automatically at build time. The display font (Noto Serif TC Black) is requested as a subset that contains only those glyphs.

## How the motion works

- **Smooth scroll:** Lenis, driven by the GSAP ticker so ScrollTrigger pins stay in sync.
- **On twos:** in-page animations are stepped at about 12 drawings per second (CSS `steps()`).
- **Line boil:** one shared SVG turbulence filter. Its seed swaps at 8fps and pauses when the tab is hidden.
- **Hit-stop on project clicks:** about 80ms freeze, then a 2-frame inverted impact frame with speed lines, then a text-card cut.
- **Flash safety:** every full-screen flash goes through one limiter capped at 3 per second.
- **Reduced motion:** with `prefers-reduced-motion`, boil, flashes, hit-stop and smooth scroll are all off, and entrances become simple fades.

## Deploying

This is a single-page app with client-side routes (`/work/:slug`), so the host must serve `index.html` for unknown paths (an SPA fallback). Unknown routes then render the 404 page.

## Credits

Fonts are all under the SIL Open Font License: Anton, Archivo Black, Bebas Neue, Shippori Mincho B1, Inter and Noto Serif TC.
Every graphic is CSS or SVG made for this site. No game-studio assets are used.
