import { describe, expect, it } from "vitest";
import { pickNode } from "@/game/dialogue";
import { meetsRequirements } from "@/game/flags";

const nodes = [
  { id: "first", requires: ["!met"], sets: ["met"], lines: ["a"] },
  { id: "again", requires: ["met"], lines: ["b"] },
];

describe("dialogue flags", () => {
  it("picks the node whose requires are met", () => {
    expect(pickNode(nodes, {})?.id).toBe("first");
    expect(pickNode(nodes, { met: true })?.id).toBe("again");
  });
  it("needs every required flag", () => {
    expect(meetsRequirements({ a: true }, ["a", "b"])).toBe(false);
  });
});
