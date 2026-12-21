import { useState, type CSSProperties, type RefObject } from 'react';
import { ArrowUpRight, CircleDot } from 'lucide-react';
import { skills } from '../content';

export default function SkillSolarSystem({ activate, markers }: {
  activate: (index: number) => void;
  markers: RefObject<(HTMLButtonElement | null)[]>;
}) {
  const [selected, setSelected] = useState(3);
  const skill = skills[selected];

  function select(index: number) {
    setSelected(index);
    activate(index);
  }

  return (
    <>
      <div className="skills-controls">
        <div className="skill-list" role="group" aria-label="Skills">
          {skills.map((item, index) => (
            <button key={item.name} type="button" aria-pressed={selected === index}
              onClick={() => select(index)} style={{ '--skill-color': item.color } as CSSProperties}>
              <span className="skill-indicator" />{item.name}<ArrowUpRight size={13} />
            </button>
          ))}
        </div>
        <div className="skill-readout" style={{ '--skill-color': skill.color } as CSSProperties}>
          <div className="readout-glyph"><CircleDot size={20} strokeWidth={1.45} /></div>
          <div aria-live="polite" aria-atomic="true">
            <div key={skill.name} className="readout-copy">
              <h3>{skill.name}</h3><p>{skill.description}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="skill-hotspots" role="group" aria-label="3D skill planets">
        {skills.map((item, index) => (
          <button key={item.name} ref={(element) => { markers.current[index] = element; }} hidden
            type="button" aria-label={item.name + ' planet'} aria-pressed={selected === index}
            style={{ '--skill-color': item.color } as CSSProperties} onClick={() => select(index)}>
            <span>{item.name}</span>
          </button>
        ))}
      </div>
    </>
  );
}
