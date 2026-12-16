import { beforeEach, describe, expect, it } from "vitest";
import { MusicDirector, trackForTime, type MusicApi } from "@/game/audio/director";
import { beats, CHANNELS, compileTrack, getTrack, loopSeconds, noteFrequency, TRACK_IDS, trackSchema } from "@/game/audio/track";
import { waveTable } from "@/game/audio/synth";
import { SFX_NAMES } from "@/game/audio/sfx";
import { audio, playMusic, playSfx } from "@/game/audio";
import { Engine } from "@/game/engine";
import { MUSIC_CROSSFADE_MS, SAVE_KEY } from "@/game/config";
import { load } from "@/game/state";
import menu from "@/content/music/menu.json";
import day from "@/content/music/day.json";
import dusk from "@/content/music/dusk.json";
import night from "@/content/music/night.json";

beforeEach(() => localStorage.clear());

describe("music data", () => {
  it("validates all four tracks", () => {
    for (const data of [menu, day, dusk, night]) expect(trackSchema.safeParse(data).success).toBe(true);
    const broken = { ...day, channels: { ...day.channels, wave: { ...day.channels.wave, notes: day.channels.wave.notes.slice(1) } } };
    expect(trackSchema.safeParse(broken).success).toBe(false);
  });
  it("gives each track the loop length of its bars, tempo and metre", () => {
    const facts = TRACK_IDS.map((id) => {
      const t = getTrack(id);
      return [id, t.bpm, t.beatsPerBar, t.bars];
    });
    expect(facts).toEqual([["menu", 76, 4, 8], ["day", 112, 4, 8], ["dusk", 84, 3, 8], ["night", 60, 4, 8]]);
    expect(loopSeconds(getTrack("menu"))).toBeCloseTo((32 * 60) / 76, 9);
    expect(loopSeconds(getTrack("day"))).toBeCloseTo((32 * 60) / 112, 9);
    expect(loopSeconds(getTrack("dusk"))).toBeCloseTo((24 * 60) / 84, 9);
    expect(loopSeconds(getTrack("night"))).toBe(32);
  });
  it("fills every channel, and every variant, to exactly the bar length", () => {
    for (const id of TRACK_IDS) {
      const t = getTrack(id);
      for (const name of CHANNELS) {
        const ch = t.channels[name];
        for (const notes of [ch.notes, ...(ch.variants ?? []).map((v) => v.notes)]) expect(beats(notes), `${id} ${name}`).toBe(t.bars * t.beatsPerBar);
      }
    }
  });
  it("schedules the same events on every run, all inside the loop", () => {
    for (const id of TRACK_IDS) {
      const t = getTrack(id);
      for (const pass of [0, 1, 2]) {
        const events = compileTrack(t, pass);
        expect(compileTrack(t, pass)).toEqual(events);
        expect(events.length).toBeGreaterThan(0);
        for (const e of events) expect(e.start + e.duration).toBeLessThanOrEqual(loopSeconds(t) + 1e-9);
      }
    }
  });
  it("follows the score: tuning, the deliberate F sharp, the bends and the pass variants", () => {
    expect(noteFrequency("A4")).toBe(440);
    expect(noteFrequency("C#5")).toBeCloseTo(554.37, 1);
    expect(noteFrequency("Bb3")).toBeCloseTo(233.08, 1);
    const dayLead = compileTrack(getTrack("day")).filter((e) => e.channel === "pulse1");
    expect(dayLead[16]?.frequency).toBeCloseTo(noteFrequency("F#5"), 6);
    const duskLead = compileTrack(getTrack("dusk")).filter((e) => e.channel === "pulse1");
    expect(duskLead.filter((e) => e.bend === -0.5).map((e) => e.bendReturn)).toEqual([false, true]);
    const noise = (pass: number) => compileTrack(getTrack("menu"), pass).filter((e) => e.channel === "noise").length;
    expect([noise(0), noise(1), noise(2)]).toEqual([0, 16, 16]);
    const arp = (pass: number) => compileTrack(getTrack("menu"), pass).filter((e) => e.channel === "pulse2").length;
    expect([arp(0), arp(1), arp(2)]).toEqual([64, 48, 64]);
    const nightNoise = compileTrack(getTrack("night")).filter((e) => e.channel === "noise");
    expect(nightNoise.map((e) => e.start)).toEqual([16, 16.5, 20, 20.5, 24, 24.5]);
  });
  it("quantises the wave channel to 32 four-bit samples", () => {
    const table = waveTable();
    expect(table).toHaveLength(32);
    for (const v of table) expect(Number.isInteger(v) && v >= 0 && v <= 15).toBe(true);
  });
});

