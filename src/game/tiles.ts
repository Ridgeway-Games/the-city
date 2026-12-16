import type { ColorRole } from "./palette";

/** Ground tile ids used in map "ground" layers. */
export const GROUND: Record<number, { base: ColorRole; detail?: ColorRole }> = {
  0: { base: "grass_mid", detail: "grass_dark" },
  1: { base: "grass_light", detail: "grass_mid" },
  2: { base: "chalk", detail: "stone" },
  3: { base: "water", detail: "water_dark" },
  4: { base: "field", detail: "clay" },
  5: { base: "earth_mid", detail: "earth_dark" },
};

/** Object tile ids used in map "objects" layers (0 = empty). */
export const OBJECT = {
  TREE: 1,
  WALL: 2,
  ROOF: 3,
  DOOR: 4,
  FENCE: 5,
  GATE: 6,
  BENCH: 9,
  SIGNPOST: 14,
} as const;
