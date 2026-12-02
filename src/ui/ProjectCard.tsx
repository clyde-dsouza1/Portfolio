import { useRef, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { tierInfo, type Project } from '../data/projects';
import { site } from '../data/site';
import { hitStop } from '../fx/hitStop';
import { notify } from '../type/NoticeToast';
import { KeyArt } from './KeyArt';
import { RarityBadge } from './RarityBadge';
import './ui.css';

/** Click → Sekiro hit-stop → text-card cut → project page. Modifier clicks behave like a normal link. */
export function useHitStopLink(project: Project) {
  const navigate = useNavigate();
  const ref = useRef<HTMLAnchorElement>(null);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    let { clientX: x, clientY: y } = e;
    if (x === 0 && y === 0 && ref.current) {
      const r = ref.current.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
    notify('hitstop', site.notices.hitstop);
    hitStop({ x, y }, ref.current, () => navigate(`/work/${project.slug}`), {
      title: project.title,
      cjk: project.glyph,
      chapter: tierInfo[project.tier].label,
      variant: 'crimson',
    });
  };
  return { ref, onClick, href: `/work/${project.slug}` };
}

export function ProjectCard({ project, index }: { project: Project; index: number }) {
  const link = useHitStopLink(project);
  return (
    <a className={`pcard pcard--${project.tier}`} {...link} style={{ ['--tilt' as string]: `${index % 2 ? 1.2 : -1.4}deg` }}>
      <div className="pcard__band">
        <RarityBadge tier={project.tier} />
        <span className="pcard__no" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>
      <div className="pcard__art">
        <KeyArt project={project} index={index} />
      </div>
      <div className="pcard__body">
        <span className="kicker">{project.kind}</span>
        <h3 className="pcard__title">{project.title}</h3>
        <p className="pcard__line">{project.oneLiner}</p>
        <p className="pcard__roast">“{project.roast}”</p>
        <span className="pcard__open" aria-hidden="true">
          Open file <span>→</span>
        </span>
      </div>
    </a>
  );
}
