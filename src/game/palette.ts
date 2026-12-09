import palettes from "../content/palette.json";

export type PaletteName = keyof typeof palettes;
export type Palette = (typeof palettes)["day"];
export type ColorRole = keyof Palette;

export const PALETTE_NAMES = Object.keys(palettes) as PaletteName[];

export function getPalette(name: PaletteName): Palette {
  return palettes[name];
}
