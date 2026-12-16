/**
 * Builds the tile layers of the Chapter 1 maps from rectangles, paths and scatter patches,
 * and writes them into the map JSON (everything else in those files is left as it is).
 * Run with: bun scripts/build-maps.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const G = { GRASS: 0, PALE: 1, PATH: 5, DRY: 6, PACKED: 7, FLOOR: 8, REED: 9, CITY_WALL: 10, BEAMS: 11 };
const O = {
  TREE: 1, WALL: 2, ROOF: 3, DOOR: 4, FENCE: 5, REEDS: 7, WELL: 8, BENCH: 9, LANTERN: 10, SUNDIAL: 11, NOTICE: 12,
  BELL: 13, SIGNPOST: 14, SCARECROW: 15, STOOL: 16, FIREWOOD: 17, WHEELBARROW: 18, GREAT_GATE: 19, ANVIL: 20,
  FORGE: 21, BELLOWS: 22, GRINDSTONE: 23, KNIVES: 24, TOOL_RACK: 25, TABLE: 26, BARREL: 27, COT: 28, WINDOW: 29,
  CRATE: 30, WHETSTONES: 31, LOOM: 32, FENCE_GATE: 33, BROOM: 34, NUMBERED_STONE: 35,
};

class Builder {
  ground: number[][];
  objects: number[][];
  collision: number[][];
  constructor(readonly width: number, readonly height: number, fill: number) {
    const layer = (v: number) => Array.from({ length: height }, () => Array<number>(width).fill(v));
    this.ground = layer(fill);
    this.objects = layer(0);
    this.collision = layer(0);
  }
  private each(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) {
    for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) fn(x, y);
  }
  /** Fills a ground rectangle (inclusive corners). */
  floor(x0: number, y0: number, x1: number, y1: number, id: number, solid = false) {
    this.each(x0, y0, x1, y1, (x, y) => {
      this.ground[y]![x] = id;
      if (solid) this.collision[y]![x] = 1;
    });
  }
  /** Lays a path through the given corner points, one tile wide. */
  path(points: [number, number][], id = G.PATH) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1]!, [bx, by] = points[i]!;
      this.floor(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), id);
    }
  }
  /** Scatters small patches of a ground id over tiles that still hold `over`. */
  scatter(id: number, over: number, count: number, seed: number) {
    let s = seed;
    const rnd = (n: number) => ((s = (s * 1103515245 + 12345) & 0x7fffffff), s % n);
    for (let i = 0; i < count; i++) {
      const x = rnd(this.width), y = rnd(this.height), w = 1 + rnd(3), h = 1 + rnd(2);
      this.each(x, y, x + w - 1, y + h - 1, (px, py) => {
        if (this.ground[py]![px] === over) this.ground[py]![px] = id;
      });
    }
  }
  /** Places scenery; larger pieces fill every tile of their footprint. */
  place(id: number, x: number, y: number, w = 1, h = 1, solid = true) {
    this.each(x, y, x + w - 1, y + h - 1, (px, py) => {
      this.objects[py]![px] = id;
      this.collision[py]![px] = solid ? 1 : 0;
    });
  }
  /** A hut: roof above, one row of wall below with a door and a window. */
  hut(x0: number, y0: number, x1: number, y1: number, doorX: number, windows: number[], windowId = O.WINDOW, openDoor = false) {
    this.place(O.ROOF, x0, y0, x1 - x0 + 1, y1 - y0 - 1);
    this.place(O.WALL, x0, y1 - 1, x1 - x0 + 1, 2);
    this.place(O.DOOR, doorX, y1, 1, 1, !openDoor);
    for (const x of windows) this.place(windowId, x, y1);
  }
  write(file: string) {
    const map = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    const { id, name, palette, region, spawn, width: _w, height: _h, ground: _g, objects: _o, collision: _c, ...rest } = map;
    const out = { id, name, palette, region, width: this.width, height: this.height, spawn, ground: this.ground, objects: this.objects, collision: this.collision, ...rest };
    const json = JSON.stringify(out, null, 2).replace(/\[\s*(-?\d+(?:,\s*-?\d+)*)\s*\]/g, (_m, nums: string) => `[${nums.replace(/\s+/g, "")}]`);
    writeFileSync(file, json + "\n");
    console.log(`${file}: ${this.width}x${this.height}`);
  }
}

