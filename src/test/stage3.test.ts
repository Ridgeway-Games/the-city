import { beforeEach, describe, expect, it } from "vitest";
import { Engine } from "@/game/engine";
import { cityMap, dreams, notes, notesFor, realFragments, realItems } from "@/game/collection";
import { cityMapSchema, dreamsSchema, notesSchema } from "@/game/schema";
import { journalHint } from "@/game/journal";
import { load } from "@/game/state";
import dreamData from "@/content/dreams.json";
import noteData from "@/content/notes.json";
import cityMapData from "@/content/city_map.json";

beforeEach(() => localStorage.clear());

function read(engine: Engine): void {
  for (let i = 0; i < 40 && engine.mode === "dialogue"; i++) {
    engine.input.press("confirm");
    engine.update(16);
  }
}
/** Lets the fades run and presses A through every vignette. */
function dreamThrough(engine: Engine): string[] {
  const texts: string[] = [];
  for (let i = 0; i < 200 && engine.mode === "dream"; i++) {
    engine.update(700);
    const text = engine.snapshot().text;
    if (text && texts[texts.length - 1] !== text && engine.snapshot().textDone) texts.push(text);
    if (engine.mode === "dream") engine.input.press("confirm");
  }
  return texts;
}
function atGrindstone(): Engine {
  const engine = new Engine();
  engine.teleport("gatehouse", 10, 7);
  engine.state.player.facing = "up";
  return engine;
}
function interact(engine: Engine): void {
  engine.input.press("confirm");
  engine.update(16);
}

describe("content", () => {
  it("validates dreams.json, notes.json and city_map.json", () => {
    expect(dreamsSchema.safeParse(dreamData).success).toBe(true);
    expect(notesSchema.safeParse(noteData).success).toBe(true);
    expect(cityMapSchema.safeParse(cityMapData).success).toBe(true);
    expect(dreams.map((d) => [d.id, d.fragment, d.vignettes.length])).toEqual([["grindstone", "invited", 4], ["well", "sky", 4], ["stool", "older", 4]]);
    expect(dreamsSchema.safeParse([{ id: "x", name: "X", fragment: "f", vignettes: [{ text: "one", shapes: [] }] }]).success).toBe(false);
    expect(dreamsSchema.safeParse([{ ...dreamData[0], vignettes: dreamData[0]!.vignettes.map((v) => ({ ...v, shapes: [{ type: "rect", role: "pink", x: 0, y: 0, w: 1, h: 1 }] })) }]).success).toBe(false);
    expect(cityMapSchema.safeParse({ ...cityMapData, regions: [{ id: "a", name: "A", points: [[0, 0], [1, 0], [1, 1]], unknown: false }] }).success).toBe(false);
  });
  it("has seven region slots, two of them real", () => {
    expect(cityMap.regions).toHaveLength(7);
    expect(cityMap.regions.filter((r) => !r.unknown).map((r) => r.id)).toEqual(["gate_yard", "gatehouse"]);
  });
  it("counts ten real fragments and four real items, without the dev entries", () => {
    expect(realFragments.map((f) => f.id)).toEqual(["water", "stones", "dusk-stone", "dust", "wall-face", "thread", "gatekeeper-edge", "invited", "sky", "older"]);
    expect(realItems).toHaveLength(4);
  });
});

describe("dreams", () => {
  it("refuses by day and at dusk", () => {
    const engine = atGrindstone();
    for (const time of ["day", "dusk"] as const) {
      engine.debugSetTime(time);
      interact(engine);
      expect(engine.mode).toBe("dialogue");
      read(engine);
      expect(engine.mode).toBe("playing");
      expect(engine.state.dreamsRead).toEqual([]);
    }
  });
  it("plays four vignettes at night, gives the fragment once and returns the player", () => {
    const engine = atGrindstone();
    engine.debugSetTime("night");
    const before = { ...engine.state.player };
    interact(engine);
    expect(engine.mode).toBe("dream");
    expect(engine.snapshot().paletteName).toBe("night");
    expect(dreamThrough(engine)).toEqual([
      "The gate, from the other side.", "Something comes away from you and stays.", "A hand holds out a light.", "You were invited through.",
    ]);
    expect(engine.mode).toBe("dialogue");
    engine.update(10_000);
    expect(engine.snapshot().text).toBe("A new phrase is written in the notebook.");
    read(engine);
    expect(engine.mode).toBe("playing");
    expect(engine.state.fragments).toEqual(["invited"]);
    expect(engine.state.dreamsRead).toEqual(["grindstone"]);
    expect(engine.state.player).toEqual(before);
    expect(engine.state.mapId).toBe("gatehouse");
    expect(load()?.dreamsRead).toEqual(["grindstone"]);
  });
  it("gives nothing new when replayed from the notebook", () => {
    const engine = atGrindstone();
    expect(engine.replayDream("grindstone")).toBe(false);
    engine.debugSetTime("night");
    interact(engine);
    dreamThrough(engine);
    read(engine);
    engine.debugSetTime("day");
    engine.update(2000);
    engine.toggleMenu();
    expect(engine.replayDream("well")).toBe(false);
    expect(engine.replayDream("grindstone")).toBe(true);
    expect(engine.mode).toBe("dream");
    dreamThrough(engine);
    expect(engine.mode).toBe("playing");
    expect(engine.state.fragments).toEqual(["invited"]);
    expect(engine.state.dreamsRead).toEqual(["grindstone"]);
  });
  it("does not open the menu during a dream or dialogue", () => {
    const engine = atGrindstone();
    interact(engine);
    engine.toggleMenu();
    expect(engine.mode).toBe("dialogue");
    read(engine);
    engine.debugSetTime("night");
    interact(engine);
    engine.toggleMenu();
    expect(engine.mode).toBe("dream");
  });
});

