import { describe, expect, it } from "vitest";
import { Engine } from "@/game/engine";
import { rememberLine, revealedLines } from "@/game/journal";

describe("journal discovery", () => {
  it("keeps only revealed lines and never includes unseen dialogue", () => {
    expect(revealedLines(["keeper_first:0"]).map((line) => line.text)).toEqual(["Oh. You found the path, then."]);
    expect(revealedLines(["unknown"])).toEqual([]);
  });
  it("does not duplicate a rediscovered line", () => {
    const ids: string[] = [];
    rememberLine(ids, "keeper_first", 0);
    rememberLine(ids, "keeper_first", 0);
    expect(ids).toEqual(["keeper_first:0"]);
  });
  it("records dialogue only when its line is fully revealed", () => {
    const engine = new Engine();
    engine.mode = "playing";
    engine.state.player = { x: 10, y: 9, facing: "down" };
    engine.input.press("confirm"); engine.update(16);
    engine.update(16);
    expect(engine.snapshot().discovered).toEqual([]);
    engine.input.press("confirm"); engine.update(16);
    expect(engine.snapshot().discovered).toEqual(["keeper_first:0"]);
    engine.toggleMenu(); engine.update(10000);
    expect(engine.snapshot().discovered).toEqual(["keeper_first:0"]);
  });
  it("pauses movement in the Select menu and resumes the prior mode", () => {
    const engine = new Engine();
    engine.mode = "playing";
    const before = { ...engine.state.player };
    engine.input.press("select"); engine.update(16);
    engine.input.press("down"); engine.update(1000);
    expect(engine.state.player).toEqual(before);
    expect(engine.mode).toBe("menu");
    engine.input.press("select"); engine.update(16);
    expect(engine.mode).toBe("playing");
  });
});