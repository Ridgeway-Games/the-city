import type { Synth } from "./synth";

export const SFX_NAMES = [
  "step", "textBlip", "menuMove", "menuSelect", "menuBack", "itemFound", "clueAdded",
  "gateClose", "bell", "rest", "dreamStart", "gateOpen",
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

export interface SfxOptions {
  /** textBlip: the speaker's pitch in Hz. */
  pitch?: number;
}

export function isSfxName(name: string): name is SfxName {
  return (SFX_NAMES as readonly string[]).includes(name);
}

/** Every effect is synthesised, soft, and shorter than 0.6 seconds. */
export function playEffect(synth: Synth, dest: AudioNode, name: SfxName, t: number, o: SfxOptions = {}): void {
  const pulse = (duty: 0.125 | 0.25 | 0.5, frequency: number, at: number, duration: number, volume: number, toFrequency?: number, sustain = 0.4) =>
    synth.tone(dest, { voice: duty, frequency, start: t + at, duration, volume, sustain, ...(toFrequency ? { toFrequency } : {}) });
  const wave = (frequency: number, at: number, duration: number, volume: number, toFrequency?: number, vibrato = false) =>
    synth.tone(dest, { voice: "wave", frequency, start: t + at, duration, volume, vibrato, sustain: 0.3, ...(toFrequency ? { toFrequency } : {}) });
  switch (name) {
    case "step":
      synth.hit(dest, "tick", t, 0.05, 0.8 + Math.random() * 0.4);
      break;
    case "textBlip":
      pulse(0.25, o.pitch ?? 520, 0, 0.028, 0.07);
      break;
    case "menuMove":
      pulse(0.25, 660, 0, 0.05, 0.12, 880);
      break;
    case "menuSelect":
      pulse(0.25, 660, 0, 0.045, 0.14); pulse(0.25, 990, 0.05, 0.07, 0.14);
      break;
    case "menuBack":
      pulse(0.25, 660, 0, 0.08, 0.12, 440);
      break;
    case "itemFound":
      [523.25, 659.25, 783.99].forEach((f, i) => pulse(0.5, f, i * 0.07, 0.09, 0.16));
      break;
    case "clueAdded":
      pulse(0.25, 659.25, 0, 0.1, 0.16); pulse(0.25, 987.77, 0.1, 0.16, 0.16);
      [1318.5, 1975.5, 1318.5, 1975.5].forEach((f, i) => wave(f, 0.26 + i * 0.06, 0.06, 0.07));
      break;
    case "gateClose":
      synth.hit(dest, "thump", t, 0.3); wave(110, 0.02, 0.45, 0.3, 55);
      break;
    case "bell":
      pulse(0.5, 220, 0, 0.56, 0.2, undefined, 0); pulse(0.5, 607, 0, 0.4, 0.09, undefined, 0);
      break;
    case "rest":
      [392, 329.63, 261.63].forEach((f, i) => pulse(0.5, f, i * 0.13, 0.14, 0.13));
      break;
    case "dreamStart":
      wave(220, 0, 0.55, 0.22, 660, true);
      break;
    case "gateOpen":
      synth.hit(dest, "tick", t, 0.2); pulse(0.25, 440, 0.06, 0.2, 0.14, 880);
      break;
  }
}
