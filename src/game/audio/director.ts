import { MUSIC_CROSSFADE_MS } from "../config";
import type { GameMode, TimeOfDay } from "../types";
import type { TrackId } from "./track";

/** The part of the audio system the director drives. */
export interface MusicApi {
  playMusic(id: TrackId, options?: { fadeMs?: number }): void;
  stopMusic(options?: { fadeMs?: number }): void;
  crossfadeTo(id: TrackId, ms: number): void;
  duck(level: number, ms: number): void;
}

export interface Scene {
  mode: GameMode;
  time: TimeOfDay;
  interior: boolean;
}

/** Each time of day has its own loop. */
export function trackForTime(time: TimeOfDay): TrackId {
  return time;
}

type Phase = "menu" | "cutscene" | "game" | "ending";

function phaseOf(mode: GameMode): Phase {
  if (mode === "title" || mode === "avatar") return "menu";
  if (mode === "cutscene") return "cutscene";
  return mode === "ending" ? "ending" : "game";
}

/** Decides which track plays, and how loudly, from where the game is. */
export class MusicDirector {
  private phase: Phase | null = null;
  private time: TimeOfDay | null = null;
  private level = 1;

  constructor(private api: MusicApi) {}

  sync(scene: Scene): void {
    const phase = phaseOf(scene.mode);
    if (phase !== this.phase) {
      if (phase === "menu") this.api.playMusic("menu", { fadeMs: 400 });
      else if (phase === "cutscene") this.api.stopMusic({ fadeMs: 1500 });
      else if (phase === "ending") this.api.stopMusic({ fadeMs: 2500 });
      else this.api.playMusic(trackForTime(scene.time), { fadeMs: 1500 });
    } else if (phase === "game" && scene.time !== this.time) {
      this.api.crossfadeTo(trackForTime(scene.time), MUSIC_CROSSFADE_MS);
    }
    // Dreams duck the music low; the gatehouse plays the same track quieter, without a restart.
    const level = phase !== "game" ? 1 : scene.mode === "dream" ? 0.25 : scene.interior ? 0.6 : 1;
    if (level !== this.level) this.api.duck(level, level === 0.25 || this.level === 0.25 ? 1000 : 400);
    this.phase = phase;
    this.time = scene.time;
    this.level = level;
  }
}
