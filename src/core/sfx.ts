type Tone = readonly [frequency: number, endFrequency: number, duration: number, delay?: number];

interface Voice {
  wave: OscillatorType;
  gain: number;
  tones: readonly Tone[];
}

const VOICES = {
  jump: { wave: 'triangle', gain: 0.08, tones: [[220, 650, 0.105]] },
  coin: {
    wave: 'sine',
    gain: 0.13,
    tones: [
      [740, 990, 0.075],
      [1175, 1480, 0.125, 0.04],
    ],
  },
  stomp: { wave: 'square', gain: 0.075, tones: [[205, 59, 0.13]] },
  hurt: {
    wave: 'sawtooth',
    gain: 0.075,
    tones: [
      [360, 125, 0.14],
      [140, 72, 0.15, 0.06],
    ],
  },
  land: { wave: 'triangle', gain: 0.06, tones: [[105, 45, 0.065]] },
  goal: {
    wave: 'triangle',
    gain: 0.105,
    tones: [
      [392, 402, 0.16],
      [523, 540, 0.17, 0.07],
      [659, 685, 0.19, 0.14],
      [784, 790, 0.28, 0.21],
    ],
  },
  menu: { wave: 'sine', gain: 0.105, tones: [[480, 740, 0.072]] },
  relay: {
    wave: 'triangle',
    gain: 0.12,
    tones: [
      [330, 515, 0.09],
      [660, 880, 0.12, 0.06],
    ],
  },
  glitch: {
    wave: 'square',
    gain: 0.032,
    tones: [
      [180, 240, 0.07],
      [240, 145, 0.1, 0.13],
    ],
  },
  echo: {
    wave: 'sawtooth',
    gain: 0.07,
    tones: [
      [145, 300, 0.21],
      [233, 116, 0.31, 0.11],
    ],
  },
} as const satisfies Record<string, Voice>;

let context: AudioContext | undefined;

export function playSfx(name: keyof typeof VOICES): void {
  if (typeof window === 'undefined' || !window.AudioContext) return;
  try {
    const audio = (context ??= new window.AudioContext());
    const play = () => {
      if (audio.state !== 'running') return;
      const voice: Voice = VOICES[name];
      for (const [frequency, endFrequency, duration, delay = 0] of voice.tones) {
        const start = audio.currentTime + delay;
        const end = start + duration;
        const oscillator = audio.createOscillator();
        const envelope = audio.createGain();
        oscillator.type = voice.wave;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end);
        envelope.gain.setValueAtTime(0.001, start);
        envelope.gain.linearRampToValueAtTime(voice.gain, start + 0.009);
        envelope.gain.exponentialRampToValueAtTime(0.001, end);
        oscillator.connect(envelope).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(end);
      }
    };
    if (audio.state === 'running') play();
    else if (navigator.userActivation?.hasBeenActive)
      void audio
        .resume()
        .then(play)
        .catch(() => {});
  } catch {
    // Audio is optional on devices without Web Audio.
  }
}