describe("notes and hints", () => {
  it("writes each note once its flag is set, in order", () => {
    expect(notesFor({})).toEqual([]);
    expect(notesFor({ listening: true, chapter_started: true })).toEqual(["talk-more-people", "ask-at-night"]);
    expect(notes.map((n) => n.flag)).toEqual(["chapter_started", "chapter_started", "asked_shadow", "met_gatekeeper", "listening", "saw_gate_shadow", "fence_hinted"]);
    const engine = new Engine();
    engine.teleport("gate_yard", 23, 4);
    engine.debugSetFlag("chapter_started", true);
    engine.state.player.facing = "up";
    engine.debugSetTime("night");
    interact(engine);
    read(engine);
    expect(engine.state.notes).toEqual(["talk-more-people", "waiting-at-gate"]);
    expect(load()?.notes).toEqual(["talk-more-people", "waiting-at-gate"]);
  });
  it("gives a Chapter 1 hint that follows progress", () => {
    const state = { flags: { chapter_started: true }, time: "day" as const, fragments: [], inventory: [], dreamsRead: [] };
    expect(journalHint([], state)).toBe("Talk to more people");
    expect(journalHint([], { ...state, flags: { chapter_started: true, talked_child: true, talked_weaver: true, met_gatekeeper: true, listening: true } })).toBe("Rest on the bench or the cot until dark.");
  });
  it("withholds gatekeeper hints and notes until three different people have been spoken to", () => {
    const flags: Record<string, boolean> = { chapter_started: true };
    const state = { flags, time: "day" as const, fragments: [], inventory: [], dreamsRead: [] };
    for (const person of [null, "talked_child", "talked_weaver"]) {
      if (person) flags[person] = true;
      expect(journalHint([], state)).toBe("Talk to more people");
      expect(notesFor(flags)).toEqual(["talk-more-people"]);
    }
    flags["talked_child"] = true; // Repeating a conversation is not another person.
    flags["talked_sweeper"] = false;
    expect(journalHint([], state)).toBe("Talk to more people");
    flags["talked_sweeper"] = true;
    expect(journalHint([], state)).toBe("Speak to everyone in the yard, twice. Then find the gatekeeper.");
    expect(notesFor(flags)).toEqual(["find-gatekeeper"]);
  });
  it("does not reveal gatekeeper hints early even if the player met him or found the dream", () => {
    const state = { flags: { chapter_started: true, met_gatekeeper: true }, time: "night" as const, fragments: ["invited"], inventory: [], dreamsRead: [] };
    expect(journalHint([], state)).toBe("Talk to more people");
    expect(notesFor(state.flags)).not.toContain("find-gatekeeper");
    const flags = { ...state.flags, talked_child: true, talked_weaver: true };
    expect(journalHint([], { ...state, flags })).toBe("Show the gatekeeper what the grindstone told you.");
    expect(notesFor(flags)).toContain("find-gatekeeper");
  });
});

describe("the map", () => {
  it("reveals a region on first entry and travels only to revealed ones, from the menu", () => {
    const engine = new Engine();
    engine.teleport("gate_yard", 30, 30);
    expect(engine.state.revealedRegions).toEqual(["gate_yard"]);
    expect(engine.travelTo("gate_yard")).toBe(false);
    engine.toggleMenu();
    expect(engine.travelTo("gatehouse")).toBe(false);
    expect(engine.travelTo("unknown_1")).toBe(false);
    expect(engine.travelTo("gate_yard")).toBe(true);
    expect(engine.mode).toBe("playing");
    expect(engine.state.player).toEqual({ x: 23, y: 5, facing: "down" });
    engine.teleport("gatehouse", 8, 8);
    expect(engine.state.revealedRegions).toEqual(["gate_yard", "gatehouse"]);
    engine.update(2000);
    engine.toggleMenu();
    expect(engine.travelTo("gate_yard")).toBe(true);
    expect(engine.state.mapId).toBe("gate_yard");
  });
});
