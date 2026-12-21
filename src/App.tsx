import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, Code2, Cpu, GitBranch, GraduationCap, Orbit, Radio, Shield, Smartphone } from 'lucide-react';
import { CosmicNavigation, FlightPath, type Navigate } from './components/CosmicNavigation';
import { flyTo, ScrollCameraController } from './components/ScrollCameraController';
import { SpaceBackground, StarCursor, type SceneStatus } from './components/SpaceBackground';
import SkillSolarSystem from './components/SkillSolarSystem';
import ProjectGalaxy from './components/ProjectGalaxy';
import AchievementConstellation from './components/AchievementConstellation';
import ContactPortal from './components/ContactPortal';
import { interests, missions, type SectionId } from './content';
import { useMediaQuery } from './cosmic';
import { type FlightState } from './flight/route';

const interestIcons = [Cpu, Shield, Code2, GitBranch, Radio, Smartphone];

function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="section-label"><span className="label-line" />{children}</div>;
}

function SectionHeading({ label, children, description }: { label: string; children: ReactNode; description?: string }) {
  return (
    <div className="section-heading">
      <div><SectionLabel>{label}</SectionLabel><h2>{children}</h2></div>
      {description && <p>{description}</p>}
    </div>
  );
}

function Transit({ id, at, name, children }: {
  id: 'orbit' | 'asteroids' | 'nebula';
  at: number;
  name: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={'transit transit-' + id} data-flight={at} data-flight-anchor="center" tabIndex={-1} aria-labelledby={id + '-title'}>
      <div className="wrap transit-content">
        <h2 id={id + '-title'}>{name}</h2>
        <p>{children}</p>
      </div>
    </section>
  );
}

