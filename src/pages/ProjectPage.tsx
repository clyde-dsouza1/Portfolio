import { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { getProject, projects, tierInfo, type Project } from '../data/projects';
import { site } from '../data/site';
import { useGoTo, useInView } from '../lib/nav';
import { AsciiTitle } from '../type/AsciiTitle';
import { TermText } from '../type/TermText';
import { DecoFrame } from '../ui/DecoFrame';
import { KeyArt } from '../ui/KeyArt';
import { useHitStopLink } from '../ui/ProjectCard';
import { RarityBadge } from '../ui/RarityBadge';
import NotFound from './NotFound';
import './pages.css';

function NextCard({ project, index }: { project: Project; index: number }) {
  const link = useHitStopLink(project);
  return (
    <a className="pp-next__card win" {...link}>
      <span className="win__bar" aria-hidden="true">
        <span>NEXT: {project.slug}.exe</span>
        <span>[{tierInfo[project.tier].label}]</span>
      </span>
      <span className="kicker">Next file · {tierInfo[project.tier].label}</span>
      <span className="pp-next__title">{project.title}</span>
      <span className="pp-next__line">{project.tagline}</span>
      <span className="pp-next__art" aria-hidden="true">
        <KeyArt project={project} index={index} />
      </span>
    </a>
  );
}

function ProjectView({ project: p }: { project: Project }) {
  const root = useRef<HTMLElement>(null);
  const specs = useRef<HTMLDListElement>(null);
  const highs = useRef<HTMLDivElement>(null);
  const goTo = useGoTo();
  const index = projects.indexOf(p);
  const nextIndex = (index + 1) % projects.length;
  useInView(specs, 0.2);
  useInView(highs, 0.2);

  useEffect(() => {
    document.title = `${p.title} — ${site.name}`;
  }, [p]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Apple-style pinned headline: the tagline builds word by word on scroll.
        gsap
          .timeline({
            scrollTrigger: { trigger: '.pp-hero', start: 'top top', end: '+=90%', pin: true, scrub: 0.5 },
            defaults: { ease: 'none' },
          })
          .fromTo('.pp-hero__title', { scale: 0.88 }, { scale: 1 }, 0)
          .fromTo('.pp-hero__tag .w', { opacity: 0.1 }, { opacity: 1, stagger: 0.12 }, 0.05)
          .fromTo('.pp-hero__meta', { opacity: 0, y: 24 }, { opacity: 1, y: 0 }, 0.55);

        // Product reveal: the frame scales up into place.
        gsap.fromTo(
          '.pp-reveal__frame',
          { scale: 0.8, rotate: -2.5 },
          {
            scale: 1,
            rotate: 0,
            ease: 'none',
            scrollTrigger: { trigger: '.pp-reveal', start: 'top bottom', end: 'center 60%', scrub: 0.5 },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [p.slug] },
  );

  return (
    <article className="pp hand-col" ref={root}>
      <section className="pp-hero">
        <div className="pp-hero__stage wrap">
          <a
            className="pp-back btn"
            href="/#works"
            onClick={(e) => {
              e.preventDefault();
              goTo('works');
            }}
          >
            &lt;-- All works
          </a>
          <p className="chapter-label">
            <b>RUN</b> {p.slug.toUpperCase()}.EXE · {p.kind}
          </p>
          <div className="pp-hero__title">
            <AsciiTitle as="h1" text={`${p.title}.`} trigger="mount" maxSize="30px" />
          </div>
          <p className="pp-hero__tag">
            {p.tagline.split(' ').map((w, i) => (
              <span className="w" key={i}>
                {w}{' '}
              </span>
            ))}
          </p>
          <div className="pp-hero__meta">
            <RarityBadge tier={p.tier} />
            <p className="pp-hero__roast">“{p.roast}”</p>
          </div>
        </div>
      </section>

      <section className="pp-reveal wrap" aria-label="Media">
        <DecoFrame className="pp-reveal__frame" title={p.video ? `${p.slug}.mp4` : `${p.slug}.art`} meta="[x]">
          {p.video ? (
            <video className="pp-reveal__video" src={p.video.src} poster={p.video.poster} controls playsInline preload="metadata" />
          ) : (
            <div className="pp-reveal__art">
              <KeyArt project={p} index={index} large />
            </div>
          )}
        </DecoFrame>
      </section>

      <section className="pp-over wrap" aria-labelledby="pp-over-title">
        <h2 id="pp-over-title" className="pp-h2">
          Overview
        </h2>
        <div className="pp-over__body">
          {p.overview.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
          <ul className="pp-tags" aria-label="Tags">
            {p.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pp-specs wrap" aria-labelledby="pp-specs-title">
        <h2 id="pp-specs-title" className="pp-h2">
          Spec sheet
        </h2>
        <dl className="specs" ref={specs}>
          {p.specs.map(([k, v], i) => (
            <div className="specs__row" key={k} style={{ ['--i' as string]: i }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="pp-high wrap" aria-label="Highlights">
        <div className="highs" ref={highs}>
          {p.highlights.map((h, i) => (
            <div className="highs__tile" key={h.label} style={{ ['--i' as string]: i }}>
              <span className="highs__big">
                <TermText text={h.label} />
              </span>
              <p>{h.text}</p>
            </div>
          ))}
        </div>
      </section>

      {p.links.length > 0 && (
        <section className="pp-links wrap" aria-label="Links">
          {p.links.map((l) => (
            <a key={l.href} className="pp-link btn" href={l.href} target="_blank" rel="noreferrer">
              {l.label} <span aria-hidden="true">^</span>
            </a>
          ))}
        </section>
      )}

      <nav className="pp-next wrap" aria-label="Next project">
        <NextCard project={projects[nextIndex]} index={nextIndex} />
      </nav>
    </article>
  );
}

export default function ProjectPage() {
  const { slug } = useParams();
  const project = getProject(slug);
  if (!project) return <NotFound />;
  return <ProjectView key={project.slug} project={project} />;
}
