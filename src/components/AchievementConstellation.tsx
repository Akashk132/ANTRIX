import { useState } from 'react';
import { Award, Flame, Orbit, Trophy } from 'lucide-react';
import { achievements } from '../content';

const icons = { trophy: Trophy, flame: Flame, orbit: Orbit, award: Award };
const positions = [[165, 203], [241, 81], [375, 151], [455, 224]];

export default function AchievementConstellation() {
  const [active, setActive] = useState(0);

  return (
    <div className="achievement-layout">
      <div className="constellation-scene" data-scene>
        <svg viewBox="0 0 540 340" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="constellation-gradient" x1="58" y1="280" x2="485" y2="65" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6050e3" /><stop offset=".53" stopColor="#a896f9" /><stop offset="1" stopColor="#c6e2ff" />
            </linearGradient>
            <radialGradient id="star-glow">
              <stop stopColor="#aba2ff" stopOpacity=".38" /><stop offset="1" stopColor="#8a71ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d="M59 244 165 203 241 81 375 151 479 66 455 224 350 286 165 203" stroke="#292244" />
          <path className="constellation-trail" pathLength="100" d="M59 244 165 203 241 81 375 151 479 66 455 224 350 286 165 203"
            stroke="url(#constellation-gradient)" strokeWidth="1.4" strokeDasharray="100" />
          {[[59, 244], [165, 203], [241, 81], [375, 151], [479, 66], [455, 224], [350, 286]].map(([x, y], index) => (
            <g key={x}>
              <circle cx={x} cy={y} r={index % 2 ? 37 : 23} fill="url(#star-glow)" />
              <circle cx={x} cy={y} r={index % 2 ? 11 : 7} stroke="#9991df" strokeOpacity=".29" />
              <circle cx={x} cy={y} r={index % 2 ? 4 : 2.6} fill="#e2d8ff" />
            </g>
          ))}
          <path d="M78 78v14m-7-7h14m353 222v12m-6-6h12M312 29v12m-6-6h12m187 167v10m-5-5h10"
            stroke="#a397e4" strokeOpacity=".53" />
          <path d="M90 158h1m52-76h1m58 215h1m66-115h1m44-62h1m95 66h1m84 89h1m-23-159h1"
            stroke="#c0b7ff" strokeOpacity=".78" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {achievements.map(({ title }, index) => {
          const [x, y] = positions[index];
          return (
            <button key={title} type="button" className="constellation-point" aria-label={title}
              aria-pressed={active === index} title={title}
              style={{ left: x / 540 * 100 + '%', top: y / 340 * 100 + '%' }}
              onClick={() => setActive(index)}
              onPointerEnter={(event) => { if (event.pointerType === 'mouse') setActive(index); }} />
          );
        })}
      </div>
      <ol className="achievement-list">
        {achievements.map((achievement, index) => {
          const Icon = icons[achievement.icon];
          return (
            <li key={achievement.title} data-reveal>
              <button type="button" aria-pressed={active === index} onClick={() => setActive(index)}>
                <span className="achievement-icon"><Icon size={21} strokeWidth={1.6} /></span>
                <span><strong>{achievement.title}</strong><small>{achievement.distinction}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
