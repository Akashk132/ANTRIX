import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { ArrowUpRight, List, Moon, Orbit, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { sections, type SectionId } from '../content';
import { useAmbientAudio } from '../cosmic';

export type Navigate = (event: MouseEvent<HTMLAnchorElement>, id: SectionId, cinematic?: boolean) => void;

export function CosmicNavigation({ active, navigate, alternate, toggleTheme, telemetry }: {
  active: SectionId;
  navigate: Navigate;
  alternate: boolean;
  toggleTheme: () => void;
  telemetry: RefObject<HTMLSpanElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const sound = useAmbientAudio();

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('pointerdown', dismissOutside);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('pointerdown', dismissOutside);
    };
  }, [open]);

  return (
    <header className="site-header">
      <div className="nav-inner">
        <a className="wordmark" href="#home" onClick={(event) => { setOpen(false); navigate(event, 'home'); }}>
          <span className="brand-mark"><Orbit size={20} strokeWidth={1.65} /></span>
          <span>AKASH<span className="wordmark-dot">.</span></span>
        </a>
        <div className="header-coordinates"><Coordinates active={active} telemetry={telemetry} /></div>
        <div className="nav-tools">
          <button type="button" className="icon-button theme-toggle" aria-label="Alternate color theme" aria-pressed={alternate}
            onClick={toggleTheme} title="Change color theme">{alternate ? <Sun size={17} /> : <Moon size={17} />}</button>
          {sound.available && <button type="button" className="icon-button sound-toggle" aria-label="Ambient sound" aria-pressed={sound.playing}
            onClick={() => void sound.toggle()} title="Toggle ambient sound">{sound.playing ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>}
          <div className="chapter-menu" ref={menu}>
            <button ref={toggle} id="menu-toggle" type="button" className="menu-toggle" aria-label="Chapters"
              aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
              {open ? <X size={17} /> : <List size={17} />}<span>Chapters</span>
            </button>
            <nav id="main-nav" className="chapter-panel" aria-label="Main navigation" hidden={!open}>
              {sections.map(({ id, label }, index) => (
                <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}
                  onClick={(event) => { setOpen(false); navigate(event, id); }}>
                  <span className="chapter-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{label}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </nav>
          </div>
        </div>
      </div>
      <div className="header-progress" aria-hidden="true" />
    </header>
  );
}

export function FlightPath({ active, navigate }: { active: SectionId; navigate: Navigate }) {
  return (
    <nav className="flight-path" aria-label="Flight path">
      <ol>
        {sections.map(({ id, label }) => (
          <li key={id}>
            <a href={'#' + id} aria-current={active === id ? 'location' : undefined}
              onClick={(event) => navigate(event, id, true)}>
              <span>{label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Coordinates({ active, telemetry }: { active: SectionId; telemetry: RefObject<HTMLSpanElement | null> }) {
  const section = sections.find(({ id }) => id === active)!;
  return (
    <div className="coordinates" aria-label={'Current section: ' + section.label}>
      <span className="signal-dot" />
      <span className="coordinates-name">{section.label}</span>
      <span className="coordinates-values" ref={telemetry} aria-hidden="true" />
    </div>
  );
}
