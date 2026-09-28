import { clamp } from '../utils/math';

export interface AudioFrame {
  dt: number;
  /** 0..1 creature proximity. */
  fear: number;
  /** -1..1 stereo position of the toilet relative to the camera. */
  toiletPan: number;
  /** 0..1 loudness of the dripping toilet (closer = louder). */
  toiletVolume: number;
}

/** Fully procedural WebAudio: no sound files. Starts on the first user gesture. */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private drone!: GainNode;
  private noise!: AudioBuffer;
  private dripTimer = 0;
  private heartTimer = 0;

  init(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Fluorescent hum: mains buzz and its harmonic through a lowpass.
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 420;
    const hum = ctx.createGain();
    hum.gain.value = 0.035;
    humFilter.connect(hum).connect(this.master);
    for (const f of [60, 120, 180.5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(humFilter);
      o.start();
    }

    // Dread drone that swells as creatures get close.
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 260;
    droneFilter.connect(this.drone).connect(this.master);
    for (const f of [41, 43.3, 61.7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(droneFilter);
      o.start();
    }
  }

  update(frame: AudioFrame): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.drone.gain.setTargetAtTime(frame.fear * 0.22, ctx.currentTime, 0.3);

    this.dripTimer -= frame.dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 1.3 + Math.random() * 0.6;
      this.drip(frame.toiletPan, frame.toiletVolume);
    }

    if (frame.fear > 0.25) {
      this.heartTimer -= frame.dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 1.05 - frame.fear * 0.6;
        this.heartbeat(frame.fear);
      }
    }
  }

  footstep(sprinting: boolean): void {
    this.noiseBurst({ freq: 380 + Math.random() * 120, q: 1.2, gain: sprinting ? 0.16 : 0.08, duration: 0.09 });
  }

  flush(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(1800, t + 0.4);
    f.frequency.exponentialRampToValueAtTime(200, t + 2.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 3);
  }

  /** Buzzy sawtooth with a flappy LFO, plus a breath of noise. `size` scales length and volume. */
  fart(size = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.3 + 0.35 * size + Math.random() * 0.15;
    const base = 65 + Math.random() * 45;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 1.35, t);
    o.frequency.exponentialRampToValueAtTime(base * 0.6, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 16 + Math.random() * 16;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = base * 0.4;
    lfo.connect(lfoDepth).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 650;
    f.Q.value = 5;
    const peak = Math.min(0.55, 0.32 * size);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.03);
    g.gain.setValueAtTime(peak, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
    this.noiseBurst({ freq: 240, q: 0.9, gain: 0.1 * size, duration: dur * 0.8 });
  }

  /** Short square-wave arpeggio for UI feedback. */
  blip(kind: 'pickup' | 'use' | 'levelup'): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const notes = kind === 'pickup' ? [660, 990] : kind === 'use' ? [440, 330] : [523, 659, 784, 1046];
    const step = kind === 'levelup' ? 0.1 : 0.06;
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * step;
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.6);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + step * 1.7);
    });
  }

  /** Pooped your pants. */
  squelch(): void {
    this.fart(2.2);
    this.noiseBurst({ freq: 180, q: 2.5, gain: 0.3, duration: 1.4, sweepTo: 90 });
  }

  /** The accident. */
  trickle(): void {
    this.noiseBurst({ freq: 2600, q: 3, gain: 0.25, duration: 2.2, sweepTo: 1400 });
  }

  sting(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    g.connect(this.master);
    for (const f of [220, 233, 311, 466]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 1.5);
      o.connect(g);
      o.start(t);
      o.stop(t + 1.6);
    }
    this.noiseBurst({ freq: 900, q: 0.5, gain: 0.3, duration: 0.8 });
  }

  private drip(pan: number, volume: number): void {
    const ctx = this.ctx;
    if (!ctx || volume <= 0.01) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25 * volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    o.connect(g).connect(p).connect(this.master);
    o.start(t);
    o.stop(t + 0.2);
  }

  private heartbeat(fear: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const offset of [0, 0.16]) {
      const t = ctx.currentTime + offset;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.35 * fear * (offset ? 0.7 : 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.2);
    }
  }

  private noiseBurst(opts: { freq: number; q: number; gain: number; duration: number; sweepTo?: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = opts.duration > 0.9;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(opts.freq, t);
    if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + opts.duration);
    f.Q.value = opts.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + opts.duration);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + opts.duration + 0.05);
  }
}
