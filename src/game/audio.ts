import type { Settings } from '../settings';
import type { SenseKind } from '../sim/diag/senses';
import { PcSounds } from './pcSounds';

/** All sounds are synthesized with WebAudio (no audio files). Starts on the first user gesture. */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noise!: AudioBuffer;
  private ambienceStarted = false;
  private fanGain: GainNode | null = null;
  private vols = { master: 0.8, sfx: 0.9, amb: 0.5, music: 0.3 };
  private music!: GainNode;
  private musicTimer = 0;
  private musicStep = 0;
  private fanFilter: BiquadFilterNode | null = null;
  private whineGain: GainNode | null = null;
  private odd: PcSounds | null = null;
  /** 0..1: how close the player is to the PC on the workbench. */
  nearPc = 1;

  /** Must be called from a user gesture (click / key). Safe to call repeatedly. */
  init(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.amb = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.amb.connect(this.master);
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
    }
    void this.ctx.resume();
    this.startAmbience();
    this.startMusic();
  }

  setSettings(s: Settings): void {
    this.vols = { master: s.volumeMaster, sfx: s.volumeSfx, amb: s.volumeAmbience, music: s.volumeMusic ?? 0.3 };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.vols.master;
    this.sfx.gain.value = this.vols.sfx;
    this.amb.gain.value = this.vols.amb;
    this.music.gain.value = this.vols.music * 0.5;
  }

  /** Slow generated background music: soft pad chords with a few plucked notes (no files needed). */
  private startMusic(): void {
    if (!this.ctx || this.musicTimer) return;
    const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
    const hz = (n: number): number => 440 * 2 ** ((n - 69) / 12);
    const bar = (): void => {
      const c = this.ctx;
      if (!c || c.state !== 'running') return;
      const chord = chords[this.musicStep++ % chords.length]!;
      const t = c.currentTime + 0.05;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      lp.connect(this.music);
      for (const n of chord) {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'triangle';
        o.frequency.value = hz(n);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12, t + 2);
        g.gain.linearRampToValueAtTime(0, t + 7.5);
        o.connect(g).connect(lp);
        o.start(t);
        o.stop(t + 8);
      }
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.55) continue;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'sine';
        o.frequency.value = hz(chord[i % 3]! + 12);
        const w = t + 1 + i * 1.8;
        g.gain.setValueAtTime(0, w);
        g.gain.linearRampToValueAtTime(0.1, w + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, w + 1.6);
        o.connect(g).connect(lp);
        o.start(w);
        o.stop(w + 1.8);
      }
    };
    bar();
    this.musicTimer = window.setInterval(bar, 7000);
  }

  private startAmbience(): void {
    if (!this.ctx || this.ambienceStarted) return;
    this.ambienceStarted = true;
    const c = this.ctx;
    // Room tone: heavily low-passed noise
    const n = c.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const g = c.createGain();
    g.gain.value = 0.35;
    n.connect(lp).connect(g).connect(this.amb);
    n.start();
    // Mains hum + a faint fan whirr
    for (const [f, vol] of [[50, 0.05], [100, 0.025]] as const) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = c.createGain();
      og.gain.value = vol;
      o.connect(og).connect(this.amb);
      o.start();
    }
    const fan = c.createBufferSource();
    fan.buffer = this.noise;
    fan.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.7;
    const fg = c.createGain();
    fg.gain.value = 0.015;
    fan.connect(bp).connect(fg).connect(this.amb);
    fan.start();
  }

  private burst(opts: { dur: number; filter: BiquadFilterType; freq: number; q?: number; gain: number; when?: number }): void {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + (opts.when ?? 0);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = opts.filter;
    f.frequency.value = opts.freq;
    f.Q.value = opts.q ?? 1;
    const g = c.createGain();
    g.gain.setValueAtTime(opts.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random() * 1.5, opts.dur + 0.05);
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', when = 0, slideTo?: number): void {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  footstep(sprint = false): void {
    this.burst({ dur: 0.09, filter: 'lowpass', freq: 300 + Math.random() * 350, gain: sprint ? 0.55 : 0.4 });
    this.tone(70 + Math.random() * 20, 0.08, 0.25, 'sine');
  }

  /** Item pick-up / put-down; strength 0..1 scales loudness with weight. */
  clack(strength = 0.5): void {
    const g = 0.25 + strength * 0.5;
    this.burst({ dur: 0.05, filter: 'highpass', freq: 1800, gain: g });
    this.tone(620 - strength * 220, 0.07, g * 0.5, 'triangle', 0, 260);
  }

  whoosh(): void {
    this.burst({ dur: 0.25, filter: 'bandpass', freq: 700, q: 0.8, gain: 0.18 });
  }

  bell(): void {
    for (const [f, d] of [[1318, 1.3], [1760, 1.0], [2637, 0.6]] as const) this.tone(f, d, 0.12, 'sine');
    this.tone(1318, 1.3, 0.1, 'sine', 0.28);
    this.tone(1760, 1.0, 0.08, 'sine', 0.28);
  }

  uiClick(): void {
    this.tone(1300, 0.03, 0.18, 'square');
  }

  error(): void {
    this.tone(180, 0.15, 0.2, 'sawtooth');
  }

  /** Screwdriver ratchet tick while turning a screw. */
  screwTick(p = 0): void {
    this.burst({ dur: 0.03, filter: 'bandpass', freq: 3000 + p * 1200, q: 4, gain: 0.22 });
    this.tone(2200 + p * 900, 0.02, 0.06, 'square');
  }

  /** Last turn: the screw comes free (or bites home) with a little metallic ping. */
  screwDone(out: boolean): void {
    this.burst({ dur: 0.05, filter: 'highpass', freq: 2800, gain: 0.35 });
    this.tone(out ? 1500 : 900, 0.12, 0.18, 'triangle', 0, out ? 2200 : 700);
    this.tone(out ? 3100 : 1800, 0.08, 0.1, 'sine', 0.03);
  }

  /** Bit slips out of a screw head (wrong tool). */
  slip(): void {
    this.burst({ dur: 0.12, filter: 'highpass', freq: 3500, gain: 0.3 });
    this.tone(900, 0.1, 0.12, 'sawtooth', 0, 300);
  }

  /** A part clicks into its slot. */
  seat(): void {
    this.burst({ dur: 0.04, filter: 'highpass', freq: 2500, gain: 0.45 });
    this.tone(520, 0.08, 0.3, 'triangle', 0, 240);
    this.tone(780, 0.05, 0.15, 'square', 0.05);
  }

  /** Motherboard speaker: S = short, L = long. */
  beeps(pattern: readonly ('S' | 'L')[]): void {
    let t = 0;
    for (const b of pattern) {
      const d = b === 'S' ? 0.11 : 0.4;
      this.tone(2400, d, 0.12, 'square', t);
      t += d + 0.12;
    }
  }

  /** Case/CPU fan hum while the PC runs. */
  setFan(on: boolean, load = 0, whine = false): void {
    if (!this.ctx) return;
    if (!this.fanGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 420;
      f.Q.value = 0.7;
      this.fanFilter = f;
      this.fanGain = this.ctx.createGain();
      this.fanGain.gain.value = 0;
      src.connect(f).connect(this.fanGain).connect(this.sfx);
      src.start();
    }
    // fans spin faster (higher, louder) under load
    this.fanGain.gain.setTargetAtTime(on ? 0.11 + 0.1 * load : 0, this.ctx.currentTime, 0.25);
    this.fanFilter?.frequency.setTargetAtTime(380 + 320 * load, this.ctx.currentTime, 0.4);
    if (!this.whineGain) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 5600;
      this.whineGain = this.ctx.createGain();
      this.whineGain.gain.value = 0;
      o.connect(this.whineGain).connect(this.sfx);
      o.start();
    }
    this.whineGain.gain.setTargetAtTime(on && whine ? 0.012 : 0, this.ctx.currentTime, 0.3);
  }

  /** Odd noises of the PC on the workbench (empty = quiet). */
  setOdd(kinds: readonly SenseKind[]): void {
    if (!this.ctx || (!this.odd && !kinds.length)) return;
    this.odd ??= new PcSounds(this.ctx, this.sfx);
    this.odd.set(kinds, this.nearPc);
  }

  /** Electric snap: something burnt gets power. */
  zap(): void {
    this.burst({ dur: 0.03, filter: 'highpass', freq: 4000, gain: 0.5 });
    this.burst({ dur: 0.5, filter: 'highpass', freq: 5000, gain: 0.08, when: 0.05 });
  }

  /** Cloth over a sticky stain. */
  wipe(): void {
    for (const [i, f] of [900, 1300, 1000].entries()) this.burst({ dur: 0.16, filter: 'bandpass', freq: f, q: 1.2, gain: 0.22, when: i * 0.12 });
    this.tone(1200, 0.12, 0.06, 'sine', 0.4, 1700);
  }

  /** Case power button: soft, tactile push with a small thud. */
  pcButton(): void {
    this.burst({ dur: 0.025, filter: 'bandpass', freq: 900, q: 2, gain: 0.35 });
    this.tone(150, 0.07, 0.3, 'sine', 0, 90);
    this.tone(1800, 0.015, 0.08, 'square', 0.04);
  }

  /** PSU rocker switch: hard two-stage clack. */
  rocker(): void {
    this.burst({ dur: 0.02, filter: 'highpass', freq: 2800, gain: 0.5 });
    this.tone(420, 0.04, 0.25, 'square', 0, 250);
    this.burst({ dur: 0.03, filter: 'bandpass', freq: 1800, q: 4, gain: 0.4, when: 0.055 });
    this.tone(700, 0.03, 0.15, 'square', 0.055);
  }

  /** Monitor bezel button: light plastic click. */
  monButton(): void {
    this.burst({ dur: 0.015, filter: 'highpass', freq: 3500, gain: 0.3 });
    this.tone(2600, 0.02, 0.07, 'triangle');
  }

  /** PSU rocker / power button click. */
  switchClick(): void {
    this.burst({ dur: 0.03, filter: 'bandpass', freq: 1500, q: 3, gain: 0.4 });
    this.tone(260, 0.05, 0.2, 'square');
  }
}
