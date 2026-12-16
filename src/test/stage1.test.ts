import { beforeEach, describe, expect, it } from "vitest";
import { Engine } from "@/game/engine";
import { DUSK_DURATION_MS, SAVE_KEY } from "@/game/config";
import { meetsRequirements, type RequirementState } from "@/game/flags";
import { getMap, isBlocked, npcNow, pickVariant } from "@/game/maps";
import { load } from "@/game/state";
import { resolvePalette } from "@/game/palette";

beforeEach(() => localStorage.clear());

const base: RequirementState = { flags: {}, time: "day", fragments: [], inventory: [], dreamsRead: [] };

/** Presses A until the conversation leaves plain dialogue. */
function read(engine: Engine): void {
  for (let i = 0; i < 40 && engine.mode === "dialogue"; i++) {
    engine.input.press("confirm");
    engine.update(16);
  }
}
function press(engine: Engine, action: "confirm" | "cancel" | "up" | "down"): void {
  engine.input.press(action);
  engine.update(16);
  engine.input.release(action);
}
function inTestRoom(x: number, y: number, facing: "up" | "down" | "left" | "right"): Engine {
  const engine = new Engine();
  engine.teleport("test_room", x, y);
  engine.state.player.facing = facing;
  return engine;
}

describe("requirement tokens", () => {
  it("reads the time of day, with negation", () => {
    expect(meetsRequirements({ ...base, time: "dusk" }, ["time:dusk"])).toBe(true);
    expect(meetsRequirements(base, ["time:night"])).toBe(false);
    expect(meetsRequirements(base, ["!time:night"])).toBe(true);
    expect(meetsRequirements({ ...base, time: "night" }, ["!time:night"])).toBe(false);
  });
  it("reads fragments, items and dreams", () => {
    const s = { ...base, fragments: ["water"], inventory: ["tin-cup"], dreamsRead: ["well"] };
    expect(meetsRequirements(s, ["has:water", "item:tin-cup", "dreamed:well"])).toBe(true);
    expect(meetsRequirements(s, ["has:stones"])).toBe(false);
    expect(meetsRequirements(s, ["item:grey-stone"])).toBe(false);
    expect(meetsRequirements(s, ["dreamed:stool"])).toBe(false);
  });
  it("counts at least n of the listed flags", () => {
    const token = "n>=3:a|b|c|d";
    expect(meetsRequirements({ ...base, flags: { a: true, b: true } }, [token])).toBe(false);
    expect(meetsRequirements({ ...base, flags: { a: true, b: true, d: true } }, [token])).toBe(true);
  });
  it("still accepts a bare flags record", () => {
    expect(meetsRequirements({ met: true }, ["met", "!other"])).toBe(true);
  });
});

describe("time of day", () => {
  it("rests from day to dusk to night and back to day", () => {
    const engine = new Engine();
    engine.mode = "playing";
    const seen = [engine.state.time];
    for (let i = 0; i < 3; i++) {
      engine.rest();
      seen.push(engine.state.time);
    }
    expect(seen).toEqual(["day", "dusk", "night", "day"]);
  });
  it("turns dusk to night after 90 seconds of play, but not during dialogue or menus", () => {
    const engine = inTestRoom(4, 5, "down");
    engine.rest();
    expect(DUSK_DURATION_MS).toBe(90_000);
    engine.update(DUSK_DURATION_MS - 1000);
    expect(engine.state.time).toBe("dusk");
    engine.toggleMenu();
    engine.update(5000);
    expect(engine.state.time).toBe("dusk");
    engine.toggleMenu();
    engine.mode = "dialogue";
    engine.update(5000);
    expect(engine.state.time).toBe("dusk");
    engine.mode = "playing";
    engine.update(1000);
    expect(engine.state.time).toBe("night");
    expect(engine.state.duskMs).toBe(0);
  });
  it("resolves outdoor and interior palettes", () => {
    expect((["day", "dusk", "night"] as const).map((t) => resolvePalette("day", t))).toEqual(["day", "dusk", "night"]);
    expect((["day", "dusk", "night"] as const).map((t) => resolvePalette("interior", t))).toEqual(["interior", "interior", "interior_night"]);
  });
  it("rests at the test room bench", () => {
    const engine = inTestRoom(2, 3, "up");
    press(engine, "confirm");
    expect(engine.mode).toBe("dialogue");
    read(engine);
    expect(engine.mode).toBe("playing");
    expect(engine.state.time).toBe("dusk");
  });
});

describe("NPC schedules and interactables", () => {
  const room = getMap("test_room");
  const tester = room.npcs[0]!;
  it("moves the NPC at dusk and hides it at night", () => {
    expect(npcNow(tester, "day")).toMatchObject({ x: 5, y: 2, hidden: false, dialogue: "test_npc" });
    expect(npcNow(tester, "dusk")).toMatchObject({ x: 7, y: 6, facing: "left", dialogue: "test_npc_dusk" });
    expect(npcNow(tester, "night").hidden).toBe(true);
    expect(isBlocked(room, 5, 2, "day")).toBe(true);
    expect(isBlocked(room, 5, 2, "dusk")).toBe(false);
    expect(isBlocked(room, 7, 6, "dusk")).toBe(true);
    expect(isBlocked(room, 5, 2, "night")).toBe(false);
  });
  it("cannot be talked to while hidden", () => {
    const engine = inTestRoom(5, 3, "up");
    engine.debugSetTime("night");
    press(engine, "confirm");
    expect(engine.mode).toBe("playing");
  });
  it("uses the first interactable variant whose requirements pass, and blocks movement", () => {
    const sign = room.interactables.find((i) => i.id === "sign")!;
    expect(pickVariant(sign, base)?.lines[0]).toContain("day");
    expect(pickVariant(sign, { ...base, time: "dusk" })?.lines[0]).toContain("dusk");
    expect(pickVariant(sign, { ...base, time: "night" })?.lines[0]).toContain("dark");
    expect(isBlocked(room, sign.x, sign.y)).toBe(true);
  });
});

