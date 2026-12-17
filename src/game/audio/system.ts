import { isSfxName, playEffect, type SfxOptions } from "./sfx";
import { Synth } from "./synth";
import { compileTrack, getTrack, loopSeconds, type NoteEvent, type Track, type TrackId } from "./track";

/** How far ahead of the context clock notes are queued, and how often the queue is topped up. */
const LOOK_AHEAD = 0.3;
const WAKE_MS = 60;
/** Music always sits under dialogue blips and sound effects. */
const MUSIC_LEVEL = 0.22;
const SFX_LEVEL = 0.9;

interface Player {
  id: TrackId;
  track: Track;
  gain: GainNode;
  /** Context time of the first beat. */
  origin: number;
  pass: number;
  index: number;
  events: NoteEvent[];
  /** Set once the track has been told to fade away. */
  endsAt: number | null;
}

/**
 * The chiptune player. Notes are scheduled ahead of time against AudioContext.currentTime;
 * the timer only wakes the scheduler up. Every method is safe to call before unlock(),
 * with sound muted, or where Web Audio is unavailable.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private synth: Synth | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private duckBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private players: Player[] = [];
  private wanted: TrackId | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private musicVolume = 0.6;
  private sfxVolume = 0.8;
  private muted = false;
  private duckLevel = 1;

  /** Call from the first key press or tap: browsers keep audio silent until then. */
  unlock(): void {
    // Safari can otherwise treat Web Audio as ambient sound, governed by silent mode.
    // This optional API must never prevent playback in browsers that lack it.
    try {
      const session = typeof navigator === "undefined" ? undefined :
        (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
    } catch { /* retain ordinary Web Audio when session selection is unavailable */ }
    if (this.ctx) {
      // iOS also reports "interrupted" after calls or switching audio outputs.
      if (this.ctx.state !== "running" && this.ctx.state !== "closed" && !this.hidden()) void this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
      if (!Ctor) return;
      const ctx = new Ctor();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 12;
      this.master = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.duckBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.duckBus.connect(this.musicBus).connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(limiter).connect(ctx.destination);
      this.master.gain.value = this.muted ? 0 : 1;
      this.musicBus.gain.value = this.musicVolume * MUSIC_LEVEL;
      this.sfxBus.gain.value = this.sfxVolume * SFX_LEVEL;
      this.duckBus.gain.value = this.duckLevel;
      this.ctx = ctx;
      this.synth = new Synth(ctx);
      void ctx.resume().catch(() => {});
      // The music pauses while the tab is hidden.
      document.addEventListener("visibilitychange", () => {
        if (this.hidden()) void ctx.suspend().catch(() => {});
        else void ctx.resume().catch(() => {});
      });
      if (this.wanted) this.start(this.wanted, 400);
    } catch {
      this.ctx = null;
    }
  }

  private hidden(): boolean {
    return typeof document !== "undefined" && document.visibilityState === "hidden";
  }

  /** Starts a track unless it is already the one playing. */
  playMusic(id: TrackId, options: { fadeMs?: number } = {}): void {
    if (this.wanted === id && (!this.ctx || this.players.some((p) => p.id === id && p.endsAt === null))) return;
    this.wanted = id;
    this.fadeOutAll(options.fadeMs ?? 0);
    this.start(id, options.fadeMs ?? 0);
  }

  stopMusic(options: { fadeMs?: number } = {}): void {
    this.wanted = null;
    this.fadeOutAll(options.fadeMs ?? 0);
  }

  /** Fades the new track in while the old one fades out over the same time. */
  crossfadeTo(id: TrackId, ms: number): void {
    this.playMusic(id, { fadeMs: ms });
  }

  /** Scales the music (1 = full) without restarting it: interiors, dreams. */
  duck(level: number, ms: number): void {
    this.duckLevel = level;
    this.ramp(this.duckBus, level, ms);
  }

  sfx(name: string, options: SfxOptions = {}): void {
    if (!this.ctx || !this.synth || !this.sfxBus || this.muted || this.ctx.state !== "running" || !isSfxName(name)) return;
    try {
      playEffect(this.synth, this.sfxBus, name, this.ctx.currentTime + 0.005, options);
    } catch {
      /* a failed effect never interrupts play */
    }
  }

  setMusicVolume(v: number): void {
    this.musicVolume = v;
    this.ramp(this.musicBus, v * MUSIC_LEVEL, 80);
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = v;
    this.ramp(this.sfxBus, v * SFX_LEVEL, 80);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.ramp(this.master, muted ? 0 : 1, 80);
  }

  private ramp(node: GainNode | null, value: number, ms: number): void {
    if (!this.ctx || !node) return;
    const now = this.ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + Math.max(0.01, ms / 1000));
  }

  private start(id: TrackId, fadeMs: number): void {
    if (!this.ctx || !this.duckBus) return;
    const gain = this.ctx.createGain();
    gain.connect(this.duckBus);
    const track = getTrack(id);
    const player: Player = { id, track, gain, origin: this.ctx.currentTime + 0.08, pass: 0, index: 0, events: compileTrack(track, 0), endsAt: null };
    gain.gain.setValueAtTime(fadeMs > 0 ? 0 : 1, this.ctx.currentTime);
    if (fadeMs > 0) gain.gain.linearRampToValueAtTime(1, this.ctx.currentTime + fadeMs / 1000);
    this.players.push(player);
    this.timer ??= setInterval(() => this.schedule(), WAKE_MS);
    this.schedule();
  }

  private fadeOutAll(fadeMs: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const p of this.players) {
      if (p.endsAt !== null) continue;
      p.endsAt = now + fadeMs / 1000;
      p.gain.gain.cancelScheduledValues(now);
      p.gain.gain.setValueAtTime(p.gain.gain.value, now);
      p.gain.gain.linearRampToValueAtTime(0, Math.max(now + 0.02, p.endsAt));
    }
  }

  /** Queues every note that starts within the look-ahead window. Loops join exactly on the bar. */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.synth) return;
    const until = ctx.currentTime + LOOK_AHEAD;
    this.players = this.players.filter((p) => {
      if (p.endsAt !== null && ctx.currentTime > p.endsAt + 0.1) {
        p.gain.disconnect();
        return false;
      }
      return true;
    });
    for (const p of this.players) {
      const loop = loopSeconds(p.track);
      for (;;) {
        const event = p.events[p.index];
        if (!event) {
          p.pass++;
          p.index = 0;
          p.events = compileTrack(p.track, p.pass);
          if (p.events.length === 0) break;
          continue;
        }
        const at = p.origin + p.pass * loop + event.start;
        if (at > until || (p.endsAt !== null && at > p.endsAt)) break;
        // After the tab was hidden the clock may have moved on: late notes are dropped, not bunched up.
        if (at >= ctx.currentTime - 0.02) this.synth.event(p.gain, event, Math.max(at, ctx.currentTime), 1);
        p.index++;
      }
    }
    if (this.players.length === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
