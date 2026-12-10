/**
 * Tiny procedural SFX (WebAudio), CC0-equivalent: no files. Placeholder-quality but immediate,
 * so mechanics are never silent in gyms (studioigor mechanics.md §6).
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function burst(freq: number, dur: number, gain: number, type: 'noise' | OscillatorType, sweepTo?: number): void {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  g.connect(master);
  if (type === 'noise') {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    src.connect(f).connect(g);
    src.start(t);
    src.stop(t + dur);
  } else {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweepTo) o.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur);
  }
}

export const sfx = {
  unlock: () => void ac(),
  swing: (heavy = false) => burst(heavy ? 900 : 1600, heavy ? 0.16 : 0.09, 0.25, 'noise', heavy ? 300 : 700),
  hit: (strength = 1) => {
    burst(220 * strength, 0.08, 0.5, 'noise', 90);
    burst(120, 0.1, 0.35, 'square', 50);
  },
  kill: () => {
    burst(160, 0.22, 0.55, 'noise', 60);
    burst(90, 0.25, 0.4, 'sawtooth', 40);
  },
  roll: () => burst(500, 0.14, 0.18, 'noise', 200),
  hurt: () => burst(300, 0.18, 0.45, 'sawtooth', 120),
  groan: () => burst(110, 0.35, 0.12, 'sawtooth', 80),
  denied: () => burst(180, 0.06, 0.15, 'square'),
  pistol: () => {
    burst(1800, 0.12, 0.7, 'noise', 300);
    burst(140, 0.12, 0.5, 'square', 50);
  },
  shotgun: () => {
    burst(900, 0.3, 0.9, 'noise', 120);
    burst(80, 0.3, 0.6, 'sawtooth', 35);
  },
  reload: () => burst(2400, 0.05, 0.2, 'square', 1800),
  dryFire: () => burst(3000, 0.03, 0.2, 'square'),
  draw: () => burst(1200, 0.06, 0.15, 'noise', 2400),
};
