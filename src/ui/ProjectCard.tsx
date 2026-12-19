import { useRef, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { tierInfo, type Project } from '../data/projects';
import { site } from '../data/site';
import { hitStop } from '../fx/hitStop';
import { notify } from '../type/NoticeToast';
import { KeyArt } from './KeyArt';
import { RarityBadge } from './RarityBadge';
import './ui.css';

/** Click → hit-stop → ASCII flash card → project page. Modifier clicks behave like a normal link. */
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
      chapter: `RUN ${project.slug.toUpperCase()}.EXE  [${tierInfo[project.tier].label.toUpperCase()}]`,
    });
  };
  return { ref, onClick, href: `/work/${project.slug}` };
}

export function ProjectCard({ project, index }: { project: Project; index: number }) {
  const link = useHitStopLink(project);
  return (
    <a className={`pcard win pcard--${project.tier}`} {...link}>
      <div className="win__bar pcard__band">
        <span>
          {String(index + 1).padStart(2, '0')} {project.slug}.exe
        </span>
        <span aria-hidden="true">[■]</span>
      </div>
      <div className="pcard__art">
        <KeyArt project={project} index={index} />
      </div>
      <div className="pcard__body">
        <RarityBadge tier={project.tier} />
        <span className="kicker">{project.kind}</span>
        <h3 className="pcard__title">{project.title}</h3>
        <p className="pcard__line">{project.oneLiner}</p>
        <p className="pcard__roast">// {project.roast}</p>
        <span className="pcard__open btn" aria-hidden="true">
          Open file
        </span>
      </div>
    </a>
  );
}
