import { beforeEach, describe, expect, it } from "vitest";
import { Engine } from "@/game/engine";
import { getMap, isBlocked, npcNow } from "@/game/maps";
import type { Direction } from "@/game/types";

beforeEach(() => localStorage.clear());

function read(engine: Engine): void {
  for (let i = 0; i < 60 && engine.mode === "dialogue"; i++) {
    engine.input.press("confirm");
    engine.update(16);
  }
}
function interact(engine: Engine): void {
  engine.input.press("confirm");
  engine.update(16);
}
/** The line now on screen, typed out in full. */
function shown(engine: Engine): string {
  engine.update(10_000);
  return engine.snapshot().text;
}
function at(mapId: string, x: number, y: number, facing: Direction): Engine {
  const engine = new Engine();
  expect(engine.teleport(mapId, x, y)).toBe(true);
  expect(engine.state.player).toMatchObject({ x, y });
  engine.state.player.facing = facing;
  return engine;
}
function step(engine: Engine, dir: Direction): void {
  engine.input.press(dir);
  engine.update(16);
  engine.input.release(dir);
  engine.update(400);
}
function choose(engine: Engine, label: string): void {
  const index = engine.snapshot().options.indexOf(label);
  expect(index).toBeGreaterThanOrEqual(0);
  if (engine.mode === "show") engine.chooseShow(index);
  else engine.chooseOption(index);
}

describe("Chapter 1 maps", () => {
  it("loads and validates the Gate Yard and the Gatehouse", () => {
    const yard = getMap("gate_yard");
    const house = getMap("gatehouse");
    expect([yard.width, yard.height, yard.region]).toEqual([48, 36, "gate_yard"]);
    expect([house.width, house.height, house.region, house.palette]).toEqual([16, 12, "gatehouse", "interior"]);
    expect(yard.spawn).toMatchObject({ x: 23, y: 4 });
    expect(isBlocked(yard, 23, 4)).toBe(false);
    expect(yard.npcs.map((n) => n.id).sort()).toEqual(["child", "sweeper", "watcher", "weaver", "wellkeeper"]);
    expect(house.npcs[0]?.size).toEqual({ w: 2, h: 3 });
  });
  it("keeps every NPC and exit destination on open ground", () => {
    for (const id of ["gate_yard", "gatehouse"]) {
      const map = getMap(id);
      for (const exit of map.exits) expect(isBlocked(getMap(exit.toMap), exit.toX, exit.toY)).toBe(false);
      for (const npc of map.npcs)
        for (const time of ["day", "dusk"] as const) {
          const now = npcNow(npc, time);
          const reachable = [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => !isBlocked(map, now.x + dx!, now.y + dy!, time));
          expect(reachable, `${npc.id} at ${time}`).toBe(true);
        }
    }
  });
  it("moves the townsfolk at dusk and empties the yard at night", () => {
    const yard = getMap("gate_yard");
    const npc = (id: string) => yard.npcs.find((n) => n.id === id)!;
    expect(npcNow(npc("child"), "dusk")).toMatchObject({ x: 31, y: 20, facing: "up", dialogue: "child_dusk" });
    expect(npcNow(npc("watcher"), "day").facing).toBe("up");
    expect(npcNow(npc("watcher"), "dusk").facing).toBe("down");
    expect(npcNow(npc("sweeper"), "dusk").facing).toBe("right");
    for (const n of yard.npcs) expect(npcNow(n, "night").hidden).toBe(true);
    const keeper = getMap("gatehouse").npcs[0]!;
    expect(npcNow(keeper, "day")).toMatchObject({ x: 8, y: 5 });
    expect(npcNow(keeper, "dusk")).toMatchObject({ x: 12, y: 2, facing: "up", dialogue: "gatekeeper_dusk" });
    expect(npcNow(keeper, "night")).toMatchObject({ x: 8, y: 5, hidden: false });
  });
  it("walks between the yard and the gatehouse", () => {
    const engine = at("gate_yard", 15, 11, "up");
    step(engine, "up");
    expect(engine.state.mapId).toBe("gatehouse");
    expect(engine.state.player).toEqual({ x: 8, y: 10, facing: "up" });
    expect(engine.state.revealedRegions).toEqual(["gate_yard", "gatehouse"]);
    step(engine, "down");
    expect(engine.state.mapId).toBe("gate_yard");
    expect(engine.state.player).toEqual({ x: 15, y: 11, facing: "down" });
  });
});

describe("townsfolk", () => {
  it("gives a silent first talk, then a spoken line, a fragment and an item", () => {
    const engine = at("gate_yard", 31, 17, "down");
    interact(engine);
    expect(engine.snapshot().silent).toBe(true);
    expect(shown(engine)).toBe("She counts under her breath. Forty… forty…");
    read(engine);
    expect(engine.state.flags["talked_child"]).toBe(true);
    expect(engine.state.fragments).toEqual([]);
    interact(engine);
    expect(engine.snapshot().speaker).toBe("The Child");
    expect(shown(engine)).toBe("I count the stones, not the days. Days won’t keep still.");
    read(engine);
    expect(engine.state.fragments).toEqual(["stones"]);
    expect(engine.state.inventory).toEqual(["grey-stone"]);
    interact(engine);
    expect(shown(engine)).toBe("The keeper.");
    read(engine);
    choose(engine, "Show her something");
    choose(engine, "Grey Stone");
    expect(shown(engine)).toBe("That one counts as forty-two. Don’t tell.");
  });
  it("hands over the tin cup only after the Wellkeeper's first talk", () => {
    const engine = at("gate_yard", 11, 23, "up");
    interact(engine);
    read(engine);
    expect(engine.state.inventory).toEqual([]);
    engine.debugSetFlag("talked_wellkeeper", true);
    interact(engine);
    read(engine);
    interact(engine);
    read(engine);
    expect(engine.state.inventory).toEqual(["tin-cup"]);
  });
});

