import type { NoteEvent } from "./track";

/** The four Game Boy voices, built from Web Audio nodes. Nothing here runs until a context exists. */
const HARMONICS = 48;
const ATTACK = 0.005;
const RELEASE = 0.012;

/** A square wave with the given duty cycle (0.125, 0.25 or 0.5), as a Fourier series. */
function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const real = new Float32Array(HARMONICS + 1);
  const imag = new Float32Array(HARMONICS + 1);
  for (let n = 1; n <= HARMONICS; n++) {
    real[n] = (2 / (n * Math.PI)) * Math.sin(2 * Math.PI * n * duty);
    imag[n] = (2 / (n * Math.PI)) * (1 - Math.cos(2 * Math.PI * n * duty));
  }
  return ctx.createPeriodicWave(real, imag);
}

/** The wave channel's table: 32 samples of a soft triangle, quantised to 4-bit steps. */
export function waveTable(): number[] {
  return Array.from({ length: 32 }, (_, k) => {
    const phase = k / 32;
    const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
    const soft = Math.sin((tri * Math.PI) / 2) ** 1.4;
    return Math.round(soft * 15);
  });
}

function tableWave(ctx: BaseAudioContext): PeriodicWave {
  const table = waveTable().map((v) => v / 7.5 - 1);
  const real = new Float32Array(17);
  const imag = new Float32Array(17);
  for (let n = 1; n <= 16; n++)
    for (let k = 0; k < 32; k++) {
      real[n] = (real[n] ?? 0) + ((table[k] ?? 0) * Math.cos((2 * Math.PI * n * k) / 32)) / 16;
      imag[n] = (imag[n] ?? 0) + ((table[k] ?? 0) * Math.sin((2 * Math.PI * n * k) / 32)) / 16;
    }
  return ctx.createPeriodicWave(real, imag);
}

export interface ToneOptions {
  /** "wave" for the wave channel, otherwise a pulse duty. */
  voice: "wave" | 0.125 | 0.25 | 0.5;
  frequency: number;
  start: number;
  duration: number;
  volume: number;
  /** Glide to this frequency by the end of the note. */
  toFrequency?: number;
  /** Glide out and back again. */
  glideReturn?: boolean;
  vibrato?: boolean;
  /** How much of the volume is left by the end of the note (1 = held, 0 = decays away). */
  sustain?: number;
}

export class Synth {
  private waves = new Map<string, PeriodicWave>();
  private noise: AudioBuffer | null = null;

  constructor(private ctx: AudioContext) {}

  private wave(voice: ToneOptions["voice"]): PeriodicWave {
    const key = String(voice);
    let wave = this.waves.get(key);
    if (!wave) {
      wave = voice === "wave" ? tableWave(this.ctx) : pulseWave(this.ctx, voice);
      this.waves.set(key, wave);
    }
    return wave;
  }

  /** A note with a short linear attack and release, so nothing clicks. */
  tone(dest: AudioNode, o: ToneOptions): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const end = o.start + o.duration;
    osc.setPeriodicWave(this.wave(o.voice));
    osc.frequency.value = o.frequency;
    osc.frequency.setValueAtTime(o.frequency, o.start);
    if (o.toFrequency !== undefined) {
      if (o.glideReturn) {
        osc.frequency.linearRampToValueAtTime(o.toFrequency, o.start + o.duration * 0.5);
        osc.frequency.linearRampToValueAtTime(o.frequency, end);
      } else {
        osc.frequency.setValueAtTime(o.frequency, o.start + o.duration * 0.35);
        osc.frequency.linearRampToValueAtTime(o.toFrequency, end);
      }
    }
    if (o.vibrato) {
      const lfo = this.ctx.createOscillator();
      const depth = this.ctx.createGain();
      lfo.frequency.value = 5;
      depth.gain.value = o.frequency * 0.006;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(o.start);
      lfo.stop(end + RELEASE + 0.02);
    }
    gain.gain.setValueAtTime(0, o.start);
    gain.gain.linearRampToValueAtTime(o.volume, o.start + ATTACK);
    gain.gain.linearRampToValueAtTime(o.volume * (o.sustain ?? 0.75), Math.max(o.start + ATTACK, end - ATTACK));
    gain.gain.linearRampToValueAtTime(0, end + RELEASE);
    osc.connect(gain).connect(dest);
    osc.start(o.start);
    osc.stop(end + RELEASE + 0.02);
  }

  /** White noise through a short envelope: ticks, snare-like bursts and low thumps. */
  hit(dest: AudioNode, kind: "tick" | "snare" | "thump", start: number, volume: number, rate = 1): void {
    if (!this.noise) {
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      // A fixed pseudo-random sequence, so the noise channel sounds the same on every run.
      let seed = 22222;
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647;
        data[i] = seed / 1073741823.5 - 1;
      }
    }
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const length = kind === "tick" ? 0.03 : kind === "snare" ? 0.09 : 0.16;
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    filter.type = kind === "tick" ? "highpass" : kind === "snare" ? "bandpass" : "lowpass";
    filter.frequency.value = kind === "tick" ? 5000 : kind === "snare" ? 1800 : 110;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume * (kind === "thump" ? 3 : 1), start + ATTACK);
    gain.gain.linearRampToValueAtTime(0, start + length);
    src.connect(filter).connect(gain).connect(dest);
    src.start(start, (start * 7.3) % 0.5);
    src.stop(start + length + 0.02);
  }

  /** Plays one compiled music event, `at` seconds on the context clock. */
  event(dest: AudioNode, e: NoteEvent, at: number, level: number): void {
    if (e.hit) {
      this.hit(dest, e.hit, at, e.volume * level);
      return;
    }
    this.tone(dest, {
      voice: e.channel === "wave" ? "wave" : (e.duty as 0.125 | 0.25 | 0.5),
      frequency: e.frequency,
      start: at,
      duration: e.duration,
      volume: e.volume * level,
      vibrato: e.vibrato,
      sustain: e.channel === "wave" ? 0.85 : 0.6,
      ...(e.bend ? { toFrequency: e.frequency * 2 ** (e.bend / 12), glideReturn: e.bendReturn } : {}),
    });
  }
}