describe("dialogue choices, gives, Show and followUp", () => {
  function meetTester(): Engine {
    const engine = inTestRoom(5, 3, "up");
    press(engine, "confirm");
    expect(engine.snapshot().silent).toBe(true);
    expect(engine.snapshot().speaker).toBe("");
    read(engine);
    expect(engine.state.flags["test_met"]).toBe(true);
    press(engine, "confirm");
    read(engine);
    expect(engine.mode).toBe("choice");
    return engine;
  }
  it("hides the Show choice until there is something to show, then gives a fragment once", () => {
    const engine = meetTester();
    expect(engine.snapshot().options).toEqual(["Ask for a phrase", "Leave"]);
    expect(engine.snapshot().speaker).toBe("");
    engine.chooseOption(0);
    read(engine);
    expect(engine.state.fragments).toEqual(["test-a"]);
    expect(engine.snapshot().options).toEqual(["Ask for a phrase", "Show something", "Leave"]);
    engine.chooseOption(0);
    read(engine);
    expect(engine.state.fragments).toEqual(["test-a"]);
  });
  it("mentions the notebook after a conversation that gave a fragment", () => {
    const engine = meetTester();
    engine.chooseOption(0);
    read(engine);
    press(engine, "down");
    press(engine, "down");
    press(engine, "confirm");
    expect(engine.mode).toBe("dialogue");
    engine.update(10_000);
    expect(engine.snapshot().text).toBe("A new phrase is written in the notebook.");
    read(engine);
    expect(engine.mode).toBe("playing");
  });
  it("answers an unaccepted id with the fallback and returns to the choices", () => {
    const engine = meetTester();
    engine.debugSetOwned("fragments", "test-b", true);
    press(engine, "cancel");
    press(engine, "confirm");
    read(engine);
    engine.chooseOption(1);
    expect(engine.mode).toBe("show");
    expect(engine.snapshot().options).toEqual(["Another phrase for testing."]);
    engine.chooseShow(0);
    engine.update(10_000);
    expect(engine.snapshot().text).toBe("That means nothing to them yet.");
    read(engine);
    expect(engine.mode).toBe("choice");
    expect(engine.state.flags["test_shown_a"]).toBeUndefined();
  });
  it("accepts the right fragment, then plays the followUp node and its gift", () => {
    const engine = meetTester();
    engine.chooseOption(0);
    read(engine);
    engine.chooseOption(1);
    press(engine, "cancel");
    expect(engine.mode).toBe("choice");
    engine.chooseOption(1);
    engine.chooseShow(0);
    engine.update(10_000);
    expect(engine.snapshot().text).toBe("Yes. I recognise that one.");
    press(engine, "confirm");
    engine.update(10_000);
    expect(engine.snapshot().text).toBe("That is the one. Thank you.");
    expect(engine.snapshot().speaker).toBe("The Tester");
    read(engine);
    expect(engine.state.flags).toMatchObject({ test_shown_a: true, test_done: true });
    expect(engine.state.inventory).toEqual(["test-item"]);
  });
});

describe("new game and saves", () => {
  it("offers Continue only when a save exists", () => {
    const fresh = new Engine();
    fresh.restore();
    expect(fresh.snapshot().options).toEqual(["begin"]);
    fresh.chooseTitle(0);
    press(fresh, "down");
    press(fresh, "confirm");
    expect(fresh.mode).toBe("cutscene");
    expect(fresh.state.avatar).toBe("b");
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
    fresh.completeCutscene();
    expect(fresh.state.mapId).toBe("gate_yard");
    expect(fresh.state.player).toMatchObject({ x: 23, y: 4 });
    expect(fresh.state.flags["chapter_started"]).toBe(true);
    expect(fresh.state.revealedRegions).toEqual(["gate_yard"]);
    const again = new Engine();
    again.restore();
    expect(again.snapshot().options).toEqual(["begin", "continue"]);
    again.chooseTitle(1);
    expect(again.mode).toBe("playing");
    expect(again.state.avatar).toBe("b");
  });
  it("loads an old save that lacks the new fields", () => {
    localStorage.setItem(SAVE_KEY, '{"mapId":"village","player":{"x":9,"y":6,"facing":"down"},"flags":{"met_keeper":true},"discovered":["keeper_first:0"]}');
    expect(load()).toEqual({
      mapId: "village", player: { x: 9, y: 6, facing: "down" }, flags: { met_keeper: true }, discovered: ["keeper_first:0"],
      time: "day", duskMs: 0, avatar: null, fragments: [], dreamsRead: [], inventory: [], revealedRegions: [], notes: [],
      settings: { musicVolume: 0.6, sfxVolume: 0.8, muted: false },
    });
  });
});
