import { MusicDirector } from "./audio/director";
import type { SfxOptions } from "./audio/sfx";
import { AudioSystem } from "./audio/system";
import { TRACK_IDS, type TrackId } from "./audio/track";

/** Thin facade over the chiptune system in src/game/audio. */
export const audio = new AudioSystem();
export const musicDirector = new MusicDirector(audio);

/** Plays a sound effect by name; unknown names are ignored. */
export function playSfx(name: string, options?: SfxOptions): void {
  audio.sfx(name, options);
}

export function playMusic(name: string): void {
  if ((TRACK_IDS as readonly string[]).includes(name)) audio.playMusic(name as TrackId);
}
