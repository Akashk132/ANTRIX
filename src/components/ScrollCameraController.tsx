import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { sections, type SectionId } from '../content';
import { type FlightState } from '../flight/route';
import { smoothStops } from '../flight/timing';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

export function ScrollCameraController({ reduced, flight, onSection }: {
  reduced: boolean;
  flight: RefObject<FlightState>;
  onSection: (section: SectionId) => void;
}) {
  useEffect(() => {
    const stages = [...document.querySelectorAll<HTMLElement>('[data-flight]')];
    const waypoints = sections.flatMap(({ id }) => {
      const element = document.getElementById(id);
      return element ? [{ id, element, position: 0 }] : [];
    });
    const indicators = document.querySelectorAll<HTMLElement>('.header-progress, .flight-path');
    let active: SectionId | undefined;
    let scrollExtent = 1;

    function updateNavigation() {
      const scroll = scrollY;
      flight.current.scroll = scroll;
      const readingLine = scroll + Math.min(innerHeight * .43, 370);
      const upcoming = waypoints.findIndex(({ position }) => position > readingLine);
      const index = upcoming === -1 ? waypoints.length - 1 : Math.max(0, upcoming - 1);
      const current = waypoints[index];
      if (current && active !== current.id) {
        active = current.id;
        onSection(current.id);
      }
      const progress = String(Math.max(0, Math.min(1, scroll / scrollExtent)));
      for (const indicator of indicators) indicator.style.setProperty('--flight-progress', progress);
    }

    function measure() {
      const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
      const end = ScrollTrigger.maxScroll(window);
      scrollExtent = Math.max(1, end);
      let previous = -1;
      const stops = stages.map((stage) => {
        const rect = stage.getBoundingClientRect();
        const centered = stage.dataset.flightAnchor === 'center';
        const top = scrollY + rect.top - (centered ? innerHeight * .52 - rect.height * .5 : header);
        const scroll = Math.min(end, Math.max(previous + 1, top));
        previous = scroll;
        return { scroll, progress: Number(stage.dataset.flight) };
      }).filter((stage) => stage.scroll < end);
      stops.push({ scroll: end, progress: 1 });
      flight.current.stops = smoothStops(stops);
      for (const waypoint of waypoints) waypoint.position = scrollY + waypoint.element.getBoundingClientRect().top;
      updateNavigation();
    }

    const context = gsap.context(() => {
      measure();
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: updateNavigation, onRefresh: measure });
      if (reduced) return;
      gsap.fromTo('.constellation-trail', { strokeDashoffset: 100 }, {
        strokeDashoffset: 0, ease: 'none',
        scrollTrigger: { trigger: '#achievements', start: 'top 82%', end: 'center 52%', scrub: .7 },
      });
      gsap.fromTo('.mission-log', { '--mission-progress': 0 }, {
        '--mission-progress': 1, ease: 'none',
        scrollTrigger: { trigger: '#experience', start: 'top 74%', end: 'center 51%', scrub: .65 },
      });
    });

    return () => {
      context.revert();
      for (const indicator of indicators) indicator.style.removeProperty('--flight-progress');
    };
  }, [reduced, flight, onSection]);

  return null;
}

export function flyTo(id: SectionId, reduced: boolean, cinematic: boolean, onComplete: () => void) {
  const target = document.getElementById(id);
  if (!target) return;
  gsap.killTweensOf(window);
  if (reduced) {
    target.scrollIntoView();
    onComplete();
    return;
  }
  const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
  gsap.to(window, {
    duration: cinematic ? .9 : .64,
    scrollTo: { y: id === 'home' ? 0 : target, offsetY: id === 'home' ? 0 : header, autoKill: true },
    ease: 'power2.inOut',
    onComplete,
  });
}
