import type { Project } from '../data/projects';
import './ui.css';

const SCHEMES = ['crimson', 'ink', 'paper'] as const;

/**
 * Project key art. Shows the real image when the project has one; otherwise a
 * generated composition: speed lines, screentone cel shading and the project's CJK word.
 */
export function KeyArt({ project, index, large = false }: { project: Project; index: number; large?: boolean }) {
  if (project.image) {
    return (
      <div className={`keyart keyart--img ${large ? 'keyart--lg' : ''}`}>
        <img src={project.image.src} alt={project.image.alt} loading="lazy" decoding="async" />
      </div>
    );
  }
  const scheme = SCHEMES[index % SCHEMES.length];
  const long = [...project.glyph].length > 1;
  return (
    <div
      className={`keyart keyart--${scheme} ${large ? 'keyart--lg' : ''}`}
      role="img"
      aria-label={`Key art for ${project.title}: the word ${project.glyph} (${project.glyphMeaning}).`}
    >
      <div className="keyart__lines" />
      <div className="keyart__tone tone" />
      <span className={`keyart__glyph ${long ? 'keyart__glyph--v' : ''}`} lang="zh-Hant">
        {project.glyph}
      </span>
      <span className="keyart__meaning">
        {project.glyph} / {project.glyphMeaning}
      </span>
    </div>
  );
}