export default function App() {
  const [active, setActive] = useState<SectionId>('home');
  const [alternate, setAlternate] = useState(() => localStorage.getItem('akash-theme') === 'aurora');
  const [scene, setScene] = useState<SceneStatus>('loading');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const compact = useMediaQuery('(max-width: 740px)');
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const flight = useRef<FlightState>({ scroll: window.scrollY, stops: [], skill: null, signal: 0 });
  const markers = useRef<(HTMLButtonElement | null)[]>([]);
  const telemetry = useRef<HTMLSpanElement>(null);
  const mode = reduced ? 'static' : scene;

  useEffect(() => {
    document.documentElement.dataset.theme = alternate ? 'aurora' : 'violet';
    localStorage.setItem('akash-theme', alternate ? 'aurora' : 'violet');
  }, [alternate]);

  useEffect(() => {
    document.documentElement.dataset.scenery = mode;
    return () => { delete document.documentElement.dataset.scenery; };
  }, [mode]);

  const navigate: Navigate = (event, id, cinematic = false) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (window.location.hash !== '#' + id) window.history.pushState(null, '', '#' + id);
    flyTo(id, reduced, cinematic, () => document.getElementById(id)?.focus({ preventScroll: true }));
  };

  return (
    <>
      <a href="#home" className="skip-link">Skip to content</a>
      <SpaceBackground flight={flight} markers={markers} telemetry={telemetry} reduced={reduced}
        status={scene} setStatus={setScene} compact={compact} alternate={alternate} />
      <ScrollCameraController flight={flight} reduced={reduced} onSection={setActive} />
      <CosmicNavigation active={active} navigate={navigate} alternate={alternate} toggleTheme={() => setAlternate(!alternate)} telemetry={telemetry} />
      <FlightPath active={active} navigate={navigate} />
      <main>
        <section id="home" className="hero" data-flight={0} tabIndex={-1} aria-labelledby="hero-name">
          {(mode === 'static' || (compact && mode === 'loading')) && (
            <img className="static-planet" src={compact ? '/space/hero-mobile.webp' : '/space/hero.webp'}
              alt="" width="1280" height="853" fetchPriority="high" />
          )}
          <div className="hero-shade" aria-hidden="true" />
          <div className="hero-wrap wrap">
            <div className="hero-copy">
              <div className="hero-eyebrow"><span className="signal-dot" /> Exploring Ideas. Engineering Possibilities.</div>
              <h1 id="hero-name">AKASH</h1>
              <p className="hero-headline"><em>Beyond the Ordinary.</em></p>
              <p className="hero-role">Computer Science Engineer <b>·</b> AI/ML <b>·</b> Technology Explorer</p>
              <div className="hero-actions">
                <a className="button button-primary" href="#orbit" onClick={(event) => navigate(event, 'orbit', true)}>Begin the Flight <ArrowDown size={17} /></a>
                <a className="button button-secondary" href="#projects" onClick={(event) => navigate(event, 'projects')}>View My Projects <ArrowUpRight size={17} /></a>
              </div>
            </div>
            <div className="hero-bottom">
              <a className="scroll-cue" href="#orbit" onClick={(event) => navigate(event, 'orbit', true)}><span><ArrowDown size={14} /></span> Scroll to Fly</a>
            </div>
          </div>
        </section>

        <Transit id="orbit" at={.148} name="Orbital flyby">Skim Earth’s atmosphere and pass an orbiting survey probe.</Transit>
        <Transit id="asteroids" at={.226} name="Asteroid belt">Thread a path between drifting fragments.</Transit>
        <Transit id="nebula" at={.318} name="Nebula passage">Follow the light through a cloud of cosmic dust.</Transit>

        <section id="about" className="section about" data-flight={.435} tabIndex={-1} aria-labelledby="about-title">
          <div className="wrap about-layout">
            {mode === 'static' && <img className="static-astronaut" src="/space/astronaut.webp" alt="" width="900" height="600" loading="lazy" />}
            <div className="about-copy">
              <div><SectionLabel>About Me</SectionLabel><h2 id="about-title">The Human<br /> <em>Behind the Universe.</em></h2></div>
              <p>I am a Computer Science Engineering student at KLE Technological University. I enjoy exploring artificial intelligence, cybersecurity, wireless communication, software engineering and emerging technologies.</p>
              <div className="university"><GraduationCap size={18} /> KLE Technological University</div>
              <ul className="interest-list" aria-label="Areas of interest">
                {interests.map((interest, index) => {
                  const Icon = interestIcons[index];
                  return <li key={interest}><Icon size={16} strokeWidth={1.6} />{interest}</li>;
                })}
              </ul>
            </div>
          </div>
        </section>

        <section id="skills" className="section skills-section" data-flight={.525} tabIndex={-1} aria-label="Skills">
          <div className="wrap skill-chapter">
            <SectionHeading label="Skills">My Technology<br /> <em>Constellation.</em></SectionHeading>
            <SkillSolarSystem activate={(index) => { flight.current.skill = index; }} markers={markers} />
          </div>
        </section>

        <section id="projects" className="section projects-section" data-flight={.563} tabIndex={-1} aria-label="Projects">
          <div className="wrap">
            <SectionHeading label="Selected Projects" description="Scroll to approach each world, or choose a waypoint to fly directly to it.">Galaxies of<br /> <em>Innovation.</em></SectionHeading>
            <ProjectGalaxy reduced={reduced} />
          </div>
        </section>

        <section id="achievements" className="section achievements-section" data-flight={.833} tabIndex={-1} aria-label="Achievements">
          <div className="wrap">
            <SectionHeading label="Achievements">Constellations of <em>Success.</em></SectionHeading>
            <AchievementConstellation />
          </div>
        </section>

        <section id="experience" className="section experience-section" data-flight={.887} tabIndex={-1} aria-label="Experience">
          <div className="wrap experience-layout">
            <SectionHeading label="Experience">Space <em>Missions.</em></SectionHeading>
            <ol className="mission-log">
              {missions.map((mission) => (
                <li key={mission.organization}>
                  <span className="mission-marker"><Orbit size={20} strokeWidth={1.55} /></span>
                  <time dateTime={mission.start}>{mission.duration}</time>
                  <h3>{mission.organization}</h3>
                  <p className="mission-role">{mission.role}</p>
                  <p>{mission.description}</p>
                  <span className="mission-responsibility">{mission.responsibilities}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="milky-way" className="section milky-way-section" data-flight={.900} tabIndex={-1} aria-labelledby="milky-way-title">
          <div className="wrap milky-way-caption">
            <h2 id="milky-way-title">The Milky Way</h2>
            <a className="scroll-cue" href="#contact" onClick={(event) => navigate(event, 'contact', true)}>
              <span><ArrowDown size={14} /></span> Fly Through
            </a>
          </div>
        </section>

        <section id="contact" className="section contact-section" data-flight={.955} tabIndex={-1} aria-label="Contact">
          <div className="wrap">
            <SectionHeading label="Establish Connection" description="Let’s create something extraordinary.">
              The Universe Is Vast. <em>So Are the Possibilities.</em>
            </SectionHeading>
            <ContactPortal onSignal={() => { flight.current.signal++; }} />
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <a className="wordmark" href="#home" onClick={(event) => navigate(event, 'home', true)}>
            <span className="brand-mark"><Orbit size={20} strokeWidth={1.65} /></span><span>AKASH<span className="wordmark-dot">.</span></span>
          </a>
          <span className="footer-note">Exploring Ideas. Engineering Possibilities.</span>
          <a className="back-to-top" href="#home" onClick={(event) => navigate(event, 'home', true)}>Back to Top <ArrowUp size={16} /></a>
        </div>
      </footer>
      <StarCursor enabled={finePointer && !reduced} />
    </>
  );
}
