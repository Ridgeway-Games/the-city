import { beforeEach, describe, expect, it } from "vitest";
import { createInitialState, load, save } from "@/game/state";
import { Engine } from "@/game/engine";
import { SAVE_KEY } from "@/game/config";
import { journalEntries, journalHint } from "@/game/journal";

beforeEach(() => localStorage.clear());

describe("local-only game", () => {
  it("saves position, flags and discovered clues in localStorage", () => {
    const state = createInitialState();
    state.player.y = 7;
    state.flags['met_keeper'] = true;
    state.discovered = ["keeper_first:0"];
    save(state);
    expect(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null")).toEqual(state);
    expect(load()).toEqual(state);
    const engine = new Engine();
    engine.restore();
    expect(engine.state).toEqual(state);
  });
  it("ignores invalid local saves", () => {
    localStorage.setItem(SAVE_KEY, '{"player":null}');
    expect(load()).toBeNull();
  });
  it("autosaves newly revealed dialogue", () => {
    const engine = new Engine();
    engine.mode = "playing";
    engine.state.player = { x: 10, y: 9, facing: "down" };
    engine.input.press("confirm"); engine.update(16);
    engine.input.press("confirm"); engine.update(16);
    expect(load()?.discovered).toEqual(["keeper_first:0"]);
  });
  it("selects static entries only for revealed clues", () => {
    expect(journalEntries([])).toEqual([]);
    expect(journalEntries(["keeper_first:1"])).toEqual(["The chalk often goes unnoticed."]);
  });
  it("selects static hints from discovered dialogue", () => {
    expect(journalHint([])).toBe("Follow the path south and speak to the keeper in the amber cloak.");
    expect(journalHint(["keeper_first:2"])).toBe("Speak to the keeper again. They may have another observation to share.");
  });
});