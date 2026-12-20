import { describe, expect, it, vi } from "vitest";
import { drawCharacter, renderDream } from "@/game/render";
import { getPalette, PALETTE_NAMES } from "@/game/palette";
import { dreams } from "@/game/collection";
import { Engine } from "@/game/engine";
import { TITLE_LOOP_MS } from "@/game/config";

function canvasProbe() {
  const pixels: unknown[][] = [];
  const ctx = { fillStyle: "", globalAlpha: 1, fillRect: vi.fn((...box: number[]) => pixels.push([ctx.fillStyle, ...box])) };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, pixels };
}

describe("traveller presentation", () => {
  it("loops the title gate without changing the dream artwork or game progress", () => {
    const engine = new Engine();
    const before = structuredClone(engine.state);
    const shapes = structuredClone(dreams);
    const first = canvasProbe(), halfway = canvasProbe(), loop = canvasProbe();
    engine.render(first.ctx, 0);
    engine.render(halfway.ctx, TITLE_LOOP_MS / 2);
    engine.render(loop.ctx, TITLE_LOOP_MS);
    expect(halfway.pixels).not.toEqual(first.pixels);
    expect(loop.pixels).toEqual(first.pixels);
    expect(first.pixels).toContainEqual([getPalette("night").water_dark, 75, 67, 7, 10]);
    expect(dreams).toEqual(shapes);
    expect(engine.state).toEqual(before);
    engine.setTitleMotion(false);
    const still = canvasProbe();
    engine.render(still.ctx, TITLE_LOOP_MS / 2);
    expect(still.pixels).toEqual(first.pixels);
  });
  it.each(PALETTE_NAMES)("gives both travellers hats and the second a pink outfit in %s", (name) => {
    const pal = getPalette(name);
    for (const variant of ["a", "b"] as const) {
      const { ctx, pixels } = canvasProbe();
      drawCharacter(ctx, pal, 0, 0, "down", "water_dark", { variant });
      expect(pixels).toContainEqual([pal.earth_dark, 5, 0, 6, 2]);
      expect(pixels).toContainEqual([pal.earth_dark, 3, 2, 10, 1]);
      expect(pixels).toContainEqual([variant === "b" ? pal.traveller_pink : pal.water_dark, 4, 7, 8, 7]);
      expect(pal.traveller_pink).not.toBe(pal.water_dark);
    }
  });

  it.each(["a", "b"] as const)("matches the opening outfit to traveller %s without changing the gate, shadow or dream", (avatar) => {
    const engine = new Engine();
    engine.chooseTitle(0);
    engine.pickAvatar(avatar);
    expect(engine.mode).toBe("cutscene");
    const expected = canvasProbe();
    const shapes = dreams.find((dream) => dream.id === "grindstone")!.vignettes[1]!.shapes;
    const original = structuredClone(shapes);
    const outfit = avatar === "b" ? "traveller_pink" : "water_dark";
    renderDream(expected.ctx, getPalette("night"), shapes.map((shape) => shape.role === "water" ? { ...shape, role: outfit } : shape), 0);
    const first = canvasProbe();
    engine.render(first.ctx, 0);
    const later = canvasProbe();
    engine.render(later.ctx, 5000);
    expect(first.pixels).toEqual(expected.pixels);
    expect(later.pixels).toEqual(first.pixels);
    expect(first.pixels).toContainEqual([getPalette("night")[outfit], 75, 67, 7, 10]);
    expect(shapes).toEqual(original);
  });
});