describe("the Gatekeeper", () => {
  function meet(owned: string[] = []): Engine {
    const engine = at("gatehouse", 8, 6, "up");
    for (const id of owned) engine.debugSetOwned("fragments", id, true);
    interact(engine);
    expect(shown(engine)).toBe("You walk like someone who was told to.");
    read(engine);
    expect(engine.mode).toBe("choice");
    expect(engine.state.flags["met_gatekeeper"]).toBe(true);
    return engine;
  }
  it("offers Show only with something to show, and nudges until he is listening", () => {
    const engine = meet();
    expect(engine.snapshot().options).toEqual(["Where am I?", "Where is my shadow?", "Who are you?", "The gate?", "Leave"]);
    choose(engine, "Who are you?");
    read(engine);
    expect(engine.state.fragments).toEqual(["gatekeeper-edge"]);
    expect(engine.snapshot().options).toContain("Show him what you’ve gathered");
    choose(engine, "Where is my shadow?");
    expect(shown(engine)).toBe("Outside, where it was kept. We don’t hold them here.");
    for (let i = 0; i < 20 && engine.mode === "dialogue" && !engine.snapshot().text.startsWith("The city is polite"); i++) {
      interact(engine);
      engine.update(10_000);
    }
    expect(engine.snapshot().text).toBe("The city is polite by day. Ask it at night.");
    read(engine);
    expect(engine.mode).toBe("choice");
    expect(engine.state.flags["asked_shadow"]).toBe(true);
  });
  it("starts listening once three different fragments have been shown, not before", () => {
    const engine = meet(["water", "stones", "dust"]);
    const phrases = ["Water remembers.", "The stones, not the days.", "Dust belongs to the wall."];
    for (const [i, phrase] of phrases.entries()) {
      choose(engine, "Show him what you’ve gathered");
      expect(engine.mode).toBe("show");
      choose(engine, phrase);
      read(engine);
      if (i < 2) {
        expect(engine.state.flags["listening"]).toBeUndefined();
        expect(engine.mode).toBe("choice");
      }
    }
    expect(engine.state.flags).toMatchObject({ shown_water: true, shown_stones: true, shown_dust: true, listening: true });
  });
  it("gives the whetstone and the hint only at night", () => {
    const engine = meet(["invited"]);
    choose(engine, "Show him what you’ve gathered");
    choose(engine, "You were invited through.");
    expect(shown(engine)).toBe("That means nothing to him yet.");
    read(engine);
    expect(engine.state.flags["fence_hinted"]).toBeUndefined();
    engine.debugSetTime("night");
    choose(engine, "Show him what you’ve gathered");
    choose(engine, "You were invited through.");
    read(engine);
    expect(engine.state.flags["fence_hinted"]).toBe(true);
    expect(engine.state.inventory).toEqual(["plain-whetstone"]);
  });
});

describe("resting and the fence gate", () => {
  it("blocks resting until the Gatekeeper is listening", () => {
    for (const [mapId, x, y] of [["gatehouse", 1, 10], ["gate_yard", 22, 13]] as const) {
      const engine = at(mapId, x, y, "up");
      interact(engine);
      expect(shown(engine)).toBe("You’re not tired. Not yet.");
      read(engine);
      expect(engine.state.time).toBe("day");
      engine.debugSetFlag("listening", true);
      interact(engine);
      read(engine);
      expect(engine.state.time).toBe("dusk");
    }
  });
  it("opens only at night, after the hint, for the right fragment, and then ends the chapter", () => {
    const engine = at("gate_yard", 46, 20, "right");
    for (const id of ["water", "invited"]) engine.debugSetOwned("fragments", id, true);
    engine.debugSetFlag("fence_hinted", true);
    interact(engine);
    expect(shown(engine)).toBe("A knot you don’t recognise.");
    read(engine);
    expect(engine.mode).toBe("playing");
    engine.debugSetFlag("fence_hinted", false);
    engine.debugSetTime("night");
    interact(engine);
    expect(shown(engine)).toBe("A knot you don’t recognise.");
    read(engine);
    engine.debugSetFlag("fence_hinted", true);
    interact(engine);
    expect(shown(engine)).toBe("It waits to be asked properly.");
    read(engine);
    choose(engine, "Show it something");
    choose(engine, "Water remembers.");
    expect(shown(engine)).toBe("The knot holds.");
    read(engine);
    expect(engine.state.flags["fence_open"]).toBeUndefined();
    step(engine, "right");
    expect(engine.state.player.x).toBe(46);
    choose(engine, "Show it something");
    choose(engine, "You were invited through.");
    read(engine);
    expect(engine.state.flags["fence_open"]).toBe(true);
    expect(engine.mode).toBe("playing");
    step(engine, "right");
    expect(engine.state.player.x).toBe(47);
    expect(engine.state.flags["chapter1Complete"]).toBe(true);
    expect(engine.mode).toBe("ending");
    engine.returnToTitle();
    expect(engine.mode).toBe("title");
    expect(engine.snapshot().options).toEqual(["begin", "continue"]);
  });
});
