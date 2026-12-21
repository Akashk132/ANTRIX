import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Github, X } from 'lucide-react';
import { projects, projectWaypoints, type Project } from '../content';

function GitHubLink({ project }: { project: Project }) {
  return project.github
    ? <a className="text-link" href={project.github} target="_blank" rel="noreferrer"><Github size={16} /> GitHub <ArrowUpRight size={13} /></a>
    : <button className="text-link unavailable" type="button" disabled title="Repository link pending"><Github size={16} /> GitHub <span className="pending-mark">Pending</span></button>;
}

function Technologies({ project }: { project: Project }) {
  return (
    <ul className="tech-list" aria-label="Technologies">
      {project.technologies.map((technology) => <li key={technology}>{technology}</li>)}
    </ul>
  );
}

export default function ProjectGalaxy({ reduced }: { reduced: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState<Project | null>(null);

  useEffect(() => {
    const stops = [...(log.current?.children ?? [])];
    let observer: IntersectionObserver;
    const watch = () => {
      observer?.disconnect();
      const top = Math.round(innerHeight*.48);
      const bottom = Math.round(innerHeight*.44);
      observer = new IntersectionObserver((entries) => {
        const stop = entries.find((entry) => entry.isIntersecting);
        if (stop) setIndex(stops.indexOf(stop.target));
      }, { rootMargin: `-${top}px 0px -${bottom}px` });
      for (const stop of stops) observer.observe(stop);
    };
    watch();
    window.addEventListener('resize', watch);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', watch);
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element || !active) return;
    element.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      if (element.open) element.close();
      opener.current?.focus({ preventScroll: true });
    };
  }, [active]);

  return (
    <>
      <div className="project-flyby">
        <div className="flyby-controls" role="group" aria-label="Project waypoints"
          style={{ '--project-color': projects[index].color } as CSSProperties}>
          {projects.map((project, position) => (
            <button type="button" key={project.id} aria-label={'Go to ' + project.title}
              aria-current={position === index ? 'location' : undefined} title={project.title}
              onClick={() => log.current?.children[position]?.scrollIntoView({
                behavior: reduced ? 'auto' : 'smooth', block: 'center',
              })} />
          ))}
        </div>
        <ol className="flyby-log" ref={log}>
          {projects.map((project, position) => (
            <li className="project-stop" key={project.id} data-flight={projectWaypoints[position]} data-flight-anchor="center"
              style={{ '--project-color': project.color } as CSSProperties}>
              <article className="project-copy">
                <span className="project-category">{project.category}</span>
                <h3>{project.title}</h3>
                <p>{project.description}</p>
                <Technologies project={project} />
                <div className="project-actions">
                  <button className="text-link project-open" type="button" aria-haspopup="dialog"
                    onClick={(event) => { opener.current = event.currentTarget; setActive(project); }}>
                    View Project <ArrowUpRight size={16} />
                  </button>
                  <GitHubLink project={project} />
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>
      <dialog className="project-dialog" ref={dialog} aria-labelledby="project-dialog-title"
        onClose={() => setActive(null)} onCancel={() => setActive(null)}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        {active && (
          <div className="project-modal-content" style={{ '--project-color': active.color } as CSSProperties}>
            <button type="button" className="icon-button dialog-close" aria-label="Close project details"
              onClick={() => dialog.current?.close()} autoFocus><X size={23} /></button>
            <div className="project-copy">
              <span className="project-category">{active.category}</span>
              <h2 id="project-dialog-title">{active.title}</h2>
              <p>{active.detail}</p>
              <h3 className="architecture-title">Technical architecture</h3>
              <ol className="project-architecture">
                {active.architecture.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <Technologies project={active} />
              <div className="project-actions">
                <GitHubLink project={active} />
                {active.url && <a className="text-link" href={active.url} target="_blank" rel="noreferrer">Project Website <ArrowUpRight size={16} /></a>}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
