import { useEffect, useState } from 'react';

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

export function useAmbientAudio() {
  const [playing, setPlaying] = useState(false);
  const [engine] = useState<{ context?: AudioContext; volume?: GainNode }>({});

  useEffect(() => () => {
    const context = engine.context;
    engine.context = undefined;
    engine.volume = undefined;
    if (context) void context.close();
  }, [engine]);

  async function toggle() {
    if (!window.AudioContext) return;
    if (!engine.context) {
      const context = new AudioContext();
      const volume = context.createGain();
      const pad = context.createGain();
      volume.gain.value = 0;
      pad.gain.value = .8;
      pad.connect(volume);
      volume.connect(context.destination);
      for (const [frequency, amplitude] of [[55, .2], [82.41, .15], [110, .07], [164.81, .035]]) {
        const tone = context.createOscillator();
        const toneVolume = context.createGain();
        tone.frequency.value = frequency;
        toneVolume.gain.value = amplitude;
        tone.connect(toneVolume).connect(pad);
        tone.start();
      }
      const drift = context.createOscillator();
      const driftWidth = context.createGain();
      drift.frequency.value = .13;
      driftWidth.gain.value = .12;
      drift.connect(driftWidth).connect(pad.gain);
      drift.start();
      engine.context = context;
      engine.volume = volume;
    }

    const { context, volume } = engine;
    if (!volume) return;

    try {
      await context.resume();
      volume.gain.cancelScheduledValues(context.currentTime);
      volume.gain.setTargetAtTime(playing ? 0 : .16, context.currentTime, .35);
      setPlaying(!playing);
    } catch {
      setPlaying(false);
    }
  }

  return { playing, toggle, available: Boolean(window.AudioContext) };
}