// ---- The Gate Yard: open, sparse, long walks between buildings ----
const yard = new Builder(48, 36, G.DRY);
yard.scatter(G.PALE, G.DRY, 70, 7);
yard.scatter(G.GRASS, G.DRY, 14, 23);
yard.floor(0, 0, 47, 3, G.CITY_WALL, true);
yard.place(O.GREAT_GATE, 22, 0, 4, 4);
yard.floor(0, 4, 1, 35, G.REED, true);
yard.floor(0, 35, 47, 35, G.REED, true);
for (let y = 4; y <= 35; y++) for (const x of [0, 1]) yard.place(O.REEDS, x, y);
for (let x = 2; x <= 46; x++) yard.place(O.REEDS, x, 35);
yard.place(O.FENCE, 47, 4, 1, 32);
yard.place(O.FENCE_GATE, 47, 20, 1, 2, false);
yard.floor(21, 13, 26, 15, G.PACKED);
yard.path([[23, 4], [23, 34], [10, 34]]);
yard.path([[23, 11], [15, 11]]);
yard.path([[23, 22], [12, 22]]);
yard.path([[23, 18], [35, 18]]);
yard.path([[23, 20], [46, 20]]);
yard.path([[23, 21], [46, 21]]);
yard.path([[23, 30], [27, 30]]);
yard.path([[7, 21], [7, 22], [12, 22]]);
yard.hut(12, 5, 19, 10, 15, [13, 17], O.WINDOW, true); // the Gatehouse: its door is the way in
yard.hut(6, 16, 9, 20, 7, [8]);
yard.hut(34, 14, 37, 17, 35, [36]);
yard.hut(26, 26, 29, 29, 27, [28]);
yard.hut(8, 30, 11, 33, 9, [10], O.LOOM);
yard.place(O.BELL, 21, 10);
yard.place(O.WELL, 11, 22);
yard.place(O.NUMBERED_STONE, 28, 19, 6, 1);
yard.place(O.STOOL, 38, 4);
yard.place(O.SCARECROW, 30, 4);
yard.place(O.SUNDIAL, 24, 14);
yard.place(O.BENCH, 22, 12);
yard.place(O.NOTICE, 26, 7);
yard.place(O.LANTERN, 24, 8);
yard.place(O.LANTERN, 14, 12);
yard.place(O.SIGNPOST, 24, 18);
yard.place(O.WHEELBARROW, 30, 24);
yard.place(O.FIREWOOD, 12, 33);
yard.place(O.BROOM, 25, 29);
for (const [x, y] of [[5, 8], [42, 9], [40, 28], [17, 26], [4, 27], [44, 15], [33, 31]] as const) yard.place(O.TREE, x, y);
yard.write("src/content/maps/gate_yard.json");

// ---- The Gatehouse: one lamplit room ----
const house = new Builder(16, 12, G.FLOOR);
house.floor(0, 0, 15, 1, G.BEAMS, true);
house.floor(0, 0, 0, 11, G.BEAMS, true);
house.floor(15, 0, 15, 11, G.BEAMS, true);
house.floor(0, 11, 15, 11, G.BEAMS, true);
house.floor(8, 11, 8, 11, G.PACKED);
house.place(O.DOOR, 8, 11, 1, 1, false);
house.place(O.KNIVES, 2, 0, 9, 2);
house.place(O.WINDOW, 12, 0);
house.place(O.FORGE, 1, 2, 2, 2);
house.place(O.BELLOWS, 3, 3);
house.place(O.ANVIL, 5, 6);
house.place(O.GRINDSTONE, 10, 5, 2, 2);
house.place(O.TOOL_RACK, 0, 6, 1, 2);
house.place(O.TABLE, 13, 6, 2, 1);
house.place(O.BARREL, 14, 9);
house.place(O.COT, 1, 9, 2, 1);
house.place(O.CRATE, 6, 9);
house.place(O.WHETSTONES, 4, 9);
house.write("src/content/maps/gatehouse.json");
