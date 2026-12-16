import type { ColorRole } from "./palette";

/** Ground tile ids used in map "ground" layers. */
export const GROUND: Record<number, { base: ColorRole; detail?: ColorRole }> = {
  0: { base: "grass_mid", detail: "grass_dark" },
  1: { base: "grass_light", detail: "grass_mid" },
  2: { base: "chalk", detail: "stone" },
  3: { base: "water", detail: "water_dark" },
  4: { base: "field", detail: "clay" },
  5: { base: "earth_mid", detail: "earth_dark" }, // also the worn path
  6: { base: "field", detail: "grass_light" }, // dry grass
  7: { base: "clay", detail: "earth_mid" }, // packed earth
  8: { base: "stone", detail: "shadow" }, // stone floor
  9: { base: "grass_dark", detail: "shadow" }, // reed edge
  10: { base: "stone", detail: "shadow" }, // tall city wall band
  11: { base: "earth_dark", detail: "ink" }, // interior wall with dark beams
};

/** Object tile ids used in map "objects" layers (0 = empty). */
export const OBJECT = {
  TREE: 1,
  WALL: 2,
  ROOF: 3,
  DOOR: 4,
  FENCE: 5,
  GATE: 6,
  REEDS: 7,
  WELL: 8,
  BENCH: 9,
  LANTERN: 10,
  SUNDIAL: 11,
  NOTICE_BOARD: 12,
  BELL_POST: 13,
  SIGNPOST: 14,
  SCARECROW: 15,
  STOOL: 16,
  FIREWOOD: 17,
  WHEELBARROW: 18,
  GREAT_GATE: 19,
  ANVIL: 20,
  FORGE: 21,
  BELLOWS: 22,
  GRINDSTONE: 23,
  KNIFE_WALL: 24,
  TOOL_RACK: 25,
  TABLE: 26,
  BARREL: 27,
  COT: 28,
  WINDOW: 29,
  CRATE: 30,
  WHETSTONES: 31,
  LOOM: 32,
  FENCE_GATE: 33,
  BROOM: 34,
  NUMBERED_STONE: 35,
} as const;

/** Size in tiles of scenery larger than one tile. Every tile of the footprint holds the id. */
export const OBJECT_SIZE: Record<number, readonly [number, number]> = {
  [OBJECT.GREAT_GATE]: [4, 4],
  [OBJECT.FORGE]: [2, 2],
  [OBJECT.GRINDSTONE]: [2, 2],
  [OBJECT.TABLE]: [2, 1],
  [OBJECT.COT]: [2, 1],
  [OBJECT.TOOL_RACK]: [1, 2],
  [OBJECT.FENCE_GATE]: [1, 2],
};
