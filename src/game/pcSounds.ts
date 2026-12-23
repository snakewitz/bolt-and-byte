import type { SenseKind } from '../sim/diag/senses';

const LOOP = 2;
const VOLUME: Partial<Record<SenseKind, number>> = { grind: 0.3, rattle: 0.3, tick: 0.22, whine: 0.05, click: 0.4, fizz: 0.07 };

/** One seamless two-second loop of an odd PC noise, calculated sample by sample (no audio files). */
function loop(kind: SenseKind, rate: number): Float32Array<ArrayBuffer> {
  const n = LOOP * rate;
  const out = new Float32Array(n);
  /** A short knock: noise plus a tone, both dying away quickly. */
  const knock = (at: number, hz: number, decay: number, gain: number, noise: number): void => {
    const from = Math.floor(at * rate);
    const len = Math.floor(decay * 6 * rate);
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const j = (from + i) % n;
      out[j] = out[j]! + Math.exp(-t / decay) * gain * (Math.sin(t * hz * 6.283) * (1 - noise) + (Math.random() * 2 - 1) * noise);
    }
  };
  switch (kind) {
    case 'rattle':
      for (let i = 0; i < 26; i++) knock(i / 13, i % 2 ? 210 : 160, 0.011, 0.6 + 0.4 * Math.sin(i * 1.9), 0.35);
      break;
    case 'tick':
      for (let i = 0; i < 44; i++) knock(i / 22, 1500, 0.004, 0.75 + 0.25 * (i % 3 ? 0 : 1), 0.45);
      break;
    case 'click':
      for (const t of [0.1, 0.38, 1.15]) {
        knock(t, 950, 0.006, 1, 0.3);
        knock(t + 0.035, 420, 0.01, 0.5, 0.2);
      }
      break;
    case 'whine':
      for (let i = 0; i < n; i++) out[i] = 0.6 * Math.sin((i / rate) * 3100 * 6.2831853) + 0.4 * Math.sin((i / rate) * 3112 * 6.2831853);
      break;
    default: {
      let low = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const white = Math.random() * 2 - 1;
        if (kind === 'grind') {
          low += (white - low) * 0.16;
          const jerk = Math.max(0, Math.sin(t * 5 * 6.2831853)) ** 2;
          out[i] = low * 2.4 * (0.12 + 0.88 * jerk) + 0.12 * jerk * Math.sin(t * 92 * 6.2831853);
        } else {
          out[i] = (white - low) * (0.55 + 0.45 * Math.sin(t * 7 * 3.14159265));
          low = white;
        }
      }
    }
  }
  return out;
}

/** Noises of a PC with a problem: they fade in while it runs and get quieter when the player walks away. */
export class PcSounds {
  private gains = new Map<SenseKind, GainNode>();
  private key = '';

  constructor(private ctx: AudioContext, private out: AudioNode) {}

  set(kinds: readonly SenseKind[], near: number): void {
    const key = `${kinds.join()}|${Math.round(near * 20)}`;
    if (key === this.key) return;
    this.key = key;
    for (const k of kinds) if (VOLUME[k] && !this.gains.has(k)) this.gains.set(k, this.start(k));
    for (const [k, g] of this.gains) g.gain.setTargetAtTime(kinds.includes(k) ? VOLUME[k]! * near : 0, this.ctx.currentTime, 0.15);
  }

  private start(kind: SenseKind): GainNode {
    const c = this.ctx;
    const data = loop(kind, c.sampleRate);
    const buf = c.createBuffer(1, data.length, c.sampleRate);
    buf.copyToChannel(data, 0);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(g).connect(this.out);
    src.start();
    return g;
  }
}