describe("music direction", () => {
  function spy() {
    const calls: string[] = [];
    const api: MusicApi = {
      playMusic: (id, o) => calls.push(`play ${id} ${o?.fadeMs ?? 0}`),
      stopMusic: (o) => calls.push(`stop ${o?.fadeMs ?? 0}`),
      crossfadeTo: (id, ms) => calls.push(`crossfade ${id} ${ms}`),
      duck: (level, ms) => calls.push(`duck ${level} ${ms}`),
    };
    return { calls, director: new MusicDirector(api) };
  }
  it("picks the track for each time of day", () => {
    expect((["day", "dusk", "night"] as const).map(trackForTime)).toEqual(["day", "dusk", "night"]);
    const { calls, director } = spy();
    director.sync({ mode: "playing", time: "night", interior: false });
    expect(calls).toEqual(["play night 1500"]);
  });
  it("crossfades over 3.5 seconds when the time changes", () => {
    const { calls, director } = spy();
    director.sync({ mode: "playing", time: "day", interior: false });
    director.sync({ mode: "playing", time: "day", interior: false });
    director.sync({ mode: "dialogue", time: "dusk", interior: false });
    director.sync({ mode: "playing", time: "night", interior: false });
    expect(MUSIC_CROSSFADE_MS).toBe(3500);
    expect(calls).toEqual(["play day 1500", "crossfade dusk 3500", "crossfade night 3500"]);
  });
  it("plays the menu theme, falls silent for the cutscene, and fades out at the end card", () => {
    const { calls, director } = spy();
    director.sync({ mode: "title", time: "day", interior: false });
    director.sync({ mode: "avatar", time: "day", interior: false });
    director.sync({ mode: "cutscene", time: "day", interior: false });
    director.sync({ mode: "playing", time: "day", interior: false });
    director.sync({ mode: "menu", time: "day", interior: false });
    director.sync({ mode: "ending", time: "day", interior: false });
    expect(calls).toEqual(["play menu 400", "stop 1500", "play day 1500", "stop 2500"]);
  });
  it("turns the gatehouse down without restarting, and ducks for dreams", () => {
    const { calls, director } = spy();
    director.sync({ mode: "playing", time: "night", interior: false });
    director.sync({ mode: "playing", time: "night", interior: true });
    director.sync({ mode: "dream", time: "night", interior: true });
    director.sync({ mode: "playing", time: "night", interior: true });
    director.sync({ mode: "playing", time: "night", interior: false });
    expect(calls).toEqual(["play night 1500", "duck 0.6 400", "duck 0.25 1000", "duck 0.6 1000", "duck 1 400"]);
  });
});

describe("sound settings", () => {
  it("runs silently, without errors, where audio is blocked", () => {
    expect(() => {
      audio.unlock();
      playMusic("day");
      audio.crossfadeTo("night", 3500);
      audio.duck(0.25, 1000);
      for (const name of SFX_NAMES) playSfx(name);
      playSfx("unknown");
      audio.setMuted(true);
      audio.stopMusic({ fadeMs: 2500 });
    }).not.toThrow();
  });
  it("loads an old save without settings using the defaults", () => {
    localStorage.setItem(SAVE_KEY, '{"mapId":"village","player":{"x":9,"y":6,"facing":"down"},"flags":{},"discovered":[]}');
    expect(load()?.settings).toEqual({ musicVolume: 0.6, sfxVolume: 0.8, muted: false });
  });
  it("changes volume in steps of 20%, saves it, and keeps it for a new game", () => {
    const engine = new Engine();
    engine.teleport("gate_yard", 23, 6);
    engine.updateSettings({ musicVolume: engine.state.settings.musicVolume + 0.2, muted: true });
    engine.updateSettings({ sfxVolume: 1.4 });
    expect(engine.state.settings.musicVolume).toBeCloseTo(0.8, 9);
    expect(engine.state.settings).toMatchObject({ sfxVolume: 1, muted: true });
    expect(load()?.settings.muted).toBe(true);
    const next = new Engine();
    next.restore();
    next.chooseTitle(0);
    next.pickAvatar("a");
    expect(next.state.settings.muted).toBe(true);
  });
});
