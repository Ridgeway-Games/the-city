import paletteData from "../content/palette.json";
import type { TimeOfDay } from "./types";

// Frame colours share the content file but are not canvas palette roles.
const palettes = {
  day: paletteData.day,
  dusk: paletteData.dusk,
  night: paletteData.night,
  interior: paletteData.interior,
  interior_night: paletteData.interior_night,
};

export type PaletteName = keyof typeof palettes;
export type Palette = (typeof palettes)["day"];
export type ColorRole = keyof Palette;

export const PALETTE_NAMES = Object.keys(palettes) as PaletteName[];

export function getPalette(name: PaletteName): Palette {
  return palettes[name];
}

/** Outdoor maps follow the time of day; interiors are lamplit and darken only at night. */
export function resolvePalette(mapPalette: string | undefined, time: TimeOfDay): PaletteName {
  if (mapPalette === "interior") return time === "night" ? "interior_night" : "interior";
  return time;
}
