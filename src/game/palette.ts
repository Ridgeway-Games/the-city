import paletteData from "../content/palette.json";

// Frame colours share the content file but are not canvas palette roles.
const palettes = {
  day: paletteData.day,
  dusk: paletteData.dusk,
  interior: paletteData.interior,
};

export type PaletteName = keyof typeof palettes;
export type Palette = (typeof palettes)["day"];
export type ColorRole = keyof Palette;

export const PALETTE_NAMES = Object.keys(palettes) as PaletteName[];

export function getPalette(name: PaletteName): Palette {
  return palettes[name];
}
