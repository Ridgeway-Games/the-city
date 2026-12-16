import { z } from "zod";
import menu from "../../content/music/menu.json";
import day from "../../content/music/day.json";
import dusk from "../../content/music/dusk.json";
import night from "../../content/music/night.json";

/** Music data: four Game Boy channels per track, written in beats. */
const length = z.number().positive();
const tone = z.object({
  n: z.string().regex(/^[A-G][#b]?\d$/),
  d: length,
  /** Volume, relative to the channel. */
  v: z.number().min(0).max(1).optional(),
  /** Shallow vibrato. */
  vib: z.boolean().optional(),
  /** Pitch bend across the note, in semitones (-0.5 is a quarter tone down). */
  bend: z.number().optional(),
  /** Bend out and come back by the end of the note. */
  bendReturn: z.boolean().optional(),
});
const rest = z.object({ r: z.literal(true), d: length });
const hit = z.object({ x: z.enum(["tick", "snare", "thump"]), d: length, v: z.number().min(0).max(1).optional() });
const step = z.union([tone, rest, hit]);

const channel = z.object({
  duty: z.union([z.literal(0.125), z.literal(0.25), z.literal(0.5)]).optional(),
  volume: z.number().min(0).max(1),
  notes: z.array(step),
  /** Replaces the notes on odd passes of the loop ("odd") or on every pass after the first ("later"). */
  variants: z.array(z.object({ when: z.enum(["odd", "later"]), notes: z.array(step) })).optional(),
});

export const CHANNELS = ["pulse1", "pulse2", "wave", "noise"] as const;
export type ChannelName = (typeof CHANNELS)[number];

export const trackSchema = z
  .object({
    id: z.string(),
    bpm: z.number().positive(),
    beatsPerBar: z.number().int().positive(),
    bars: z.number().int().positive(),
    channels: z.object({ pulse1: channel, pulse2: channel, wave: channel, noise: channel }),
  })
  .refine(
    (t) => CHANNELS.every((name) => [t.channels[name].notes, ...(t.channels[name].variants ?? []).map((v) => v.notes)].every((notes) => Math.abs(beats(notes) - t.bars * t.beatsPerBar) < 1e-9)),
    { message: "Every channel must last exactly the track's bars" },
  );

export type Track = z.infer<typeof trackSchema>;
type Step = z.infer<typeof step>;

export function beats(notes: { d: number }[]): number {
  return notes.reduce((sum, note) => sum + note.d, 0);
}

export const TRACK_IDS = ["menu", "day", "dusk", "night"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

const tracks: Record<TrackId, Track> = {
  menu: trackSchema.parse(menu),
  day: trackSchema.parse(day),
  dusk: trackSchema.parse(dusk),
  night: trackSchema.parse(night),
};

export function getTrack(id: TrackId): Track {
  return tracks[id];
}

/** One loop, in seconds: exactly the bar count. */
export function loopSeconds(track: Track): number {
  return (track.bars * track.beatsPerBar * 60) / track.bpm;
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" is 440 Hz; sharps and flats as "C#5" and "Bb3". */
export function noteFrequency(name: string): number {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`Bad note: ${name}`);
  const semitone = (SEMITONES[match[1] ?? "A"] ?? 9) + (match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0);
  return 440 * 2 ** ((semitone - 9) / 12 + Number(match[3]) - 4);
}

/** One scheduled sound, timed in seconds from the start of its loop pass. */
export interface NoteEvent {
  channel: ChannelName;
  start: number;
  duration: number;
  /** 0 for noise hits. */
  frequency: number;
  volume: number;
  duty: number;
  vibrato: boolean;
  bend: number;
  bendReturn: boolean;
  hit: "tick" | "snare" | "thump" | null;
}

function stepsFor(track: Track, name: ChannelName, pass: number): Step[] {
  const ch = track.channels[name];
  const variant = ch.variants?.find((v) => (v.when === "later" ? pass >= 1 : pass % 2 === 1));
  return variant?.notes ?? ch.notes;
}

/** The note events of one pass of the loop, in time order. The same input always gives the same output. */
export function compileTrack(track: Track, pass = 0): NoteEvent[] {
  const beat = 60 / track.bpm;
  const events: NoteEvent[] = [];
  for (const channel of CHANNELS) {
    const ch = track.channels[channel];
    let at = 0;
    for (const s of stepsFor(track, channel, pass)) {
      if (!("r" in s)) {
        events.push({
          channel,
          start: at * beat,
          duration: s.d * beat,
          frequency: "n" in s ? noteFrequency(s.n) : 0,
          volume: ch.volume * (s.v ?? 1),
          duty: ch.duty ?? 0.5,
          vibrato: "n" in s && s.vib === true,
          bend: "n" in s ? (s.bend ?? 0) : 0,
          bendReturn: "n" in s && s.bendReturn === true,
          hit: "x" in s ? s.x : null,
        });
      }
      at += s.d;
    }
  }
  return events.sort((a, b) => a.start - b.start || CHANNELS.indexOf(a.channel) - CHANNELS.indexOf(b.channel));
}
